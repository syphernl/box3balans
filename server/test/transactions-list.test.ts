import { afterEach, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "./helpers.js";

let t: TestApp;
afterEach(async () => t?.close());

const json = <T = any>(res: { body: string }) => JSON.parse(res.body) as T;

describe("transactions list", () => {
  it("takes from and to as whole days on the user's calendar", async () => {
    t = await createTestApp();
    const broker = json(await t.api("POST", "/api/accounts", { name: "Broker", kind: "broker" }));
    const gold = json<any[]>(await t.api("GET", "/api/assets")).find((a) => a.priceRef === "XAU");
    // Amsterdam is an hour ahead of UTC in winter and two in summer.
    for (const [notes, occurredAt] of [
      ["31 Dec 2024, 23:30", "2024-12-31T22:30:00Z"],
      ["1 Jan 2025, 00:30", "2024-12-31T23:30:00Z"],
      ["1 Jul 2025, 00:30", "2025-06-30T22:30:00Z"],
      ["31 Dec 2025, 23:30", "2025-12-31T22:30:00Z"],
      ["1 Jan 2026, 00:30", "2025-12-31T23:30:00Z"],
    ])
      await t.api("POST", "/api/transactions", {
        accountId: broker.id,
        assetId: gold.id,
        type: "buy",
        occurredAt,
        quantity: "1",
        price: "70",
        notes,
      });

    const listed = async (query: string) =>
      json(await t.api("GET", `/api/transactions?${query}`)).items.map((x: any) => x.notes);
    expect(await listed("from=2025-01-01&to=2025-12-31")).toEqual([
      "31 Dec 2025, 23:30",
      "1 Jul 2025, 00:30",
      "1 Jan 2025, 00:30",
    ]);
    expect(await listed("to=2024-12-31")).toEqual(["31 Dec 2024, 23:30"]);
    expect(await listed("from=2025-07-01&to=2025-07-01")).toEqual(["1 Jul 2025, 00:30"]);
  });
});
