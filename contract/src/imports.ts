/**
 * Importing a CSV file of transactions (/api/import): upload, preview with a mapping, import, undo,
 * and a file to share the format of. A statement of positions is checked in integrations.ts
 * (StatementCheck).
 */

import type { TxType } from "./common.js";

/** What a column of the file can be mapped to. */
export type ImportField =
  | "date"
  | "time"
  | "type"
  | "symbol"
  | "isin"
  | "name"
  | "assetType"
  | "quantity"
  | "price"
  | "total"
  | "currency"
  | "fee"
  | "amount"
  | "tax"
  | "notes"
  | "id";

/** The transaction types a row of a file can become; transfers are found afterwards, by matching. */
export type CsvType = Exclude<TxType, "transfer_in" | "transfer_out">;

/** How to read a file: which columns hold what, and how to read their values. */
export interface ImportMapping {
  /** Lines before the header row (some exports start with a title or account details). */
  skipRows: number;
  /** Null: found from the file. */
  delimiter: "," | ";" | "\t" | "|" | null;
  decimal: "auto" | "." | ",";
  dateOrder: "auto" | "YMD" | "DMY" | "MDY";
  /** The column of each field, from 0; null when it isn't in the file. */
  columns: Record<ImportField, number | null>;
  /**
   * Where a row's type comes from: a column (read with `typeValues`), one type for every row
   * (`fixedType`), or buy or sell by the quantity's sign (negative: sell).
   */
  typeMode: "column" | "fixed" | "sign";
  fixedType: CsvType;
  /** A value of the type column, and the type it means, or "skip" to leave those rows out. */
  typeValues: Record<string, CsvType | "skip">;
  /** How to read a symbol when a row doesn't say: "auto" goes by the account's kind. */
  assetKind: "auto" | "security" | "crypto" | "metal";
  /** For rows without a currency column. */
  defaultCurrency: string;
  /** Fees in the file are in the trade's currency, or always in EUR. */
  feeCurrency: "trade" | "EUR";
  /** Book buys, sells and dividends against the account's cash. */
  settleCash: boolean;
  /** Coins bought or sold without a price or total are valued at that day's close (an exchange's coin-for-coin trades). */
  marketTrades: boolean;
  /** An asset key of the file, and the existing asset you chose for it. */
  assetOverrides: Record<string, number>;
}

/** A file uploaded (POST /api/import/upload), kept on the server for a while to preview and import. */
export interface Upload {
  uploadId: string;
  fileName: string;
  /** How to read it; none for a statement of positions. */
  mapping?: ImportMapping;
  /** The saved mapping, template, known export or shared format it starts from; null for a guess. */
  preset?: string | null;
  /** Read with a format another user shared. */
  shared?: { provider: string; export: string };
  /** A known export (DEGIRO, Bitvavo …), converted to the Box3balans template; null for a file that isn't. */
  format?: { id: string; label: string; rows: number; tested: boolean } | null;
  /** Not transactions but a statement of positions on a day (a portfolio export). */
  statement?: {
    label: string;
    positions: number;
    currencies: string[];
    day?: string | null;
    source?: "degiro-portfolio" | "ing-portfolio";
  };
}

/** What a row of the file becomes. */
export type RowStatus = "new" | "duplicate" | "deleted" | "possible-duplicate" | "skipped" | "error";

/** A data line of the file, as it will be imported, or why it won't. */
export interface PlannedRow {
  /** Its line in the file, from 1. */
  line: number;
  status: RowStatus;
  message?: string;
  /** The transaction it's the same as. */
  duplicateOf?: number;
  date?: string;
  type?: CsvType;
  assetKey?: string;
  quantity?: string;
  price?: string;
  currency?: string;
  fee?: string;
  amount?: string;
  tax?: string;
  notes?: string;
}

/** What importing the file with a mapping would do (POST /api/import/preview). */
export interface Plan {
  headers: string[];
  /** The first rows, as they're read. */
  sample: string[][];
  /** What was found in the file, where the mapping says "auto". */
  detected: { delimiter: string; decimal: "." | ","; dateOrder: "YMD" | "DMY" | "MDY" };
  /** The values of the type column, and how often each occurs. */
  typeValues: { value: string; count: number }[];
  rows: PlannedRow[];
  /** Per asset of the file, what its rows will be booked on: an existing asset (id > 0) or a new one (id < 0). */
  assets: {
    key: string;
    label: string;
    rows: number;
    match: {
      id: number;
      symbol: string;
      name: string;
      assetClass: string;
      priceSource: string;
      priceRef: string | null;
    };
    overridden: boolean;
  }[];
  summary: Record<RowStatus, number>;
  warnings: string[];
  /** Checks that came out right, such as a statement's opening balance. */
  checks?: string[];
}

