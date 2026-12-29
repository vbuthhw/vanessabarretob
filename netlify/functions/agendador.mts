import type { Config, Context } from "@netlify/functions";
import { criarSenha } from "../../src/armazenamento.ts";
import { falhaAoIniciar } from "../../src/coleta.ts";
import { EMPRESAS } from "../../src/empresas.ts";

// Função agendada tem limite de 30 s: ela só dispara uma coleta por empresa,
// e cada coleta roda em segundo plano (limite de 15 min).
export default async (_req: Request, context: Context) => {
  const site = context.site.url ?? Netlify.env.get("URL");
  await Promise.all(
    EMPRESAS.map(async (empresa) => {
      try {
        const resposta = await fetch(new URL(`/api/coletar/${empresa.id}`, site), {
          method: "POST",
          headers: { "x-senha-coleta": await criarSenha(empresa.id) },
          redirect: "manual",
          signal: AbortSignal.timeout(15_000),
        });
        if (resposta.status !== 202) throw new Error(`HTTP ${resposta.status}`);
      } catch (erro) {
        await falhaAoIniciar(empresa, erro);
      }
    }),
  );
};

export const config: Config = {
  schedule: "0 9 * * *", // 9h UTC = 6h em Brasília
};
