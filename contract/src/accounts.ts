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
