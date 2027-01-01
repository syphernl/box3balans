import type { DB } from "../db/client.js";
import { auditLog } from "../db/schema.js";

/** What the history records changes of; the web app has a label for each. */
export const AUDITED = [
  "transaction",
  "asset",
  "account",
  "account_years",
  "person",
  "metal_item",
  "metal_photo",
  "import",
  "integration",
  "wallet_address",
] as const;
export type AuditEntity = (typeof AUDITED)[number];
export type AuditAction = "create" | "update" | "delete";

export async function audit(
  db: DB,
  entity: AuditEntity,
  entityId: number,
  action: AuditAction,
  before: unknown,
  after: unknown,
) {
  await db.insert(auditLog).values({ entity, entityId, action, before: before ?? null, after: after ?? null });
}
