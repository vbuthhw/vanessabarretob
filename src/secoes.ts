import { comPortugues, FAZ_PT, FIM_PT, PEDE_PT } from "./portugues.ts";

// Separa, no anúncio, o que a pessoa faz do que a vaga exige.
type Secao = "faz" | "pede" | null;
const FIM = comPortugues(/\b(?:benefits?|perks|compensation|salary|logistics|equal opportunity|how we.re different|come work with us|about (?:us|openai|anthropic|nu|nubank|the company|the team|our team))\b/i, FIM_PT);
const PEDE = comPortugues(/\b(?:good fit|great fit|thrive|qualifications?|requirements?|who you are|you have|you bring|you.ll bring|looking for|strong candidates?|ideal candidate|nice to have|preferred|bonus|about you)\b/i, PEDE_PT);
const FAZ = comPortugues(/\b(?:responsibilit(?:y|ies)|you will|you.ll|what you.ll do|what you will do|in this role|you.re expected to|you are expected to|key duties|you might work on|representative projects)\b/i, FAZ_PT);

/** Itens das seções de responsabilidades e de requisitos do anúncio. */
export function secoes(texto: string): { faz: string[]; pede: string[] } {
  const achado = { faz: [] as string[], pede: [] as string[] };
  let atual: Secao = null;
  for (const bruta of texto.split("\n")) {
    const linha = bruta.replace(/^[\s•·*–-]+/, "").trim();
    if (!linha) continue;
    const doisPontos = /:$/.test(linha) && linha.length <= 140;
    const curta = linha.length <= 60 && !/[.;,]$/.test(linha);
    if (doisPontos || curta) {
      const nova: Secao | undefined = FIM.test(linha) ? null : PEDE.test(linha) ? "pede" : FAZ.test(linha) ? "faz" : undefined;
      // Sem os dois pontos, só vale como título se mudar de seção.
      if (nova !== undefined && (doisPontos || nova !== atual)) {
        atual = nova;
        continue;
      }
    }
    if (atual) achado[atual].push(linha);
  }
  return achado;
}

/** Seções sem o texto institucional, que já saiu de "limpo" (os títulos saem junto). */
export function secoesProprias(bruto: string, limpo: string): { faz: string[]; pede: string[] } {
  const proprios = new Set(limpo.split("\n").map((l) => l.replace(/^[\s•·*–-]+/, "").trim()));
  const s = secoes(bruto);
  return { faz: s.faz.filter((l) => proprios.has(l)), pede: s.pede.filter((l) => proprios.has(l)) };
}
