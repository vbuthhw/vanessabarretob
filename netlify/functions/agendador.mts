import type { Config, Context } from "@netlify/functions";
import { dispararColetas } from "../../src/disparo.ts";
import { EMPRESAS } from "../../src/empresas.ts";

// Função agendada tem limite de 30 s: ela só dispara uma coleta por empresa,
// e cada coleta roda em segundo plano (limite de 15 min).
export default async (req: Request, context: Context) => {
  await dispararColetas(EMPRESAS, context.site.url ?? req.url);
};

export const config: Config = {
  schedule: "0 9 * * *", // todo dia, 9h UTC = 6h em Brasília
};
