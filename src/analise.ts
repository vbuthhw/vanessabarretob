import type { Analise } from "./tipos.ts";
import { tituloEmIngles } from "./filtro.ts";
import { ATIVIDADES_PT, comPortugues, SEGURANCA_PT, SKILLS_PT, TEMA_NOVO_PT } from "./portugues.ts";
import { secoesProprias } from "./secoes.ts";

/** Aumente ao mudar as regras: as vagas abertas são analisadas de novo. */
export const VERSAO_ANALISE = 12;

// Nome mostrado -> como a skill aparece nos textos (em inglês). A sigla entre
// parênteses faz parte do mesmo trecho, para não contar a mesma menção duas vezes.
const SKILLS_EM_INGLES: [string, RegExp][] = [
  ["Python", /\bpython\b/gi],
  ["Go", /\bgolang\b|(?<=[,/(]\s?|\b(?:or|and|in)\s)Go(?=\s*[,/).;]|\s+(?:or|and)\b)/g],
  ["Rust", /\bRust\b/g],
  ["C/C++", /\bC\s?\/\s?C\+\+|\bC\+\+/g],
  ["Java", /\bjava\b/gi],
  ["JavaScript/TypeScript", /\b(?:javascript|typescript)\b/gi],
  ["Bash/Shell", /\bbash\b|\bshell script(?:s|ing)?\b/gi],
  ["PowerShell", /\bpowershell\b/gi],
  ["SQL", /\bSQL\b/g],
  ["AWS", /\bAWS\b|\bamazon web services(?: \(AWS\))?/gi],
  ["Google Cloud (GCP)", /\bgoogle cloud(?: platform)?(?: \(GCP\))?|\bGCP\b/gi],
  ["Azure", /\bazure\b/gi],
  ["Segurança em nuvem", /\bcloud[- ](?:native )?security\b/gi],
  ["Kubernetes", /\bkubernetes\b|\bk8s\b/gi],
  ["Docker/Contêineres", /\bdocker\b|\bcontaineri[sz](?:ed|ation)\b|\bcontainers?\b/gi],
  ["Terraform", /\bterraform\b/gi],
  ["Infraestrutura como código", /\binfrastructure[- ]as[- ]code(?: \(IaC\))?|\bIaC\b/gi],
  ["CI/CD", /\bCI\s?\/\s?CD\b/gi],
  ["Linux", /\blinux\b/gi],
  ["macOS", /\bmac\s?os\b/gi],
  ["Windows", /\bWindows\b/g],
  ["Segurança de redes", /\bnetwork security\b|\bfirewalls?\b/gi],
  ["Zero Trust", /\bzero[- ]trust\b/gi],
  ["Gestão de identidade e acesso (IAM)", /\bidentity (?:and|&) access management(?: \(IAM\))?|\bIAM\b/gi],
  ["SSO/SAML/OAuth/OIDC", /\bSSO\b|\bsingle sign[- ]on\b|\bSAML\b|\bOAuth\b|\bOIDC\b/gi],
  ["Criptografia", /\bcryptograph(?:y|ic)\b|\bencryption\b/gi],
  ["SIEM", /\bSIEMs?\b/g],
  ["Splunk", /\bsplunk\b/gi],
  ["SOAR", /\bSOAR\b/g],
  ["EDR/XDR", /\bEDR\b|\bXDR\b|\bendpoint detection(?: and response)?/gi],
  ["Engenharia de detecção", /\bdetection engineering\b/gi],
  ["Resposta a incidentes", /\bincident response\b/gi],
  ["Forense digital", /\bforensics?\b/gi],
  ["Threat hunting", /\bthreat[- ]hunt(?:s|ing|er)?\b/gi],
  ["Inteligência de ameaças", /\bthreat intel(?:ligence)?\b/gi],
  ["Análise de malware", /\bmalware\b/gi],
  ["MITRE ATT&CK", /\bATT&CK\b/g],
  ["Modelagem de ameaças", /\bthreat model(?:s|l?ing|l?ed)?\b/gi],
  ["Gestão de vulnerabilidades", /\bvulnerability (?:management|assessments?|scanning|remediation)\b/gi],
  ["Teste de invasão (pentest)", /\bpen(?:etration)?[- ]?test(?:s|ing|er|ers)?\b/gi],
  ["Red team", /\bred[- ]team(?:s|ing|er|ers)?\b/gi],
  ["Desenvolvimento de exploits", /\bexploit(?:s|ation)? (?:development|writing)\b/gi],
  ["Engenharia reversa", /\breverse[- ]engineer(?:ing)?\b/gi],
  ["Fuzzing", /\bfuzz(?:ing|ers?)\b/gi],
  ["Revisão de código", /\bcode reviews?\b/gi],
  ["SAST/DAST", /\bSAST\b|\bDAST\b|\bstatic analysis\b/gi],
  ["OWASP", /\bOWASP\b/g],
  ["Segurança da cadeia de suprimentos", /\bsupply[- ]chain (?:security|integrity|risks?|attacks?)\b/gi],
  ["Automação", /\bautomat(?:e|es|ed|ing|ion)\b/gi],
  ["Inteligência artificial em segurança", /\b(?:AI|LLM|ML|model)[- ](?:security|red[- ]team\w*)\b|\bprompt injections?\b/gi],
  ["SOC 2", /\bSOC\s?2\b/g],
  ["ISO 27001", /\bISO(?:\/IEC)?\s?27001\b/gi],
  ["NIST", /\bNIST\b/g],
  ["FedRAMP", /\bfedramp\b/gi],
  ["PCI DSS", /\bPCI\b/g],
  ["GDPR", /\bGDPR\b/g],
  ["LGPD", /\bLGPD\b/g],
  ["HIPAA", /\bHIPAA\b/g],
  ["Gestão de riscos", /\brisk (?:management|assessments?)\b/gi],
  ["Auditoria", /\baudit(?:s|ing)?\b/gi],
  ["Gestão de projetos", /\b(?:project|program) management\b/gi],
  ["Comunicação", /\bcommunication\b/gi],
];

