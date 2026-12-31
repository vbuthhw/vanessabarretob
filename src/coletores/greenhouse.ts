import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { buscarJson, comoObjeto, dataOuNula, linkObrigatorio, semRepetir, textoObrigatorio } from "../http.ts";

/** Job Board API: https://developers.greenhouse.io/job-board */
export async function coletarGreenhouse(quadro: string, linkDoGreenhouse = false): Promise<VagaColetada[]> {
  const dados = comoObjeto(
    await buscarJson(`https://boards-api.greenhouse.io/v1/boards/${quadro}/jobs?content=true`),
  );
  if (!Array.isArray(dados.jobs)) throw new Error("Formato inesperado: resposta sem a lista de vagas");

  const total = comoObjeto(dados.meta).total;
  if (typeof total === "number" && total !== dados.jobs.length) {
    throw new Error(`Resposta incompleta: ${dados.jobs.length} de ${total} vagas`);
  }

  return dados.jobs.map((item: unknown) => {
    const vaga = comoObjeto(item);
    const areas = Array.isArray(vaga.departments) ? vaga.departments : [];
    const local = comoObjeto(vaga.location).name;
    const id = textoObrigatorio(vaga.id, "id");
    return {
      id,
      titulo: textoObrigatorio(vaga.title, "title"),
      area: semRepetir(areas.map((a: unknown) => comoObjeto(a).name)).join(" / "),
      locais: semRepetir(typeof local === "string" ? local.split(/[|;]/) : []),
      url: linkDoGreenhouse
        ? `https://job-boards.greenhouse.io/${quadro}/jobs/${encodeURIComponent(id)}`
        : linkObrigatorio(vaga.absolute_url, "absolute_url"),
      publicadaEm: dataOuNula(vaga.first_published),
      descricao: typeof vaga.content === "string" ? textoDoHtml(vaga.content) : "",
    };
  });
}
