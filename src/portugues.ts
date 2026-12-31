// Regras para anúncios em português (e títulos em espanhol, do Nubank no México e na Colômbia).

// Título já sem acentos e em minúsculas -> inglês. A ordem importa: frases antes de palavras.
// Só serve para classificar; a página mostra sempre o título original.
const TITULOS: [RegExp, string][] = [
  [/\bseguranca (?:patrimonial|fisica|do trabalho|pessoal)\b|\b(?:saude|higiene) e seguranca\b/g, "physical security"],
  [/\bvigilantes?\b/g, "security guard"],
  [/\bciber ?segur(?:anca|idad)\b|\bsegur(?:anca|idad) cibernetica\b/g, "cybersecurity"],
  [/\bseguranca da informacao\b|\bseguridad (?:de la informacion|informatica)\b/g, "information security"],
  [/\bseguranca (?:de|em) (?:aplicacoes|aplicativos|software)\b/g, "application security"],
  [/\bseguranca de produtos?\b/g, "product security"],
  [/\bseguranca (?:de|em|na) (?:nuvem|cloud)\b/g, "cloud security"],
  [/\bseguranca de redes?\b/g, "network security"],
  [/\bseguranca ofensiva\b/g, "offensive security"],
  [/\boperacoes de seguranca\b/g, "security operations"],
  [/\bsegur(?:anca|idad)\b/g, "security"],
  [/\bresposta a incidentes\b/g, "incident response"],
  [/\bincidentes\b/g, "incident"],
  [/\bdetecc(?:ao|oes)\b/g, "detection"],
  [/\binteligencia de ameacas\b/g, "threat intelligence"],
  [/\bameacas?\b/g, "threat"],
  [/\bvulnerabilidades?\b/g, "vulnerabilities"],
  [/\b(?:gestao de )?identidades?(?: e acessos?)?\b|\bgestao de acessos?\b/g, "identity access management"],
  [/\btestes? de (?:invasao|intrusao|penetracao)\b/g, "penetration test"],
  [/\bcriptografia\b/g, "encryption"],
  [/\binteligencia artificial\b|\bia\b/g, "ai"],
  [/\baprendizado de maquina\b/g, "machine learning"],
  [/\bti\b/g, "it"],
  [/\b(?:engenh(?:eir[oa]s?|aria)|ingenier[oa]s?) de software\b/g, "software engineer"],
  [/\b(?:engenh(?:eir[oa]s?|aria)|ingenier[oa]s?) de da[dt]os\b/g, "data engineer"],
  [/\bengenh(?:eir[oa]s?|aria)\b|\bingenier[oa]s?\b/g, "engineer"],
  [/\bcientistas? de dados\b/g, "data scientist"],
  [/\banalistas? de da[dt]os\b/g, "data analyst"],
  [/\banalistas? de negocios\b/g, "business analyst"],
  [/\banalistas?\b/g, "analyst"],
  [/\bespecialistas?\b/g, "specialist"],
  [/\barquitet[oa]s? de solucoes\b/g, "solutions architect"],
  [/\barquitet[oa]s?\b/g, "architect"],
  [/\bdesenvolvedor(?:a|es|as)?\b/g, "developer"],
  [/\bgerentes? de produtos?\b/g, "product manager"],
  [/\bgerentes? de projetos?\b/g, "project manager"],
  [/\bgerentes? de programas?\b/g, "program manager"],
  [/\bgerentes?\b/g, "manager"],
  [/\bdiretor(?:a|es)?\b/g, "director"],
  [/\badvogad[oa]s?\b|\bjuridic[oa]\b/g, "legal"],
  [/\brecrutador\w*\b|\brecrutamento\b/g, "recruiter"],
  [/\brecursos humanos\b/g, "human resources"],
  [/\bcontador(?:a|es)?\b|\bcontab\w+\b/g, "accounting"],
  [/\bfinancas\b|\bfinanceir[oa]s?\b/g, "finance"],
  [/\briscos?\b/g, "risk"],
  [/\bconformidade\b/g, "compliance"],
  [/\bgovernanca\b/g, "governance"],
  [/\bprivacidade\b/g, "privacy"],
  [/\batendimento\b|\bsuporte\b/g, "support"],
  [/\bvendas\b/g, "sales"],
  [/\bparcerias\b/g, "partnerships"],
  [/\bcomunicacao\b/g, "communications"],
  [/\boperacoes\b/g, "operations"],
  [/\bestrategia\b/g, "strategy"],
  [/\binfraestrutura\b/g, "infrastructure"],
  [/\bnuvem\b/g, "cloud"],
];

