/**
 * Box 3: the yearly tax on savings and investments, by its peildatum (1 January), its settings, and
 * what each year needs (/api/box3).
 */

import type { AccountKind, AccountOwner, AssetClass, Box3Category } from "./common.js";

/** A year's box 3 figures; amounts per person, doubled for fiscal partners where they apply to both. */
export interface Box3Rates {
  /** The deemed returns, in percent: on bank balances, other assets, and debts. */
  bankPct: string;
  otherPct: string;
  debtPct: string;
  /** Heffingsvrij vermogen. */
  allowanceEur: string;
  /** The first part of the debts that doesn't count. */
  debtThresholdEur: string;
  taxRatePct: string;
  /** Green investments: exempt up to this, with a tax credit (heffingskorting) on the exempt part. */
  greenExemptEur: string;
  greenCreditPct: string;
  /** Final for the year, rather than provisional. */
  final: boolean;
}

/** What counts where in box 3, your own rates, and what the app doesn't track, per year. */
export interface Box3Config {
  mapping: {
    /**
     * Cash by the kind of account it's on; by default at a bank or broker a bank balance, on an
     * exchange not.
     */
    cashByAccountKind: Record<AccountKind, Box3Category>;
    /** The other asset classes. */
    classCategory: Record<Exclude<AssetClass, "cash">, Box3Category>;
    /** A whole account, by its id: a green fund account (exempt), a pension account (excluded). */
    accountOverrides: Record<string, Box3Category>;
    /** From a year on, another category for the whole account, by its id. */
    accountChanges: Record<string, { fromYear: number; category: Box3Category }>;
  };
  /** Changed or added rates, by year. */
  rates: Record<string, Box3Rates>;
  /** By year. */
  years: Record<
    string,
    {
      partner: boolean;
      /** What the app doesn't track: debts, other assets, bank balances. */
      debtsEur: string;
      extraOtherEur: string;
      extraBankEur: string;
      /** For the actual return: interest paid on debts, and the return on assets the app doesn't track. */
      debtInterestEur: string;
      extraReturnEur: string;
      /** Fiscal partners divide the grondslag freely: your part, in percent. */
      allocationSelfPct: string;
    }
  >;
}

/** Box 3's years and settings (GET /api/box3). */
export interface Box3Overview {
  /**
   * The tax years with something to report, newest first: from the year after the first transaction
   * or metal purchase, or from the first value per year (a value on its 1 January).
   */
  years: number[];
  config: Box3Config;
  /** The built-in rates, by year. */
  defaultRates: Record<string, Box3Rates>;
  /** When the built-in rules were last checked, and the source of each year's figures. */
  rules: { checkedAt: string; sources: Record<string, string> };
  accounts: { id: number; name: string; kind: AccountKind; archived: boolean }[];
}

/**
 * Why an account counts other than all for you: a partner who isn't a fiscal partner, the share of a
 * joint account that's a partner's who isn't your fiscal partner, a child of age, a child's half that counts for the other parent, a child
 * no longer in the household (then yours).
 */
export type AttributionNote =
  "partner-not-fiscal" | "joint-partner-share" | "child-adult" | "child-other-parent" | "child-missing";

/** A holding on the peildatum, or an account's value for the year. */
export interface Box3Row {
  accountId: number;
  accountName: string;
  accountKind: string;
  /** From the account's transactions, or a value entered for the year. */
  source: "transactions" | "yearly";
  assetId: number;
  symbol: string;
  name: string;
  /** An account kept as values per year has no asset: the class of its kind, or "debt". */
  assetClass: AssetClass | "debt";
  physical: boolean;
  quantity: string;
  unit: string;
  priceEur: string | null;
  /** The day of the close it's valued at. */
  priceDay: string | null;
  /** The whole value; `countedEur` the part that counts for you and your fiscal partner. */
  valueEur: string;
  countedEur: string;
  category: Box3Category | "debt";
  missingPrice: boolean;
  owner: AccountOwner;
  ownerChildId: number | null;
  countedPct: string;
  note?: AttributionNote;
}

