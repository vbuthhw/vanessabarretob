import type { Config, Context } from "@netlify/functions";
import { consumirSenha } from "../../src/armazenamento.ts";
import { coletarEmpresa } from "../../src/coleta.ts";
import { EMPRESAS } from "../../src/empresas.ts";

export default async (req: Request, context: Context) => {
  const empresa = EMPRESAS.find((e) => e.id === context.params.empresa);
  if (!empresa || !(await consumirSenha(empresa.id, req.headers.get("x-senha-coleta")))) {
    console.warn("Pedido de coleta recusado");
    return;
  }
  await coletarEmpresa(empresa);
};

export const config: Config = {
  path: "/api/coletar/:empresa",
  method: "POST",
  background: true,
};
