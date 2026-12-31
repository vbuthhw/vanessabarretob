// Robô completo com um servidor local de Netlify Blobs e APIs simuladas (dados fictícios).
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { BlobsServer } from "@netlify/blobs/server";
import type { Context } from "@netlify/functions";
import agendador from "../netlify/functions/agendador.mts";
import coletar from "../netlify/functions/coletar.mts";
import radar from "../netlify/functions/radar.mts";
import vagas from "../netlify/functions/vagas.mts";
import type { Painel } from "../src/painel.ts";

const site = "https://site.invalid";
const fetchReal = globalThis.fetch;
let servidor: BlobsServer;
let pasta: string;
let greenhouse: () => Response;
let ashby: () => Response;
// O endereço próprio do Nubank nunca é aberto: o acesso a ele faria o teste falhar.
const nubank = () => Response.json({ meta: { total: 1 }, jobs: [{
  id: 77, title: "Analista de Segurança da Informação Pleno", absolute_url: "https://nubank.invalid/vaga?gh_jid=77",
  location: { name: "São Paulo" }, departments: [{ name: "InfoSec" }], content: "&lt;p&gt;Resposta a incidentes&lt;/p&gt;",
}] });
let bloquearInicio = false;
let anunciosAbertos = 0;
let paginaDaVaga = (_url: URL) => new Response("ok");

before(async () => {
  pasta = await mkdtemp(join(tmpdir(), "blobs-"));
  servidor = new BlobsServer({ directory: pasta, token: "teste" });
  const { port } = await servidor.start();
  const url = `http://localhost:${port}`;
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(
    JSON.stringify({ edgeURL: url, uncachedEdgeURL: url, siteID: "teste", token: "teste" }),
  ).toString("base64");

  globalThis.fetch = async (entrada, opcoes) => {
    const destino = new URL(entrada instanceof Request ? entrada.url : String(entrada));
    if (destino.hostname === "localhost") return fetchReal(entrada, opcoes);
    if (destino.hostname === "boards-api.greenhouse.io") {
      return destino.pathname.includes("/nubank/") ? nubank() : greenhouse();
    }
    if (destino.hostname === "barclays.wd3.myworkdayjobs.com") {
      if (destino.pathname.endsWith("/jobs")) {
        return Response.json({ total: 1, jobPostings: [{ title: "Cyber Analyst", externalPath: "/job/x/Cyber-Analyst_JR-1" }] });
      }
      if (destino.pathname === "/robots.txt") return new Response("", { status: 404 });
      anunciosAbertos++;
      return Response.json({ jobPostingInfo: { title: "Cyber Analyst", jobDescription: "<p>Python</p>", location: "Londres" } });
    }
    if (destino.hostname === "job-boards.greenhouse.io") return new Response("ok");
    if (destino.hostname === "api.ashbyhq.com") return ashby();
    if (destino.hostname === "exemplo.invalid") return paginaDaVaga(destino);
    if (destino.origin === site) {
      if (bloquearInicio) return new Response(null, { status: 401 });
      const empresa = destino.pathname.split("/").at(-1)!;
      await coletar(new Request(destino, opcoes), { params: { empresa } } as unknown as Context);
      return new Response(null, { status: 202 });
    }
    if (destino.hostname === "nubank.invalid") throw new Error(`Acesso inesperado: ${destino}`);
    return new Response("", { status: 404 });
  };
});

after(async () => {
  globalThis.fetch = fetchReal;
  await servidor.stop();
  await rm(pasta, { recursive: true, force: true });
});

const rodar = () => agendador(new Request(site), { site: { url: site } } as unknown as Context);
/** Abre o painel e espera as coletas que a visita tiver iniciado. */
const painel = async () => {
  const pendentes: Promise<unknown>[] = [];
  const contexto = { site: { url: site }, waitUntil: (p: Promise<unknown>) => pendentes.push(p) };
  const resposta = await vagas(new Request(site), contexto as unknown as Context);
  await Promise.all(pendentes);
  return (await resposta.json()) as Painel;
};
const vagaG = (id: number, title: string) => ({
  id, title, absolute_url: `https://exemplo.invalid/g/${id}`,
  location: { name: "Cidade A | Cidade B" }, departments: [{ name: "Security" }],
  content: "&lt;p&gt;Python and AWS&lt;/p&gt;",
});
const respostaG = (jobs: unknown[], total = jobs.length) => () => Response.json({ jobs, meta: { total } });

