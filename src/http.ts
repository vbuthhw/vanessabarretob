const TENTATIVAS = 3;
const TEMPO_LIMITE_MS = 60_000;

class ErroDefinitivo extends Error {}

/** Busca JSON com novas tentativas em falhas temporárias (rede, 429 e 5xx). */
export async function buscarJson(url: string, esperaMs = 2_000): Promise<unknown> {
  let ultimoErro: unknown;
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    try {
      const resposta = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "radar-vagas-cyber/1.0" },
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      });
      if (resposta.ok) return await resposta.json();
      const mensagem = `O site respondeu HTTP ${resposta.status}`;
      if (resposta.status !== 429 && resposta.status < 500) throw new ErroDefinitivo(mensagem);
      throw new Error(mensagem);
    } catch (erro) {
      if (erro instanceof ErroDefinitivo) throw erro;
      ultimoErro = erro;
      if (tentativa < TENTATIVAS) await new Promise((r) => setTimeout(r, esperaMs * tentativa));
    }
  }
  throw ultimoErro;
}

export function comoObjeto(valor: unknown): Record<string, unknown> {
  return valor !== null && typeof valor === "object" ? (valor as Record<string, unknown>) : {};
}

export function textoObrigatorio(valor: unknown, campo: string): string {
  if (typeof valor === "string" && valor.trim()) return valor.trim();
  if (typeof valor === "number") return String(valor);
  throw new Error(`Formato inesperado: vaga sem "${campo}"`);
}

export function linkObrigatorio(valor: unknown, campo: string): string {
  const link = textoObrigatorio(valor, campo);
  if (!link.startsWith("https://")) throw new Error(`Formato inesperado: "${campo}" não é um link https`);
  return link;
}

export function dataOuNula(valor: unknown): string | null {
  const data = typeof valor === "string" ? new Date(valor) : null;
  return data && !Number.isNaN(data.getTime()) ? data.toISOString() : null;
}

export const semRepetir = (itens: unknown[]): string[] => [
  ...new Set(
    itens.filter((i): i is string => typeof i === "string").map((i) => i.trim()).filter(Boolean),
  ),
];
