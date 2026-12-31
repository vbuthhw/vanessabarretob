import type { Empresa, EstadoEmpresa, Vaga } from "./tipos.ts";
import { VERSAO_ANALISE } from "./analise.ts";
import { tituloSemNivel } from "./cargos.ts";

const HORA = 3_600_000;
const DIAS_COMO_NOVA = 7;

/**
 * Dias desde a publicação até o fechamento (ou até agora). Sem data de
 * publicação não dá para saber: a vaga pode ser anterior ao monitoramento.
 */
function diasAberta(vaga: Vaga, agora: number): number | null {
  const inicio = vaga.publicadaEm ?? (vaga.daPrimeiraColeta ? null : vaga.primeiraVez);
  if (!inicio) return null;
  const fim = vaga.fechadaEm ? Date.parse(vaga.fechadaEm) : agora;
  return Math.max(0, Math.floor((fim - Date.parse(inicio)) / (24 * HORA)));
}

/** Motivo da falha atual, inclusive quando a coleta travou ou deixou de rodar. */
function falhaAtual(estado: EstadoEmpresa, agora: number): string | null {
  if (!estado.ultimaTentativa) return null;
  const idade = agora - Date.parse(estado.ultimaTentativa);
  if (estado.emAndamento) {
    return idade > HORA / 2 ? "A coleta começou, mas não terminou" : estado.erro;
  }
  if (estado.erro) return estado.erro;
  return idade > 36 * HORA ? "A coleta diária não rodou nas últimas 36 horas" : null;
}

export function montarPainel(
  itens: { empresa: Pick<Empresa, "id" | "nome" | "setor" | "site">; estado: EstadoEmpresa }[],
  agora = Date.now(),
) {
  const empresas = itens.map(({ empresa, estado }) => ({
    nome: empresa.nome,
    setor: empresa.setor,
    site: empresa.site,
    ultimoSucesso: estado.ultimoSucesso,
    falha: falhaAtual(estado, agora),
    avisoLinks: estado.avisoLinks ?? null,
    analisada: estado.versaoAnalise === VERSAO_ANALISE,
  }));
  const vagas = itens.flatMap(({ empresa, estado }) =>
    Object.values(estado.vagas).map((v) => ({
      empresa: empresa.nome,
      titulo: v.titulo,
      cargo: tituloSemNivel(v.titulo, v.locais),
      area: v.area,
      locais: v.locais,
      url: v.url,
      status: v.status,
      primeiraVez: v.primeiraVez,
      publicadaEm: v.publicadaEm ?? null,
      fechadaEm: v.fechadaEm,
      linkInvalido: v.linkInvalido ?? false,
      diasAberta: diasAberta(v, agora),
      // Análise de uma versão anterior das regras: espera a releitura.
      analise: v.analise?.carreira ? v.analise : null,
      nova:
        v.status === "aberta" &&
        !v.daPrimeiraColeta &&
        agora - Date.parse(v.primeiraVez) < DIAS_COMO_NOVA * 24 * HORA,
    })),
  );
  vagas.sort(
    (a, b) =>
      Number(b.nova) - Number(a.nova) ||
      b.primeiraVez.localeCompare(a.primeiraVez) ||
      a.empresa.localeCompare(b.empresa) ||
      a.titulo.localeCompare(b.titulo),
  );
  const tentativas = itens.map((i) => i.estado.ultimaTentativa).filter((d) => d !== null);
  return { ultimaColeta: tentativas.sort().at(-1) ?? null, empresas, vagas };
}

export type Painel = ReturnType<typeof montarPainel>;
