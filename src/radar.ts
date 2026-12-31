import type { VagaColetada } from "./tipos.ts";
import { carreiraDe, SKILLS, VERSAO_ANALISE } from "./analise.ts";
import { comPortugues, SKILLS_PT } from "./portugues.ts";
import { motivoDeNovaCarreira, nomeDoCargo } from "./cargos.ts";
import { ehVagaDeCyber, tituloEmIngles } from "./filtro.ts";

export type TipoRadar = "Traditional" | "Emerging" | "New Demand" | "Not analyzed";

export interface VagaRadar {
  titulo: string;
  /** Nome do cargo sem nível nem especialidade: é o que junta as vagas. */
  cargo: string;
  /** Por que o nome do cargo sugere uma carreira nova. */
  motivoNova: string | null;
  url: string;
  publicadaEm: string | null;
  familia: string | null;
  /** Código do cargo de referência no O*NET, quando há um equivalente claro. */
  onet: string | null;
  tipo: TipoRadar;
  /** Temas novos encontrados no anúncio. */
  temas: string[];
  /** Trecho curto do anúncio (ou o título) que motivou a classificação. */
  evidencia: string | null;
  skills: string[];
  /** O que a pessoa faz, em português. */
  atividades: string[];
  /** Maior tempo de experiência pedido, em anos. */
  anos: number | null;
  /** Trechos originais das responsabilidades que mais diferenciam a vaga. */
  faz: string[];
  /** Trechos originais dos requisitos. */
  pede: string[];
}

/** Antes de ler as responsabilidades e os requisitos. */
export type VagaClassificada = Omit<VagaRadar, "atividades" | "anos" | "faz" | "pede">;

export interface VagaFechada {
  titulo: string;
  cargo: string;
  url: string;
  publicadaEm: string | null;
  fechadaEm: string;
  /** Dias entre a publicação e o fechamento. */
  dias: number | null;
}

/** Retrato de uma semana: vagas e skills por família. */
export interface Semana {
  /** Segunda-feira da semana, AAAA-MM-DD. */
  inicio: string;
  familias: Record<string, { vagas: number; skills: Record<string, number> }>;
  /** Vagas abertas por cargo. */
  cargos?: Record<string, number>;
}

export interface EstadoRadar {
  coletadoEm: string;
  avisoLinks: string | null;
  /** Regras com que as vagas foram lidas. */
  versao?: number;
  /** Quando o radar passou a registrar fechamentos. */
  fechamentosDesde?: string;
  vagas: VagaRadar[];
  fechadas?: VagaFechada[];
  semanas: Semana[];
}

/** O*NET (CC BY 4.0): título oficial de cada código usado. */
export const ONET: Record<string, string> = {
  "11-3021.00": "Computer and Information Systems Managers",
  "13-1041.00": "Compliance Officers",
  "13-1071.00": "Human Resources Specialists",
  "13-1082.00": "Project Management Specialists",
  "13-1111.00": "Management Analysts",
  "13-1161.00": "Market Research Analysts and Marketing Specialists",
  "13-2011.00": "Accountants and Auditors",
  "13-2051.00": "Financial and Investment Analysts",
  "15-1212.00": "Information Security Analysts",
  "15-1221.00": "Computer and Information Research Scientists",
  "15-1232.00": "Computer User Support Specialists",
  "15-1252.00": "Software Developers",
  "15-1255.00": "Web and Digital Interface Designers",
  "15-1299.04": "Penetration Testers",
  "15-1299.05": "Information Security Engineers",
  "15-1299.08": "Computer Systems Engineers/Architects",
  "15-2051.00": "Data Scientists",
  "17-2061.00": "Computer Hardware Engineers",
  "19-3011.00": "Economists",
  "23-1011.00": "Lawyers",
  "23-2011.00": "Paralegals and Legal Assistants",
  "41-4011.00":
    "Sales Representatives, Wholesale and Manufacturing, Technical and Scientific Products",
  "41-9031.00": "Sales Engineers",
  "43-6011.00": "Executive Secretaries and Executive Administrative Assistants",
};

const CYBER = "Cybersecurity";
const PESQUISA_IA = "AI & ML Research";

