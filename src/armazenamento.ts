import { getStore } from "@netlify/blobs";
import type { EstadoEmpresa } from "./tipos.ts";
import type { EstadoRadar } from "./radar.ts";
import { estadoVazio } from "./historico.ts";

// Leitura forte: a coleta precisa sempre partir do último estado gravado.
const historico = () => getStore({ name: "historico", consistency: "strong" });
const radares = () => getStore({ name: "radar", consistency: "strong" });
const senhas = () => getStore({ name: "senhas-de-coleta", consistency: "strong" });

export async function lerEstado(empresaId: string): Promise<EstadoEmpresa> {
  const salvo = (await historico().get(empresaId, { type: "json" })) as EstadoEmpresa | null;
  return salvo ?? estadoVazio();
}

export async function gravarEstado(empresaId: string, estado: EstadoEmpresa): Promise<void> {
  await historico().setJSON(empresaId, estado);
}

export async function lerRadar(empresaId: string): Promise<EstadoRadar | null> {
  return (await radares().get(empresaId, { type: "json" })) as EstadoRadar | null;
}

export async function gravarRadar(empresaId: string, radar: EstadoRadar): Promise<void> {
  await radares().setJSON(empresaId, radar);
}

/** Senha de uso único: só o agendador consegue iniciar uma coleta. */
export async function criarSenha(empresaId: string): Promise<string> {
  const senha = crypto.randomUUID();
  await senhas().set(empresaId, senha);
  return senha;
}

export async function consumirSenha(empresaId: string, senha: string | null): Promise<boolean> {
  if (!senha || (await senhas().get(empresaId, { type: "text" })) !== senha) return false;
  await senhas().delete(empresaId);
  return true;
}
