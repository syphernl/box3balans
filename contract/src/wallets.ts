/** Wallets: public addresses on a blockchain, their history read from the chain (/api/wallets). */

import type { Mismatch } from "./integrations.js";

/** A chain you can add an address on (GET /api/wallets/chains). */
export interface ChainInfo {
  id: string;
  label: string;
  nativeSymbol: string;
  /** Help text for the address field. */
  addressHint: string;
  /** Takes an extended public key (such as an xpub or zpub) as well as an address. */
  supportsXpub: boolean;
  /** The script types an extended key can be read as; empty for a chain without them. */
  scriptTypes: string[];
  /** An 0x address, the same on every EVM chain. */
  evm: boolean;
  /** Why it can't sync yet (an API key to set up, say); null when it can. */
  unavailable: string | null;
}

/**
 * The outcome of a wallet's sync on a chain, as stored with each of its addresses there. One stored by
 * an older version can lack the fields added since, which stay optional.
 */
export interface WalletSyncResult {
  /** When it started (ISO 8601). */
  at: string;
  /** "warning" with warnings, mismatches, older history still to come, or tokens still to identify. */
  status: "ok" | "warning" | "error";
  durationMs: number;
  /** Movements, fees and rewards from the chain, less the tokens left out. */
  fetched: number;
  inserted: number;
  duplicates: number;
  /** Synced transactions you deleted before, which stay deleted. */
  ignored: number;
  transfersMatched: number;
  /** Rewards and deposits booked at €0 earlier that now have a value. */
  revalued?: number;
  /**
   * The assets it added, with where the price comes from (a currency by its symbol alone), and those
   * priced by hand before that now have a feed ("… (was manual)").
   */
  newAssets: string[];
  mismatches: Mismatch[];
  /**
   * Tokens left out: those CoinGecko doesn't know (likely spam) and those the explorer flags as spam.
   * Empty when unlisted tokens are included.
   */
  skippedTokens: { symbol: string; contract: string }[];
  /**
   * Tokens not identified yet (CoinGecko's rate limit, or the most it looks up in one sync), added on a
   * later sync.
   */
  pendingTokens: number;
  /** Older history is still being read, in later syncs. */
  partial: boolean;
  /** About what was read, such as how many addresses an extended key gave. */
  info?: string;
  warnings: string[];
  /** Why it failed, with status "error". */
  error?: string;
}

/** An address you follow (GET /api/wallets). A wallet is an account, with its addresses per chain. */
export interface WalletAddress {
  id: number;
  accountId: number;
  accountName: string;
  chain: string;
  /** As stored: a Cardano address with a stake part becomes its stake address. */
  address: string;
  label: string | null;
  /** How an extended key is read; null: as its prefix says (zpub: p2wpkh). */
  scriptType: string | null;
  /** Tokens CoinGecko doesn't know are imported too; on for one address, it counts for its wallet on the chain. */
  includeUnlisted: boolean;
  /**
   * Off: its wallet's syncs leave it out, so the chain is read again without it. With none left on,
   * a sync fails.
   */
  enabled: boolean;
  /** When the last sync ended (ISO 8601); null before the first. */
  lastSyncAt: string | null;
  lastStatus: WalletSyncResult["status"] | null;
  lastResult: WalletSyncResult | null;
  /** A sync of its wallet on its chain is running now. */
  running: boolean;
}

/** An address added (POST /api/wallets). */
export interface WalletAddressAdded {
  id: number;
  /** The account it's in: the one given, or one made for it. */
  accountId: number;
  /** As stored. */
  address: string;
  /**
   * Its wallet's sync on the chain started, in the background; false when that wasn't asked, or one
   * is running already.
   */
  started: boolean;
}

/** An address no longer followed (DELETE /api/wallets/:id). */
export interface WalletAddressRemoved {
  ok: true;
  /**
   * With ?deleteTransactions=true and no other address of the wallet left on the chain, the
   * transactions read from that chain go too, and this counts them; else 0.
   */
  removedTransactions: number;
  /** Other addresses of the wallet on the chain are left: sync it again, so it reads only theirs. */
  resyncNeeded: boolean;
}

// What the requests carry. The server checks each with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/**
 * Adding an address (POST /api/wallets): into the account given, or a new one named `accountName`
 * (left out: after the chain).
 */
export interface WalletAddressCreateBody {
  chain: string;
  address: string;
  label?: string | null;
  /** For an extended key on a chain that takes one: "p2pkh", "p2sh-p2wpkh", "p2wpkh" or "p2tr". */
  scriptType?: string | null;
  includeUnlisted?: boolean;
  accountId?: number;
  accountName?: string;
  /** False: no first sync now, as when adding one address on several chains. Left out: true. */
  sync?: boolean;
}

/** Changing an address (PUT /api/wallets/:id): the fields given change. */
export interface WalletAddressUpdateBody {
  label?: string | null;
  enabled?: boolean;
  includeUnlisted?: boolean;
  scriptType?: string | null;
}

/** Syncing a wallet on a chain (POST /api/wallets/sync); it answers SyncStarted. */
export interface WalletSyncBody {
  accountId: number;
  chain: string;
}
