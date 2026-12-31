/** Vaga como veio do site da empresa, já em formato comum. */
export interface VagaColetada {
  id: string;
  titulo: string;
  area: string;
  locais: string[];
  url: string;
  /** Data de publicação informada pela empresa, se houver. */
  publicadaEm: string | null;
  /** Texto puro do anúncio. É analisado e não fica guardado. */
  descricao: string;
}

/** O que foi encontrado na descrição da vaga. */
export interface Analise {
  cargo: string;
  carreira: { tipo: "tradicional" | "nova" | "indefinida"; motivo: string };
  /** Frase original do anúncio que mostra o trabalho. */
  trecho?: string | null;
  comDescricao: boolean;
  /** Skill e quantas vezes ela é mencionada. */
  skills: [string, number][];
  atividades: string[];
  anos: number | null;
}

export interface Vaga extends Omit<VagaColetada, "descricao" | "publicadaEm"> {
  publicadaEm?: string | null;
  /** Ausente em vagas gravadas antes de a análise existir. */
  analise?: Analise;
  status: "aberta" | "fechada";
  /** Data em que o robô viu a vaga pela primeira vez. */
  primeiraVez: string;
  fechadaEm: string | null;
  /** Ainda consta na lista da empresa, mas o link não abre mais. */
  linkInvalido?: boolean;
  /** Já estava aberta na primeira coleta da empresa: não é "nova". */
  daPrimeiraColeta: boolean;
}

export interface EstadoEmpresa {
  ultimaTentativa: string | null;
  ultimoSucesso: string | null;
  /** Coleta iniciada e ainda sem resultado gravado. */
  emAndamento: boolean;
  erro: string | null;
  /** Problema na conferência dos links da última coleta aceita. */
  avisoLinks?: string | null;
  /** Total de vagas (de todas as áreas) na última coleta aceita. */
  totalNoSite: number;
  /** Coletas seguidas rejeitadas por queda brusca no total. */
  quedasSeguidas: number;
  /** Versão das regras de análise usada na última coleta aceita. */
  versaoAnalise?: number;
  vagas: Record<string, Vaga>;
}

export interface Empresa {
  id: string;
  nome: string;
  setor: "Laboratório de IA" | "Banco/Fintech";
  /** Devolve TODAS as vagas publicadas; lança erro se a resposta for incompleta. */
  coletar: () => Promise<VagaColetada[]>;
}
