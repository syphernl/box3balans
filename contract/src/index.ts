/**
 * The API between server and web app: what each route sends and what each request carries, as JSON.
 * In what the routes send, amounts, quantities and dates are strings; a request may give an amount as
 * a number too, where the server's zod schema takes one. Types only: server and web use `import type`,
 * so nothing here is ever run or bundled, and this file imports nothing from either side.
 *
 * See docs/adr/0014-api-types-in-een-eigen-workspace.md. The types move here one group of routes at
 * a time (#121).
 */
export type * from "./common.js";
export type * from "./auth.js";
export type * from "./household.js";
export type * from "./accounts.js";
export type * from "./assets.js";
export type * from "./transactions.js";
export type * from "./portfolio.js";
export type * from "./metals.js";
export type * from "./integrations.js";
export type * from "./wallets.js";
export type * from "./analytics.js";
export type * from "./box3.js";
export type * from "./returns.js";
export type * from "./backups.js";
export type * from "./updates.js";
export type * from "./network.js";
export type * from "./attention.js";
export type * from "./dividends.js";
export type * from "./activity.js";
export type * from "./imports.js";
