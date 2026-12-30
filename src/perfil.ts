// Lê, no próprio anúncio, o que a pessoa faz e o que a vaga exige.
import { anosDeExperiencia } from "./analise.ts";
import type { VagaClassificada, VagaRadar } from "./radar.ts";

/** Atividade em português, campo de trabalho e como ela aparece nos anúncios. */
export const ATIVIDADES_DO_RADAR: [string, string, RegExp][] = [
  ["programar e colocar sistemas em produção", "engenharia", /\b(?:writ(?:e|ing)|ship(?:ping)?|build(?:ing)?|develop(?:ing)?|deploy(?:ing)?|implement(?:ing)?)\b[^.\n]{0,70}\b(?:code|software|production|applications?|services|systems|tooling|integrations?|features|pipelines?|apis?)\b/i],
  ["desenhar a arquitetura das soluções", "engenharia", /\b(?:design(?:ing)?|architect(?:ing)?|define)\b[^.\n]{0,60}\b(?:architectures?|systems|solutions?|platforms?|infrastructure)\b/i],
  ["manter sistemas rápidos e no ar", "engenharia", /\breliability\b|\blatency\b|\bon[- ]call\b|\bscal(?:e|ing|able|ability)\b[^.\n]{0,40}\b(?:systems?|infrastructure|clusters?|services)\b|\bobservability\b/i],
  ["automatizar processos", "engenharia", /\bautomat(?:e|es|ing|ion|ed)\b/i],
  ["construir agentes de IA", "IA aplicada", /\bagentic\b|\b(?:AI|LLM|autonomous) agents?\b/i],
  ["escrever e testar prompts", "IA aplicada", /\bprompt(?:s|ing| engineering| design)?\b(?!ly)/i],
  ["medir a qualidade dos modelos (evals)", "IA aplicada", /\bevals?\b|\b(?:model|LLM|AI) evaluations?\b|\bevaluation (?:frameworks?|suites?|pipelines?|harness(?:es)?|datasets?)\b|\bevaluat(?:e|ing) (?:\w+ ){0,3}(?:models?|LLMs?)\b|\bbenchmark(?:s|ing)?\b/i],
  ["treinar ou ajustar modelos", "pesquisa", /\bfine[- ]?tun(?:e|ing)\b|\b(?:pre|post)[- ]?training\b|\bRLHF\b|\breinforcement learning\b|\btraining runs?\b|\btrain(?:ing)? (?:\w+ )?models?\b/i],
  ["fazer experimentos e pesquisa", "pesquisa", /\bexperiments?\b|\bhypothes[ie]s\b|\bresearch (?:agenda|directions?|projects?|questions?)\b|\bconduct(?:ing)? research\b|\bpublish/i],
  ["trabalhar diretamente com clientes", "clientes", /\b(?:with|for|to|advis(?:e|ing)|support(?:ing)?|guid(?:e|ing)|help(?:ing)?) (?:\w+[ -]){0,4}(?:customers?|clients?)\b|\bcustomer[- ]facing\b/i],
  ["fazer demonstrações, protótipos e pilotos", "clientes", /\bdemos?\b|\bprototyp(?:e|es|ing)\b|\bproofs?[- ]of[- ]concepts?\b|\bPoCs?\b|\bpilots?\b/i],
  ["vender e negociar contratos", "vendas", /\bquotas?\b|\brevenue\b|\bsales (?:cycles?|pipeline|process)\b|\bclos(?:e|ing) (?:\w+ )?deals?\b|\bnegotiat(?:e|ing|ions?)\b|\bprospect(?:s|ing)\b/i],
  ["ensinar pessoas e produzir guias", "educação", /\bworkshops?\b|\btraining (?:sessions?|programs?|materials?)\b|\bcurricul(?:um|a)\b|\bplaybooks?\b|\benablement\b|\bteach(?:ing)?\b|\btutorials?\b/i],
  ["levar o retorno dos usuários ao produto", "produto", /\bfeedback\b[^.\n]{0,80}\b(?:product|research|engineering|roadmap)\b|\b(?:shape|inform|influence)\b[^.\n]{0,50}\b(?:product|roadmap)\b/i],
  ["definir a estratégia e as prioridades do produto", "produto", /\bproduct (?:strategy|vision|requirements)\b|\broadmaps?\b|\bgo[- ]to[- ]market\b/i],
  ["investigar abusos e mau uso", "risco e segurança", /\babus(?:e|ive)\b|\bmisus(?:e|es)\b|\bharm(?:s|ful)?\b|\bfraud\b|\bbad actors?\b/i],
  ["encontrar falhas e responder a ataques", "risco e segurança", /\bvulnerabilit(?:y|ies)\b|\bincident response\b|\bred[- ]team\w*|\bthreat (?:model|intel|actor|detect)\w*|\bpenetration test/i],
  ["definir políticas e regras de uso", "políticas", /\bpolic(?:y|ies)\b|\bguidelines\b|\bgovernance\b/i],
  ["cuidar de leis, normas e auditorias", "políticas", /\bregulat(?:ory|ions?|ors?)\b|\bcompliance\b|\baudits?\b|\bcontracts?\b/i],
  ["coordenar projetos entre equipes", "gestão", /\bcross[- ]functional\b|\bcoordinat(?:e|ing|ion)\b|\bstakeholders?\b|\bprogram management\b/i],
  ["contratar e liderar pessoas", "gestão", /\b(?:hir(?:e|ing)|recruit(?:ing)?|manag(?:e|ing)|lead(?:ing)?|grow(?:ing)?|build(?:ing)?) (?:and \w+ )?(?:a |an |the |our )?(?:\w+[ -]){0,3}teams?\b|\bpeople management\b/i],
  ["analisar dados e indicadores", "dados", /\bmetrics\b|\bdashboards?\b|\bdata analys[ie]s\b|\banaly[sz](?:e|ing) (?:\w+ ){0,2}data\b|\bKPIs?\b/i],
  ["produzir ou avaliar dados para treinar IA", "dados", /\bannotat(?:e|ion|ors?)\b|\blabel(?:l?ing|ers?)\b|\bhuman data\b|\btraining data\b|\bdata quality\b/i],
  ["criar conteúdo e campanhas", "comunicação", /\bcampaigns?\b|\bstorytelling\b|\bcontent (?:strategy|creation)\b|\bbrand\b|\bpress\b/i],
];

