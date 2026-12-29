import type { VagaColetada } from "./tipos.ts";

const SIMULTANEOS = 6;
const TEMPO_LIMITE_MS = 15_000;

type Resultado = "valido" | "invalido" | "inconclusivo";

async function abrir(vaga: Pick<VagaColetada, "id" | "url">): Promise<Resultado> {
  try {
    const resposta = await fetch(vaga.url, {
      headers: { accept: "text/html", "user-agent": "radar-vagas-cyber/1.0" },
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
    await resposta.body?.cancel();
    if (resposta.status === 404 || resposta.status === 410) return "invalido";
    // Bloqueio, limite de acessos ou erro do servidor não provam que a vaga saiu do ar.
    if (!resposta.ok) return "inconclusivo";
    // Vaga retirada: o site redireciona para a lista geral, sem o código da vaga.
    if (resposta.redirected) {
      const destino = new URL(resposta.url);
      if (destino.searchParams.get("error") === "true") return "invalido";
      if (vaga.url.includes(vaga.id) && !destino.href.includes(vaga.id)) return "invalido";
    }
    return "valido";
  } catch {
    return "inconclusivo";
  }
}

export interface ConferenciaDeLinks {
  invalidos: Set<string>;
  /** Preenchido quando parte dos links não pôde ser conferida. */
  aviso: string | null;
}

/** Abre o link de cada vaga. Um link inválido é conferido duas vezes. */
export async function conferirLinks(
  vagas: Pick<VagaColetada, "id" | "url">[],
  esperaMs = 2_000,
): Promise<ConferenciaDeLinks> {
  const invalidos = new Set<string>();
  let inconclusivos = 0;
  const fila = [...vagas];
  const trabalhar = async () => {
    for (let vaga = fila.shift(); vaga; vaga = fila.shift()) {
      let resultado = await abrir(vaga);
      if (resultado === "invalido") {
        await new Promise((r) => setTimeout(r, esperaMs));
        resultado = await abrir(vaga);
      }
      if (resultado === "invalido") invalidos.add(vaga.id);
      if (resultado === "inconclusivo") inconclusivos++;
    }
  };
  await Promise.all(Array.from({ length: SIMULTANEOS }, trabalhar));

  // Quase tudo inválido de uma vez indica mudança no site, não vagas fechadas.
  if (invalidos.size >= 5 && invalidos.size > vagas.length / 2) {
    return {
      invalidos: new Set(),
      aviso: `${invalidos.size} de ${vagas.length} links pareceram inválidos ao mesmo tempo; nenhuma vaga foi fechada por isso`,
    };
  }
  return {
    invalidos,
    aviso: inconclusivos ? `${inconclusivos} de ${vagas.length} links não puderam ser conferidos` : null,
  };
}
