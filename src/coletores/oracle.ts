import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { comoObjeto, dataOuNula, lerJson, lerJsonOuNulo, semRepetir } from "../http.ts";
import type { Fonte } from "./busca.ts";

const POR_PAGINA = 100;
const PAGINAS = 3;

/** Site de vagas do Oracle Recruiting. */
export function oracle(host: string, site: string): Fonte {
  const api = `https://${host}/hcmRestApi/resources/latest`;
  const primeiro = (dados: unknown) => {
    const { items } = comoObjeto(dados);
    if (!Array.isArray(items)) throw new Error("Formato inesperado: resposta sem itens");
    return items[0] === undefined ? null : comoObjeto(items[0]);
  };
  return {
    async buscar(termo) {
      const vagas: VagaColetada[] = [];
      for (let p = 0; p < PAGINAS; p++) {
        const filtro = `findReqs;siteNumber=${site},limit=${POR_PAGINA},offset=${p * POR_PAGINA},keyword="${termo}"`;
        const dados = primeiro(await lerJson(
          `${api}/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=${encodeURIComponent(filtro)}`,
        ));
        const lista = Array.isArray(dados?.requisitionList) ? dados.requisitionList.map(comoObjeto) : [];
        for (const v of lista) {
          if (typeof v.Title !== "string" || !v.Id) continue;
          const outros = Array.isArray(v.secondaryLocations) ? v.secondaryLocations : [];
          vagas.push({
            id: String(v.Id), titulo: v.Title.trim(), area: "",
            locais: semRepetir([v.PrimaryLocation, ...outros.map((l: unknown) => comoObjeto(l).Name)]),
            url: `https://${host}/hcmUI/CandidateExperience/en/sites/${site}/job/${encodeURIComponent(String(v.Id))}`,
            publicadaEm: dataOuNula(v.PostedDate), descricao: "",
          });
        }
        if (lista.length < POR_PAGINA) break;
      }
      return vagas;
    },
    async detalhar(vaga) {
      const filtro = `ById;Id="${vaga.id}",siteNumber=${site}`;
      const dados = await lerJsonOuNulo(
        `${api}/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=${encodeURIComponent(filtro)}`,
      );
      const v = dados === null ? null : primeiro(dados);
      if (!v) return null;
      const html = (campo: unknown) => (typeof campo === "string" ? textoDoHtml(campo) : "");
      const partes = [
        html(v.ExternalDescriptionStr),
        v.ExternalResponsibilitiesStr ? `Responsibilities:\n${html(v.ExternalResponsibilitiesStr)}` : "",
        v.ExternalQualificationsStr ? `Qualifications:\n${html(v.ExternalQualificationsStr)}` : "",
      ];
      return { ...vaga, descricao: partes.filter(Boolean).join("\n") };
    },
  };
}
