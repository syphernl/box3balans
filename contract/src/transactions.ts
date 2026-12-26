/** Transactions: what happens on an account, one by one (/api/transactions). */

import type { AssetClass, TxType } from "./common.js";

/**
 * A transaction as stored: what adding or changing one sends back (POST /api/transactions, PUT
 * /api/transactions/:id), and recording a transfer for each of its legs, the one out first (POST
 * /api/transactions/transfer). The list adds the names of its asset and account (Transaction).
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
  /** Its id where it came from (a provider, a blockchain or a file), so a later sync or import doesn't add it again. */
  externalId: string | null;
  /** Entered here ("manual"), imported from a file ("csv"), from a connection ("api") or from a wallet ("chain"). */
  source: "manual" | "csv" | "api" | "chain";
  notes: string | null;
}

/** A transaction as the list has it: with the names of its asset and account. */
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