export const SKILLS = SKILLS_EM_INGLES.map(([nome, regra]): [string, RegExp] => [nome, comPortugues(regra, SKILLS_PT[nome])]);

const ATIVIDADES_EM_INGLES: [string, RegExp][] = [
  ["automatizar tarefas e processos", /\bautomat(?:e|es|ing|ion)\b/i],
  ["investigar e responder a incidentes", /\bincident response\b|\brespond(?:ing)? to (?:security )?incidents?\b|\binvestigat(?:e|ing|ions?)\b/i],
  ["criar detecções e acompanhar alertas", /\bdetections\b|\bdetection (?:rules?|logic|engineering|capabilities)\b|\balerts?\b|\balerting\b/i],
  ["modelar ameaças e revisar projetos", /\bthreat model|\b(?:security|design|architecture) reviews?\b/i],
  ["encontrar e corrigir vulnerabilidades", /\bvulnerabilit(?:y|ies)\b/i],
  ["fazer testes ofensivos", /\bpenetration test|\bpentest|\bred[- ]team|\badversar(?:y|ial) (?:emulation|simulation)\b/i],
  ["definir políticas e controles", /\bsecurity (?:policies|standards|controls)\b|\bpolicies and (?:procedures|standards)\b/i],
  ["cuidar de auditorias e certificações", /\baudits?\b|\bcertifications?\b/i],
  ["avaliar e reduzir riscos", /\brisk (?:assessments?|management)\b|\bassess(?:ing)? (?:\w+ )?risks?\b/i],
  ["trabalhar com outras equipes", /\bcross[- ]functional|\bpartner(?:ing)? (?:closely )?with\b|\bcollaborat(?:e|ing|ion)\b/i],
  ["orientar colegas", /\bmentor(?:s|ing)?\b/i],
  ["participar de plantão", /\bon[- ]call\b/i],
];

const ATIVIDADES = ATIVIDADES_EM_INGLES.map(([nome, regra]): [string, RegExp] => [nome, comPortugues(regra, ATIVIDADES_PT[nome])]);

interface Cargo {
  nome: string;
  titulo: RegExp;
  /** Por que o grupo é considerado carreira tradicional. */
  tradicao: string;
}

