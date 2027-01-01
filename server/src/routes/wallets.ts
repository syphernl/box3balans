import type { FastifyInstance } from "fastify";
import type * as Contract from "@box3balans/contract";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { accounts, walletAddresses } from "../db/schema.js";
import { audit } from "../lib/audit.js";
import { found, HttpError, notInDemo } from "../lib/errors.js";
import { sends } from "../lib/sent.js";
import { idParam } from "../lib/validation.js";
import { purgeSynced } from "../sync/purge.js";
import { SCRIPT_TYPES } from "../wallets/registry.js";
import type { WalletSyncResult } from "../wallets/service.js";
import { ChainError } from "../wallets/types.js";
import { tr } from "../i18n/index.js";

// What each route takes. A type test keeps each equal to the contract's type (test/contract.test.ts).
export const walletAddressCreateBody = z.object({
  chain: z.string(),
  address: z.string().trim().min(1).max(200),
  label: z.string().trim().max(100).nullish(),
  scriptType: z.enum(SCRIPT_TYPES as [string, ...string[]]).nullish(),
  includeUnlisted: z.boolean().optional(),
  accountId: z.number().int().positive().optional(),
  accountName: z.string().trim().min(1).max(100).optional(),
  // Skip the immediate first sync (e.g. when adding the same address on several chains at once).
  sync: z.boolean().default(true),
});

export const walletAddressUpdateBody = z.object({
  label: z.string().trim().max(100).nullish(),
  enabled: z.boolean().optional(),
  includeUnlisted: z.boolean().optional(),
  scriptType: z.enum(SCRIPT_TYPES as [string, ...string[]]).nullish(),
});

export const walletSyncBody = z.object({ accountId: z.number().int().positive(), chain: z.string() });

