import type { FastifyInstance } from "fastify";
import type * as Contract from "@box3balans/contract";
import { z } from "zod";
import { saveTurnedOff } from "../domain/networkLog.js";
import { tr } from "../i18n/index.js";
import { notInDemo } from "../lib/errors.js";
import { DESTINATIONS, type RequestRecord, SWITCHABLE, destinationsOf, setTurnedOff, turnedOff } from "../lib/net.js";
import { sends } from "../lib/sent.js";

// What turning destinations off takes. A type test keeps it equal to the contract's type
// (test/contract.test.ts).
export const networkOffBody = z.object({ off: z.array(z.enum(SWITCHABLE as [string, ...string[]])).max(20) });

/** A request as the page shows it: its time as a string. */
const withIsoTime = (r: RequestRecord) => ({ ...r, at: r.at.toISOString() });

/** Settings → Network: where Box3balans may go, and what it sent (lib/net.ts, domain/networkLog.ts). */
export async function networkRoutes(app: FastifyInstance) {
  const { db, network, config } = app.deps;

  app.get("/network", async () => {
    const log = network.snapshot();
    const purposes = (host: string) => destinationsOf(host.replace(/:\d+$/, "")).map((d) => d.id);
    return sends<Contract.NetworkInfo>()({
      destinations: DESTINATIONS.map((d) => ({
        id: d.id,
        purpose: tr(d.purpose),
        sends: tr(d.sends),
        when: tr(d.when),
        hosts: d.hosts,
      })),
      // Destinations you turned off, and which ones can be (the update check has its own switch).
      off: turnedOff(),
      switchable: SWITCHABLE,
      since: log.since.toISOString(),
      daily: log.daily,
      recent: log.recent.slice(0, 200).map((r) => ({ ...withIsoTime(r), purposes: purposes(r.host) })),
      blocked: log.blocked.map(withIsoTime),
    });
  });

  // Turn destinations off (all of them: offline) or on again; takes effect at once.
  app.put("/network/off", async (req) => {
    if (config.DEMO) throw notInDemo();
    const { off } = networkOffBody.parse(req.body);
    const ids = [...new Set(off)];
    await saveTurnedOff(db, ids);
    setTurnedOff(ids);
    return sends<Contract.NetworkOff>()({ off: turnedOff() });
  });
}
