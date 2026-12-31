import type { EstadoEmpresa, Vaga, VagaColetada } from "./tipos.ts";
import { analisar, semTextoInstitucional, VERSAO_ANALISE } from "./analise.ts";
import type { ConferenciaDeLinks } from "./links.ts";
import { ehVagaDeCyber } from "./filtro.ts";

const QUEDA_SUSPEITA = 0.4; // restaram menos de 40% das vagas
const MINIMO_PARA_COMPARAR = 20;
const ACEITAR_NA_COLETA = 3; // a queda se repetiu: é real

export const estadoVazio = (): EstadoEmpresa => ({
  ultimaTentativa: null,
  ultimoSucesso: null,
  emAndamento: false,
  erro: null,
  totalNoSite: 0,
  quedasSeguidas: 0,
  vagas: {},
});

/** Falha: guarda o motivo e não mexe em nenhuma vaga. */
export function registrarFalha(estado: EstadoEmpresa, erro: string, agora: string): EstadoEmpresa {
  return { ...estado, ultimaTentativa: agora, emAndamento: false, erro };
}

export function aplicarColeta(
  estado: EstadoEmpresa,
  coletadas: VagaColetada[],
  agora: string,
  links: ConferenciaDeLinks = { invalidos: new Set(), aviso: null },
): EstadoEmpresa {
  if (coletadas.length === 0) {
    return registrarFalha(estado, "O site devolveu uma lista vazia de vagas", agora);
  }

  const quedaBrusca =
    estado.totalNoSite >= MINIMO_PARA_COMPARAR &&
    coletadas.length < estado.totalNoSite * QUEDA_SUSPEITA;
  const quedasSeguidas = quedaBrusca ? estado.quedasSeguidas + 1 : 0;
  if (quedaBrusca && quedasSeguidas < ACEITAR_NA_COLETA) {
    const motivo = `Queda suspeita no total de vagas: de ${estado.totalNoSite} para ${coletadas.length}`;
    return { ...registrarFalha(estado, motivo, agora), quedasSeguidas };
  }

  const primeiraColeta = estado.ultimoSucesso === null;
  const publicadas = new Set(coletadas.map((v) => v.id));
  const vagas: Record<string, Vaga> = {};

  for (const [id, antiga] of Object.entries(estado.vagas)) {
    // Ainda publicada: é tratada abaixo (ou sai, se deixou de ser de cyber).
    if (publicadas.has(id)) continue;
    vagas[id] =
      antiga.status === "fechada" ? antiga : { ...antiga, status: "fechada", fechadaEm: agora };
  }
  // O texto institucional é identificado comparando TODAS as vagas da empresa.
  const textos = semTextoInstitucional(coletadas.map((v) => v.descricao));
  for (const [i, { descricao, semLeitura, ...vaga }] of coletadas.entries()) {
    if (!ehVagaDeCyber(vaga)) continue;
    const antiga = estado.vagas[vaga.id];
    const linkInvalido = links.invalidos.has(vaga.id);
    const anterior = semLeitura && estado.versaoAnalise === VERSAO_ANALISE ? antiga : undefined;
    vagas[vaga.id] = {
      ...vaga,
      locais: semLeitura && antiga?.locais.length ? antiga.locais : vaga.locais,
      publicadaEm: vaga.publicadaEm ?? antiga?.publicadaEm ?? null,
      analise: anterior?.analise ?? analisar(vaga.titulo, textos[i] ?? "", descricao),
      status: linkInvalido ? "fechada" : "aberta",
      fechadaEm: linkInvalido ? (antiga?.fechadaEm ?? agora) : null,
      linkInvalido,
      primeiraVez: antiga?.primeiraVez ?? agora,
      daPrimeiraColeta: antiga?.daPrimeiraColeta ?? primeiraColeta,
    };
  }

  return {
    ultimaTentativa: agora,
    ultimoSucesso: agora,
    emAndamento: false,
    erro: null,
    totalNoSite: coletadas.length,
    quedasSeguidas: 0,
    avisoLinks: links.aviso,
    versaoAnalise: VERSAO_ANALISE,
    vagas,
  };
}
