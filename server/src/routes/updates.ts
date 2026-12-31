import type { FastifyInstance } from "fastify";
import type * as Contract from "@box3balans/contract";
import { z } from "zod";
import { checkForUpdate, getUpdateStatus, setUpdateCheck } from "../domain/updates.js";
import { notInDemo } from "../lib/errors.js";
import { sends } from "../lib/sent.js";

// What turning the check on or off takes. A type test keeps it equal to the contract's type
// (test/contract.test.ts).
export const updateCheckBody = z.object({ enabled: z.boolean() });

/** The opt-in check for a new release (Settings → About). */
export async function updateRoutes(app: FastifyInstance) {
  const { db, config, prices } = app.deps;

  app.get("/", async () => sends<Contract.UpdateStatus>()(await getUpdateStatus(db)));

  app.put("/", async (req) => {
    const { enabled } = updateCheckBody.parse(req.body);
    if (config.DEMO && enabled) throw notInDemo();
    await setUpdateCheck(db, enabled);
    return sends<Contract.UpdateStatus>()(
      await (enabled ? checkForUpdate(db, config, prices.fetchFn) : getUpdateStatus(db)),
    );
  });

  app.post("/check", { config: { rateLimit: { max: 6, timeWindow: "1 minute" } } }, async () =>
    sends<Contract.UpdateStatus>()(await checkForUpdate(db, config, prices.fetchFn)),
  );
}
