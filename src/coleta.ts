import type { Empresa } from "./tipos.ts";
import { gravarEstado, lerEstado } from "./armazenamento.ts";
import { ehVagaDeCyber } from "./filtro.ts";
import { conferirLinks } from "./links.ts";
import { aplicarColeta, registrarFalha } from "./historico.ts";

const mensagemDe = (erro: unknown) => (erro instanceof Error ? erro.message : String(erro));

export async function coletarEmpresa(empresa: Empresa): Promise<void> {
  const estado = await lerEstado(empresa.id);
  const agora = new Date().toISOString();
  await gravarEstado(empresa.id, { ...estado, ultimaTentativa: agora, emAndamento: true });

  let novo;
  try {
    const coletadas = await empresa.coletar();
    // Os links são abertos antes de gravar: o site nunca mostra como aberta uma vaga sem link.
    const links = await conferirLinks(coletadas.filter(ehVagaDeCyber));
    novo = aplicarColeta(estado, coletadas, agora, links);
  } catch (erro) {
    novo = registrarFalha(estado, mensagemDe(erro), agora);
  }
  await gravarEstado(empresa.id, novo);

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