/** What counts for one of you, before the allowance. */
export interface Box3PersonTotals {
  bank: string;
  other: string;
  green: string;
  debts: string;
}

/** One person's part of the grondslag, and the benefit and tax that follow from it. */
export interface Box3PersonTax {
  taxableBaseEur: string;
  benefitEur: string;
  /** After that person's share of the green credit, not below 0. */
  taxEur: string;
}

/** What an amount of the actual return is, for one kind of asset over the year. */
export interface ReturnPart {
  /** On 1 January. */
  startEur: number;
  /** On 31 December, or today in the running year. */
  endEur: number;
  /** What came in: purchases, deposits, transfers in. */
  inEur: number;
  /** What went out: sales, withdrawals, transfers out, units spent on fees. */
  outEur: number;
  /** End, less start and in, plus out: realized and unrealized. */
  valueChangeEur: number;
  /** Interest, dividends (gross) and staking rewards. */
  directEur: number;
  /** Value change plus direct. */
  returnEur: number;
}

/** A year's actual return, for the tegenbewijsregeling; amounts as numbers, the household's share. */
export interface ActualReturn {
  year: number;
  /** False in the running year: so far, with today's values as the end. */
  complete: boolean;
  endDay: string;
  /** As the Opgaaf werkelijk rendement groups them. */
  parts: Record<"bank" | "investments" | "crypto" | "metals" | "cash" | "other", ReturnPart>;
  /** Inside the totals: costs, which may not be deducted, and tax withheld, which counts gross. */
  costsEur: number;
  taxWithheldEur: number;
  /** What green investments (exempt) and accounts outside box 3 returned, left out. */
  leftOut: { category: "exempt" | "excluded"; returnEur: number }[];
  /** On assets the app doesn't track, entered for the year. */
  extraReturnEur: number;
  /** Interest paid on debts: entered for the year, plus debt accounts. */
  debtInterestEur: number;
  /** The actual return; may be negative. */
  totalEur: number;
  /** Accounts kept as values per year that miss a value the return needs. */
  warnings: string[];
  /** Against the deemed-return tax; null without the year's calculation. */
  comparison: {
    deemedBenefitEur: number;
    deemedTaxEur: number;
    /** The actual return, or 0 when negative. */
    actualTaxableEur: number;
    actualTaxEur: number;
    /** The green-investment credit, taken off both taxes. */
    greenCreditEur: number;
    lowerTaxEur: number;
    savingEur: number;
    /** A finished year whose actual-return tax is lower. */
    worthFiling: boolean;
  } | null;
}

/** A year's box 3 (GET /api/box3/:year), with its actual return. */
export interface Box3Year {
  year: number;
  /** 1 January of the tax year. */
  peildatum: string;
  /** The day before it, whose closes value the holdings. */
  valuedAt: string;
  partner: boolean;
  /** Null for a year without rates. */
  rates: (Box3Rates & { source: "default" | "custom" }) | null;
  totals: Record<Box3Category, string>;
  /** "other" by kind of asset, as the tax return asks for it. */
  otherBreakdown: { investments: string; crypto: string; metals: string; cash: string; other: string };
  /** Entered for the year: what the app doesn't track. */
  extra: { bankEur: string; otherEur: string; debtsEur: string };
  /** Entered for the year, plus debt accounts. */
  debtsEur: string;
  perPerson: { self: Box3PersonTotals; partner: Box3PersonTotals | null };
  /** How fiscal partners divide the grondslag; null without a fiscal partner or a calculation. */
  allocation: { selfPct: string; self: Box3PersonTax; partner: Box3PersonTax } | null;
  /** The official steps, rounded as the Belastingdienst's examples are; null without rates. */
  calculation: {
    bankEur: string;
    otherEur: string;
    debtsEur: string;
    /** The part of the debts above the threshold. */
    deductibleDebtsEur: string;
    deemedReturnEur: string;
    /** Rendementsgrondslag: assets less deductible debts. */
    baseEur: string;
    allowanceEur: string;
    /** Grondslag sparen en beleggen. */
    taxableBaseEur: string;
    /** Aandeel in de rendementsgrondslag, in percent. */
    sharePct: string;
    /** Voordeel uit sparen en beleggen. */
    benefitEur: string;
    taxEur: string;
    /** Green investments: in all, the exempt part, the part above the limit, and the credit. */
    greenEur: string;
    greenExemptEur: string;
    greenAboveLimitEur: string;
    greenCreditEur: string;
    /** The tax after the green credit, not below 0. */
    netTaxEur: string;
  } | null;
  rows: Box3Row[];
  warnings: string[];
  actualReturn: ActualReturn;
}

