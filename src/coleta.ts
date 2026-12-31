import type { ContextoDaColeta, Empresa, EstadoEmpresa, VagaColetada } from "./tipos.ts";
import { VERSAO_ANALISE, semTextoInstitucional } from "./analise.ts";
import { gravarEstado, gravarRadar, lerEstado, lerRadar } from "./armazenamento.ts";
import { ehVagaDeCyber } from "./filtro.ts";
import { conferirLinks } from "./links.ts";
import { aplicarColeta, registrarFalha } from "./historico.ts";
import { secoesProprias } from "./secoes.ts";
import { completarPerfis } from "./perfil.ts";
import { atualizarRadar, classificar, type EstadoRadar } from "./radar.ts";

const mensagemDe = (erro: unknown) => (erro instanceof Error ? erro.message : String(erro));

/** Radar de carreiras, a partir da mesma coleta: todas as áreas nas empresas lidas por completo, só cyber nas demais. */
async function coletarRadar(
  empresa: Empresa,
  coletadas: VagaColetada[],
  invalidos: Set<string>,
  agora: string,
): Promise<void> {
  const textos = semTextoInstitucional(coletadas.map((v) => v.descricao));
  const perfis = completarPerfis(
    coletadas.map((vaga, i) => {
      const limpo = textos[i] ?? "";
      return { vaga: classificar(vaga, limpo, secoesProprias(vaga.descricao, limpo).faz), bruto: vaga.descricao, limpo };
    }),
  );
  const anterior = await lerRadar(empresa.id);
  // Anúncio que não foi relido hoje: vale a leitura anterior.
  const lidas = new Map(anterior?.versao === VERSAO_ANALISE ? anterior.vagas.map((v) => [v.url, v]) : []);
  const todas = coletadas.map((vaga, i) => ({
    vaga, radar: (vaga.semLeitura && lidas.get(vaga.url)) || perfis[i]!,
  }));
  // As de cyber já foram conferidas nesta mesma coleta.
  const links = await conferirLinks(coletadas.filter((v) => !ehVagaDeCyber(v)));
  const abertas = todas.filter(({ vaga }) => !invalidos.has(vaga.id) && !links.invalidos.has(vaga.id));
  await gravarRadar(
    empresa.id,
    atualizarRadar(anterior, abertas.map((a) => a.radar), agora, links.aviso),
  );
  console.log(`${empresa.nome}: radar com ${abertas.length} vagas`);
}

/** Aumentar quando um coletor for corrigido: quem falhou tenta de novo na próxima visita. */
export const VERSAO_COLETOR = 2;
const DESCARTADAS_GUARDADAS = 5000;

function contextoDe(estado: EstadoEmpresa, radar: EstadoRadar | null): ContextoDaColeta {
  const noRadar = new Set(radar?.versao === VERSAO_ANALISE ? radar.vagas.map((v) => v.url) : []);
  const vagas = Object.values(estado.vagas);
  const atual = estado.versaoAnalise === VERSAO_ANALISE;
  return {
    lidas: new Set(atual ? vagas.filter((v) => v.analise?.comDescricao && noRadar.has(v.url)).map((v) => v.id) : []),
    abertas: vagas.filter((v) => v.status === "aberta").map(({ id, titulo, area, locais, url, publicadaEm }) => ({
      id, titulo, area, locais, url, publicadaEm: publicadaEm ?? null, descricao: "",
    })),
    // Regras novas podem reconhecer uma vaga que antes não era de cyber.
    descartadas: new Set(estado.versaoDescarte === VERSAO_ANALISE ? estado.descartadas : []),
  };
}

export async function coletarEmpresa(empresa: Empresa): Promise<void> {
  const estado = await lerEstado(empresa.id);
  const agora = new Date().toISOString();
  await gravarEstado(empresa.id, { ...estado, ultimaTentativa: agora, emAndamento: true, versaoColetor: VERSAO_COLETOR });

  let novo;
  let coletadas: VagaColetada[] = [];
  let invalidos = new Set<string>();
  const contexto = contextoDe(estado, await lerRadar(empresa.id));
  try {
    coletadas = await empresa.coletar(contexto);
    // Os links são abertos antes de gravar: o site nunca mostra como aberta uma vaga sem link.
    const links = empresa.completa
      ? await conferirLinks(coletadas.filter(ehVagaDeCyber))
      : { invalidos: new Set<string>(), aviso: null };
    invalidos = links.invalidos;
    novo = aplicarColeta(estado, coletadas, agora, links);
  } catch (erro) {
    novo = registrarFalha(estado, mensagemDe(erro), agora);
  }
  // Mesmo numa falha, o que já foi descartado não precisa ser aberto de novo.
  novo.descartadas = [...contexto.descartadas].slice(-DESCARTADAS_GUARDADAS);
  novo.versaoColetor = VERSAO_COLETOR;
  novo.versaoDescarte = VERSAO_ANALISE;
  await gravarEstado(empresa.id, novo);

  if (!novo.erro) {
    try {
      await coletarRadar(empresa, coletadas, invalidos, agora);
    } catch (erro) {
      // O radar mantém os dados anteriores e não atrapalha o monitor de cyber.
      console.error(`${empresa.nome}: radar falhou - ${mensagemDe(erro)}`);
    }
  }
  if (novo.erro) console.error(`${empresa.nome}: falhou - ${novo.erro}`);
  else {
    const abertas = Object.values(novo.vagas).filter((v) => v.status === "aberta").length;
    console.log(`${empresa.nome}: ${novo.totalNoSite} vagas no site, ${abertas} de cyber abertas`);
  }
}

export async function falhaAoIniciar(empresa: Empresa, erro: unknown): Promise<void> {
  const motivo = `Não foi possível iniciar a coleta: ${mensagemDe(erro)}`;
  console.error(`${empresa.nome}: ${motivo}`);
  await gravarEstado(
    empresa.id,
    registrarFalha(await lerEstado(empresa.id), motivo, new Date().toISOString()),
  );
}
