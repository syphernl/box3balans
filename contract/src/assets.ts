/** Assets: what you hold or follow, and their prices (/api/assets). */

import type { AssetClass } from "./common.js";

/** An asset's latest price: from its price feed, set by hand, or for a swapped coin from its successor. */
export interface LatestPrice {
  /** In `currency`. */
  price: string;
  currency: string;
  priceEur: string;
  /**
   * The change in percent: over 24 hours where the feed gives one, else since the last earlier close;
   * null if there is none.
   */
  changePct24h: string | null;
  /** Where it came from: a feed ("yahoo", "ecb", …), "manual" when set by hand, "migration" for a swapped coin. */
  source: string;
  /** When it was fetched or set (ISO 8601). */
  fetchedAt: string;
}

/**
 * An asset, as the list has it (GET /api/assets), and as adding or changing one sends it back (POST
 * /api/assets, PUT /api/assets/:id).
 */
export interface Asset {
  id: number;
  assetClass: AssetClass;
  /** For a built-in asset, its name in the app's language. */
  name: string;
  symbol: string;
  isin: string | null;
  currency: string;
  /** Where its price comes from; "manual" when you set it yourself, and for a swapped coin (swappedFor). */
  priceSource: "yahoo" | "coingecko" | "bitvavo" | "metal" | "fx" | "manual";
  /**
   * What its price feed knows it by: a Yahoo ticker, a CoinGecko id, a Bitvavo market (BTC-EUR), a metal
   * code (XAU) or a currency.
   */
  priceRef: string | null;
  /** What a quantity of it is counted in; metals in grams. */
  unit: string;
  hidden: boolean;
  /** A fund's running costs per year, in percent ("0.2000" for 0.2%). */
  terPct: string | null;
  price: LatestPrice | null;
  /** A coin swapped for another (NU for T), valued as `ratio` of its successor from `since`. */
  swappedFor: { symbol: string; name: string; ratio: string; since: string } | null;
}

/** What the search found for a name, ticker or ISIN (GET /api/assets/search): an asset to add. */
export interface AssetCandidate {
  assetClass: "stock" | "etf" | "crypto";
  name: string;
  symbol: string;
  priceSource: "yahoo" | "coingecko";
  priceRef: string;
  /** Where a security is traded, as Yahoo names it. */
  exchange?: string;
  isin?: string;
}

// What the requests carry. The server checks each with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** Adding an asset (POST /api/assets). One with a price feed is priced right away, if the feed answers. */
export interface AssetCreateBody {
  assetClass: AssetClass;
  name: string;
  symbol: string;
  isin?: string | null;
  /** "fx" for cash in a currency, valued at its exchange rate; "manual" to set its price yourself. */
  priceSource: "yahoo" | "coingecko" | "fx" | "manual";
  /** The Yahoo ticker or CoinGecko id, which those need; "fx" uses the currency. */
  priceRef?: string | null;
  /** Left out: EUR. A Yahoo ticker gets the currency Yahoo quotes it in, a CoinGecko id EUR. */
  currency?: string;
  /** Left out: "unit". With "fx", the currency. */
  unit?: string;
  /** For a token: the chain it's on. */
  chain?: string | null;
  /** For a token: its contract on that chain. */
  contract?: string | null;
}

/**
 * Changing an asset (PUT /api/assets/:id): the fields given change, the others stay as they are. A
 * built-in asset keeps its name and symbol.
 */
export interface AssetUpdateBody {
  name?: string;
  symbol?: string;
  isin?: string | null;
  priceRef?: string | null;
  hidden?: boolean;
  /** A fund's running costs per year in percent ("0.2" for 0.2%), 0 to 5; null or "" clears them. */
  terPct?: string | number | null;
}

/** The price of an asset priced by hand (POST /api/assets/:id/price). */
export interface AssetPriceBody {
  /** Not negative; a decimal comma works too. */
  price: string | number;
  currency: string;
}
