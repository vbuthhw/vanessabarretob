import type { Config } from "@netlify/functions";
import { lerRadar } from "../../src/armazenamento.ts";
import { EMPRESAS } from "../../src/empresas.ts";
import { ONET } from "../../src/radar.ts";

const SEMANAS_NO_PAINEL = 13;

export default async () => {
  const lidas = await Promise.all(
    EMPRESAS.map(async ({ id, nome }) => ({ nome, radar: await lerRadar(id) })),
  );
  const empresas = lidas.flatMap(({ nome, radar }) =>
    radar
      ? [{
          nome,
          coletadoEm: radar.coletadoEm,
          avisoLinks: radar.avisoLinks,
          desde: radar.semanas[0]?.inicio ?? null,
          vagas: radar.vagas,
          semanas: radar.semanas.slice(-SEMANAS_NO_PAINEL),
        }]
      : [],
  );
  const completo = empresas.length === EMPRESAS.length;
  return Response.json({ empresas, completo, onet: ONET }, {
    headers: {
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": completo ? "public, max-age=300" : "no-store",
    },
  });
};

export const config: Config = { path: "/api/radar", method: "GET" };