/** Where a year's box 3 amounts come from (GET /api/box3/:year/dossier). */
export interface Dossier {
  year: number;
  /** When it was made (ISO 8601), and by which version of the app. */
  generatedAt: string;
  version: string;
  accounts: {
    id: number;
    sync: { provider: string; lastSyncAt: string | null } | null;
    wallets: { chain: string; address: string }[];
    imports: { fileName: string; at: string; inserted: number }[];
    /** Transactions up to the peildatum, by how they got in. */
    entries: { api: number; chain: number; csv: number; manual: number };
    /** An account kept as values per year: where this year's value came from. */
    yearly: { source: string | null; updatedAt: string } | null;
  }[];
  /** Per holding's close: where it came from ("bitvavo:BTC-EUR"), and else the asset's price feed. */
  prices: { assetId: number; day: string; source: string | null; feed: string | null }[];
}

/** One thing a year's peildatum needs, for an account or for all. */
export interface ChecklistItem {
  key: string;
  /** Done; to do now; to do after 31 December; worth a look. */
  status: "ok" | "todo" | "later" | "info";
  account: string | null;
  text: string;
  link?: { to: string; label: string };
}

/** What a year's peildatum still needs (GET /api/box3/:year/checklist); also next year's, in December. */
export interface PeildatumChecklist {
  year: number;
  /** 31 December before it: holdings at its end count on the peildatum. */
  day: string;
  passed: boolean;
  /** How many items are still to do. */
  open: number;
  items: ChecklistItem[];
}

/**
 * The leegwaarderatio (GET /api/box3/leegwaarderatio): a let home counts at a share of its WOZ value.
 * Per table the first year it applies to; bands from low to high rent (as a percent of the WOZ
 * value), a rent above the last counting at 100%.
 */
export type LeegwaardeTables = { fromYear: number; bands: { upToRentPct: number; valuePct: number }[] }[];

/** The sections of box 3 in the income tax return, in its order. */
export type ReturnSection =
  "bank" | "investments" | "crypto" | "property" | "receivables" | "other" | "green" | "debts";

/** One account in a section of the return. */
export interface ReturnLine {
  accountId: number;
  name: string;
  kind: string;
  owner: AccountOwner;
  ownerChildId: number | null;
  foreign: boolean;
  /** On 1 January, whole euros as the return asks: assets rounded down, debts up. */
  valueEur: number;
  /** The part that counts in your (and your fiscal partner's) return. */
  countedEur: number;
  countedPct: string;
  note?: AttributionNote;
  /** What it holds, for accounts with transactions (coins, funds). */
  details: { name: string; symbol: string; valueEur: number }[];
  /** During the year: interest or rent received; for a debt, the interest paid. */
  incomeEur?: number;
  /** Dividends during the year (gross) and the tax withheld on them. */
  dividendEur?: number;
  dividendTaxEur?: number;
  /** Kept as values per year: tax withheld abroad on its interest, and the country that withheld it. */
  interestTaxEur?: number;
  interestTaxCountry?: string;
}

/** Tax withheld in one country, with the gross amount it was withheld on. */
export interface TaxByCountry {
  country: string;
  grossEur: number;
  taxEur: number;
}

/**
 * A year's box 3 as the income tax return asks for it (GET /api/box3/:year/return), section by
 * section, per account and owner, in whole euros; next to it the tax withheld.
 */
