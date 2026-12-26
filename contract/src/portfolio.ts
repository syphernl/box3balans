/** The portfolio: what you hold now and what it's worth (/api/portfolio), and the price refresh (/api/prices). */

import type { AccountKind, AssetClass } from "./common.js";

/**
 * What you hold of one asset, over all accounts; physical metal is a holding of its own per metal,
 * counted in grams fine. A holding you sold entirely stays while it has a gain, loss or income.
 */
export interface Holding {
  /** Unique within the list: one asset can be a holding twice (vaulted and physical metal). */
  key: string;
  assetId: number;
  /** As shown; physical and vaulted metal say which they are. */
  name: string;
  symbol: string;
  assetClass: AssetClass;
  unit: string;
  /** Physical metal you keep yourself (from the metals page), not metal from transactions. */
  physical: boolean;
  quantity: string;
  /** Null when sold entirely, and for cash. */
  avgCostEur: string | null;
  /** What the open quantity cost; 0 when sold entirely. */
  costEur: string;
  /** Null without a price. */
  priceEur: string | null;
  valueEur: string;
  /** 0 without a price, when sold entirely, and for cash. */
  unrealizedEur: string;
  unrealizedPct: string | null;
  realizedEur: string;
  incomeEur: string;
  feesEur: string;
  /**
   * For a holding you hold, bought in one foreign currency and priced in it: that currency, and the
   * unrealized gain split into the part from the price moving (at the exchange rate you paid) and the
   * part from the currency moving. Null otherwise, and for cash and physical metal.
   */
  localCurrency: string | null;
  priceEffectEur: string | null;
  fxEffectEur: string | null;
  /** The latest price's change in percent (LatestPrice.changePct24h). */
  changePct24h: string | null;
  /** What that change made of its value, in EUR. */
  dayChangeEur: string;
  /** Its share of the portfolio's value, in percent. */
  weightPct: string;
  /** When its price was fetched (ISO 8601); null without a price. */
  priceFetchedAt: string | null;
  /** Its price is older than the refresh allows, or it has none while you hold it. */
  priceStale: boolean;
  /** Per account that holds it. */
  accounts: { accountId: number; accountName: string; quantity: string; valueEur: string; costEur: string }[];
}

/** The portfolio's totals. Assets you hid are left out, here and in the holdings; physical metal counts anyway. */
export interface Summary {
  totalEur: string;
  /** What the open positions cost, cash left out. */
  costEur: string;
  unrealizedEur: string;
  realizedEur: string;
  incomeEur: string;
  dayChangeEur: string;
  dayChangePct: string | null;
  byClass: Record<AssetClass, string>;
  /** Accounts holding something, largest first. */
  byAccount: { accountId: number; name: string; kind: AccountKind; valueEur: string }[];
  /** The change since a week, a month, and the end of last year; a period without history is left out. */
  periodChanges: { period: "1W" | "1M" | "YTD"; fromDay: string; changeEur: string; changePct: string | null }[];
  /** The symbols of assets you hold without a price, which count as 0. */
  missingPrices: string[];
  /** What replaying the transactions ran into: taking out more than an account held, a split ratio not above 0. */
  warnings: string[];
  /**
   * What totalEur leaves out: accounts kept as values per year (a home, savings, a loan), which only
   * have a value on 1 January. Their net value (debts off), each on the last 1 January entered. `year`
   * is the latest of those and `yearsDiffer` says some are a year older. An account whose last value
   * is older still isn't in the sum: `olderLeftOut`. Null without such accounts.
   */
  yearlyAccounts: { netEur: string; year: number; yearsDiffer: boolean; olderLeftOut: boolean } | null;
}

/** The portfolio (GET /api/portfolio): holdings largest first. */
export interface PortfolioView {
  summary: Summary;
  holdings: Holding[];
}

/**
 * How a refresh of all prices went: what refreshing sends (POST /api/prices/refresh), and the last
 * automatic or manual one is kept (PriceStatus).
 */
export interface RefreshStatus {
  /** When it ran (ISO 8601). */
  at: string;
  /** How many assets got a price. */
  updated: number;
  failed: { assetId: number; symbol: string; error: string }[];
  /** Assets priced by a second source, because the main one had no quote. */
  fallbacks?: { symbol: string; source: string }[];
  /** The day of the ECB's exchange rates it used. */
  fxDate?: string;
  /** Why the exchange rates couldn't be fetched. */
  fxError?: string;
}

/** The last refresh of all prices (GET /api/prices/status): null before the first. */
export interface PriceStatus {
  status: RefreshStatus | null;
  /** How often prices refresh by themselves: the setting, also when they don't (the demo, the scheduler off). */
  intervalMinutes: number;
}

/** EUR per unit of a currency (GET /api/fx), for filling in a transaction's exchange rate. */
export interface FxRate {
  currency: string;
  /** The day asked for (null: the latest), not the rate's own: that can be up to 4 days earlier. */
  date: string | null;
  eurPerUnit: string;
}