export const traduzirTitulo = (normalizado: string): string =>
  TITULOS.reduce((t, [regra, ingles]) => t.replace(regra, ingles), normalizado);

/** Soma a forma em português à regra em inglês, mantendo o mesmo nome. */
export const comPortugues = (regra: RegExp, extra: RegExp | undefined): RegExp =>
  extra ? new RegExp(`${regra.source}|${extra.source}`, regra.flags) : regra;

export const SKILLS_PT: Record<string, RegExp> = {
  "Segurança em nuvem": /\bsegurança (?:em|de|da|na) (?:nuvem|cloud)\b/,
  "Docker/Contêineres": /\bcont[êe]iner(?:es)?\b/,
  "Infraestrutura como código": /\binfraestrutura como código\b/,
  "Segurança de redes": /\bsegurança de redes?\b/,
  "Gestão de identidade e acesso (IAM)": /\bgestão de (?:identidades?(?: e (?:de )?acessos?)?|acessos?)(?: \(IAM\))?/,
  "Criptografia": /\bcriptografia\b/,
  "Engenharia de detecção": /\bengenharia de detecção\b/,
  "Resposta a incidentes": /\bresposta a incidentes\b/,
  "Forense digital": /\bforenses?\b/,
  "Threat hunting": /\bcaça a ameaças\b/,
  "Inteligência de ameaças": /\binteligência de ameaças\b/,
  "Modelagem de ameaças": /\bmodelagem de ameaças\b/,
  "Gestão de vulnerabilidades": /\b(?:gestão|análise|varredura|avaliação|correção) de vulnerabilidades\b/,
  "Teste de invasão (pentest)": /\btestes? de (?:invasão|intrusão|penetração)\b/,
  "Engenharia reversa": /\bengenharia reversa\b/,
  "Revisão de código": /\brevis(?:ão|ões) de código\b/,
  "Segurança da cadeia de suprimentos": /\bsegurança da cadeia de (?:suprimentos|fornecimento)\b/,
  "Automação": /\bautoma(?:tiz|ção|ções)/,
  "Inteligência artificial em segurança": /\bsegurança (?:de|em|da) (?:IA|inteligência artificial|LLMs?)\b|\binjeção de prompts?\b/,
  "Gestão de riscos": /\b(?:gestão|análise|avaliação) de riscos?\b/,
  "Auditoria": /\bauditorias?\b/,
  "Gestão de projetos": /\bgestão de (?:projetos|programas)\b/,
  "Comunicação": /\bcomunicação\b/,
  "Machine learning": /\baprendizado de máquina\b/,
  "Sistemas distribuídos": /\bsistemas distribuídos\b/,
  "Excel/Planilhas": /\bplanilhas?\b/,
  "Estatística": /\bestatística\b/,
  "Negociação": /\bnegocia(?:r|ção|ções)\b/,
  "Gestão de stakeholders": /\bpartes interessadas\b/,
  "AI agents": /\bagentes? de (?:IA|inteligência artificial)\b/,
  "Large language models (LLMs)": /\bmodelos? de linguagem\b/,
  "Prompt engineering": /\bengenharia de prompts?\b/,
  "Model evaluations (evals)": /\bavaliação de modelos\b/,
  "Working with AI tools": /\b(?:ferramentas|uso) de (?:IA|inteligência artificial)\b/,
  "AI governance & safety": /\bgovernança (?:de|da|em) IA\b|\bIA responsável\b/,
  "AI security": /\bsegurança (?:de|em|da) (?:IA|inteligência artificial|LLMs?)\b|\binjeção de prompts?\b/,
};

