/** Precious metals: physical items you keep yourself, and metal held at a vault (/api/metals). */

import type { MetalName } from "./common.js";

/** A common bullion product, to fill in an item's weight and purity (GET /api/metals/products). */
export interface MetalProduct {
  metal: MetalName;
  name: string;
  /** Per piece, in grams. */
  grossWeightG: string;
  /** Fineness, as a fraction ("0.9999"). */
  purity: string;
}

/** A metal's latest spot price (GET /api/metals/spot); all null without one. */
export interface MetalSpot {
  metal: MetalName;
  eurPerGram: string | null;
  /** Per troy ounce. */
  eurPerOz: string | null;
  /** Null too when the feed gave no change. */
  changePct24h: string | null;
  /** When it was fetched (ISO 8601). */
  fetchedAt: string | null;
}

/**
 * A physical item as stored: what adding or changing one sends back (POST /api/metals/items, PUT
 * /api/metals/items/:id). The overview adds what it's worth (MetalItem).
 */
export interface StoredMetalItem {
  id: number;
  /** Where it is kept: an account (the page uses one of the kind "physical"). */
  accountId: number;
  metal: MetalName;
  product: string;
  /** Per piece, in grams. */
  grossWeightG: string;
  purity: string;
  /** How many pieces. */
  quantity: number;
  purchaseDate: string;
  /** For all pieces, the dealer's premium and costs included. */
  purchasePriceEur: string;
  /**
   * What the fine metal was worth at spot when bought, for all pieces; from the price history of that
   * day (or up to 5 days before) when not given. Null when it wasn't known.
   */
  spotValueAtPurchaseEur: string | null;
  dealer: string | null;
  notes: string | null;
  /** Sold: the day, and the proceeds for all pieces. */
  soldDate: string | null;
  salePriceEur: string | null;
}

/** A physical item on the metals page, with its weight in fine metal and what it's worth now. */
export interface MetalItem extends StoredMetalItem {
  accountName: string;
  /** All pieces: gross weight × purity × quantity. */
  fineWeightG: string;
  fineWeightOz: string;
  /** At spot now; null when sold, or without a spot price. */
  valueEur: string | null;
  /** What you paid above spot (spotValueAtPurchaseEur); null when that isn't known. */
  premiumEur: string | null;
  premiumPct: string | null;
  /**
   * Sold: proceeds less the price paid (proceeds left out count as 0); else its value less the price
   * paid, null without a value.
   */
  pnlEur: string | null;
  pnlPct: string | null;
  photoIds: number[];
}

/** Everything the metals page shows (GET /api/metals/overview). */
export interface MetalsOverview {
  /** Every metal, with or without a price. */
  spot: Pick<MetalSpot, "metal" | "eurPerGram" | "eurPerOz">[];
  /**
   * Per metal you hold, physical items you still have and vaulted metal together. A value counts as
   * 0 without a spot price. The premium is over the items whose spot value at purchase is known.
   */
  totals: {
    metal: MetalName;
    physicalG: string;
    vaultedG: string;
    totalG: string;
    totalOz: string;
    valueEur: string;
    costEur: string;
    pnlEur: string;
    premiumPaidEur: string;
    premiumPaidPct: string | null;
  }[];
  /** Every physical item, sold ones too; oldest purchase first. */
  items: MetalItem[];
  /** Metal held at a vault, from the transactions: per metal and account. */
  vaulted: {
    metal: MetalName;
    accountId: number;
    accountName: string;
    grams: string;
    oz: string;
    costEur: string;
    /** Null without a spot price. */
    valueEur: string | null;
    pnlEur: string | null;
  }[];
}

/** A photo added to an item (POST /api/metals/items/:id/photos): its id. */
export interface MetalPhotoAdded {
  id: number;
}

// What the requests carry. The server checks each with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/**
 * Adding a physical item (POST /api/metals/items). Amounts and weights are not negative, and take a
 * decimal comma too. Its sale's day and proceeds aren't checked to come together here (they are when
 * changing it).
 */
export interface MetalItemCreateBody {
  /** An account that exists. */
  accountId: number;
  metal: MetalName;
  product: string;
  /** Per piece, in grams; above 0. */
  grossWeightG: string | number;
  /** Above 0, at most 1. */
  purity: string | number;
  /** Left out: 1. */
  quantity?: number;
  /** YYYY-MM-DD. */
  purchaseDate: string;
  purchasePriceEur: string | number;
  /** Left out or null: from the price history of the purchase day, if there is one. */
  spotValueAtPurchaseEur?: string | number | null;
  dealer?: string | null;
  notes?: string | null;
  soldDate?: string | null;
  salePriceEur?: string | number | null;
}

/**
 * Changing an item (PUT /api/metals/items/:id): the fields given change, the others stay as they are;
 * the result is checked as when adding. The sale's day and proceeds must then be both set or both
 * null, after the change. spotValueAtPurchaseEur left out is looked up again when the purchase
 * changed (its day, weight, purity or quantity), and kept otherwise; null clears it.
 */
export type MetalItemUpdateBody = Partial<MetalItemCreateBody>;

/** A photo of an item (POST /api/metals/items/:id/photos): at most 4 MB, at most 8 per item. */
export interface MetalPhotoBody {
  /** It must be what the image's first bytes say. */
  mime: "image/jpeg" | "image/png" | "image/webp";
  /** The image, base64. */
  data: string;
}
