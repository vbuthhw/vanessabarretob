import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { comoObjeto, dataOuNula, lerTexto, lerTextoOuNulo, semRepetir } from "../http.ts";
import type { Fonte } from "./busca.ts";

const SITE = "https://jobs.apple.com";
const PAGINAS = 4; // de 20 vagas

/** Primeiro objeto, em qualquer nível, que tenha o campo pedido. */
function comCampo(valor: unknown, campo: string): Record<string, unknown> | null {
  if (valor === null || typeof valor !== "object") return null;
  if (!Array.isArray(valor) && campo in valor) return valor as Record<string, unknown>;
  for (const filho of Object.values(valor)) {
    const achado = comCampo(filho, campo);
    if (achado) return achado;
  }
  return null;
}

/** Os dados vêm na própria página, dentro de JSON.parse("..."). */
export function dadosDaPagina(html: string): unknown {
  const texto = /__staticRouterHydrationData\s*=\s*JSON\.parse\(("(?:[^"\\]|\\.)*")\)/.exec(html)?.[1];
  if (!texto) throw new Error("Formato inesperado: página sem os dados das vagas");
  return JSON.parse(JSON.parse(texto) as string);
}

export const apple: Fonte = {
  async buscar(termo) {
    const vagas: VagaColetada[] = [];
    for (let p = 1; p <= PAGINAS; p++) {
      const lista = comCampo(
        dadosDaPagina(await lerTexto(`${SITE}/en-us/search?search=${encodeURIComponent(termo)}&page=${p}`)), "searchResults",
      )?.searchResults;
      if (!Array.isArray(lista)) throw new Error("Formato inesperado: resposta sem a lista de vagas");
      for (const v of lista.map(comoObjeto)) {
        const id = v.positionId ?? v.id;
        if (typeof v.postingTitle !== "string" || !id) continue;
        const nome = typeof v.transformedPostingTitle === "string" ? `/${v.transformedPostingTitle}` : "";
        const time = comoObjeto(v.team).teamName;
        vagas.push({
          id: String(id), titulo: v.postingTitle.trim(), area: typeof time === "string" ? time : "",
          locais: semRepetir((Array.isArray(v.locations) ? v.locations : []).map((l: unknown) => comoObjeto(l).name)),
          url: `${SITE}/en-us/details/${encodeURIComponent(String(id))}${nome}`,
          publicadaEm: dataOuNula(v.postDateInGMT), descricao: "",
        });
      }
      if (lista.length < 20) break;
    }
    return vagas;
  },
  async detalhar(vaga) {
    const html = await lerTextoOuNulo(vaga.url);
    if (html === null) return null;
    const v = comCampo(dadosDaPagina(html), "minimumQualifications");
    if (!v) throw new Error("Formato inesperado: vaga sem descrição");
    const parte = (titulo: string, campo: unknown) =>
      typeof campo === "string" && campo ? `${titulo}${textoDoHtml(campo)}` : "";
    return {
      ...vaga,
      descricao: [
        parte("", v.jobSummary), parte("Responsibilities:\n", v.description), parte("", v.responsibilities),
        parte("Minimum qualifications:\n", v.minimumQualifications),
        parte("Preferred qualifications:\n", v.preferredQualifications),
      ].filter(Boolean).join("\n"),
    };
  },
};
