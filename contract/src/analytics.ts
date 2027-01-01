/**
 * Analysis: the portfolio's history, results per year, costs and income, and the settings they're
 * worked out with (/api/settings, /api/portfolio/history, /api/performance, /api/costs, /api/income).
 */

import type { AssetClass, Lang } from "./common.js";

/** How the cost of what you sell is worked out: the average cost of what you hold, or first in, first out. */
export type CostMethod = "average" | "fifo";

/** The app's settings (GET /api/settings), and as changing them sends them back (PUT /api/settings). */
export interface AppSettings {
  costMethod: CostMethod;
  /** The app's language; the server's messages use it too. */
  language: Lang;
}

/** A day of the portfolio's history, in euros: numbers, for charts. */
export interface HistoryPoint {
  day: string;
  totalEur: number;
  byClass: Record<AssetClass, number>;
  /** What everything held except cash cost: what you put in, less what you took out at cost. */
  investedEur: number;
  /** Value less invested, for everything held except cash. */
  unrealizedEur: number;
}

/** The portfolio's history (GET /api/portfolio/history), thinned out for a long range. */
export interface HistoryResponse {
  points: HistoryPoint[];
  /** Assets valued at cost for more than five days, for want of a price; `until`: the last such day. */
  estimated: { symbol: string; until: string }[];
}

/** A year's investment result. */
export interface YearResult {
  year: number;
  realizedEur: string;
  dividendsEur: string;
  rewardsEur: string;
  interestEur: string;
  incomeEur: string;
  /** The change in open (unrealized) gains over the year. */
  unrealizedChangeEur: string;
  /** Realized, plus income, plus the change in unrealized; deposits don't count. */
  resultEur: string;
  /** Already in the figures above; for information. */
  feesEur: string;
  taxWithheldEur: string;
  /** On 31 December of the year before; null in the first year. */
  netWorthStartEur: string | null;
  netWorthEndEur: string;
}

/** A sale, or units of an asset spent as a network fee ("fee": a loss of what they cost). */
export interface RealizedRow {
  kind: "sale" | "fee";
  txId: number;
  date: string;
  assetId: number;
  symbol: string;
  name: string;
  accountName: string;
  quantity: string;
  proceedsEur: string;
  costEur: string;
  gainEur: string;
  /** A physical metal item sold, rather than a transaction: txId is then the item's id, made negative. */
  physical: boolean;
}

/** Results per year and per asset (GET /api/performance). */
export interface Performance {
  costMethod: CostMethod;
  years: YearResult[];
  allTime: { realizedEur: string; incomeEur: string; unrealizedEur: string; resultEur: string; feesEur: string };
  /**
   * As the holdings have them (closed ones with a result too; physical and vaulted metal apart), but
   * cash, by their result: realized, unrealized and income.
   */
  byAsset: {
    key: string;
    assetId: number;
    name: string;
    symbol: string;
    assetClass: AssetClass;
    valueEur: string;
    costEur: string;
    unrealizedEur: string;
    realizedEur: string;
    incomeEur: string;
    feesEur: string;
    totalEur: string;
    /** As for a holding (Holding.localCurrency): the unrealized gain split into price and currency. */
    localCurrency: string | null;
    priceEffectEur: string | null;
    fxEffectEur: string | null;
  }[];
  realized: RealizedRow[];
}

/** What a cost is: trading fees, network fees, vault storage, account fees, dividend tax withheld, fund running costs, dealer premiums on metal. */
export type CostCategory = "trading" | "network" | "storage" | "account" | "withholding" | "funds" | "premiums";

/** A year's costs per category, in euros. */
export interface CostYear extends Record<CostCategory, number> {
  year: number;
  total: number;
  /** The portfolio's average value that year. */
  avgValueEur: number;
  /** Costs as a share of that, in percent; null without a value. */
  pctOfValue: number | null;
}

/** A year's costs of one category, per account and asset (null where it isn't of one). */
export interface CostLine {
  year: number;
  category: CostCategory;
  accountName: string | null;
  symbol: string | null;
  eur: number;
}

/** What investing cost, per year (GET /api/costs). */
export interface Costs {
  years: CostYear[];
  lines: CostLine[];
  /** Funds held at some time, without running costs (TER): theirs are missing from the totals. */
  fundsWithoutTer: { assetId: number; symbol: string; name: string }[];
}

/** A dividend, reward or interest payment, in euros. */
export interface IncomeEvent {
  txId: number;
  date: string;
  kind: "dividend" | "reward" | "interest";
  assetId: number;
  symbol: string;
  name: string;
  accountName: string;
  grossEur: string;
  /** Withheld at source. */
  taxEur: string;
  netEur: string;
}

/**
 * Income (GET /api/income): each payment, and the totals per year, month and asset: net of the tax
 * withheld, which the payments, years and assets give too.
 */
export interface IncomeResponse {
  events: IncomeEvent[];
  /** Latest year first. */
  byYear: {
    year: number;
    dividendsEur: string;
    rewardsEur: string;
    interestEur: string;
    totalEur: string;
    taxWithheldEur: string;
  }[];
  /** Oldest month first ("2025-03"). */
  byMonth: { month: string; dividendsEur: string; rewardsEur: string; interestEur: string }[];
  /** Highest net first. */
  byAsset: {
    assetId: number;
    symbol: string;
    name: string;
    count: number;
    grossEur: string;
    taxEur: string;
    netEur: string;
  }[];
}

/** Price history loaded again (POST /api/prices/backfill). */
export interface BackfillResult {
  /** When it ran (ISO 8601). */
  at: string;
  /**
   * The assets ever held with a price feed that's on, but the euro: a coin priced by hand too, as its
   * history may still be found.
   */
  checked: number;
  /** Those it loaded closes for; the rest are in `failed`. */
  fetched: number;
  failed: { symbol: string; error: string }[];
}

// What the requests carry. The server checks it with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** Changing the settings (PUT /api/settings): the ones given change. */
export interface AppSettingsBody {
  costMethod?: CostMethod;
  language?: Lang;
}
