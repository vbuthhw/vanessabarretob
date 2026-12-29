import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { buscarJson, comoObjeto, dataOuNula, linkObrigatorio, semRepetir, textoObrigatorio } from "../http.ts";

/** Job Postings API: https://developers.ashbyhq.com/docs/public-job-posting-api */
export async function coletarAshby(quadro: string): Promise<VagaColetada[]> {
  const dados = comoObjeto(
    await buscarJson(`https://api.ashbyhq.com/posting-api/job-board/${quadro}`),
  );
  if (!Array.isArray(dados.jobs)) throw new Error("Formato inesperado: resposta sem a lista de vagas");

  return dados.jobs
    .map(comoObjeto)
    .filter((vaga) => vaga.isListed !== false)
    .map((vaga) => {
      const outros = Array.isArray(vaga.secondaryLocations) ? vaga.secondaryLocations : [];
      return {
        id: textoObrigatorio(vaga.id, "id"),
        titulo: textoObrigatorio(vaga.title, "title"),
        area: semRepetir([vaga.department, vaga.team]).join(" / "),
        locais: semRepetir([vaga.location, ...outros.map((l: unknown) => comoObjeto(l).location)]),
        url: linkObrigatorio(vaga.jobUrl, "jobUrl"),
        publicadaEm: dataOuNula(vaga.publishedAt),
        descricao:
          typeof vaga.descriptionHtml === "string"
            ? textoDoHtml(vaga.descriptionHtml)
            : typeof vaga.descriptionPlain === "string" ? vaga.descriptionPlain : "",
      };
    });
}