// Nomes em inglês, como nos anúncios. A primeira regra que combinar com o título define o grupo.
const CARGOS: Cargo[] = [
  {
    nome: "Offensive Security",
    titulo: /\b(red team\w*|offensive|penetration|pentest\w*|vulnerabilit(y|ies)|exploit\w*)\b/,
    tradicao: "testar invasões e procurar vulnerabilidades é uma especialidade consolidada em cyber",
  },
  {
    nome: "Detection & Response",
    titulo: /\b(detections?|incident|soc|response|threats?|forensics?|security operations)\b/,
    tradicao: "detectar ataques e responder a incidentes é uma das funções clássicas das equipes de cyber",
  },
  {
    nome: "Identity & Access Management",
    titulo: /\b(iam|identity|access management)\b/,
    tradicao: "controlar identidades e acessos é uma área consolidada em cyber",
  },
  {
    nome: "Application & Product Security",
    titulo: /\b(appsec|application security|product security|software security)\b/,
    tradicao: "proteger aplicações e revisar código é uma especialidade consolidada em cyber",
  },
  {
    nome: "Governance, Risk & Compliance",
    titulo: /\b(grc|compliance|risk|governance|audit\w*|assurance|privacy|trust)\b/,
    tradicao: "cuidar de riscos, auditorias e normas é uma das funções clássicas de cyber",
  },
  {
    nome: "Cloud, Infrastructure & Network Security",
    titulo: /\b(cloud|infrastructure|platform|network|endpoint|corporate security|hardware)\b/,
    tradicao: "proteger redes, servidores e nuvem é uma área consolidada em cyber",
  },
  {
    nome: "Security Management & Programs",
    titulo: /\b(manager|director|head|chief|program)\b/,
    tradicao: "liderar equipes e programas de segurança é uma função consolidada em cyber",
  },
  {
    nome: "Security Engineering",
    titulo: /\b(engineer\w*|architect|developer)\b/,
    tradicao: "projetar e manter sistemas de segurança é uma função consolidada em cyber",
  },
  {
    nome: "Information Security",
    titulo: /\b(information security|infosec|analyst)\b/,
    tradicao: "proteger as informações da empresa é a base clássica da área de cyber",
  },
];
const OUTROS = "Other";

/** Vagas que entram só porque o departamento se chama "Security". */
export const FORA_DE_CYBER = "Fora de cyber / TI geral";

// Estes grupos servem para qualquer engenheiro ou gerente: exigem sinal de segurança.
const GRUPOS_GENERICOS = new Set([
  "Cloud, Infrastructure & Network Security",
  "Security Management & Programs",
  "Security Engineering",
  "Information Security",
]);
const SEGURANCA_NO_TITULO =
  /\b(security|cyber\w*|appsec|infosec|soc|iam|grc|red team\w*|threats?|vulnerabilit(y|ies)|incident|detections?|offensive|penetration|safeguards?|misuse|abuse|fraud|cryptograph\w*|encryption)\b/;
const TI_NO_TITULO =
  /\b(it|av|audio ?visual|help ?desk|business (technology|systems|applications)|enterprise applications)\b/;
const SEGURANCA_NO_TEXTO = comPortugues(
  /\b(?:security|secure|threats?|vulnerabilit(?:y|ies)|attack(?:s|ers?)?|adversar(?:y|ies|ial)|malware|exploits?|incident response|encryption)\b/gi,
  SEGURANCA_PT,
);
const MENCOES_NAS_RESPONSABILIDADES = 2;
const MENCOES_NO_ANUNCIO = 4;

const contarMencoes = (texto: string, regra: RegExp) => texto.match(regra)?.length ?? 0;

/** O escopo é de segurança? O nome do departamento sozinho não prova. */
function escopoDeSeguranca(titulo: string, texto: string, faz: string[]): boolean {
  if (SEGURANCA_NO_TITULO.test(titulo)) return true;
  if (TI_NO_TITULO.test(titulo)) return false;
  return (
    contarMencoes(faz.join("\n"), SEGURANCA_NO_TEXTO) >= MENCOES_NAS_RESPONSABILIDADES ||
    contarMencoes(texto, SEGURANCA_NO_TEXTO) >= MENCOES_NO_ANUNCIO
  );
}

const grupoDe = (titulo: string) => {
  const texto = tituloEmIngles(titulo);
  return CARGOS.find((c) => c.titulo.test(texto));
};

export function cargoDe(titulo: string, texto = "", faz: string[] = []): string {
  const grupo = grupoDe(titulo);
  if (grupo && !GRUPOS_GENERICOS.has(grupo.nome)) return grupo.nome;
  if (!escopoDeSeguranca(tituloEmIngles(titulo), texto, faz)) return FORA_DE_CYBER;
  return grupo?.nome ?? OUTROS;
}

