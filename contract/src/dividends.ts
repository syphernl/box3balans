/** Dividends ahead and the tax withheld on them (/api/dividends). */

/**
 * The next 12 months of dividends (GET /api/dividends/forecast): this calendar month and the 11
 * after it, each with what the holding paid in that month a year earlier, for what you hold now, in
 * EUR at today's rate. Dates are ex-dividend dates; the money usually arrives a few weeks later.
 */
export interface Forecast {
  /** "YYYY-MM", empty months included. */
  months: { month: string; grossEur: number; netEur: number }[];
  /** Per stock or ETF priced by Yahoo that paid in that year, the most first. */
  byAsset: {
    assetId: number;
    symbol: string;
    name: string;
    /** How many payments in the year it's based on. */
    payments: number;
    nextExDate: string | null;
    grossEur: number;
    netEur: number;
    /** The tax withheld in percent: what you were charged, else the country's default; null if unknown. */
    taxPct: number | null;
    taxSource: "yours" | "default" | "unknown";
  }[];
  totalGrossEur: number;
  totalNetEur: number;
  /** Symbols that paid nothing in that year, and those whose history couldn't be fetched. */
  noDividends: string[];
  failed: string[];
}

/**
 * Dividends and the tax withheld on them per year and country, from the ISIN (GET
 * /api/dividends/withholding), as the tax return asks for them; newest year first.
 */
export interface WithholdingRow {
  year: number;
  /** The ISIN's country code; "??" without an ISIN. */
  country: string;
  payments: number;
  grossEur: number;
  taxEur: number;
  /** Tax as a percentage of the gross, to two decimals; null with no gross. */
  ratePct: number | null;
}