type Secao = "faz" | "pede" | null;
const FIM = /\b(?:benefits?|perks|compensation|salary|logistics|equal opportunity|how we.re different|come work with us|about (?:us|openai|anthropic|the company|the team|our team))\b/i;
const PEDE = /\b(?:good fit|great fit|thrive|qualifications?|requirements?|who you are|you have|you bring|you.ll bring|looking for|strong candidates?|ideal candidate|nice to have|preferred|bonus|about you)\b/i;
const FAZ = /\b(?:responsibilit(?:y|ies)|you will|you.ll|what you.ll do|what you will do|in this role|key duties|you might work on|representative projects)\b/i;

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

const COMUNS = new Set(
  "about above across also and any are being both build building can could each ensure from have help into including like more most must need other our over role should some strong such team teams than that the their them these they this through using very well what when where which while will with within without work working would your experience ability years".split(" "),
);
const palavras = (texto: string) =>
  new Set((texto.toLowerCase().match(/[a-z][a-z+#-]{2,}/g) ?? []).filter((p) => !COMUNS.has(p)));

const TAMANHO = 210;
const encurtar = (t: string) =>
  t.length <= TAMANHO ? t : `${t.slice(0, TAMANHO).replace(/[\s,;:]+\S*$/, "")}…`;

/**
 * Completa cada vaga com atividades, experiência e os trechos que mais a
 * diferenciam: palavras frequentes no cargo e raras no resto da empresa.
 */
export function completarPerfis(
  itens: { vaga: VagaClassificada; bruto: string; limpo: string }[],
): VagaRadar[] {
  const lidos = itens.map((i) => {
    // Só valem itens que não são texto institucional repetido.
    const proprios = new Set(i.limpo.split("\n").map((l) => l.replace(/^[\s•·*–-]+/, "").trim()));
    const s = secoes(i.bruto);
    return {
      ...i,
      faz: s.faz.filter((l) => proprios.has(l)),
      pede: s.pede.filter((l) => proprios.has(l)),
      termos: palavras(i.limpo),
    };
  });
  const noTotal = new Map<string, number>();
  const noCargo = new Map<string, { n: number; termos: Map<string, number> }>();
  for (const { vaga, termos } of lidos) {
    const grupo = noCargo.get(vaga.cargo) ?? { n: 0, termos: new Map<string, number>() };
    noCargo.set(vaga.cargo, grupo);
    grupo.n++;
    for (const t of termos) {
      noTotal.set(t, (noTotal.get(t) ?? 0) + 1);
      grupo.termos.set(t, (grupo.termos.get(t) ?? 0) + 1);
    }
  }

  return lidos.map(({ vaga, limpo, faz, pede }) => {
    const grupo = noCargo.get(vaga.cargo)!;
    const nota = (linha: string) => {
      const ps = [...palavras(linha)];
      const soma = ps.reduce((s, p) => {
        const fora = noTotal.get(p) ?? 1;
        return s + ((grupo.termos.get(p) ?? 0) / grupo.n) * Math.log((lidos.length + 1) / fora);
      }, 0);
      return soma / Math.sqrt(ps.length + 4);
    };
    const melhores = (linhas: string[], quantas: number) =>
      linhas
        .filter((l) => l.length >= 35)
        .map((l) => ({ l, n: nota(l) }))
        .sort((a, b) => b.n - a.n)
        .slice(0, quantas)
        .map(({ l }) => encurtar(l));
    const quantas = vaga.tipo === "Emerging" ? 3 : vaga.tipo === "New Demand" ? 2 : 0;
    const base = faz.length ? faz.join("\n") : limpo;
    return {
      ...vaga,
      atividades: ATIVIDADES_DO_RADAR.filter(([, , regra]) => regra.test(base)).map(([nome]) => nome),
      anos: anosDeExperiencia(limpo),
      faz: melhores(faz, quantas),
      pede: melhores(pede, quantas ? 2 : 0),
    };
  });
}