// Temas que surgiram com a IA generativa, e por que mudam o trabalho de segurança.
const TEMA_NOVO_NO_TITULO: [RegExp, string][] = [
  [/\b(?:safeguards?|misuse)\b/gi, "o trabalho é impedir que o próprio modelo de IA seja usado para causar dano, algo que não existia na segurança clássica"],
  [/\b(?:agentic|agents?)\b/gi, "é preciso proteger agentes de IA, que agem sozinhos e têm acesso a sistemas"],
  [/\bprompts?\b/gi, "o ataque chega pelo texto enviado ao modelo, e não por uma falha comum de software"],
  [/\b(?:models?|frontier|llms?)\b/gi, "o que se protege ou testa é o modelo de IA, e não só a rede e os sistemas"],
  [/\b(?:ai|ia|artificial intelligence|inteligência artificial|genai|ml|machine learning)\b/gi, "combina conhecimento de IA com segurança, uma mistura que só recentemente virou função própria"],
];
const TEMA_NOVO_NO_TEXTO = comPortugues(
  /\b(?:AI|LLM|ML|model|agent)[- ](?:security|safety|red[- ]team(?:ing)?)\b|\bprompt injections?\b|\bjailbreak(?:s|ing)?\b|\bmodel weights?\b|\badversarial (?:ML|machine learning)\b/gi,
  TEMA_NOVO_PT,
);
// Menos que isso é contexto: o tema precisa ser foco do trabalho.
const FOCO_NAS_RESPONSABILIDADES = 2;
const FOCO_NO_ANUNCIO = 3;

const semRepeticao = (termos: string[]) => [
  ...new Map(termos.map((t) => [t.toLowerCase(), t])).values(),
];
const entreAspas = (termos: string[]) => termos.slice(0, 3).map((t) => `“${t}”`).join(", ");

/** Indício automático, que pesa o título e o foco das responsabilidades. */
export function carreiraDe(titulo: string, texto: string, faz: string[] = []): Analise["carreira"] {
  const area = cargoDe(titulo, texto, faz);
  const noTitulo = TEMA_NOVO_NO_TITULO.flatMap(([regra]) => titulo.match(regra) ?? []);
  const mencoes = texto.match(TEMA_NOVO_NO_TEXTO) ?? [];
  const nasTarefas = faz.join("\n").match(TEMA_NOVO_NO_TEXTO) ?? [];
  const citados = entreAspas(semRepeticao(nasTarefas.length ? nasTarefas : mencoes));
  const conhecida = area !== OUTROS && area !== FORA_DE_CYBER;

  if (noTitulo.length) {
    const porque = TEMA_NOVO_NO_TITULO.find(([regra]) => titulo.search(regra) >= 0)![1];
    return {
      tipo: "nova",
      motivo:
        `O título traz ${entreAspas(semRepeticao(noTitulo))}: ${porque}.` +
        (conhecida ? ` A base ainda é uma área conhecida, ${area}.` : "") +
        (mencoes.length ? ` O anúncio reforça isso ao citar ${citados}.` : ""),
    };
  }
  const foco = nasTarefas.length >= FOCO_NAS_RESPONSABILIDADES
    ? `as responsabilidades citam ${citados} (${nasTarefas.length} menções)`
    : mencoes.length >= FOCO_NO_ANUNCIO
      ? `o anúncio cita ${citados} (${mencoes.length} menções)`
      : null;
  if (foco) {
    return {
      tipo: "nova",
      motivo:
        `O título parece comum, mas o foco do trabalho é novo: ${foco}.` +
        (conhecida ? ` A base é uma área conhecida, ${area}, aplicada à proteção da IA.` : ""),
    };
  }
  const ressalva = mencoes.length
    ? ` O anúncio cita ${citados} só de passagem (${mencoes.length === 1 ? "1 menção" : `${mencoes.length} menções`}), então não parece ser o foco.`
    : " O anúncio não traz temas novos de IA.";
  if (area === FORA_DE_CYBER) {
    return {
      tipo: "indefinida",
      motivo: `Não parece ser uma vaga de cyber: está no departamento de segurança da empresa, mas o título e o anúncio não descrevem trabalho de segurança.${ressalva}`,
    };
  }
  if (!conhecida) {
    return {
      tipo: "indefinida",
      motivo: `O título não corresponde às áreas tradicionais de cyber.${ressalva}`,
    };
  }
  const { tradicao } = CARGOS.find((c) => c.nome === area)!;
  return { tipo: "tradicional", motivo: `Área ${area}: ${tradicao}.${ressalva}` };
}

