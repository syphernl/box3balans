import type { FastifyInstance } from "fastify";
import type * as Contract from "@box3balans/contract";
import { asc, eq } from "drizzle-orm";
import { z, ZodError } from "zod";
import { accounts, integrations } from "../db/schema.js";
import { audit } from "../lib/audit.js";
import { found, HttpError, notInDemo } from "../lib/errors.js";
import { sends } from "../lib/sent.js";
import { idParam } from "../lib/validation.js";
import { PROVIDERS, type SyncResult } from "../sync/service.js";
import { purgeSynced } from "../sync/purge.js";
import { ProviderError } from "../sync/types.js";
import { tr } from "../i18n/index.js";

const PROVIDER_IDS = ["bitvavo", "kraken", "coinbase", "ibkr", "bitpanda", "bitstamp", "bybit"] as const;

// What each route takes. A type test keeps each equal to the contract's type (test/contract.test.ts).
export const integrationCreateBody = z.object({
  provider: z.enum(PROVIDER_IDS),
  // Either connect an existing account or create one named after the provider.
  accountId: z.number().int().positive().optional(),
  accountName: z.string().trim().min(1).max(100).optional(),
  credentials: z.record(z.string(), z.string()),
});

export const integrationUpdateBody = z.object({
  enabled: z.boolean().optional(),
  credentials: z.record(z.string(), z.string()).optional(),
});

// Never expose credentials or the sync cursor.
const publicFields = {
  id: integrations.id,
  accountId: integrations.accountId,
  accountName: accounts.name,
  provider: integrations.provider,
  keyHint: integrations.keyHint,
  enabled: integrations.enabled,
  lastSyncAt: integrations.lastSyncAt,
  lastStatus: integrations.lastStatus,
  lastResult: integrations.lastResult,
  createdAt: integrations.createdAt,
};

export async function integrationRoutes(app: FastifyInstance) {
  const { db, sync, secrets, config } = app.deps;

  /** Validates credentials with a live, read-only call; maps failures to 400s without echoing secrets. */
  const verify = async (provider: string, raw: unknown) => {
    try {
      return await sync.testCredentials(provider, raw);
    } catch (err) {
      if (err instanceof ZodError) throw err;
      const msg =
        err instanceof ProviderError
          ? err.message
          : tr("Could not reach {provider}: {error}", { provider, error: (err as Error).message });
      throw new HttpError(400, msg);
    }
  };

  app.get("/providers", async () =>
    sends<Contract.ProviderInfo[]>()(
      Object.values(PROVIDERS).map((p) => ({
        id: p.id,
        label: p.label,
        accountKind: p.accountKind,
        fields: p.fields.map((f) => ({ ...f, label: tr(f.label) })),
        instructions: p.instructions.map((s) => tr(s)),
      })),
    ),
  );

  app.get("/", async () => {
    const rows = await db
      .select(publicFields)
      .from(integrations)
      .innerJoin(accounts, eq(accounts.id, integrations.accountId))
      .orderBy(asc(accounts.name));
    return sends<Contract.Integration[]>()(
      rows.map((r) => ({
        ...r,
        lastSyncAt: r.lastSyncAt?.toISOString() ?? null,
        // Stored by the sync service as its own SyncResult (sync/service.ts): the casts say so, and sends
        // checks that type against the contract.
        lastStatus: r.lastStatus as SyncResult["status"] | null,
        lastResult: r.lastResult as SyncResult | null,
        running: sync.isRunning(r.id),
        intervalHours: config.SYNC_INTERVAL_HOURS,
      })),
    );
  });

  app.post("/", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req) => {
    if (config.DEMO) throw notInDemo();
    const body = integrationCreateBody.parse(req.body);
    const { provider, creds } = await verify(body.provider, body.credentials);

    let accountId = body.accountId;
    if (accountId) {
      const [acc] = await db.select().from(accounts).where(eq(accounts.id, accountId));
      if (!acc) throw new HttpError(400, tr("Unknown account"));
      // Box 3 reads only the values entered per year there: what a sync imports would never count.
      if (acc.tracking === "yearly")
        throw new HttpError(400, tr("This account is kept with values per year; choose or create another account"));
      const [taken] = await db
        .select({ id: integrations.id })
        .from(integrations)
        .where(eq(integrations.accountId, accountId));
      if (taken) throw new HttpError(409, tr("This account already has a connection"));
    } else {
      const [acc] = await db
        .insert(accounts)
        .values({ name: body.accountName ?? provider.label, kind: provider.accountKind, provider: provider.id })
        .returning();
      await audit(db, "account", acc!.id, "create", null, acc);
      accountId = acc!.id;
    }

    const [row] = await db
      .insert(integrations)
      .values({ accountId, provider: provider.id, credentials: secrets.seal(creds), keyHint: provider.hint(creds) })
      .returning({ id: integrations.id });
    await audit(db, "integration", row!.id, "create", null, { accountId, provider: provider.id });
    // First import runs in the background.
    sync.start(row!.id);
    return sends<Contract.IntegrationAdded>()({ id: row!.id, accountId, started: true });
  });

  app.put("/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const body = integrationUpdateBody.parse(req.body);
    const row = found(await db.select().from(integrations).where(eq(integrations.id, id)), tr("Connection"));
    const patch: Partial<typeof integrations.$inferInsert> = {};
    if (body.enabled !== undefined) patch.enabled = body.enabled;
    if (body.credentials) {
      const { provider, creds } = await verify(row.provider, body.credentials);
      patch.credentials = secrets.seal(creds);
      patch.keyHint = provider.hint(creds);
    }
    // Nothing to change: drizzle refuses an update without values.
    if (!Object.keys(patch).length) return sends<Contract.Ok>()({ ok: true });
    // Again on the update: one removed since the lookup answers 404, before the audit.
    found(
      await db.update(integrations).set(patch).where(eq(integrations.id, id)).returning({ id: integrations.id }),
      tr("Connection"),
    );
    await audit(
      db,
      "integration",
      id,
      "update",
      { enabled: row.enabled, keyHint: row.keyHint },
      { enabled: patch.enabled, keyHint: patch.keyHint },
    );
    return sends<Contract.Ok>()({ ok: true });
  });

  // Starts a sync in the background (large histories take minutes); the UI polls GET /.
  app.post("/:id/sync", { config: { rateLimit: { max: 6, timeWindow: "1 minute" } } }, async (req, reply) => {
    const { id } = idParam.parse(req.params);
    found(await db.select({ id: integrations.id }).from(integrations).where(eq(integrations.id, id)), tr("Connection"));
    if (!sync.start(id)) throw new HttpError(409, tr("A sync is already running"));
    return reply.code(202).send(sends<Contract.SyncStarted>()({ started: true }));
  });

  // Removes the connection; optionally also the transactions it imported.
  app.delete("/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const { deleteTransactions } = z
      .object({ deleteTransactions: z.enum(["true", "false"]).default("false") })
      .parse(req.query);
    const row = found(await db.select().from(integrations).where(eq(integrations.id, id)), tr("Connection"));
    if (sync.isRunning(id)) throw new HttpError(409, tr("Wait for the running sync to finish"));
    let removed = 0;
    if (deleteTransactions === "true") removed = await purgeSynced(db, row.accountId, "api");
    await db.delete(integrations).where(eq(integrations.id, id));
    await audit(
      db,
      "integration",
      id,
      "delete",
      { accountId: row.accountId, provider: row.provider, removedTransactions: removed },
      null,
    );
    return sends<Contract.IntegrationRemoved>()({ ok: true, removedTransactions: removed });
  });
}
