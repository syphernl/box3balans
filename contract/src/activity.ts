/** The history of changes (/api/activity): what changed, and undoing a deletion. */

/** What the history records changes of. */
export type ActivityEntity =
  | "transaction"
  | "asset"
  | "account"
  | "account_years"
  | "person"
  | "metal_item"
  | "metal_photo"
  | "import"
  | "integration"
  | "wallet_address";

/** What a change did. */
export type ActivityAction = "create" | "update" | "delete";

/** One change. */
export interface ActivityEntry {
  id: number;
  /** When (ISO 8601). */
  at: string;
  entity: ActivityEntity;
  entityId: number;
  action: ActivityAction;
  /** What it was when deleted, else what it became, in words. */
  title: string;
  /** A transaction's title in parts, so its quantity can be written in the number format; none for a dividend's. */
  parts?: { type: string; quantity: string | null; subject: string };
  /** How it came in when not by hand ("sync", "restore", …). */
  via?: string;
  /** For an update: the fields that changed, and notes about the change itself ("unlinked"). */
  changes: { fields: { field: string; from: unknown; to: unknown }[]; flags: string[] } | null;
  /** A deleted transaction or metal item that's still gone. */
  restorable: boolean;
}

/**
 * A page of the history (GET /api/activity), newest first. The query string picks one kind of
 * entity or one record, and the page (limit, offset).
 */
export interface ActivityEntries {
  /** How many entries there are in all, for the filter. */
  total: number;
  items: ActivityEntry[];
}

/** A deletion undone (POST /api/activity/:id/restore): both legs of a transfer come back together. */
export interface ActivityRestored {
  ok: true;
  /** How many rows came back. */
  restored: number;
}
