import { exigirPermissao } from "./robos.ts";

/** Identificação do robô, a mesma em todos os acessos. */
export const AGENTE = "radar-vagas-cyber/1.0";
const TENTATIVAS = 3;
const TEMPO_LIMITE_MS = 60_000;

/** O site respondeu com um erro que não adianta repetir agora. */
export class ErroHttp extends Error {
  constructor(mensagem: string, readonly status: number) {
    super(mensagem);
  }
}

/** Só os testes mudam, para não esperar de verdade. */
export const relogio = { fator: 1 };
export const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms * relogio.fator));

const ritmos = new Map<string, { livreEm: number; intervalo: number }>();

/** Intervalo mínimo entre dois acessos ao mesmo site. */
export function irDevagar(host: string, intervalo: number): void {
  const ritmo = ritmos.get(host);
  if (ritmo) ritmo.intervalo = Math.max(ritmo.intervalo, intervalo);
  else ritmos.set(host, { livreEm: 0, intervalo });
}

async function esperarAVez(host: string): Promise<void> {
  const ritmo = ritmos.get(host);
  if (!ritmo) return;
  const agora = Date.now();
  const inicio = Math.max(agora, ritmo.livreEm);
  ritmo.livreEm = inicio + ritmo.intervalo;
  if (inicio > agora) await esperar(inicio - agora);
}

const PAUSA_NO_LIMITE_MS = 15_000;
const INTERVALO_APOS_LIMITE_MS = 5_000;

const explicar = (status: number) =>
  status === 429 ? "O site limitou os acessos do robô (HTTP 429)"
    : status === 401 || status === 403 ? `O site bloqueou o robô (HTTP ${status})`
    : `O site respondeu HTTP ${status}`;

/** Novas tentativas só em falhas temporárias (rede, 429 e 5xx). */
async function abrir<T>(url: string, ler: (r: Response) => Promise<T>, opcoes: RequestInit = {}, esperaMs = 2_000): Promise<T> {
  const { host } = new URL(url);
  let ultimoErro: unknown;
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    let pausa = esperaMs * tentativa;
    await esperarAVez(host);
    try {
      const resposta = await fetch(url, {
        ...opcoes,
        headers: { accept: "application/json", "user-agent": AGENTE, ...opcoes.headers },
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      });
      if (resposta.ok) return await ler(resposta);
      await resposta.body?.cancel();
      const { status } = resposta;
      ultimoErro = new ErroHttp(explicar(status), status);
      if (status !== 429 && status < 500) throw ultimoErro;
      if (status === 429) {
        // O site pediu calma: espera mais e segue devagar até o fim da coleta.
        irDevagar(host, INTERVALO_APOS_LIMITE_MS);
        pausa = Math.max(pausa, PAUSA_NO_LIMITE_MS * tentativa);
      }
      pausa = Math.max(pausa, Math.min(60, Number(resposta.headers.get("retry-after")) || 0) * 1000);
    } catch (erro) {
      if (erro instanceof ErroHttp && erro !== ultimoErro) throw erro;
      if (erro instanceof ErroHttp && erro.status !== 429 && erro.status < 500) throw erro;
      ultimoErro = erro;
    }
    if (tentativa < TENTATIVAS) await esperar(pausa);
  }
  throw ultimoErro;
}

/** Para os canais públicos do Greenhouse e do Ashby, feitos para outros sistemas. */
export const buscarJson = (url: string, esperaMs?: number): Promise<unknown> =>
  abrir(url, (r) => r.json() as Promise<unknown>, {}, esperaMs);

/** Para os demais sites: antes confere o robots.txt. Com "corpo", envia um POST. */
export async function lerJson(url: string, corpo?: unknown): Promise<unknown> {
  await exigirPermissao(url);
  return abrir(url, (r) => r.json() as Promise<unknown>, corpo === undefined ? {} : {
    method: "POST", body: JSON.stringify(corpo), headers: { "content-type": "application/json" },
  });
}

export async function lerTexto(url: string): Promise<string> {
  await exigirPermissao(url);
  return abrir(url, (r) => r.text(), { headers: { accept: "text/html,application/xml" } });
}

/** null quando a página não existe mais (404 ou 410). */
const ouNulo = async <T>(leitura: Promise<T>): Promise<T | null> => {
  try {
    return await leitura;
  } catch (erro) {
    if (erro instanceof ErroHttp && (erro.status === 404 || erro.status === 410)) return null;
    throw erro;
  }
};
export const lerJsonOuNulo = (url: string) => ouNulo(lerJson(url));
export const lerTextoOuNulo = (url: string) => ouNulo(lerTexto(url));

export function comoObjeto(valor: unknown): Record<string, unknown> {
  return valor !== null && typeof valor === "object" ? (valor as Record<string, unknown>) : {};
}

export function textoObrigatorio(valor: unknown, campo: string): string {
  if (typeof valor === "string" && valor.trim()) return valor.trim();
  if (typeof valor === "number") return String(valor);
  throw new Error(`Formato inesperado: vaga sem "${campo}"`);
}

export function linkObrigatorio(valor: unknown, campo: string): string {
  const link = textoObrigatorio(valor, campo);
  if (!link.startsWith("https://")) throw new Error(`Formato inesperado: "${campo}" não é um link https`);
  return link;
}

export function dataOuNula(valor: unknown): string | null {
  const data = typeof valor === "string" ? new Date(valor) : null;
  return data && !Number.isNaN(data.getTime()) ? data.toISOString() : null;
}

export const semRepetir = (itens: unknown[]): string[] => [
  ...new Set(
    itens.filter((i): i is string => typeof i === "string").map((i) => i.trim()).filter(Boolean),
  ),
];
