import type { FastifyInstance } from "fastify";
import type * as Contract from "@box3balans/contract";
import { dividendForecast, withholdingByCountry } from "../domain/dividends.js";
import { getCostMethod } from "../domain/settings.js";
import { staleAfterMs } from "../jobs/scheduler.js";
import { sends } from "../lib/sent.js";

export async function dividendRoutes(app: FastifyInstance) {
  const { db, config, prices } = app.deps;
  app.get("/forecast", async () =>
    sends<Contract.Forecast>()(await dividendForecast(db, prices.fx, prices.fetchFn, staleAfterMs(config))),
  );
  app.get("/withholding", async () =>
    sends<Contract.WithholdingRow[]>()(await withholdingByCountry(db, await getCostMethod(db))),
  );
}
