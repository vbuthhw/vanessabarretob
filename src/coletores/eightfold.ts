import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { comoObjeto, ErroHttp, irDevagar, lerJson, lerJsonOuNulo, semRepetir } from "../http.ts";
import type { Fonte } from "./busca.ts";

const PAGINAS = 5; // de 10 vagas

/** Site de vagas do Eightfold: tenta o formato atual e depois o anterior. */
export function eightfold(host: string, dominio: string, opcoes: { intervalo?: number; termos?: string[] } = {}): Fonte {
  if (opcoes.intervalo) irDevagar(host, opcoes.intervalo);
  const d = `domain=${dominio}`;
  let antigo = false;
  const pagina = async (termo: string, inicio: number): Promise<unknown[]> => {
    const q = `${d}&query=${encodeURIComponent(termo)}&start=${inicio}`;
    if (!antigo) {
      try {
        const { positions } = comoObjeto(comoObjeto(await lerJson(`https://${host}/api/pcsx/search?${q}&location=`)).data);
        if (Array.isArray(positions)) return positions;
        throw new Error("Formato inesperado: resposta sem a lista de vagas");
      } catch (erro) {
        if (!(erro instanceof ErroHttp) || ![400, 403, 404].includes(erro.status)) throw erro;
        antigo = true;
      }
    }
    const { positions } = comoObjeto(await lerJson(`https://${host}/api/apply/v2/jobs?${q}&num=10`));
    if (!Array.isArray(positions)) throw new Error("Formato inesperado: resposta sem a lista de vagas");
    return positions;
  };
  return {
    termos: opcoes.termos,
    async buscar(termo) {
      const vagas: VagaColetada[] = [];
      for (let p = 0; p < PAGINAS; p++) {
        const lista = (await pagina(termo, p * 10)).map(comoObjeto);
        for (const v of lista) {
          if (typeof v.name !== "string" || !v.id) continue;
          const segundos = Number(v.postedTs ?? v.t_create);
          vagas.push({
            id: String(v.id), titulo: v.name.trim(),
            area: typeof v.department === "string" ? v.department : "",
            locais: semRepetir(Array.isArray(v.locations) && v.locations.length ? v.locations : [v.location]),
            url: `https://${host}/careers/job/${encodeURIComponent(String(v.id))}`,
            publicadaEm: segundos > 0 ? new Date(segundos * 1000).toISOString() : null, descricao: "",
          });
        }
        if (lista.length < 10) break;
      }
      return vagas;
    },
    async detalhar(vaga) {
      const id = encodeURIComponent(vaga.id);
      const dados = await lerJsonOuNulo(antigo
        ? `https://${host}/api/apply/v2/jobs/${id}?${d}`
        : `https://${host}/api/pcsx/position_details?position_id=${id}&${d}`);
      if (dados === null) return null;
      const v = antigo ? comoObjeto(dados) : comoObjeto(comoObjeto(dados).data);
      const html = v.jobDescription ?? v.job_description;
      if (typeof html !== "string") throw new Error("Formato inesperado: vaga sem descrição");
      return { ...vaga, descricao: textoDoHtml(html) };
    },
  };
}