test("coleta, histórico, falhas e painel funcionam juntos", async () => {
  greenhouse = respostaG([vagaG(1, "Engineer 1"), vagaG(2, "Engineer 2")]);
  ashby = () => Response.json({ jobs: [
    { id: "x", title: "Detection Engineer", department: "Eng", team: "Eng", location: "Cidade C",
      secondaryLocations: [{ location: "Cidade D" }], isListed: true, jobUrl: "https://exemplo.invalid/a/x" },
    { id: "y", title: "SOC Analyst", isListed: false, jobUrl: "https://exemplo.invalid/a/y" },
    { id: "z", title: "Designer", isListed: true, jobUrl: "https://exemplo.invalid/a/z" },
  ] });
  // A primeira visita, com o histórico vazio, inicia a primeira coleta sozinha.
  assert.equal((await painel()).ultimaColeta, null);
  let p = await painel();
  assert.equal(p.vagas.length, 5);
  const doNubank = p.vagas.find((v) => v.empresa === "Nubank");
  assert.equal(doNubank?.url, "https://job-boards.greenhouse.io/nubank/jobs/77");
  assert.equal(doNubank?.cargo, "Analista de Segurança da Informação");
  assert.ok(p.empresas.slice(0, 3).every((e) => e.falha === null));
  assert.equal(p.empresas.length, 17);
  assert.match(p.empresas.find((e) => e.nome === "Capital One")?.falha ?? "", /HTTP 404/);
  assert.ok(p.vagas.every((v) => !v.nova));
  assert.deepEqual(p.vagas.find((v) => v.empresa === "OpenAI")?.locais, ["Cidade C", "Cidade D"]);
  assert.deepEqual(p.vagas.find((v) => v.empresa === "Anthropic")?.locais, ["Cidade A", "Cidade B"]);

  const daAnthropic = p.vagas.find((v) => v.empresa === "Anthropic");
  assert.deepEqual(daAnthropic?.analise?.skills, [["Python", 1], ["AWS", 1]]);
  assert.ok(!JSON.stringify(p).includes("Python and AWS"));

  // A mesma coleta alimenta o radar, com todas as áreas.
  const r = (await (await radar()).json()) as { completo: boolean; todas: { nome: string; falha: string | null }[]; empresas: { nome: string; vagas: { skills: string[] }[] }[] };
  assert.equal(r.completo, true);
  // Barclays devolve só cyber e também entra; as que falharam ficam na lista com o motivo.
  assert.deepEqual(r.empresas.map((e) => [e.nome, e.vagas.length]), [["Anthropic", 2], ["OpenAI", 2], ["Nubank", 1], ["Barclays", 1]]);
  assert.equal(r.todas.length, 17);
  assert.match(r.todas.find((e) => e.nome === "Capital One")?.falha ?? "", /HTTP 404/);
  assert.deepEqual(r.empresas.at(-1)?.vagas[0]?.skills, ["Python"]);
  // No dia seguinte o anúncio não é aberto de novo, e o radar mantém a leitura.
  const abertos = anunciosAbertos;
  await rodar();
  assert.equal(anunciosAbertos, abertos);
  const r2 = (await (await radar()).json()) as typeof r;
  assert.deepEqual(r2.empresas.at(-1)?.vagas[0]?.skills, ["Python"]);

  // Uma empresa muda; a outra falha e mantém as vagas abertas.
  greenhouse = respostaG([vagaG(2, "Engineer 2"), vagaG(3, "Engineer 3")]);
  ashby = () => new Response("não encontrado", { status: 404 });
  await rodar();
  p = await painel();
  const status = (url: string) => p.vagas.find((v) => v.url.endsWith(url))?.status;
  assert.equal(status("/g/1"), "fechada");
  assert.equal(p.vagas.find((v) => v.url.endsWith("/g/3"))?.nova, true);
  assert.equal(status("/a/x"), "aberta");
  assert.match(p.empresas.find((e) => e.nome === "OpenAI")?.falha ?? "", /404/);

  // Link fora do ar: vai para fechadas, mesmo ainda constando na lista da empresa.
  paginaDaVaga = (url) => new Response("", { status: url.pathname === "/g/3" ? 404 : 200 });
  await rodar();
  p = await painel();
  assert.equal(status("/g/3"), "fechada");
  assert.equal(status("/g/2"), "aberta");
  // Bloqueio (403) não prova nada: não fecha, mas avisa. E um link que volta reabre a vaga.
  paginaDaVaga = () => new Response("", { status: 403 });
  await rodar();
  p = await painel();
  assert.equal(status("/g/3"), "aberta");
  assert.match(p.empresas[0]?.avisoLinks ?? "", /2 de 2 links não puderam/);
  paginaDaVaga = () => new Response("ok");

  // Resposta incompleta também é falha.
  greenhouse = respostaG([vagaG(2, "Engineer 2")], 500);
  await rodar();
  p = await painel();
  assert.equal(status("/g/3"), "aberta");
  assert.match(p.empresas.find((e) => e.nome === "Anthropic")?.falha ?? "", /incompleta/);

  // O site recusou o início (por exemplo, com login obrigatório na Netlify).
  bloquearInicio = true;
  await rodar();
  p = await painel();
  assert.ok(p.empresas.every((e) => /iniciar a coleta: HTTP 401/.test(e.falha ?? "")));
  assert.equal(status("/g/3"), "aberta");
});

test("coleta sem a senha do agendador é recusada", async () => {
  greenhouse = () => assert.fail("não deveria consultar a API");
  const pedido = new Request(`${site}/api/coletar/anthropic`, {
    method: "POST", headers: { "x-senha-coleta": "errada" },
  });
  await coletar(pedido, { params: { empresa: "anthropic" } } as unknown as Context);
});
