import type { Config } from "@netlify/functions";
import { VERSAO_ANALISE } from "../../src/analise.ts";
import { lerRadar } from "../../src/armazenamento.ts";
import { EMPRESAS } from "../../src/empresas.ts";
import { ATIVIDADES_DO_RADAR } from "../../src/perfil.ts";
import { ONET } from "../../src/radar.ts";

/** Campo de trabalho de cada atividade. */
const CAMPOS = Object.fromEntries(ATIVIDADES_DO_RADAR.map(([nome, campo]) => [nome, campo]));
const SEMANAS_NO_PAINEL = 13;
/** O radar cobre todas as áreas: só entram empresas lidas por completo. */
const COMPLETAS = EMPRESAS.filter((e) => e.completa);

export default async () => {
  const lidas = await Promise.all(
    COMPLETAS.map(async ({ id, nome, setor }) => ({ nome, setor, radar: await lerRadar(id) })),
  );
  const empresas = lidas.flatMap(({ nome, setor, radar }) =>
    // Lido com regras antigas: espera a releitura, que começa sozinha.
    radar?.versao === VERSAO_ANALISE
      ? [{
          nome,
          setor,
          coletadoEm: radar.coletadoEm,
          avisoLinks: radar.avisoLinks,
          desde: radar.semanas[0]?.inicio ?? null,
          vagas: radar.vagas,
          fechadas: radar.fechadas ?? [],
          fechamentosDesde: radar.fechamentosDesde ?? radar.coletadoEm,
          semanas: radar.semanas.slice(-SEMANAS_NO_PAINEL),
        }]
      : [],
  );
  const completo = empresas.length === COMPLETAS.length;
  return Response.json({ empresas, completo, onet: ONET, campos: CAMPOS }, {
    headers: {
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": completo ? "public, max-age=300" : "no-store",
    },
  });
};

export const config: Config = { path: "/api/radar", method: "GET" };
