/** Accounts, and the values per year of those kept that way (/api/accounts). */

import type { AccountKind, AccountOwner, YearField } from "./common.js";

/**
 * An account, as the list has it (GET /api/accounts), and as adding or changing one sends it back
 * (POST /api/accounts, PUT /api/accounts/:id).
 */
export interface Account {
  id: number;
  name: string;
  kind: AccountKind;
  provider: string | null;
  notes: string | null;
  archived: boolean;
  /** Kept with transactions, or as values per year. */
  tracking: "transactions" | "yearly";
  owner: AccountOwner;
  /** With owner "child": which child (a Person's id). */
  ownerChildId: number | null;
  /** With owner "joint": your share in percent; the rest is your partner's. */
  jointSelfPct: string;
  /** Held abroad: the tax return asks for these separately. */
  foreign: boolean;
  /** How many transactions it has. */
  txCount: number;
  /** How many precious-metal items it holds. */
  itemCount: number;
  /** For an account kept as values per year: the last year with a value on 1 January, and that value. */
  latestYear: number | null;
  latestValueEur: string | null;
}

/**
 * One year of an account kept as values per year (GET and PUT /api/accounts/:id/years): the value on
 * 1 January of `year` (the peildatum) and what happened during the year. A debt has what was owed,
 * and the interest paid as its income.
 */
export interface AccountYear {
  accountId: number;
  year: number;
  valueEur: string | null;
  inEur: string;
  outEur: string;
  incomeEur: string;
  costsEur: string;
  details: {
    /** A let home: rented out with rent protection, at this yearly rent (the leegwaarderatio applies). */
    rented?: boolean;
    rentEur?: string;
    /** Let to a related party at a rent well below the usual: counts at 100%. */
    relatedBelowMarket?: boolean;
    /** Tax withheld abroad on the year's income, and the country (ISO 3166 alpha-2) that withheld it. */
    taxWithheldEur?: string;
    taxCountry?: string;
    /** Where the values came from, e.g. a bank export's file name. */
    source?: string;
  };
}

/** A year of an account in a bank export, as read (in BankImport). */
export interface BankYear {
  year: number;
  /** The balance on 1 January; null when the file doesn't show it. */
  valueEur: string | null;
  /** The file starts in this year, so its first balance is taken as the 1 January balance. */
  valueEstimated: boolean;
  interestEur: string;
  inEur: string;
  outEur: string;
  /** The file covers the whole year, so its totals are the year's totals. */
  fullYear: boolean;
  lines: number;
}

/**
 * A bank export read into values per year, for the user to check before saving (POST
 * /api/accounts/:id/bank-import).
 */
export interface BankImport {
  format: "camt053" | "mt940" | "abn-tab" | "csv";
  accounts: {
    account: string;
    /** Revolut and Wise name it; amounts are converted to euros unless `inEuros` is false. */
    currency: string | null;
    inEuros: boolean;
    from: string;
    to: string;
    lines: number;
    years: BankYear[];
  }[];
  /** No balances in the file: the balance after its last line is needed to work out the others. */
  needsClosingBalance: boolean;
  warnings: string[];
}

/**
 * The values found in a year statement (a PDF read in the browser), for the user to pick from (POST
 * /api/accounts/:id/year-statement). Nothing is kept.
 */
export interface YearStatement {
  /** The kind of statement recognised, e.g. "Brand New Day, financieel jaaroverzicht". */
  template: string | null;
  /** The year the statement is about. */
  year: number | null;
  found: {
    year: number;
    field: YearField;
    /** In euros, as "1234.56". */
    amount: string;
    page: number;
    /** The line it came from. */
    line: string;
    /** From a template: ticked to begin with. */
    sure: boolean;
    /** The account it belongs to, for a statement of several: its header line. */
    group?: string;
  }[];
}

// What the requests carry. The server checks each with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** Adding an account (POST /api/accounts). */
export interface AccountCreateBody {
  name: string;
  kind: AccountKind;
  provider?: string | null;
  notes?: string | null;
  archived?: boolean;
  /** Left out when adding: with transactions. The kinds kept as values per year always are. */
  tracking?: Account["tracking"];
  /** Left out when adding: yours. */
  owner?: AccountOwner;
  /** With owner "child": which child in the household. */
  ownerChildId?: number | null;
  /** With owner "joint": your share in percent, 0 to 100. Left out when adding: 50. */
  jointSelfPct?: number;
  foreign?: boolean;
}

/**
 * Changing an account (PUT /api/accounts/:id): the fields given change, the others stay as they are.
 * One with transactions or items can't switch to values per year.
 */
export type AccountUpdateBody = Partial<AccountCreateBody>;

/** The values per year of an account kept that way (PUT /api/accounts/:id/years): they replace all it had. */
export interface AccountYearsBody {
  /** At most 200, each year once. */
  rows: AccountYearRow[];
}

/**
 * One year in AccountYearsBody. An amount is a number, or a string with a decimal point or comma
 * ("1234.56", "1234,56"); one that may be left out is 0 then.
 */
export interface AccountYearRow {
  year: number;
  /** The value on 1 January; null when it isn't known. */
  valueEur: string | number | null;
  inEur?: string | number;
  outEur?: string | number;
  incomeEur?: string | number;
  costsEur?: string | number;
  details?: {
    rented?: boolean;
    rentEur?: string | number;
    relatedBelowMarket?: boolean;
    /** Only on interest received, at most the income, and with taxCountry. */
    taxWithheldEur?: string | number;
    taxCountry?: string;
    source?: string;
  };
}

/** A bank export to read (POST /api/accounts/:id/bank-import). Nothing is saved. */
export interface BankImportBody {
  fileName?: string;
  /** The file's text: CAMT.053, MT940, ABN AMRO's TAB format, or CSV. */
  content: string;
  /** The balance after the file's last line, when the file has no balances (needsClosingBalance). */
  closingBalance?: string;
}

/** The text of a year statement, read from its PDF in the browser (POST /api/accounts/:id/year-statement). */
export interface YearStatementBody {
  /** 1 to 100 pages. */
  pages: { page: number; text: string }[];
}

/**
 * Sharing the format of a year statement there's no template for (POST
 * /api/accounts/:id/year-statement/contribution, ADR 0012): the server makes a file with its layout and
 * made-up values, for the user to check and attach to an issue themselves. Nothing is saved.
 */
export interface YearStatementContributionBody {
  /** The statement's text, as for reading it (YearStatementBody). */
  pages: YearStatementBody["pages"];
  /** The values the user ticked, 1 to 50: where each one is, and what it is. */
  picked: { page: number; line: string; field: YearField; year: number }[];
  provider: string;
  /** Where in the provider's app or website the statement is. */
  document?: string;
  /** Kept values the user wants made up as well, as "kind:value". */
  replace?: string[];
}
