/** Transactions: what happens on an account, one by one (/api/transactions). */

import type { AssetClass, TxType } from "./common.js";

/**
 * A transaction as stored: what adding or changing one sends back (POST /api/transactions, PUT
 * /api/transactions/:id), and recording a transfer for each of its legs, the one out first (POST
 * /api/transactions/transfer). The list adds its asset's name, symbol and class, and its account's name
 * (Transaction).
 */
export interface StoredTransaction {
  id: number;
  accountId: number;
  assetId: number;
  type: TxType;
  /** When it took place (ISO 8601). */
  occurredAt: string;
  /** For a split, the ratio: new shares per old share. */
  quantity: string;
  /** Per unit, in `currency`. */
  price: string;
  currency: string;
  /** EUR per unit of `currency`. */
  fxRate: string;
  feeEur: string;
  /** A dividend's gross amount, in `currency`. */
  amount: string;
  /** The tax withheld on a dividend, in `currency`. */
  taxWithheld: string;
  /** The same for both legs of a transfer. */
  transferGroup: string | null;
  /** For a buy, sell or dividend: the cash its cash side is booked against, on the same account, in `currency`. */
  settleAssetId: number | null;
  /**
   * What it's known by where it came from, so a later sync or import doesn't add it again: a provider's
   * or blockchain's id; for a file, its id column, or else a hash of the line.
   */
  externalId: string | null;
  /** Entered here ("manual"), imported from a file ("csv"), from a connection ("api") or from a wallet ("chain"). */
  source: "manual" | "csv" | "api" | "chain";
  notes: string | null;
}

/** A transaction as the list has it: with its asset's name, symbol and class, and its account's name. */
export interface Transaction extends StoredTransaction {
  assetName: string;
  assetSymbol: string;
  assetClass: AssetClass;
  accountName: string;
}

/** A page of the transactions (GET /api/transactions), the latest first. */
export interface TransactionList {
  /** How many match the filters, on all pages together. */
  total: number;
  items: Transaction[];
}

/** What unlinking a transfer sends back (POST /api/transactions/:id/unlink). */
export interface TransferUnlinked {
  ok: true;
  /** How many legs became a withdrawal or deposit again. */
  unlinked: number;
}

/** What deleting a transaction sends back (DELETE /api/transactions/:id). */
export interface TransactionDeleted {
  ok: true;
  /** How many were deleted: a leg of a transfer goes together with the other leg. */
  deleted: number;
}

// What the requests carry. The server checks each with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts). Amounts and quantities are not negative, as a string or a
// number; a decimal comma works too.

/** Adding a transaction (POST /api/transactions). */
export interface TransactionCreateBody {
  accountId: number;
  assetId: number;
  /** Not a transfer: that has a route of its own (TransferCreateBody). */
  type: TxType;
  /** When it took place (ISO 8601), at most a day ahead. */
  occurredAt: string;
  /** More than 0, except for a dividend; for a split, new shares per old share. Left out when adding: 0. */
  quantity?: string | number;
  /** Per unit, in `currency`. Left out when adding: 0. */
  price?: string | number;
  /** Left out when adding: EUR. */
  currency?: string;
  /**
   * EUR per unit of `currency`. Left out when adding: an ECB rate for that day (in UTC), or one from up to
   * 4 days before (weekends, holidays); 1 for EUR.
   */
  fxRate?: string | number;
  /** Left out when adding: 0. */
  feeEur?: string | number;
  /** A dividend's gross amount in `currency`, more than 0. Left out when adding: 0. */
  amount?: string | number;
  /** The tax withheld on a dividend, in `currency`. Left out when adding: 0. */
  taxWithheld?: string | number;
  /** At most 2000 characters. */
  notes?: string | null;
  /** For a buy, sell or dividend: book its cash side against the account's cash in `currency` too. */
  settleCash?: boolean;
}

/**
 * Changing a transaction (PUT /api/transactions/:id): the fields given change, the others stay as they
 * are. Without fxRate, the rate is looked up again when the currency or date changes; without
 * settleCash, it stays settled in cash or not. A leg of a transfer takes a TransferLegUpdateBody.
 */
export type TransactionUpdateBody = Partial<TransactionCreateBody>;

/** Recording a transfer between two accounts (POST /api/transactions/transfer): a leg out and a leg in. */
export interface TransferCreateBody {
  fromAccountId: number;
  /** Another account than fromAccountId. */
  toAccountId: number;
  assetId: number;
  /** When it took place (ISO 8601). */
  occurredAt: string;
  /** What was sent, more than 0. */
  quantity: string | number;
  /**
   * What arrived, when a network fee paid in the asset made it less than quantity (not checked). Left
   * out: quantity.
   */
  receivedQuantity?: string | number;
  /** On the leg out. Left out: 0. */
  feeEur?: string | number;
  /** At most 2000 characters; both legs get them. */
  notes?: string | null;
}

/**
 * Changing a leg of a transfer (PUT /api/transactions/:id): only these fields; the others stay as they
 * are. A new date moves both legs.
 */
export interface TransferLegUpdateBody {
  /** ISO 8601. */
  occurredAt?: string;
  /** More than 0. */
  quantity?: string | number;
  feeEur?: string | number;
  /** At most 2000 characters. */
  notes?: string | null;
}
