import type { Config } from "@netlify/functions";
import { VERSAO_ANALISE } from "../../src/analise.ts";
import { lerEstado, lerRadar } from "../../src/armazenamento.ts";
import { EMPRESAS } from "../../src/empresas.ts";
import { ATIVIDADES_DO_RADAR } from "../../src/perfil.ts";
import { ONET } from "../../src/radar.ts";

/** Campo de trabalho de cada atividade. */
const CAMPOS = Object.fromEntries(ATIVIDADES_DO_RADAR.map(([nome, campo]) => [nome, campo]));
const SEMANAS_NO_PAINEL = 13;

export default async () => {
  const lidas = await Promise.all(
    EMPRESAS.map(async ({ id, nome, setor, site, completa }) => {
      const radar = await lerRadar(id);
      const atual = radar?.versao === VERSAO_ANALISE;
      const falha = atual ? null : (await lerEstado(id)).erro;
      return {
        // Lido com regras antigas: espera a releitura, que começa sozinha. Se ela falhou, os dados antigos continuam.
        radar: atual || falha ? radar : null,
        empresa: { nome, setor, site, completa: completa ?? false, falha },
      };
    }),
  );
  const empresas = lidas.flatMap(({ empresa, radar }) =>
    radar
      ? [{
          nome: empresa.nome,
          setor: empresa.setor,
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
  const completo = lidas.every((l) => l.radar || l.empresa.falha);
  return Response.json({ todas: lidas.map((l) => l.empresa), empresas, completo, onet: ONET, campos: CAMPOS }, {
    headers: {
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": completo ? "public, max-age=300" : "no-store",
    },
  });
};

export const config: Config = { path: "/api/radar", method: "GET" };
