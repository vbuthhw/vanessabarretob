import type { Empresa, EstadoEmpresa } from "./tipos.ts";
import { VERSAO_ANALISE } from "./analise.ts";
import { criarSenha } from "./armazenamento.ts";
import { falhaAoIniciar, VERSAO_COLETOR } from "./coleta.ts";

const MINUTO = 60_000;

/**
 * Fora do dia agendado, coleta de novo a empresa que ainda não foi lida com as
 * regras atuais ou que falhou, para não esperar o dia seguinte.
 */
export function precisaDeColeta(estado: EstadoEmpresa, agora = Date.now()): boolean {
  const atual = estado.versaoAnalise === VERSAO_ANALISE;
  if (atual && !estado.erro) return false;
  // Depois de uma falha, não insiste a cada visita. Em andamento, espera o limite de 15 min.
  const espera = estado.emAndamento ? 16 * MINUTO : estado.erro && estado.versaoColetor === VERSAO_COLETOR ? 6 * 60 * MINUTO : 3 * MINUTO;
  return !estado.ultimaTentativa || agora - Date.parse(estado.ultimaTentativa) > espera;
}

/** Inicia uma coleta em segundo plano para cada empresa. */
export async function dispararColetas(empresas: Empresa[], site: string): Promise<void> {
  await Promise.all(
    empresas.map(async (empresa) => {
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
}