/** A file imported (POST /api/import/commit). */
export interface CommitResult {
  /** Null when nothing was imported. */
  importId: number | null;
  inserted: number;
  skipped: number;
  /** The assets it added. */
  newAssets: string[];
  warnings: string[];
  /** Transfers matched between accounts afterwards. */
  transfersMatched: number;
}

/** An earlier import (GET /api/imports), newest first. */
export interface PastImport {
  id: number;
  accountName: string;
  fileName: string;
  rows: number;
  inserted: number;
  /** Its transactions still there: some may have been deleted one by one since. */
  remaining: number;
  /** When (ISO 8601). */
  createdAt: string;
}

/** An import undone (DELETE /api/imports/:id): transfers it was part of become deposits or withdrawals again. */
export interface ImportUndone {
  ok: boolean;
  /** Its transactions deleted, and the other legs unlinked. */
  deleted: number;
  unlinked: number;
}

/** A value of the original that the shared file keeps as it is, unless you replace it. */
export interface KeptValue {
  kind: "header" | "type" | "currency" | "assetType" | "metal" | "word";
  value: string;
  /** How often it's in the shared file. */
  count: number;
  /** Made up instead: you chose so, or it looks like personal data (`flag`). */
  replaced: boolean;
  flag?: "name" | "iban" | "email" | "phone" | "bsn";
  /** A common word of statements, rather than one of this file's own. */
  common?: boolean;
}

/**
 * A CSV format to share (POST /api/import/contribution): the mapping with a made-up sample, for you
 * to check and share yourself. Nothing is sent anywhere and nothing is kept.
 */
export interface CsvContribution {
  /** The file to share, as JSON; only what the app shows of it is typed here. */
  file: { box3balans: "csv-format"; sample: string };
  fileName: string;
  kept: KeptValue[];
  /** Lines in the original, and in the sample. */
  lines: { file: number; sample: number };
}

/**
 * A year statement without a template, to share (POST /api/accounts/:id/year-statement/contribution):
 * its text with every number made up and uncommon words turned into x's.
 */
export interface PdfContribution {
  /** The file to share, as JSON; only what the app shows of it is typed here. */
  file: { box3balans: "pdf-statement"; pages: { page: number; text: string }[] };
  fileName: string;
  kept: KeptValue[];
}

/** A file to share, of either kind. */
export type Contribution = CsvContribution | PdfContribution;

// What the requests carry. The server checks each with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** A mapping as a request carries it: what's left out takes its default. */
export interface ImportMappingBody {
  skipRows?: number;
  delimiter?: ImportMapping["delimiter"];
  decimal?: ImportMapping["decimal"];
  dateOrder?: ImportMapping["dateOrder"];
  columns?: Partial<Record<ImportField, number | null>>;
  typeMode?: ImportMapping["typeMode"];
  fixedType?: CsvType;
  typeValues?: Record<string, CsvType | "skip">;
  assetKind?: ImportMapping["assetKind"];
  defaultCurrency?: string;
  feeCurrency?: ImportMapping["feeCurrency"];
  settleCash?: boolean;
  marketTrades?: boolean;
  assetOverrides?: Record<string, number>;
}

/** Uploading a file (POST /api/import/upload): its text, at most 15 MB. */
export interface UploadBody {
  fileName: string;
  content: string;
  /** Read it as it is, even when it's a known export. */
  raw?: boolean;
  /** The text of a PDF statement, read in the browser, its pages apart by form feeds. */
  pdf?: boolean;
}

/** Previewing an uploaded file for an account with a mapping (POST /api/import/preview). */
export interface PlanBody {
  uploadId: string;
  accountId: number;
  mapping: ImportMappingBody;
}

/** Importing it (POST /api/import/commit): `include` the lines of possible duplicates to import anyway. */
export interface CommitBody extends PlanBody {
  include?: number[];
}

/** Making a CSV format to share (POST /api/import/contribution); `replace` values to make up too, as "kind:value". */
export interface ContributionBody extends PlanBody {
  provider: string;
  export?: string;
  replace?: string[];
}

/** Saving a mapping for files with these headers (POST /api/import/presets), by name. */
export interface PresetBody {
  name: string;
  headers: string[];
  mapping: ImportMappingBody;
}
