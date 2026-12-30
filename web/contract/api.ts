/**
 * What's left of the web's check of its own copies of the server's types: the copies it checked
 * have all moved to @box3balans/contract, which the server checks (server/test/contract.test.ts, and `sends`
 * in the routes). One list the web keeps itself is still compared here, both ways: the kinds of
 * account only kept as values per year. Types only; this file is never run or bundled. It goes with
 * the end of #121 (ADR 0014).
 */
import type * as WebLabels from "../src/labels";
import type * as Yearly from "../../server/src/domain/yearly.js";
// What JSON makes of a value: the server's own (ADR 0014).
import type { Json } from "../../server/src/lib/sent.js";

/** A value as the server sends it. */
declare function sent<T>(): Json<T>;

// The kinds only kept as values per year: the same list on both sides, checked in both directions.
type YearlyOnlyWeb = (typeof WebLabels.YEARLY_ONLY_KIND_LIST)[number];
type YearlyOnlyServer = (typeof Yearly.YEARLY_ONLY_KIND_LIST)[number];
export const yearlyOnlyKind: YearlyOnlyWeb = sent<YearlyOnlyServer>();
export const yearlyOnlyKindBack: YearlyOnlyServer = sent<YearlyOnlyWeb>();
