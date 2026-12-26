/** Assets: what you hold or follow, and their prices (/api/assets). */

import type { AssetClass } from "./common.js";

/** An asset's latest price, as its price feed last gave it. */
export interface LatestPrice {
  /** In `currency`. */
  price: string;
  currency: string;
  priceEur: string;
  /** The change over the last 24 hours in percent, where the feed gives one. */
  changePct24h: string | null;
  /** The feed it came from. */
  source: string;
  /** When it was fetched (ISO 8601). */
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
  /** Where its price comes from; "manual" when you set it yourself. */
  priceSource: "yahoo" | "coingecko" | "bitvavo" | "metal" | "fx" | "manual";
  /** What its price feed knows it by: a Yahoo ticker, a CoinGecko id, … */
  priceRef: string | null;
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
