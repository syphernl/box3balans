import type { FastifyInstance } from "fastify";
import type * as Contract from "@box3balans/contract";
import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { assets, pricesLatest, transactions } from "../db/schema.js";
import { audit } from "../lib/audit.js";
import { sends } from "../lib/sent.js";
import { found, HttpError } from "../lib/errors.js";
import { currencyCode, decimalString, idParam } from "../lib/validation.js";
import { coingeckoSearch } from "../prices/coingecko.js";
import { migrationOf } from "../prices/migrations.js";
import { yahooQuote, yahooSearch } from "../prices/yahoo.js";
import { tr } from "../i18n/index.js";
import { displayName, isBuiltin } from "../db/seed.js";

// What each route takes. A type test keeps each equal to the contract's type (test/contract.test.ts).
export const assetCreateBody = z.object({
  assetClass: z.enum(["stock", "etf", "crypto", "metal", "cash", "other"]),
  name: z.string().trim().min(1).max(200),
  symbol: z.string().trim().min(1).max(40),
  isin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}[A-Z0-9]{9}\d$/, "Invalid ISIN")
    .nullish(),
  priceSource: z.enum(["yahoo", "coingecko", "fx", "manual"]),
  priceRef: z.string().trim().max(100).nullish(),
  currency: currencyCode.optional(),
  unit: z.string().trim().max(20).optional(),
  chain: z.string().trim().max(40).nullish(),
  contract: z.string().trim().max(200).nullish(),
});

export const assetUpdateBody = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  symbol: z.string().trim().min(1).max(40).optional(),
  isin: z.string().trim().toUpperCase().nullish(),
  priceRef: z.string().trim().max(100).nullish(),
  hidden: z.boolean().optional(),
  // Fund running costs per year, e.g. "0.2" for 0.20%; empty to clear.
  terPct: z
    .union([z.string(), z.number(), z.null()])
    .transform((v) => (v === null || String(v).trim() === "" ? null : String(v).trim().replace(",", ".")))
    .refine((v) => v === null || (/^\d+(\.\d+)?$/.test(v) && Number(v) <= 5), {
      error: () => tr("Running costs must be between 0 and 5%"),
    })
    .optional(),
});

export const assetPriceBody = z.object({ price: decimalString, currency: currencyCode });

