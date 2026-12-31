// Junta as vagas pelo nome do cargo, sem nível, especialidade, produto ou local.
const NIVEL =
  /^(?:s[eê]nior|sr\.?|staff\+?|principal|distinguished|j[uú]nior|pleno|jr\.?|lead|mid[- ]?level|entry[- ]level|early[- ]career|new grad(?:uate)?|intern)(?=[\s/+&,-]|$)[\s/+&-]*(?:or\s+)?/i;
const NIVEL_NO_FIM =
  /\s+(?:I{1,3}|IV|V|[1-6]|L\d|[Ll]evel \d|[Ii]ntern(?:ship)?|[Nn]ew [Gg]rad(?:uate)?|[Ss][eê]nior|[Pp]leno|[Jj][uú]nior|[Ss]r\.?|[Jj]r\.?)$/;
// "Manager, Sales Development": sozinha, a primeira parte não diz qual é o cargo.
const GENERICO =
  /^(?:manager|director|lead|head|vp|engineer|analyst|specialist|associate|coordinator|partner|consultant|architect|researcher)$/i;

/** "Cyber", "Cyber Security" e "Cyber-security" são sempre "Cybersecurity". */
export const unificarCyber = (texto: string): string =>
  texto
    .replace(/\((?:a|o|as|os|a\/o|o\/a)\)|[\s(-]*\b(?:h\/f|f\/h|m\/[wf]\/[dx]|f\/m\/[dx])\b\)?/gi, "")
    .replace(/\bcyber(?:[\s-]*security)?\b(?![\s-]*physical)/gi, "Cybersecurity");

function semNivel(texto: string): string {
  let t = texto.trim();
  for (;;) {
    const menor = t.replace(NIVEL, "").replace(NIVEL_NO_FIM, "").trim();
    if (!menor || menor === t) return t;
    t = menor;
  }
}

export function nomeDoCargo(titulo: string): string {
  const partes = unificarCyber(titulo)
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .split(/\s*[,|:;–—]\s*|\s+-\s+|\s+\/\s+/)
    .map(semNivel)
    .filter(Boolean);
  // "Senior / Staff Software Engineer": a primeira parte é só nível.
  const uteis = partes.filter((p) => !NIVEL.test(`${p} `) || GENERICO.test(p));
  const [base, resto] = uteis.length ? uteis : partes;
  if (!base) return titulo.trim();
  return (GENERICO.test(base) && resto ? `${resto} ${base}` : base)
    .replace(/\bfull[- ]?stack\b/i, "Full Stack")
    .replace(/\bback[- ]end\b/i, "Backend")
    .replace(/\bfront[- ]end\b/i, "Frontend")
    .replace(/^(?:enterprise|strategic|commercial|mid[- ]market|startups?) (?=account )/i, "")
    .replace(/\s+/g, " ");
}

/** Título como na vaga, só sem nível e sem local: "Applied AI Architect, Cybersecurity". */
export function tituloSemNivel(titulo: string, locais: string[] = []): string {
  const lugares = new Set(locais.flatMap((l) => [l, ...l.split(/[,(|]/)]).map((l) => l.trim().toLowerCase()));
  const partes = unificarCyber(titulo)
    .replace(/\[[^\]]*\]/g, " ")
    .split(/\s*[,|:;–—()]\s*|\s+-\s+|\s+\/\s+/)
    .map(semNivel)
    .filter(Boolean);
  const [base, ...resto] = partes.filter((p, i) => partes.length === 1 || !NIVEL.test(`${p} `) || (i === 0 && GENERICO.test(p)));
  if (!base) return titulo.trim();
  return [base, ...resto.filter((p) => !lugares.has(p.toLowerCase()) && !/^remote\b/i.test(p))].join(", ");
}

// Funções que surgiram ou ganharam forma própria com a IA generativa, e por quê.
const NOVAS: [RegExp, string][] = [
  [/\bprompt engineer\w*|\bagent prompts?\b/i, "o trabalho central é escrever e testar instruções para modelos de IA, algo que só existe por causa deles"],
  [/\bforward deployed\b|\bdeployed engineer\b|\bai deployment\b/i, "o profissional implanta IA dentro da operação do cliente, juntando engenharia, consultoria e produto em uma só função"],
  [/\binterpretability\b/i, "o objetivo é descobrir como o modelo de IA chega às respostas por dentro"],
  [/\balignment\b/i, "o objetivo é fazer o modelo de IA agir conforme a intenção das pessoas"],
  [/\bsafeguards\b/i, "o objetivo é criar barreiras contra o mau uso do modelo de IA"],
  [/\bpreparedness\b|\bresponsible scaling\b/i, "o objetivo é antecipar riscos graves antes de lançar modelos mais capazes"],
  [/\bai safety\b/i, "o objetivo é controlar riscos do próprio modelo de IA, e não os de um sistema comum"],
  [/\bmodel (?:behavior|policy|welfare|evaluations?)\b|\bevals?\b/i, "o objeto do trabalho é o comportamento do modelo de IA: definir, medir e corrigir como ele responde"],
  [/\bai governance\b|\bai ethic\w*|\bsocietal impacts?\b/i, "trata de regras e impactos específicos do uso de IA"],
  [/\bai (?:trainer|tutor)\b|\bhuman data\b/i, "o trabalho é produzir ou avaliar os dados humanos que ensinam o modelo"],
  [/\bagentic\b|\bai agents?\b|\bagent (?:engineer|infrastructure|platform)\b/i, "constrói agentes de IA, que executam tarefas sozinhos, em vez de software tradicional"],
  [/\bai (?:literacy|adoption|success|enablement|strategist|transformation)\b/i, "a função é levar pessoas e empresas a adotar IA, uma necessidade recente"],
  [/\bapplied ai\b|\bai architect\b|\bllms?\b|\bgenerative ai\b|\bgenai\b/i, "aplica modelos de IA prontos a problemas de negócio, uma mistura de engenharia de software, arquitetura e produto"],
];

/** Por que o nome sugere uma carreira nova; null se não sugerir. */
export const motivoDeNovaCarreira = (nome: string): string | null =>
  NOVAS.find(([regra]) => regra.test(nome))?.[1] ?? null;