// Regras sobre o título normalizado; a primeira que combinar vale.
// Sem código: não há um equivalente claro no O*NET.
const FAMILIAS: [string, RegExp, string | null][] = [
  ["Product Management", /\bproduct (manager|management|lead|owner)\b/, null],
  ["Program & Project Management", /\b(program|project) (manager|management|lead)\b|\btpm\b/, "13-1082.00"],
  ["Design & User Research", /\b(designer|design (lead|manager|engineer)|ux|user research\w*)\b/, "15-1255.00"],
  ["Legal", /\bparalegal\b/, "23-2011.00"],
  ["Legal", /\b(counsel|attorney|lawyer|legal)\b/, "23-1011.00"],
  ["People & Recruiting", /\b(recruit\w*|sourcer|talent|people|human resources|hr|compensation|benefits)\b/, "13-1071.00"],
  ["Finance & Accounting", /\b(account(ant|ing)|audit\w*|tax|payroll|controller)\b/, "13-2011.00"],
  ["Finance & Accounting", /\b(finance|financial|treasury|fp a|investor)\b/, "13-2051.00"],
  ["Sales & Partnerships", /\b((solutions?|sales) (engineer\w*|architect\w*|consultant)|ai architect\w*)\b/, "41-9031.00"],
  ["Sales & Partnerships", /\b(account (executive|director|manager)|sales|business development|partnerships?|partner (manager|lead)|gtm|go to market)\b/, "41-4011.00"],
  ["Customer Support & Success", /\b(support (engineer|specialist)|technical support|it support|help ?desk)\b/, "15-1232.00"],
  ["Customer Support & Success", /\b(customer|support)\b/, null],
  ["Marketing & Communications", /\b(marketing|brand|communications|content|social media|events?|copywriter)\b/, "13-1161.00"],
  ["Policy & Economics", /\beconomi(st|sts|cs)\b/, "19-3011.00"],
  ["Policy & Economics", /\b(policy|public affairs|government (affairs|relations))\b/, null],
  ["Risk & Compliance", /\b(compliance|risk)\b/, "13-1041.00"],
  [PESQUISA_IA, /\b(research (scientist|engineer|lead|manager)|researcher|machine learning|ml|pre ?training|reinforcement learning|applied scientist)\b/, "15-1221.00"],
  ["Data & Analytics", /\b(data (scien\w+|engineer\w*|analy\w+)|analytics)\b/, "15-2051.00"],
  ["Hardware & Data Centers", /\b(hardware|silicon|asic|chip|electrical|mechanical|data ?cent(er|re)s?)\b/, "17-2061.00"],
  ["Engineering Management", /\b(engineering manager|(head|director|vp) of engineering|manager (of )?engineering)\b/, "11-3021.00"],
  ["Infrastructure & Systems", /\b(infrastructure|site reliability|sre|systems? engineer\w*|network|devops|platform engineer\w*|cloud)\b/, "15-1299.08"],
  ["Software Engineering", /\b(software|developer|engineer\w*|full ?stack|back ?end|front ?end|member of technical staff)\b/, "15-1252.00"],
  ["Infrastructure & Systems", /\barchitect\w*\b/, "15-1299.08"],
  ["Operations & Administration", /\b(executive (business partner|assistant)|administrative|office (manager|coordinator))\b/, "43-6011.00"],
  ["Operations & Administration", /\b(operations|strategy|chief of staff|business analyst)\b/, "13-1111.00"],
];

function familiaDe(vaga: { titulo: string; area: string }): [string, string | null] | null {
  const titulo = tituloEmIngles(vaga.titulo);
  if (ehVagaDeCyber({ titulo: vaga.titulo, area: "" })) {
    if (/\b(penetration|pentest\w*|red team\w*|offensive)\b/.test(titulo)) return [CYBER, "15-1299.04"];
    return [CYBER, /\bengineer\w*\b/.test(titulo) ? "15-1299.05" : "15-1212.00"];
  }
  const achada = FAMILIAS.find(([, regra]) => regra.test(titulo));
  return achada ? [achada[0], achada[2]] : null;
}

const comRegrasEmPortugues = (lista: [string, RegExp][]) =>
  lista.map(([nome, regra]): [string, RegExp] => [nome, comPortugues(regra, SKILLS_PT[nome])]);