export async function assetRoutes(app: FastifyInstance) {
  const { db, prices } = app.deps;

  /**
   * The assets as the list shows them, or only the one with this id: with the name shown for a
   * built-in one, the latest price, and what a swapped coin is valued as. Adding or changing one
   * answers with it the same way.
   */
  const listed = async (id?: number) => {
    const rows = await db
      .select({ asset: assets, price: pricesLatest })
      .from(assets)
      .leftJoin(pricesLatest, eq(pricesLatest.assetId, assets.id))
      .where(id === undefined ? undefined : eq(assets.id, id))
      .orderBy(asc(assets.assetClass), asc(assets.name));
    return rows.map((r) => {
      // A coin swapped for another (NU for T) is valued as its successor; see prices/migrations.ts.
      const swap = migrationOf(r.asset);
      return {
        ...r.asset,
        name: displayName(r.asset),
        price: r.price ? { ...r.price, fetchedAt: r.price.fetchedAt.toISOString() } : null,
        swappedFor: swap
          ? { symbol: swap.to.symbol, name: swap.to.name, ratio: swap.ratio.toString(), since: swap.since }
          : null,
      };
    });
  };

  app.get("/", async () => sends<Contract.Asset[]>()(await listed()));

  // Look up instruments by name, ticker or ISIN (Yahoo) or coin name/symbol (CoinGecko).
  app.get("/search", async (req) => {
    const { q, kind } = z
      .object({ q: z.string().trim().min(1).max(100), kind: z.enum(["securities", "crypto"]) })
      .parse(req.query);
    try {
      return sends<Contract.AssetCandidate[]>()(
        kind === "crypto" ? await coingeckoSearch(q, prices.fetchFn) : await yahooSearch(q, prices.fetchFn),
      );
    } catch (err) {
      throw new HttpError(502, tr("Search failed: {error}", { error: (err as Error).message }));
    }
  });

  app.post("/", async (req) => {
    const data = assetCreateBody.parse(req.body);
    let currency = data.currency ?? "EUR";
    let priceRef = data.priceRef ?? null;
    let unit = data.unit ?? "unit";

    if (data.priceSource === "yahoo") {
      if (!priceRef) throw new HttpError(400, tr("A Yahoo ticker is required"));
      try {
        currency = (await yahooQuote(priceRef, prices.fetchFn)).currency;
      } catch (err) {
        throw new HttpError(
          400,
          tr("Could not price {ref} on Yahoo: {error}", {
            ref: priceRef,
            error: (err as Error).message,
          }),
        );
      }
    } else if (data.priceSource === "coingecko") {
      if (!priceRef) throw new HttpError(400, tr("A CoinGecko id is required"));
      currency = "EUR";
    } else if (data.priceSource === "fx") {
      // Cash in a currency: priced at its EUR exchange rate.
      priceRef = currency;
      unit = currency;
    }

    if (priceRef) {
      const [dupe] = await db.select({ id: assets.id }).from(assets).where(eq(assets.priceRef, priceRef));
      if (dupe) throw new HttpError(409, tr("This asset already exists"));
    }

    const [row] = await db
      .insert(assets)
      .values({ ...data, priceRef, currency, unit, isin: data.isin ?? null })
      .returning();
    await audit(db, "asset", row!.id, "create", null, row);
    if (row!.priceSource !== "manual") await prices.refreshAll([row!.id]);
    return sends<Contract.Asset>()(found(await listed(row!.id), tr("Asset")));
  });

  app.put("/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const data = assetUpdateBody.parse(req.body);
    const before = found(await db.select().from(assets).where(eq(assets.id, id)), tr("Asset"));
    // Built-in assets keep their (English) name and symbol; they're shown translated.
    if (displayName(before) !== before.name || isBuiltin(before)) {
      delete data.name;
      delete data.symbol;
    }
    if (data.priceRef && data.priceRef !== before.priceRef) {
      const [taken] = await db
        .select({ id: assets.id, name: assets.name })
        .from(assets)
        .where(and(eq(assets.priceSource, before.priceSource), eq(assets.priceRef, data.priceRef), ne(assets.id, id)));
      if (taken)
        throw new HttpError(409, tr("{ref} is already used by “{name}”", { ref: data.priceRef, name: taken.name }));
    }
    const row = found(await db.update(assets).set(data).where(eq(assets.id, id)).returning(), tr("Asset"));
    await audit(db, "asset", id, "update", before, row);
    return sends<Contract.Asset>()(found(await listed(id), tr("Asset")));
  });

  app.post("/:id/price", async (req) => {
    const { id } = idParam.parse(req.params);
    const { price, currency } = assetPriceBody.parse(req.body);
    const asset = found(await db.select().from(assets).where(eq(assets.id, id)), tr("Asset"));
    if (asset.priceSource !== "manual") throw new HttpError(400, tr("Only manually priced assets accept a price"));
    await prices.setManual(id, price, currency);
    return sends<Contract.Ok>()({ ok: true });
  });

  app.delete("/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const before = found(await db.select().from(assets).where(eq(assets.id, id)), tr("Asset"));
    if (before.priceSource === "metal") throw new HttpError(400, tr("Built-in metal assets cannot be deleted"));
    const [used] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(eq(transactions.assetId, id))
      .limit(1);
    if (used) throw new HttpError(409, tr("Asset has transactions; hide it instead"));
    // A cash asset may only be referenced as the cash side of trades (settlement).
    const [settles] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(eq(transactions.settleAssetId, id))
      .limit(1);
    if (settles) throw new HttpError(409, tr("This cash balance is used to settle trades; hide it instead"));
    await db.delete(assets).where(eq(assets.id, id));
    await audit(db, "asset", id, "delete", before, null);
    return sends<Contract.Ok>()({ ok: true });
  });
}