/** Frase do anúncio que melhor mostra o porquê da classificação. */
function trechoDe(tipo: Analise["carreira"]["tipo"], faz: string[]): string | null {
  const longas = faz.filter((l) => l.length >= 35);
  const comTema = longas.find((l) => l.search(TEMA_NOVO_NO_TEXTO) >= 0);
  const deSeguranca = longas.find((l) => l.search(SEGURANCA_NO_TEXTO) >= 0);
  const frase = (tipo === "nova" ? comTema : undefined) ?? deSeguranca ?? longas[0];
  if (!frase) return null;
  return frase.length <= 220 ? frase : `${frase.slice(0, 220).replace(/[\s,;:]+\S*$/, "")}…`;
}

/** Tempo de experiência pedido: o maior mínimo citado no texto (ex.: "5+ years"). */
export function anosDeExperiencia(texto: string): number | null {
  const citacoes = texto.matchAll(
    /\b(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)\b(?=[^.\n]{0,120}\bexperience\b)/gi,
  );
  const emPortugues = texto.matchAll(
    /\b(\d{1,2})\s*\+?\s*(?:(?:-|–|a)\s*\d{1,2}\s*)?(?:anos|ans|années)\b(?=[^.\n]{0,120}\b(?:experiência|d['’]expérience)\b)|\bexperiência\b[^.\n\d]{0,60}(\d{1,2})\s*\+?\s*anos\b/gi,
  );
  const anos = [...citacoes, ...emPortugues].map((c) => Number(c[1] ?? c[2])).filter((n) => n >= 1 && n <= 20);
  return anos.length ? Math.max(...anos) : null;
}

/** "bruto" ainda tem os títulos das seções, que saem com o texto institucional. */
export function analisar(titulo: string, descricao: string, bruto = descricao): Analise {
  const { faz } = secoesProprias(bruto, descricao);
  const carreira = carreiraDe(titulo, descricao, faz);
  return {
    cargo: cargoDe(titulo, descricao, faz),
    carreira,
    trecho: trechoDe(carreira.tipo, faz),
    comDescricao: descricao.length > 0,
    skills: SKILLS.map(([nome, regra]): [string, number] => [
      nome,
      descricao.match(regra)?.length ?? 0,
    ]).filter(([, vezes]) => vezes > 0),
    atividades: ATIVIDADES.filter(([, regra]) => regra.test(descricao)).map(([nome]) => nome),
    anos: anosDeExperiencia(descricao),
  };
}

const MINIMO_DE_VAGAS = 10;
const REPETIDO_EM = 0.3;

/**
 * Tira de cada descrição os parágrafos que a empresa repete em muitas vagas
 * ("sobre nós", benefícios), que contariam skills que o cargo não pede.
 */
export function semTextoInstitucional(descricoes: string[]): string[] {
  const paragrafos = descricoes.map((d) => d.split("\n").map((p) => p.trim()).filter(Boolean));
  const lidas = descricoes.filter(Boolean).length;
  if (lidas < MINIMO_DE_VAGAS) return paragrafos.map((p) => p.join("\n"));
  const vezes = new Map<string, number>();
  for (const lista of paragrafos) {
    for (const p of new Set(lista)) vezes.set(p, (vezes.get(p) ?? 0) + 1);
  }
  const limite = lidas * REPETIDO_EM;
  return paragrafos.map((lista) => lista.filter((p) => vezes.get(p)! <= limite).join("\n"));
}

const ENTIDADES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", bull: "•",
};

const decodificar = (texto: string) =>
  texto.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (tudo, hex, dec, nome) => {
    if (nome) return ENTIDADES[nome.toLowerCase()] ?? tudo;
    const codigo = hex ? parseInt(hex, 16) : Number(dec);
    return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : tudo;
  });

/** Texto puro, um parágrafo por linha. O Greenhouse envia o HTML já codificado (&lt;p&gt;). */
export function textoDoHtml(html: string): string {
  const marcado = /<[a-z]/i.test(html) ? html : decodificar(html);
  return decodificar(
    marcado.replace(/<(?:br|\/p|\/li|\/div|\/h\d|\/ul|\/ol)\b[^>]*>/gi, "\n").replace(/<[^>]+>/g, ""),
  )
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n\s*/g, "\n")
    .trim();
}
