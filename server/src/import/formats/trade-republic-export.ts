import { msg, tr, trn } from "../../i18n/index.js";
import {
  type BrokerFormat,
  type TemplateRow,
  abs,
  cell,
  column,
  converted,
  fixed,
  hasColumns,
  isNegative,
  looseNum,
  skip,
  utc,
} from "./types.js";

/** Asset classes in the export; bonds and derivatives go by their ISIN. */
const ASSET: Record<string, TemplateRow["assetType"]> = { STOCK: "stock", FUND: "etf", CRYPTO: "crypto" };
const TRADES = new Set(["BUY", "SELL", "SAVINGS_PLAN_EXECUTED"]);
const DIVIDENDS = new Set(["DIVIDEND", "DISTRIBUTION", "DIVIDEND_EQUIVALENT_PAYMENT", "EARNINGS"]);
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;

/**
 * Trade Republic's own transaction export (app, since April 2026): 23 columns, one line per booking.
 * `amount` is gross; `fee` and `tax` are signed columns of their own, so a line changes the cash by
 * amount + fee + tax. Card payments are in it too: money in or out goes by that sign, so a refund on
 * the card comes back in. Built from public samples and the line types of a real export.
 */
export const tradeRepublicExport: BrokerFormat = {
  id: "trade-republic-export",
  label: msg("Trade Republic transaction export"),
  detect: (h) =>
    hasColumns(h, "datetime", "account_type", "category", "type", "asset_class", "shares", "amount", "transaction_id"),
  convert(table) {
    const out = converted({ settleCash: true });
    const h = table[0] ?? [];
    const at = Object.fromEntries(
      [
        "datetime",
        "date",
        "category",
        "type",
        "asset_class",
        "name",
        "symbol",
        "shares",
        "amount",
        "fee",
        "tax",
        "currency",
        "transaction_id",
      ].map((n) => [n, column(h, n)]),
    );
    const migrated = new Map<string, number>();
    let unread = 0;

    // Oldest first, whichever way the file goes: a dividend is taken back after it was booked.
    const lines = table.slice(1);
    const when = (r?: string[]) => (r ? cell(r, at.datetime!) || cell(r, at.date!) : "");
    if (when(lines[0]) > when(lines.at(-1))) lines.reverse();

    for (const r of lines) {
      const get = (n: string) => cell(r, at[n]!);
      const n = (name: string) => Number(looseNum(get(name)) ?? 0);
      const date = utc(get("datetime")) ?? get("date");
      if (!/^\d{4}-\d{2}-\d{2}/.test(date)) continue;
      const category = get("category").toUpperCase();
      const type = get("type").toUpperCase();
      const symbol = get("symbol");
      const shares = looseNum(get("shares"));
      const [amount, fee, tax] = [n("amount"), n("fee"), n("tax")];
      const id = get("transaction_id") || undefined;
      const currency = get("currency") || "EUR";
      const asset = {
        ...(ISIN.test(symbol) ? { isin: symbol } : { symbol }),
        name: get("name") || undefined,
        assetType: ASSET[get("asset_class").toUpperCase()],
      };
      // Money in or out, by its sign.
      const cash = (value: number, part = "", inType: "deposit" | "reward" = "deposit") => {
        const quantity = fixed(Math.abs(value));
        if (!quantity) return;
        out.rows.push({
          date,
          type: value > 0 ? inType : "withdrawal",
          symbol: currency,
          assetType: "cash",
          quantity,
          notes: get("type"),
          id: id && id + part,
        });
      };

      if (category === "TRADING" && TRADES.has(type) && symbol && Number(shares)) {
        out.rows.push({
          date,
          type: isNegative(shares) || type === "SELL" ? "sell" : "buy",
          ...asset,
          quantity: abs(shares)!,
          total: fixed(Math.abs(amount)),
          currency,
          fee: fixed(Math.abs(fee)),
          id,
        });
        cash(tax, ":tax");
      } else if (category === "CASH" && DIVIDENDS.has(type) && symbol && amount > 0) {
        out.rows.push({
          date,
          type: "dividend",
          ...asset,
          currency,
          amount: fixed(amount),
          tax: fixed(Math.abs(tax)),
          fee: fixed(Math.abs(fee)),
          id,
        });
      } else if (category === "CASH" && DIVIDENDS.has(type) && symbol && amount < 0) {
        // A dividend taken back, usually to book it again with other tax: the first one goes too.
        const i = out.rows.findLastIndex(
          (x) =>
            x.type === "dividend" &&
            (x.isin ?? x.symbol) === symbol &&
            x.amount === fixed(-amount) &&
            (x.tax ?? "") === (fixed(Math.abs(tax)) ?? ""),
        );
        if (i >= 0) {
          out.rows.splice(i, 1);
          skip(out.skipped, tr("Dividends taken back"));
        } else unread++;
      } else if (type === "MIGRATION") {
        // Shares moved to another custodian: out and in again.
        migrated.set(symbol, (migrated.get(symbol) ?? 0) + Number(shares ?? 0));
        skip(out.skipped, tr("Shares moved within Trade Republic"));
      } else if (category === "CASH" && type === "INTEREST_PAYMENT") cash(amount + fee + tax, "", "reward");
      else if (category === "CASH" && type !== "FINAL_MATURITY" && type !== "TILG") cash(amount + fee + tax);
      else if (symbol || amount) unread++;
    }

    const moved = [...migrated].filter(([, q]) => Math.abs(q) > 1e-6).map(([s]) => s);
    if (moved.length)
      out.warnings.push(
        tr("Shares moved within Trade Republic don't add up to zero for {names}. Check how many you hold.", {
          names: moved.join(", "),
        }),
      );
    if (unread)
      out.warnings.push(
        trn(
          unread,
          "{n} line that changes shares in another way (a split, a free share, a bond paid back) was left out. Check your shares and cash, and add it by hand.",
          "{n} lines that change shares in another way (a split, a free share, a bond paid back) were left out. Check your shares and cash, and add them by hand.",
        ),
      );
    return out;
  },
};
