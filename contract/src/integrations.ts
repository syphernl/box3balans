/**
 * Connections: an exchange or broker synced through its API (/api/integrations), and a broker's
 * statement of positions checked against the transactions (/api/import/statement).
 */

import type { AccountKind, ProviderId } from "./common.js";

/** An exchange or broker you can connect, and what its key needs (GET /api/integrations/providers). */
export interface ProviderInfo {
  id: ProviderId;
  label: string;
  /** What kind of account a connection to it makes. */
  accountKind: Extract<AccountKind, "exchange" | "broker">;
  /** The credentials it asks for; a secret one is typed as a password. None is ever sent back. */
  fields: { name: string; label: string; secret: boolean; multiline?: boolean; placeholder?: string }[];
  /** How to make a read-only key, step by step. */
  instructions: string[];
}

/** An asset whose balance at the provider differs from what the account's transactions add up to. */
export interface Mismatch {
  assetId: number;
  symbol: string;
  reported: string;
  computed: string;
  /** Reported minus computed. */
  difference: string;
}

/**
 * The outcome of a sync, as stored with its connection. One stored by an older version can lack the
 * fields added since, which stay optional.
 */
export interface SyncResult {
  /** When it started (ISO 8601). */
  at: string;
  /** "warning" with warnings or mismatches. */
  status: "ok" | "warning" | "error";
  durationMs: number;
  /** Events the provider sent. */
  fetched: number;
  inserted: number;
  duplicates: number;
  /** Synced transactions you deleted before, which stay deleted. */
  ignored: number;
  transfersMatched: number;
  /** Rewards and deposits booked at €0 earlier that now have a value. */
  revalued?: number;
  /** Bitvavo coin swaps (old coin out, new coin in) booked as a sale and a purchase. */
  swaps?: number;
  /**
   * The assets it added, with where the price comes from (a currency by its symbol alone), and those
   * priced by hand before that now have a feed ("… (was manual)").
   */
  newAssets: string[];
  mismatches: Mismatch[];
  warnings: string[];
  /** Why it failed, with status "error". */
  error?: string;
}

/** A connection (GET /api/integrations). Its credentials never leave the server. */
export interface Integration {
  id: number;
  accountId: number;
  accountName: string;
  provider: ProviderId;
  /** A part of the key that isn't secret, to tell keys apart ("…a1b2"). */
  keyHint: string | null;
  /** Off: it doesn't sync on its own. */
  enabled: boolean;
  /** When the last sync ended (ISO 8601); null before the first. */
  lastSyncAt: string | null;
  lastStatus: SyncResult["status"] | null;
  lastResult: SyncResult | null;
  /** A sync is running now. */
  running: boolean;
  /** How often it syncs on its own. */
  intervalHours: number;
}

/** A connection added (POST /api/integrations); its first sync runs in the background. */
export interface IntegrationAdded {
  id: number;
  /** The account it syncs into: the one given, or one made for it. */
  accountId: number;
  started: true;
}

/** A sync started in the background (POST /api/integrations/:id/sync); GET /api/integrations shows when it's done. */
export interface SyncStarted {
  started: true;
}

/**
 * A connection removed (DELETE /api/integrations/:id). With ?deleteTransactions=true, the account's
 * synced transactions go too, and this counts them; else 0.
 */
export interface IntegrationRemoved {
  ok: true;
  removedTransactions: number;
}

/** One position or currency of a broker's statement, next to what the transactions add up to. */
export interface StatementRow {
  /** Null when no asset has this ISIN yet. */
  assetId: number | null;
  name: string;
  /** Null for a currency, and for an asset without one. */
  isin: string | null;
  reported: string;
  computed: string;
  /** Reported minus computed. */
  difference: string;
  /** The statement's closing price in `currency`, for a correction; null for an asset not on it. */
  price: string | null;
  currency: string;
}

/**
 * A statement of positions checked against the account's transactions: as kept (POST
 * /api/import/statement), or the latest or one day's (GET /api/import/statement/:id).
 */
export interface StatementCheck {
  accountId: number;
  /** DEGIRO's portfolio export, or ING's portfolio overview. */
  source: "degiro-portfolio" | "ing-portfolio";
  /** The day it's of (ISO 8601). */
  day: string;
  rows: StatementRow[];
  /** How many rows differ. */
  differences: number;
}

// What the requests carry. The server checks each with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/**
 * Connecting an exchange or broker (POST /api/integrations): its key is tried first, with a call that
 * only reads. Into the account given, which has no connection yet, or a new one named `accountName`
 * (left out: the provider's).
 */
export interface IntegrationCreateBody {
  provider: ProviderId;
  accountId?: number;
  accountName?: string;
  /** By the names of its fields (ProviderInfo.fields). */
  credentials: Record<string, string>;
}

/** Changing a connection (PUT /api/integrations/:id); new credentials are tried first. */
export interface IntegrationUpdateBody {
  enabled?: boolean;
  credentials?: Record<string, string>;
}

/** Keeping a statement of positions you uploaded for an account, of a day (POST /api/import/statement). */
export interface StatementBody {
  uploadId: string;
  accountId: number;
  /** ISO 8601. */
  day: string;
}
