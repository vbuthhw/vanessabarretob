/** Vaga como veio do site da empresa, já em formato comum. */
export interface VagaColetada {
  id: string;
  titulo: string;
  area: string;
  locais: string[];
  url: string;
}

export interface Vaga extends VagaColetada {
  status: "aberta" | "fechada";
  /** Data em que o robô viu a vaga pela primeira vez. */
  primeiraVez: string;
  fechadaEm: string | null;
  /** Já estava aberta na primeira coleta da empresa: não é "nova". */
  daPrimeiraColeta: boolean;
}

export interface EstadoEmpresa {
  ultimaTentativa: string | null;
  ultimoSucesso: string | null;
  /** Coleta iniciada e ainda sem resultado gravado. */
  emAndamento: boolean;
  erro: string | null;
  /** Total de vagas (de todas as áreas) na última coleta aceita. */
  totalNoSite: number;
  /** Coletas seguidas rejeitadas por queda brusca no total. */
  quedasSeguidas: number;
  vagas: Record<string, Vaga>;
}

export interface Empresa {
  id: string;
  nome: string;
  /** Devolve TODAS as vagas publicadas; lança erro se a resposta for incompleta. */
  coletar: () => Promise<VagaColetada[]>;
}