export const ATIVIDADES_PT: Record<string, RegExp> = {
  // Aba Cargos
  "automatizar tarefas e processos": /\bautoma(?:tiz|ção|ções)/,
  "investigar e responder a incidentes": /\bresposta a incidentes\b|\bresponder a incidentes\b|\binvestiga(?:r|ção|ções)\b/,
  "criar detecções e acompanhar alertas": /\bdetecções\b|\bregras de detecção\b|\balertas?\b/,
  "modelar ameaças e revisar projetos": /\bmodelagem de ameaças\b|\brevis(?:ão|ões) de (?:segurança|arquitetura)\b/,
  "encontrar e corrigir vulnerabilidades": /\bvulnerabilidades?\b/,
  "fazer testes ofensivos": /\btestes? de (?:invasão|intrusão|penetração)\b/,
  "definir políticas e controles": /\b(?:políticas|controles|normas) de segurança\b/,
  "cuidar de auditorias e certificações": /\bauditorias?\b|\bcertificações\b/,
  "avaliar e reduzir riscos": /\b(?:gestão|análise|avaliação|avaliar|mitigar|mitigação)(?: de)?(?: os)? riscos?\b/,
  "trabalhar com outras equipes": /\bcolabora(?:r|ção|ndo)\b|\bem parceria com\b|\boutr[oa]s (?:times|áreas|equipes)\b/,
  "orientar colegas": /\bmentor(?:ia|ar)\b/,
  "participar de plantão": /\bplantão\b|\bsobreaviso\b/,
  // Radar de carreiras
  "programar e colocar sistemas em produção": /\b(?:desenvolver|construir|implementar|implantar|escrever)\b[^.\n]{0,70}\b(?:código|software|produção|aplicações|serviços|sistemas|integrações)\b/,
  "desenhar a arquitetura das soluções": /\b(?:desenhar|projetar|definir)\b[^.\n]{0,60}\b(?:arquiteturas?|sistemas|soluções|plataformas?)\b/,
  "manter sistemas rápidos e no ar": /\bconfiabilidade\b|\blatência\b|\bplantão\b|\bobservabilidade\b/,
  "automatizar processos": /\bautoma(?:tiz|ção|ções)/,
  "construir agentes de IA": /\bagentes? de IA\b/,
  "treinar ou ajustar modelos": /\btreina(?:r|mento de) modelos\b/,
  "fazer experimentos e pesquisa": /\bexperimentos?\b|\bhipóteses\b/,
  "trabalhar diretamente com clientes": /\b(?:com|aos?|para|dos|os) (?:nossos |seus )?clientes\b/,
  "fazer demonstrações, protótipos e pilotos": /\bprotótipos?\b|\bprovas? de conceito\b/,
  "vender e negociar contratos": /\bvendas\b|\breceita\b|\bnegocia(?:r|ção|ções)\b/,
  "ensinar pessoas e produzir guias": /\btreinamentos\b|\bcapacitação\b/,
  "definir a estratégia e as prioridades do produto": /\b(?:estratégia|visão) (?:de|do) produto\b/,
  "investigar abusos e mau uso": /\bfraudes?\b|\bmau uso\b|\bgolpes?\b/,
  "encontrar falhas e responder a ataques": /\bvulnerabilidades?\b|\bresposta a incidentes\b|\btestes? de (?:invasão|intrusão)\b/,
  "definir políticas e regras de uso": /\bpolíticas\b|\bdiretrizes\b|\bgovernança\b/,
  "cuidar de leis, normas e auditorias": /\bregula(?:tóri[oa]s?|ção|mentações)\b|\bconformidade\b|\bauditorias?\b|\bcontratos?\b/,
  "coordenar projetos entre equipes": /\bcoorden(?:ar|ação)\b|\bmultifuncionais\b|\bpartes interessadas\b/,
  "contratar e liderar pessoas": /\b(?:liderar|gerir|gerenciar|contratar|gestão de) (?:\S+ ){0,3}(?:times?|equipes?|pessoas)\b/,
  "analisar dados e indicadores": /\bmétricas\b|\bindicadores\b|\banálises? de dados\b/,
  "criar conteúdo e campanhas": /\bcampanhas?\b|\bcriação de conteúdo\b/,
};

export const TEMA_NOVO_PT = /\bsegurança (?:de|em|da) (?:IA|inteligência artificial|LLMs?|agentes)\b|\binjeção de prompts?\b|\bpesos (?:do|dos|de) modelos?\b/;
export const SEGURANCA_PT = /\bsegurança\b|\bameaças?\b|\bvulnerabilidades?\b|\bataques?\b|\bcriptografia\b|\bresposta a incidentes\b/;

export const FIM_PT = /\bbenefícios\b|\bremuneração\b|\bsobre (?:nós|o nubank|o nu|a empresa|o time)\b|\bdiversidade\b|\bprocesso seletivo\b/;
export const PEDE_PT = /\brequisitos\b|\bqualificações\b|\bo que (?:buscamos|esperamos|procuramos)\b|\bquem (?:buscamos|procuramos)\b|\bdiferenciais\b|\bdesejável\b|\bprocuramos\b|\bbuscamos\b/;
export const FAZ_PT = /\bresponsabilidades\b|\batribuições\b|\bo que você (?:vai|irá) fazer\b|\bprincipais atividades\b|\bseus desafios\b|\bno dia a dia\b/;

const PALAVRAS_COMUNS_PT =
  "para com uma que dos das por mais como seu sua seus suas nos nas nós você ser ter são está ou em ao aos pela pelo entre sobre nosso nossa nossos nossas time times equipe trabalho experiência anos conhecimento área áreas";
export const COMUNS_PT = PALAVRAS_COMUNS_PT.split(" ");
