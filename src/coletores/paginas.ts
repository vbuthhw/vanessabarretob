// Sites próprios: acha as vagas pelo mapa do site e lê a página de cada uma.
import type { VagaColetada } from "../tipos.ts";
import { textoDoHtml } from "../analise.ts";
import { comoObjeto, dataOuNula, ErroHttp, lerTexto, lerTextoOuNulo, semRepetir } from "../http.ts";
import { robotsDe } from "../robos.ts";
import type { Fonte } from "./busca.ts";

const MAPAS_LIDOS = 25;
const ENCERRADA = /position is already filled|no longer (?:available|accepting|open)|job is closed|n['’]est plus (?:disponible|en ligne)|(?:déjà|deja) pourvue?/i;

interface Opcoes {
  origem: string;
  /** Endereço de uma vaga; o grupo 1 é o código dela. */
  padrao: RegExp;
  /** Páginas que listam vagas, além do mapa do site. */
  listas?: string[];
  mapas?: string[];
  /** O endereço não traz o título. */
  semTitulo?: boolean;
}

/** Dados estruturados (schema.org) que a página publica para buscadores. */
export function vagaEstruturada(html: string): Record<string, unknown> | null {
  for (const [, json] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const lido: unknown = JSON.parse(json!);
      const itens = [lido, comoObjeto(lido)["@graph"]].flat().map(comoObjeto);
      const vaga = itens.find((i) => [i["@type"]].flat().includes("JobPosting"));
      if (vaga) return vaga;
    } catch { /* outro bloco pode servir */ }
  }
  return null;
}

const limpar = (html: string) =>
  textoDoHtml(html.replace(/<(script|style|nav|header|footer|noscript|svg)\b[\s\S]*?<\/\1>/gi, " "));

function locaisDe(vaga: Record<string, unknown>): string[] {
  return semRepetir([vaga.jobLocation].flat().map((l) => {
    const e = comoObjeto(comoObjeto(l).address);
    const pais = typeof e.addressCountry === "string" ? e.addressCountry : comoObjeto(e.addressCountry).name;
    return semRepetir([e.addressLocality, pais]).join(", ") || comoObjeto(l).name;
  }));
}

/** null se a vaga fechou. "semTitulo": só confia nos dados estruturados. */
export async function lerPaginaDaVaga(vaga: VagaColetada, semTitulo = false): Promise<VagaColetada | null> {
  const html = await lerTextoOuNulo(vaga.url);
  if (html === null) return null;
  const texto = limpar(html);
  if (ENCERRADA.test(texto)) return null;
  const v = vagaEstruturada(html);
  if (v && typeof v.title === "string" && typeof v.description === "string") {
    if (typeof v.validThrough === "string" && Date.parse(v.validThrough) < Date.now()) return null;
    return {
      ...vaga, titulo: textoDoHtml(v.title), locais: locaisDe(v),
      publicadaEm: dataOuNula(v.datePosted), descricao: textoDoHtml(v.description),
    };
  }
  const titulo = textoDoHtml(/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? "").replace(/\n+/g, " ");
  if (!titulo || semTitulo) throw new ErroHttp("Formato inesperado: vaga sem título", 0);
  return { ...vaga, titulo, descricao: texto };
}

export function paginas({ origem, padrao, listas = [], mapas = [], semTitulo = false }: Opcoes): Fonte {
  const enderecos = async (): Promise<Set<string>> => {
    const achados = new Set<string>();
    const guardar = (texto: string, regra: RegExp) => {
      for (const [, bruto] of texto.matchAll(regra)) {
        try {
          const url = new URL(bruto!.trim().replace(/&amp;/g, "&"), origem);
          if (url.origin === origem && padrao.test(url.pathname)) achados.add(origem + url.pathname);
        } catch { /* endereço inválido */ }
      }
    };
    let erro: unknown;
    const doRobots = (await robotsDe(origem)).mapas;
    const fila = semRepetir(mapas.length ? mapas : doRobots.length ? doRobots : [`${origem}/sitemap.xml`]);
    for (let i = 0; i < fila.length && i < MAPAS_LIDOS; i++) {
      try {
        const xml = await lerTexto(fila[i]!);
        if (/<sitemapindex/i.test(xml)) {
          for (const [, filho] of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)) {
            const url = filho!.replace(/&amp;/g, "&");
            if (new URL(url).origin === origem && !fila.includes(url)) fila.push(url);
          }
          // Os mapas que falam de vagas vêm antes.
          const deVagas = (u: string) => Number(/job|offer|offre|career/i.test(new URL(u).pathname));
          fila.push(...fila.splice(i + 1).sort((a, b) => deVagas(b) - deVagas(a)));
        } else guardar(xml, /<loc>\s*([^<]+?)\s*<\/loc>/gi);
      } catch (e) { erro = e; }
    }
    for (const lista of listas) {
      try { guardar(await lerTexto(lista), /href="([^"]+)"/gi); } catch (e) { erro = e; }
    }
    if (!achados.size) throw erro ?? new Error("Não encontrei a lista de vagas no site");
    return achados;
  };

  return {
    termos: ["todas"],
    tituloNoDetalhe: semTitulo,
    async buscar() {
      const vagas = new Map<string, VagaColetada>();
      for (const url of await enderecos()) {
        const id = padrao.exec(new URL(url).pathname)?.[1];
        if (!id || (vagas.has(id) && !url.includes("/en/"))) continue;
        const nome = decodeURIComponent(url.replace(/\/$/, "").split("/").at(-1)!).replace(/-+/g, " ");
        vagas.set(id, { id, titulo: nome, area: "", locais: [], url, publicadaEm: null, descricao: "" });
      }
      return [...vagas.values()];
    },
    detalhar: (vaga) => lerPaginaDaVaga(vaga, semTitulo),
  };
}
