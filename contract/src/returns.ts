/**
 * Returns: time- and money-weighted, per year and all time, against a benchmark (/api/returns). A
 * year's actual return for box 3 is in box3.ts (ActualReturn).
 */

import type { AccountKind } from "./common.js";

/** What the portfolio did between the end of `from` and the end of `to`; amounts and percentages as numbers. */
export interface PeriodReturn {
  /** The day whose end is the starting point. */
  from: string;
  to: string;
  startEur: number;
  endEur: number;
  /** Net money in (+) or out (−). */
  flowsEur: number;
  /** End, less start and flows. */
  resultEur: number;
  /** Time-weighted; null where it can't be computed. */
  twrPct: number | null;
  /** Money-weighted over the period, not annualised, so a year compares with its time-weighted return. */
  mwrPct: number | null;
}

/** All time, with annualised versions from a year on (null before). */
export interface AllTime extends PeriodReturn {
  /** How long, in years, to two decimals. */
  years: number;
  twrAnnualPct: number | null;
  xirrPct: number | null;
}

/**
 * A return in percent: annualised (XIRR) when the money has been in for a year or more, else over
 * the holding period.
 */
export interface MoneyWeighted {
  pct: number | null;
  annualised: boolean;
}

/** The returns page (GET /api/returns). */
export interface Returns {
  /** The chosen benchmark ("none" for none), its name, and the ones to choose from. */
  benchmark: { id: string; label: string | null; options: { id: string; label: string }[] };
  /** Null without history. */
  allTime: AllTime | null;
  /** This year so far. */
  ytd: PeriodReturn | null;
  benchmarkAllTime: AllTime | null;
  /** Per calendar year, newest first, with the benchmark's over the same year. */
  years: (PeriodReturn & { year: number; benchmark: PeriodReturn | null })[];
  /** For the chart: thinned out evenly over a long history, the last day always in. */
  series: {
    day: string;
    valueEur: number;
    /** Money put in less money taken out, so far. */
    netInvestedEur: number;
    /** What the same money in the benchmark would be worth. */
    benchmarkEur: number | null;
    /** Time-weighted, from 1 at the start. */
    twrIndex: number;
    benchmarkIndex: number | null;
  }[];
  /** Per holding, by its key (as in the portfolio's holdings). */
  byKey: Record<string, MoneyWeighted>;
  byAccount: { accountId: number; name: string; kind: AccountKind; valueEur: string; return: MoneyWeighted }[];
}

// What the requests carry. The server checks it with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** Choosing the benchmark (PUT /api/returns/benchmark): one of the options' ids, or "none". */
export interface BenchmarkBody {
  id: string;
}
