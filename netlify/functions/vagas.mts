import type { Config } from "@netlify/functions";
import { lerEstado } from "../../src/armazenamento.ts";
import { EMPRESAS } from "../../src/empresas.ts";
import { montarPainel } from "../../src/painel.ts";

export default async () => {
  const itens = await Promise.all(
    EMPRESAS.map(async (empresa) => ({ empresa, estado: await lerEstado(empresa.id) })),
  );
  return Response.json(montarPainel(itens), {
    headers: {
      "cache-control": "public, max-age=0, must-revalidate",
      // Visitas em sequência usam a cópia da CDN e não gastam créditos de função.
      "netlify-cdn-cache-control": "public, max-age=300",
    },
  });
};

export const config: Config = { path: "/api/vagas", method: "GET" };