export interface TaxReturn {
  year: number;
  peildatum: string;
  partner: boolean;
  sections: { key: ReturnSection; lines: ReturnLine[]; totalEur: number }[];
  /** Entered on the Box 3 page for the year, not in an account. */
  extra: { bankEur: number; otherEur: number; debtsEur: number };
  /** Dividend tax withheld during the year: Dutch (offset in full) and foreign, per country. */
  dividendTax: { dutchEur: number; dutchGrossEur: number; foreign: TaxByCountry[] };
  /** Tax withheld abroad on interest (accounts kept as values per year), per country. */
  interestTax: TaxByCountry[];
  /** From 2025 the actual return goes in the return itself; before, on a separate form. */
  actualReturnIn: "return" | "form";
  warnings: string[];
}

/** The assumptions of the planned actual-return system (proposed from 2029); not law yet. */
export interface FutureParams {
  /** On taxable income up to `topRateFromEur` per taxpayer, and on the part above it. */
  ratePct: number;
  topRatePct: number;
  topRateFromEur: number;
  /** Heffingsvrij resultaat, per taxpayer. */
  allowanceEur: number;
  /** Smaller losses don't carry over. */
  lossThresholdEur: number;
  /** Whether a loss can be set off against the year before. */
  carryBackYears: 0 | 1;
  /** Vastgoedbijtelling: a home not let all year counts at least this share of its WOZ value. */
  propertyPct: number;
}

/** One year under the planned system. */
export interface FutureRow {
  year: number;
  /** False for the running year: so far. */
  complete: boolean;
  /** The actual return less costs. */
  resultEur: number;
  allowanceEur: number;
  /** Earlier losses set off this year. */
  lossUsedEur: number;
  /** This year's taxable income reduced by next year's loss. */
  carriedBackEur: number;
  taxableEur: number;
  taxEur: number;
  /** Losses still to carry forward after this year. */
  lossBalanceEur: number;
  /** Homes' gain since their first value, taxed when they're sold. */
  propertyGainPendingEur: number;
  /** Gain on financial instruments sold this year, inside resultEur; null when none were held. */
  capitalGainEur: number | null;
  /** Under the current system; null for a year without its calculation. */
  deemedTaxEur: number | null;
  /** New less current; negative when the new system is cheaper. */
  differenceEur: number | null;
}

/**
 * The planned system applied to your past years (GET /api/box3/future), newest first. The query
 * string picks a preset and overrides its assumptions one by one.
 */
export interface FutureResponse {
  /** The assumptions used. */
  params: FutureParams;
  rows: FutureRow[];
  warnings: string[];
}

// What the requests carry. The server checks it with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/**
 * The box 3 settings (PUT /api/box3/config), replaced as a whole; it answers them as kept. An amount
 * takes a number as well as a string, a decimal comma too. Left out: the account changes (none),
 * the green figures of a year's rates (0), and a year's debt interest and extra return (0) and your
 * part (50).
 */
export interface Box3ConfigBody {
  mapping: {
    /** Every kind of account, and every asset class but cash. */
    cashByAccountKind: Record<AccountKind, Box3Category>;
    classCategory: Record<Exclude<AssetClass, "cash">, Box3Category>;
    accountOverrides: Record<string, Box3Category>;
    accountChanges?: Record<string, { fromYear: number; category: Box3Category }>;
  };
  rates: Record<
    string,
    {
      bankPct: string | number;
      otherPct: string | number;
      debtPct: string | number;
      allowanceEur: string | number;
      debtThresholdEur: string | number;
      taxRatePct: string | number;
      greenExemptEur?: string | number;
      greenCreditPct?: string | number;
      final: boolean;
    }
  >;
  years: Record<
    string,
    {
      partner: boolean;
      debtsEur: string | number;
      extraOtherEur: string | number;
      extraBankEur: string | number;
      debtInterestEur?: string | number;
      extraReturnEur?: string | number;
      allocationSelfPct?: string | number;
    }
  >;
}
