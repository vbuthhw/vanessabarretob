// Respeita o robots.txt: o que o site pede para robôs não acessarem não é acessado.
import { AGENTE, ErroHttp } from "./http.ts";

type Regra = { permite: boolean; caminho: string };
interface Robots { regras: Regra[]; mapas: string[] }

export function lerRobots(texto: string, agente = AGENTE): Robots {
  const grupos: { agentes: string[]; regras: Regra[] }[] = [];
  const mapas: string[] = [];
  let lendoAgentes = false;
  for (const linha of texto.split(/\r?\n/)) {
    const [, campo = "", valor = ""] = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(linha) ?? [];
    const v = valor.trim();
    if (/^sitemap$/i.test(campo)) mapas.push(linha.replace(/^\s*sitemap\s*:\s*/i, "").trim());
    else if (/^user-agent$/i.test(campo)) {
      if (!lendoAgentes) grupos.push({ agentes: [], regras: [] });
      lendoAgentes = true;
      grupos.at(-1)!.agentes.push(v.toLowerCase());
    } else if (/^(dis)?allow$/i.test(campo)) {
      lendoAgentes = false;
      if (v) grupos.at(-1)?.regras.push({ permite: /^allow$/i.test(campo), caminho: v });
    }
  }
  const nome = agente.split("/")[0]!.toLowerCase();
  const doRobo = grupos.filter((g) => g.agentes.includes(nome));
  const valem = doRobo.length ? doRobo : grupos.filter((g) => g.agentes.includes("*"));
  return { regras: valem.flatMap((g) => g.regras), mapas };
}

/** Vale a regra mais específica; no empate, a que permite. */
export function podeAcessar({ regras }: Robots, caminho: string): boolean {
  const combina = (r: string) =>
    new RegExp(`^${r.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$(?!$)/g, "\\$")}`).test(caminho);
  const [melhor] = regras
    .filter((r) => combina(r.caminho))
    .sort((a, b) => b.caminho.length - a.caminho.length || Number(b.permite) - Number(a.permite));
  return melhor?.permite ?? true;
}

const lidos = new Map<string, Promise<Robots>>();

export function robotsDe(origem: string): Promise<Robots> {
  let robots = lidos.get(origem);
  if (!robots) {
    robots = (async () => {
      const r = await fetch(`${origem}/robots.txt`, {
        headers: { "user-agent": AGENTE }, signal: AbortSignal.timeout(20_000),
      });
      if (r.ok) return lerRobots(/html/i.test(r.headers.get("content-type") ?? "") ? "" : await r.text());
      await r.body?.cancel();
      // Sem arquivo: não há restrição. Limite ou erro do servidor: melhor não acessar.
      if (r.status === 429 || r.status >= 500) throw new ErroHttp(`Não foi possível ler as regras para robôs (HTTP ${r.status})`, r.status);
      return { regras: [], mapas: [] };
    })();
    lidos.set(origem, robots);
    robots.catch(() => lidos.delete(origem));
  }
  return robots;
}

export async function exigirPermissao(url: string): Promise<void> {
  const { origin, pathname, search } = new URL(url);
  if (!podeAcessar(await robotsDe(origin), pathname + search)) {
    throw new ErroHttp("O site pede que robôs não acessem as vagas, então elas não são coletadas", 451);
  }
}
