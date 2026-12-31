import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { comoObjeto, dataOuNula, lerJson, semRepetir } from "../http.ts";
import type { Fonte } from "./busca.ts";
import { lerPaginaDaVaga } from "./paginas.ts";

const SITE = "https://careers.bankofamerica.com";

/** Site de carreiras do próprio banco: a lista vem inteira em uma chamada. */
export const bankOfAmerica: Fonte = {
  termos: ["todas"],
  async buscar() {
    // "rows" é a posição final, não o tamanho da página.
    const dados = comoObjeto(await lerJson(`${SITE}/services/jobssearchservlet?start=0&rows=5000&search=getAllJobs`));
    if (!Array.isArray(dados.jobsList)) throw new Error("Formato inesperado: resposta sem a lista de vagas");
    return dados.jobsList.map(comoObjeto).flatMap((v): VagaColetada[] => {
      const { postingTitle: titulo, jcrURL: caminho, jobRequisitionId: id } = v;
      if (typeof titulo !== "string" || typeof caminho !== "string" || !caminho.startsWith("/") || !id) return [];
      return [{
        id: String(id), titulo: textoDoHtml(titulo), area: "", url: SITE + caminho,
        locais: semRepetir([semRepetir([v.city, v.state, v.country]).join(", ")]),
        publicadaEm: dataOuNula(typeof v.postedDate === "string" ? `${v.postedDate} UTC` : null), descricao: "",
      }];
    });
  },
  detalhar: async (vaga) => {
    const lida = await lerPaginaDaVaga(vaga);
    return lida && { ...lida, titulo: vaga.titulo, locais: vaga.locais.length ? vaga.locais : lida.locais, publicadaEm: vaga.publicadaEm ?? lida.publicadaEm };
  },
};
