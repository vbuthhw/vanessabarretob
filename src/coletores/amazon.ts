import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { comoObjeto, dataOuNula, lerJson, lerTextoOuNulo, semRepetir } from "../http.ts";
import type { Fonte } from "./busca.ts";

const SITE = "https://www.amazon.jobs";
const POR_PAGINA = 100;
const PAGINAS = 3;

/** A busca já traz o anúncio completo. */
export const amazon: Fonte = {
  async buscar(termo) {
    const vagas: VagaColetada[] = [];
    for (let p = 0; p < PAGINAS; p++) {
      const dados = comoObjeto(await lerJson(
        `${SITE}/en/search.json?base_query=${encodeURIComponent(termo)}&result_limit=${POR_PAGINA}&offset=${p * POR_PAGINA}&sort=relevant`,
      ));
      if (!Array.isArray(dados.jobs)) throw new Error("Formato inesperado: resposta sem a lista de vagas");
      for (const v of dados.jobs.map(comoObjeto)) {
        const id = v.id_icims ?? v.id;
        if (typeof v.title !== "string" || typeof v.job_path !== "string" || !id) continue;
        const html = (campo: unknown) => (typeof campo === "string" ? textoDoHtml(campo) : "");
        vagas.push({
          id: String(id), titulo: v.title.trim(),
          area: typeof v.job_category === "string" ? v.job_category : "",
          locais: semRepetir([v.normalized_location ?? v.location]),
          url: new URL(v.job_path, SITE).href,
          publicadaEm: dataOuNula(typeof v.posted_date === "string" ? `${v.posted_date} UTC` : null),
          descricao: [
            html(v.description),
            v.basic_qualifications ? `Basic qualifications:\n${html(v.basic_qualifications)}` : "",
            v.preferred_qualifications ? `Preferred qualifications:\n${html(v.preferred_qualifications)}` : "",
          ].filter(Boolean).join("\n"),
        });
      }
      if (dados.jobs.length < POR_PAGINA) break;
    }
    return vagas;
  },
  // Só para vagas que saíram da busca: a página diz se ainda existem.
  async detalhar(vaga) {
    const html = await lerTextoOuNulo(vaga.url);
    return html?.includes(vaga.id) ? { ...vaga, descricao: "", semLeitura: true } : null;
  },
};