/** Temas novos que um cargo conhecido pode passar a pedir. */
const TEMAS = comRegrasEmPortugues([
  ["AI agents", /\bagentic\b|\b(?:AI|LLM|autonomous) agents?\b/gi],
  ["Large language models (LLMs)", /\bLLMs?\b|\blarge language models?\b/gi],
  ["Prompt engineering", /\bprompt(?:ing| engineering| design)\b/gi],
  ["Model evaluations (evals)", /\bevals\b|\bmodel evaluations?\b/gi],
  ["Working with AI tools", /\b(?:using|use|leverag(?:e|ing)) (?:AI|LLMs|Claude|ChatGPT|Codex|Copilot)\b|\bAI[- ](?:tools?|assisted|tooling|native)\b|\bClaude Code\b/gi],
  ["Retrieval-augmented generation (RAG)", /\bRAG\b|\bretrieval[- ]augmented\b/g],
  ["Model Context Protocol (MCP)", /\bMCP\b|\bModel Context Protocol\b/g],
  ["Fine-tuning & RLHF", /\bfine[- ]?tun(?:e|ed|ing)\b|\bRLHF\b/gi],
  ["AI governance & safety", /\bAI (?:governance|safety|policy|ethics|regulations?)\b|\bresponsible AI\b|\bEU AI Act\b/gi],
  ["AI security", /\b(?:AI|LLM|ML|model|agent) security\b|\bprompt injections?\b|\bjailbreak(?:s|ing)?\b/gi],
]);

const OUTRAS_SKILLS = comRegrasEmPortugues([
  ["Machine learning", /\bmachine learning\b/gi],
  ["PyTorch", /\bpytorch\b/gi],
  ["JAX", /\bJAX\b/g],
  ["GPU/Aceleradores", /\bGPUs?\b|\bTPUs?\b|\baccelerators\b/g],
  ["Sistemas distribuídos", /\bdistributed (?:systems?|computing|training)\b/gi],
  ["React", /\bReact\b/g],
  ["Node.js", /\bnode\.?js\b/gi],
  ["Spark", /\bSpark\b/g],
  ["Airflow", /\bairflow\b/gi],
  ["dbt", /\bdbt\b/g],
  ["Tableau/Looker", /\btableau\b|\blooker\b/gi],
  ["Excel/Planilhas", /\bExcel\b(?! (?:at|in)\b)|\bspreadsheets?\b|\bGoogle Sheets\b/g],
  ["Estatística", /\bstatistic(?:s|al)\b/gi],
  ["Testes A/B", /\bA\/B test(?:s|ing)?\b/gi],
  ["Salesforce", /\bsalesforce\b/gi],
  ["Figma", /\bfigma\b/gi],
  ["SaaS", /\bSaaS\b/gi],
  ["Negociação", /\bnegotiat(?:e|ing|ions?)\b/gi],
  ["Gestão de stakeholders", /\bstakeholder(?:s| management)?\b/gi],
  ["GAAP", /\bGAAP\b/g],
  ["Datacenters", /\bdata ?cent(?:er|re)s?\b/gi],
]);
const TODAS_AS_SKILLS = [...SKILLS, ...OUTRAS_SKILLS, ...TEMAS];

const TAMANHO_DO_TRECHO = 170;

/** Frase do anúncio em que o tema aparece, encurtada sem cortar palavras. */
function trecho(texto: string, posicao: number): string {
  const inicioFrase = Math.max(
    texto.lastIndexOf("\n", posicao - 1), texto.lastIndexOf(". ", posicao - 1) + 1, 0,
  );
  const fins = [texto.indexOf("\n", posicao), texto.indexOf(". ", posicao) + 1].filter((i) => i > 0);
  const fim = fins.length ? Math.min(...fins) : texto.length;
  if (fim - inicioFrase <= TAMANHO_DO_TRECHO) return texto.slice(inicioFrase, fim).trim();
  const inicio = Math.max(inicioFrase, posicao - TAMANHO_DO_TRECHO / 2);
  const corte = texto.slice(inicio, Math.min(fim, inicio + TAMANHO_DO_TRECHO));
  const antes = inicio > inicioFrase;
  const depois = inicio + TAMANHO_DO_TRECHO < fim;
  return (
    (antes ? "…" : "") +
    corte.replace(antes ? /^\S*\s/ : /^\s+/, "").replace(depois ? /\s\S*$/ : /\s+$/, "") +
    (depois ? "…" : "")
  );
}

