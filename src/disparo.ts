import type { Empresa, EstadoEmpresa } from "./tipos.ts";
import { criarSenha } from "./armazenamento.ts";
import { falhaAoIniciar } from "./coleta.ts";

const ESPERA_ENTRE_TENTATIVAS = 10 * 60_000;

/** Empresa que ainda não teve nenhuma coleta com sucesso (nem tentativa recente). */
export function precisaDaPrimeiraColeta(estado: EstadoEmpresa, agora = Date.now()): boolean {
  if (estado.ultimoSucesso) return false;
  return (
    !estado.ultimaTentativa || agora - Date.parse(estado.ultimaTentativa) > ESPERA_ENTRE_TENTATIVAS
  );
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