export async function walletRoutes(app: FastifyInstance) {
  const { db, wallets, config } = app.deps;

  app.get("/chains", async () =>
    sends<Contract.ChainInfo[]>()(
      Object.values(wallets.chains).map((c) => ({
        id: c.id,
        label: c.label,
        nativeSymbol: c.nativeSymbol,
        addressHint: tr(c.addressHint),
        supportsXpub: c.supportsXpub,
        scriptTypes: c.supportsXpub ? SCRIPT_TYPES : [],
        evm: !!c.evm,
        unavailable: c.unavailable ?? null,
      })),
    ),
  );

  app.get("/", async () => {
    const rows = await db
      .select({ w: walletAddresses, accountName: accounts.name })
      .from(walletAddresses)
      .innerJoin(accounts, eq(accounts.id, walletAddresses.accountId))
      .orderBy(asc(accounts.name), asc(walletAddresses.chain), asc(walletAddresses.id));
    // The sync cursor is internal state; don't send it to the browser.
    return sends<Contract.WalletAddress[]>()(
      rows.map(({ w, accountName }) => ({
        ...w,
        cursor: undefined,
        lastSyncAt: w.lastSyncAt?.toISOString() ?? null,
        // Stored by the wallet service as its own WalletSyncResult (wallets/service.ts): the casts say
        // so, and sends checks that type against the contract.
        lastStatus: w.lastStatus as WalletSyncResult["status"] | null,
        lastResult: w.lastResult as WalletSyncResult | null,
        accountName,
        running: wallets.isRunning(w.accountId, w.chain),
      })),
    );
  });

  app.post("/", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req) => {
    if (config.DEMO) throw notInDemo();
    const body = walletAddressCreateBody.parse(req.body);
    const chain = wallets.chains[body.chain];
    if (!chain) throw new HttpError(400, tr("Unsupported chain {chain}", { chain: body.chain }));
    if (chain.unavailable) throw new HttpError(400, chain.unavailable);
    let address: string;
    try {
      address = chain.normalise(body.address);
    } catch (err) {
      throw new HttpError(400, err instanceof ChainError ? err.message : tr("Invalid address"));
    }
    if (body.scriptType && !chain.supportsXpub)
      throw new HttpError(400, tr("Script types only apply to Bitcoin-like chains"));

    let accountId = body.accountId;
    if (accountId) {
      const [acc] = await db.select().from(accounts).where(eq(accounts.id, accountId));
      if (!acc) throw new HttpError(400, tr("Unknown account"));
      // Box 3 reads only the values entered per year there: what a sync imports would never count.
      if (acc.tracking === "yearly")
        throw new HttpError(400, tr("This account is kept with values per year; choose or create another account"));
    } else {
      const [acc] = await db
        .insert(accounts)
        .values({ name: body.accountName ?? `${chain.label} wallet`, kind: "wallet" })
        .returning();
      await audit(db, "account", acc!.id, "create", null, acc);
      accountId = acc!.id;
    }
    const [dupe] = await db
      .select({ id: walletAddresses.id })
      .from(walletAddresses)
      .where(
        and(
          eq(walletAddresses.accountId, accountId),
          eq(walletAddresses.chain, chain.id),
          eq(walletAddresses.address, address),
        ),
      );
    if (dupe) throw new HttpError(409, tr("This address is already tracked in that account"));

    const [row] = await db
      .insert(walletAddresses)
      .values({
        accountId,
        chain: chain.id,
        address,
        label: body.label ?? null,
        scriptType: body.scriptType ?? null,
        includeUnlisted: body.includeUnlisted ?? false,
      })
      .returning();
    await audit(db, "wallet_address", row!.id, "create", null, { accountId, chain: chain.id, address });
    // The first import runs in the background; the UI polls GET / for `running` and `lastResult`.
    const started = body.sync ? wallets.start(accountId, chain.id) : false;
    // `address` as stored, e.g. a Cardano receive address becomes its stake address.
    return sends<Contract.WalletAddressAdded>()({ id: row!.id, accountId, address, started });
  });

  app.put("/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const body = walletAddressUpdateBody.parse(req.body);
    const before = found(await db.select().from(walletAddresses).where(eq(walletAddresses.id, id)), tr("Address"));
    // Nothing to change: drizzle refuses an update without values.
    if (!Object.values(body).some((v) => v !== undefined)) return sends<Contract.Ok>()({ ok: true });
    // Again on the update: one removed since the lookup answers 404, before the audit.
    const row = found(
      await db.update(walletAddresses).set(body).where(eq(walletAddresses.id, id)).returning(),
      tr("Address"),
    );
    await audit(db, "wallet_address", id, "update", { ...before, cursor: undefined }, { ...row, cursor: undefined });
    return sends<Contract.Ok>()({ ok: true });
  });

  app.post("/sync", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req, reply) => {
    const { accountId, chain } = walletSyncBody.parse(req.body);
    if (!wallets.chains[chain]) throw new HttpError(400, tr("Unsupported chain {chain}", { chain }));
    if (!wallets.start(accountId, chain)) throw new HttpError(409, tr("A sync is already running"));
    return reply.code(202).send(sends<Contract.SyncStarted>()({ started: true }));
  });

  // Stops tracking an address. Remaining addresses of the wallet re-import on their next sync; with
  // deleteTransactions and no addresses left on that chain, its imported history is removed too.
  app.delete("/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const { deleteTransactions } = z
      .object({ deleteTransactions: z.enum(["true", "false"]).default("false") })
      .parse(req.query);
    const row = found(await db.select().from(walletAddresses).where(eq(walletAddresses.id, id)), tr("Address"));
    if (wallets.isRunning(row.accountId, row.chain))
      throw new HttpError(409, tr("Wait for the running sync to finish"));
    await db.delete(walletAddresses).where(eq(walletAddresses.id, id));
    const remaining = await db
      .select({ id: walletAddresses.id })
      .from(walletAddresses)
      .where(and(eq(walletAddresses.accountId, row.accountId), eq(walletAddresses.chain, row.chain)));
    let removed = 0;
    if (remaining.length === 0 && deleteTransactions === "true")
      removed = await purgeSynced(db, row.accountId, "chain", `${row.chain}:`);
    await audit(
      db,
      "wallet_address",
      id,
      "delete",
      { accountId: row.accountId, chain: row.chain, address: row.address, removedTransactions: removed },
      null,
    );
    return sends<Contract.WalletAddressRemoved>()({
      ok: true,
      removedTransactions: removed,
      resyncNeeded: remaining.length > 0,
    });
  });
}
