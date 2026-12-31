import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { comoObjeto, dataOuNula, lerJson, lerJsonOuNulo, semRepetir } from "../http.ts";
import type { Fonte } from "./busca.ts";

const POR_PAGINA = 20; // limite do Workday
const PAGINAS = 5;

/** Site de vagas do Workday. "pagina" é o endereço público, que recebe o caminho da vaga. */
export function workday(host: string, empresa: string, site: string, pagina = `https://${host}/${site}`): Fonte {
  const api = `https://${host}/wday/cxs/${empresa}/${site}`;
  return {
    async buscar(termo) {
      const vagas: VagaColetada[] = [];
      for (let p = 0; p < PAGINAS; p++) {
        const dados = comoObjeto(await lerJson(`${api}/jobs`, {
          appliedFacets: {}, limit: POR_PAGINA, offset: p * POR_PAGINA, searchText: termo,
        }));
        if (!Array.isArray(dados.jobPostings)) throw new Error("Formato inesperado: resposta sem a lista de vagas");
        for (const item of dados.jobPostings.map(comoObjeto)) {
          const { title, externalPath, locationsText } = item;
          if (typeof title !== "string" || typeof externalPath !== "string") continue;
          vagas.push({
            id: /_([^_/]+)$/.exec(externalPath)?.[1] ?? externalPath,
            titulo: title.trim(), area: "", url: pagina + externalPath, publicadaEm: null, descricao: "",
            locais: typeof locationsText === "string" && !/^\d+ /.test(locationsText) ? [locationsText] : [],
          });
        }
        if (dados.jobPostings.length < POR_PAGINA) break;
      }
      return vagas;
    },
    async detalhar(vaga) {
      const dados = await lerJsonOuNulo(api + vaga.url.slice(pagina.length));
      if (dados === null) return null;
      const info = comoObjeto(comoObjeto(dados).jobPostingInfo);
      if (typeof info.jobDescription !== "string") throw new Error("Formato inesperado: vaga sem descrição");
      const outros = Array.isArray(info.additionalLocations) ? info.additionalLocations : [];
      return {
        ...vaga,
        titulo: typeof info.title === "string" ? info.title.trim() : vaga.titulo,
        locais: semRepetir([info.location, ...outros]),
        publicadaEm: dataOuNula(info.startDate),
        descricao: textoDoHtml(info.jobDescription),
      };
    },
  };
}
