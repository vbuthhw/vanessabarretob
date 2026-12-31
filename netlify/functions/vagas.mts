import type { Config, Context } from "@netlify/functions";
import { VERSAO_ANALISE } from "../../src/analise.ts";
import { lerEstado } from "../../src/armazenamento.ts";
import { dispararColetas, precisaDeColeta } from "../../src/disparo.ts";
import { EMPRESAS } from "../../src/empresas.ts";
import { montarPainel } from "../../src/painel.ts";

export default async (req: Request, context: Context) => {
  const itens = await Promise.all(
    EMPRESAS.map(async (empresa) => ({ empresa, estado: await lerEstado(empresa.id) })),
  );

  // Empresa nova, com falha ou com regras alteradas: não espera o dia seguinte.
  const semDados = itens.filter((i) => precisaDeColeta(i.estado)).map((i) => i.empresa);
  if (semDados.length) context.waitUntil(dispararColetas(semDados, context.site.url ?? req.url));

  const completo = itens.every((i) => i.estado.versaoAnalise === VERSAO_ANALISE || i.estado.erro);
  return Response.json(montarPainel(itens), {
    headers: {
      "cache-control": "public, max-age=0, must-revalidate",
      // Visitas em sequência usam a cópia da CDN e não gastam créditos de função.
      "netlify-cdn-cache-control": completo ? "public, max-age=300" : "no-store",
    },
  });
};

export const config: Config = { path: "/api/vagas", method: "GET" };