export function classificar(vaga: VagaColetada, texto: string, faz: string[] = []): VagaClassificada {
  const achada = familiaDe(vaga);
  const familia = achada?.[0] ?? null;
  const emergente =
    motivoDeNovaCarreira(vaga.titulo) !== null ||
    (familia === CYBER && carreiraDe(vaga.titulo, texto, faz).tipo === "nova");

  // Em pesquisa de IA esses temas são o próprio trabalho, não uma novidade.
  const temas = familia === PESQUISA_IA ? [] : TEMAS.map(([nome, regra]) => {
    const achados = [...texto.matchAll(regra)];
    return { nome, vezes: achados.length, posicao: achados[0]?.index ?? 0 };
  }).filter((t) => t.vezes > 0).sort((a, b) => b.vezes - a.vezes);
  // Uma única menção pode ser só contexto sobre a empresa.
  const pedeAlgoNovo = temas.reduce((soma, t) => soma + t.vezes, 0) >= 2;

  let tipo: TipoRadar = "Traditional";
  if (emergente) tipo = "Emerging";
  else if (!familia) tipo = "Not analyzed";
  else if (pedeAlgoNovo) tipo = "New Demand";

  const principal = temas[0];
  let evidencia: string | null = null;
  if (tipo === "Emerging") evidencia = vaga.titulo;
  if (tipo === "New Demand" && principal) evidencia = trecho(texto, principal.posicao);

  const cargo = nomeDoCargo(vaga.titulo);
  return {
    titulo: vaga.titulo,
    cargo,
    motivoNova: motivoDeNovaCarreira(cargo),
    url: vaga.url,
    publicadaEm: vaga.publicadaEm,
    familia,
    onet: achada?.[1] ?? null,
    tipo,
    temas: tipo === "New Demand" || tipo === "Emerging" ? temas.map((t) => t.nome) : [],
    evidencia,
    skills: TODAS_AS_SKILLS.filter(([, regra]) => texto.search(regra) >= 0).map(([nome]) => nome),
  };
}

const SEMANAS_GUARDADAS = 104;
const FECHADAS_GUARDADAS = 5000;
const DIA = 86_400_000;

/** Vagas do retrato anterior que saíram do site desde então. */
function fechamentos(anterior: EstadoRadar | null, abertas: VagaRadar[], agora: string): VagaFechada[] {
  const urls = new Set(abertas.map((v) => v.url));
  const antigas = (anterior?.fechadas ?? []).filter((v) => !urls.has(v.url));
  const antes = anterior?.vagas ?? [];
  const sairam = antes.filter((v) => !urls.has(v.url));
  // Quase tudo sumindo de uma vez indica endereço alterado, não vagas fechadas.
  if (sairam.length >= 20 && sairam.length > antes.length / 2) return antigas;
  const novas = sairam.map((v) => ({
    titulo: v.titulo,
    cargo: nomeDoCargo(v.titulo),
    url: v.url,
    publicadaEm: v.publicadaEm,
    fechadaEm: agora,
    dias: v.publicadaEm
      ? Math.max(0, Math.floor((Date.parse(agora) - Date.parse(v.publicadaEm)) / DIA))
      : null,
  }));
  return [...antigas, ...novas].slice(-FECHADAS_GUARDADAS);
}

export function semanaDe(iso: string): string {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Cada semana guarda o retrato da última coleta feita nela. */
export function atualizarRadar(
  anterior: EstadoRadar | null,
  vagas: VagaRadar[],
  agora: string,
  avisoLinks: string | null = null,
): EstadoRadar {
  const familias: Semana["familias"] = {};
  const cargos: Record<string, number> = {};
  for (const v of vagas) {
    cargos[v.cargo] = (cargos[v.cargo] ?? 0) + 1;
    const f = (familias[v.familia ?? "Not analyzed"] ??= { vagas: 0, skills: {} });
    f.vagas++;
    for (const s of v.skills) f.skills[s] = (f.skills[s] ?? 0) + 1;
  }
  const inicio = semanaDe(agora);
  const semanas = (anterior?.semanas ?? []).filter((s) => s.inicio !== inicio);
  return {
    coletadoEm: agora,
    avisoLinks,
    versao: VERSAO_ANALISE,
    fechamentosDesde: anterior?.fechamentosDesde ?? anterior?.coletadoEm ?? agora,
    vagas,
    fechadas: fechamentos(anterior, vagas, agora),
    semanas: [...semanas, { inicio, familias, cargos }].slice(-SEMANAS_GUARDADAS),
  };
}
