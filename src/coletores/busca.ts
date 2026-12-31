// Empresas grandes: em vez de ler milhares de vagas, busca só os termos de cyber.
import type { ContextoDaColeta, VagaColetada } from "../tipos.ts";
import { ehVagaDeCyber } from "../filtro.ts";
import { ErroHttp, esperar } from "../http.ts";

export const TERMOS = [
  "cyber security", "cybersecurity", "information security", "security engineer", "threat", "incident response",
];
const PAUSA_MS = 250;
const SIMULTANEOS = 3;
const TEMPO_TOTAL_MS = 6 * 60_000;
const FALHAS_PARA_PARAR = 8;

export interface Fonte {
  /** Vagas de um termo; a descrição pode vir vazia. */
  buscar(termo: string): Promise<VagaColetada[]>;
  /** Vaga completa, ou null se ela não existe mais. */
  detalhar(vaga: VagaColetada): Promise<VagaColetada | null>;
  termos?: string[];
  /** O título só é conhecido ao abrir a página da vaga. */
  tituloNoDetalhe?: boolean;
}

export async function coletarPorBusca(fonte: Fonte, contexto: ContextoDaColeta, pausa = PAUSA_MS): Promise<VagaColetada[]> {
  const fim = Date.now() + TEMPO_TOTAL_MS;
  const achadas = new Map<string, VagaColetada>();
  const termos = fonte.termos ?? TERMOS;
  let falhas = 0;
  let encontradas = 0;
  for (const termo of termos) {
    try {
      for (const vaga of await fonte.buscar(termo)) {
        encontradas++;
        const serve = fonte.tituloNoDetalhe || ehVagaDeCyber({ titulo: vaga.titulo, area: "" });
        if (serve && !contexto.descartadas.has(vaga.id) && !achadas.has(vaga.id)) achadas.set(vaga.id, vaga);
      }
    } catch (erro) {
      // Bloqueio ou limite: não insiste com os outros termos, mas aproveita o que já veio.
      if (erro instanceof ErroHttp && encontradas) break;
      if (erro instanceof ErroHttp || ++falhas === termos.length) throw erro;
    }
    await esperar(pausa);
  }
  if (!encontradas) throw new Error("O site não devolveu nenhuma vaga na busca");

  const resultado: VagaColetada[] = [];
  const fila: { vaga: VagaColetada; sumiu: boolean }[] = [];
  for (const vaga of achadas.values()) {
    if (contexto.lidas.has(vaga.id)) resultado.push({ ...vaga, descricao: "", semLeitura: true });
    else if (vaga.descricao) resultado.push(vaga);
    else fila.push({ vaga, sumiu: false });
  }
  // Fora da busca não prova que fechou: a página da vaga é que decide.
  const sumidas = contexto.abertas.filter((v) => !achadas.has(v.id)).map((vaga) => ({ vaga, sumiu: true }));
  fila.unshift(...sumidas);

  let ultimaFalha: unknown;
  let falhasSeguidas = 0;
  const trabalhar = async () => {
    for (let item = fila.shift(); item; item = fila.shift()) {
      const { vaga, sumiu } = item;
      const semDetalhe = { ...vaga, descricao: "", semLeitura: true };
      // Acabou o tempo, ou o site está recusando: o resto fica para a próxima coleta.
      if (Date.now() > fim || falhasSeguidas >= FALHAS_PARA_PARAR) {
        if (sumiu || !fonte.tituloNoDetalhe) resultado.push(semDetalhe);
        continue;
      }
      try {
        const completa = await fonte.detalhar(vaga);
        falhasSeguidas = 0;
        if (completa && ehVagaDeCyber({ titulo: completa.titulo, area: "" })) resultado.push(completa);
        else contexto.descartadas.add(vaga.id);
      } catch (erro) {
        falhasSeguidas = erro instanceof ErroHttp && erro.status === 429 ? FALHAS_PARA_PARAR : falhasSeguidas + 1;
        ultimaFalha = erro;
        // Sem resposta clara: a vaga fica, e a leitura é tentada na próxima coleta.
        if (sumiu || !fonte.tituloNoDetalhe) resultado.push(semDetalhe);
      }
      await esperar(pausa);
    }
  };
  await Promise.all(Array.from({ length: SIMULTANEOS }, trabalhar));
  if (!resultado.length) throw ultimaFalha ?? new Error("Nenhuma vaga de cyber encontrada na busca");
  return resultado;
}
