import type { Config, Context } from "@netlify/functions";
import { lerEstado } from "../../src/armazenamento.ts";
import { dispararColetas, precisaDaPrimeiraColeta } from "../../src/disparo.ts";
import { EMPRESAS } from "../../src/empresas.ts";
import { montarPainel } from "../../src/painel.ts";

export default async (req: Request, context: Context) => {
  const itens = await Promise.all(
    EMPRESAS.map(async (empresa) => ({ empresa, estado: await lerEstado(empresa.id) })),
  );

  // Site ou empresa recém-adicionados: não espera até as 6h.
  const semDados = itens.filter((i) => precisaDaPrimeiraColeta(i.estado)).map((i) => i.empresa);
  if (semDados.length) context.waitUntil(dispararColetas(semDados, context.site.url ?? req.url));

  const completo = itens.every((i) => i.estado.ultimoSucesso);
  return Response.json(montarPainel(itens), {
    headers: {
      "cache-control": "public, max-age=0, must-revalidate",
      // Visitas em sequência usam a cópia da CDN e não gastam créditos de função.
      "netlify-cdn-cache-control": completo ? "public, max-age=300" : "no-store",
    },
  });
};

export const config: Config = { path: "/api/vagas", method: "GET" };
