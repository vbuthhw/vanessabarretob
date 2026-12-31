// Respostas fictícias no formato de cada site; nada daqui vai para o site.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { amazon } from "../src/coletores/amazon.ts";
import { apple } from "../src/coletores/apple.ts";
import { coletarPorBusca, type Fonte } from "../src/coletores/busca.ts";
import { bankOfAmerica } from "../src/coletores/bankofamerica.ts";
import { eightfold } from "../src/coletores/eightfold.ts";
import { oracle } from "../src/coletores/oracle.ts";
import { paginas } from "../src/coletores/paginas.ts";
import { workday } from "../src/coletores/workday.ts";
import { EMPRESAS } from "../src/empresas.ts";
import { ErroHttp, irDevagar, lerJson } from "../src/http.ts";
import { ehVagaDeCyber } from "../src/filtro.ts";
import { nomeDoCargo } from "../src/cargos.ts";
import { lerRobots, podeAcessar } from "../src/robos.ts";
import type { ContextoDaColeta, VagaColetada } from "../src/tipos.ts";

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const vazio = (): ContextoDaColeta => ({ lidas: new Set(), abertas: [], descartadas: new Set() });
const pedidos: string[] = [];
const simular = (responder: (url: URL, corpo: any) => unknown) => {
  pedidos.length = 0;
  globalThis.fetch = async (entrada, opcoes) => {
    const url = new URL(String(entrada));
    pedidos.push(url.pathname);
    const r = responder(url, opcoes?.body ? JSON.parse(String(opcoes.body)) : null);
    if (r === undefined) return new Response("", { status: 404 });
    if (r instanceof Response) return r;
    return typeof r === "string" ? new Response(r) : Response.json(r);
  };
};
const coletar = (fonte: Fonte, contexto = vazio()) => coletarPorBusca(fonte, contexto, 0);

test("robots.txt: vale a regra mais específica do grupo do robô", () => {
  const r = lerRobots("User-agent: x\nDisallow: /\n\nUser-agent: *\nDisallow: /a\nAllow: /a/vagas\nDisallow: /*?q=\nDisallow: /fim$\nSitemap: https://e.invalid/s.xml");
  assert.ok(!podeAcessar(r, "/a/b"));
  assert.ok(podeAcessar(r, "/a/vagas/1"));
  assert.ok(!podeAcessar(r, "/z?q=1"));
  assert.ok(!podeAcessar(r, "/fim"));
  assert.ok(podeAcessar(r, "/fim/2"));
  assert.deepEqual(r.mapas, ["https://e.invalid/s.xml"]);
  assert.ok(!podeAcessar(lerRobots("User-agent: radar-vagas-cyber\nDisallow: /\nUser-agent: *\nAllow: /"), "/a"));
});

test("site que proíbe robôs não é acessado", async () => {
  simular((u) => (u.pathname === "/robots.txt" ? "User-agent: *\nDisallow: /wday" : { jobPostings: [] }));
  await assert.rejects(coletar(workday("proibe.invalid", "e", "S")), /pede que robôs não acessem/);
  assert.deepEqual(pedidos, ["/robots.txt"]);
});

test("bloqueio interrompe a busca com um motivo claro", async () => {
  simular((u) => (u.pathname === "/robots.txt" ? undefined : new Response("", { status: 403 })));
  await assert.rejects(coletar(workday("bloqueia.invalid", "e", "S")), /bloqueou o robô \(HTTP 403\)/);
  assert.equal(pedidos.length, 2);
});

test("Workday: busca, lê a descrição e não relê vaga conhecida", async () => {
  simular((u, corpo) => {
    if (u.pathname.endsWith("/jobs")) {
      assert.equal(corpo.limit, 20);
      return { total: 2, jobPostings: [
        { title: "Cyber Security Analyst", externalPath: "/job/Londres/Cyber-Security-Analyst_JR-1", locationsText: "2 Locations" },
        { title: "Security Guard", externalPath: "/job/Londres/Security-Guard_JR-2", locationsText: "Londres" },
      ] };
    }
    if (u.pathname === "/wday/cxs/e/S/job/Londres/Cyber-Security-Analyst_JR-1") {
      return { jobPostingInfo: { title: "Cyber Security Analyst", jobDescription: "<p>Python</p>", location: "Londres", additionalLocations: ["Leeds"], startDate: "2026-12-01" } };
    }
    return undefined;
  });
  const fonte = workday("w.invalid", "e", "S");
  const [v, ...resto] = await coletar(fonte);
  assert.equal(resto.length, 0);
  assert.equal(v?.url, "https://w.invalid/S/job/Londres/Cyber-Security-Analyst_JR-1");
  assert.deepEqual([v?.id, v?.locais, v?.descricao, v?.publicadaEm?.slice(0, 10)], ["JR-1", ["Londres", "Leeds"], "Python", "2026-12-01"]);

  const antiga: VagaColetada = { ...v!, id: "JR-9", url: "https://w.invalid/S/job/x_JR-9" };
  const depois = await coletar(fonte, { lidas: new Set(["JR-1"]), abertas: [v!, antiga], descartadas: new Set() });
  // JR-9 saiu da busca e a página dela não existe mais: fecha.
  assert.deepEqual(depois.map((d) => [d.id, d.semLeitura]), [["JR-1", true]]);
});

test("vaga fora da busca continua aberta se o site não responder", async () => {
  const v: VagaColetada = { id: "1", titulo: "SOC Analyst", area: "", locais: [], url: "https://x.invalid/1", publicadaEm: null, descricao: "" };
  const fonte: Fonte = {
    termos: ["a"], buscar: async () => [{ ...v, id: "2", descricao: "texto" }],
    detalhar: async () => { throw new Error("fora do ar"); },
  };
  assert.deepEqual((await coletar(fonte, { ...vazio(), abertas: [v] })).map((x) => x.id).sort(), ["1", "2"]);
});

test("para de abrir páginas quando o site recusa várias seguidas", async () => {
  let abertas = 0;
  const lista = Array.from({ length: 100 }, (_, i): VagaColetada => ({
    id: String(i), titulo: "SOC Analyst", area: "", locais: [], url: `https://x.invalid/${i}`, publicadaEm: null, descricao: "",
  }));
  const r = await coletar({ termos: ["a"], buscar: async () => lista, detalhar: async () => { abertas++; throw new Error("não"); } });
  assert.equal(r.length, 100);
  assert.ok(abertas <= 11, String(abertas));
});

test("Oracle, Eightfold, Amazon e Apple", async () => {
  simular((u) => {
    if (u.pathname.endsWith("recruitingCEJobRequisitions")) {
      assert.match(u.searchParams.get("finder")!, /siteNumber=CX_1,limit=100,offset=0,keyword="/);
      return { items: [{ requisitionList: [{ Id: "210", Title: "Cybersecurity Engineer", PostedDate: "2026-12-02", PrimaryLocation: "Nova York" }] }] };
    }
    if (u.pathname.endsWith("recruitingCEJobRequisitionDetails")) return { items: [{ ExternalDescriptionStr: "<p>AWS</p>", ExternalQualificationsStr: "<li>5 years</li>" }] };
    return undefined;
  });
  const [o] = await coletar(oracle("o.invalid", "CX_1"));
  assert.equal(o?.url, "https://o.invalid/hcmUI/CandidateExperience/en/sites/CX_1/job/210");
  assert.match(o?.descricao ?? "", /AWS[\s\S]*Qualifications:[\s\S]*5 years/);

  for (const novo of [true, false]) {
    simular((u) => {
      const p = { id: 5, name: "Threat Analyst", locations: ["Dublin"], postedTs: 1_796_083_200, department: "Security" };
      if (novo && u.pathname === "/api/pcsx/search") return { data: { count: 1, positions: [p] } };
      if (novo && u.pathname === "/api/pcsx/position_details") return { data: { jobDescription: "<p>KQL</p>" } };
      if (!novo && u.pathname === "/api/apply/v2/jobs") return { positions: [p] };
      if (!novo && u.pathname === "/api/apply/v2/jobs/5") return { job_description: "<p>KQL</p>" };
      return undefined;
    });
    const [e] = await coletar(eightfold(`e${novo}.invalid`, "e.com"));
    assert.deepEqual([e?.id, e?.descricao, e?.locais, e?.url], ["5", "KQL", ["Dublin"], `https://e${novo}.invalid/careers/job/5`]);
    assert.equal(e?.publicadaEm?.slice(0, 4), "2026");
  }

  simular((u) => (u.pathname === "/en/search.json"
    ? { hits: 1, jobs: [{ id_icims: "9", title: "Security Engineer", job_category: "Security", normalized_location: "Seattle, WA, USA", posted_date: "December 5, 2026", job_path: "/en/jobs/9/x", description: "Threat modeling", basic_qualifications: "Python" }] }
    : undefined));
  const [a] = await coletar(amazon);
  assert.deepEqual([a?.url, a?.publicadaEm], ["https://www.amazon.jobs/en/jobs/9/x", "2026-12-05T00:00:00.000Z"]);
  assert.match(a?.descricao ?? "", /Basic qualifications:\nPython/);

  const hidratar = (d: unknown) => `<script>window.__staticRouterHydrationData = JSON.parse(${JSON.stringify(JSON.stringify(d))});</script>`;
  simular((u) => {
    if (u.pathname === "/en-us/search") return hidratar({ loaderData: { search: { searchResults: [{ positionId: "200", postingTitle: "Security \"Red Team\" Engineer", transformedPostingTitle: "sec", team: { teamName: "SW" }, locations: [{ name: "Cupertino" }] }] } } });
    if (u.pathname === "/en-us/details/200/sec") return hidratar({ loaderData: { d: { jobsData: { jobSummary: "Resumo", minimumQualifications: "Swift" } } } });
    return undefined;
  });
  const [p] = await coletar(apple);
  assert.deepEqual([p?.locais, p?.area], [["Cupertino"], "SW"]);
  assert.match(p?.descricao ?? "", /Resumo[\s\S]*Swift/);
});

test("sites próprios: acha pelo mapa do site e lê a página", async () => {
  const mapa = (...u: string[]) => `<urlset>${u.map((x) => `<url><loc>${x}</loc></url>`).join("")}</urlset>`;
  const ld = (titulo: string) => `<script type="application/ld+json">${JSON.stringify({
    "@type": "JobPosting", title: titulo, description: "<p>SIEM</p>", datePosted: "2026-12-03",
    jobLocation: { address: { addressLocality: "Lisboa", addressCountry: "PT" } },
  })}</script>`;
  const o = "https://p.invalid";
  simular((u) => {
    if (u.pathname === "/robots.txt") return `User-agent: *\nDisallow: /x\nSitemap: ${o}/indice.xml`;
    if (u.pathname === "/indice.xml") return `<sitemapindex><sitemap><loc>${o}/jobs.xml</loc></sitemap></sitemapindex>`;
    if (u.pathname === "/jobs.xml") return mapa(`${o}/vaga/cyber-security-officer`, `${o}/vaga/cyber-analyst-2`, `${o}/vaga/cook`);
    if (u.pathname === "/vaga/cyber-security-officer") return ld("Cyber Security Officer");
    if (u.pathname === "/vaga/cyber-analyst-2") return "<h1>Cyber Analyst</h1><p>Sorry, this position is already filled</p>";
    return undefined;
  });
  const contexto = vazio();
  const [v, ...resto] = await coletar(paginas({ origem: o, padrao: /^\/vaga\/([^/]+)$/ }), contexto);
  assert.equal(resto.length, 0);
  assert.deepEqual([v?.titulo, v?.locais, v?.descricao], ["Cyber Security Officer", ["Lisboa, PT"], "SIEM"]);
  assert.ok(contexto.descartadas.has("cyber-analyst-2"));
  assert.ok(!pedidos.includes("/vaga/cook"));

  // Endereço só com código: lê o título na página uma vez e lembra o que não é de cyber.
  const m = "https://m.invalid";
  simular((u) => (u.pathname === "/sitemap.xml" ? mapa(`${m}/jobs/1/`, `${m}/jobs/2/`)
    : u.pathname === "/jobs/1/" ? ld("Security Engineer") : u.pathname === "/jobs/2/" ? ld("Designer") : undefined));
  const semTitulo = paginas({ origem: m, padrao: /\/jobs\/(\d+)\/?$/, semTitulo: true });
  const c2 = vazio();
  assert.deepEqual((await coletar(semTitulo, c2)).map((x) => x.id), ["1"]);
  assert.deepEqual([...c2.descartadas], ["2"]);
});

test("endereços reais e títulos em francês são reconhecidos", () => {
  for (const titulo of ["Ingénieur sécurité H/F", "ingenieur securite hf reference 2026 115841", "Ingénieur SecOps H/F", "Expert en cybersécurité (H/F)", "STAGE - Cybersécurité H/F"]) {
    assert.ok(ehVagaDeCyber({ titulo, area: "" }), titulo);
  }
  for (const titulo of ["Agent de sécurité incendie", "Chargé de clientèle H/F", "Conseiller sécurité sociale"]) {
    assert.ok(!ehVagaDeCyber({ titulo, area: "" }), titulo);
  }
  assert.doesNotMatch(nomeDoCargo("Ingénieur sécurité H/F"), /H\/F/);
});

test("as 13 empresas estão na lista, cada uma com setor", () => {
  assert.equal(new Set(EMPRESAS.map((e) => e.id)).size, 13);
  assert.equal(EMPRESAS.filter((e) => e.setor === "Bancos").length, 7);
});

test("Bank of America: lista do próprio site e descrição na página da vaga", async () => {
  simular((u) => {
    if (u.pathname === "/services/jobssearchservlet") return { totalMatches: 2, jobsList: [
      { jobRequisitionId: "26001", postingTitle: "Cyber Threat Hunter &amp; Analyst", city: "Charlotte", state: "North Carolina", country: "United States", postedDate: "12/05/2026", jcrURL: "/en-us/job-detail/26001/x" },
      { jobRequisitionId: "26002", postingTitle: "Teller", jcrURL: "/en-us/job-detail/26002/y" },
    ] };
    if (u.pathname === "/en-us/job-detail/26001/x") return `<script type="application/ld+json">{"@type":"JobPosting","title":"x","description":"<p>Splunk</p>"}</script>`;
    return undefined;
  });
  const [v, ...resto] = await coletar(bankOfAmerica);
  assert.equal(resto.length, 0);
  assert.deepEqual([v?.titulo, v?.locais, v?.descricao, v?.publicadaEm], ["Cyber Threat Hunter & Analyst", ["Charlotte, North Carolina, United States"], "Splunk", "2026-12-05T00:00:00.000Z"]);
});

test("limite de acessos no meio da busca aproveita o que já veio", async () => {
  const v: VagaColetada = { id: "1", titulo: "SOC Analyst", area: "", locais: [], url: "https://x.invalid/1", publicadaEm: null, descricao: "texto" };
  const buscas: string[] = [];
  const r = await coletar({
    termos: ["a", "b", "c"], detalhar: async () => null,
    buscar: async (t) => { buscas.push(t); if (t === "b") throw new ErroHttp("limite", 429); return [v]; },
  });
  assert.deepEqual([r.length, buscas], [1, ["a", "b"]]);
});

test("respeita o intervalo entre acessos ao mesmo site", async () => {
  simular((u) => (u.pathname === "/robots.txt" ? undefined : { ok: true }));
  irDevagar("lento.invalid", 60);
  const inicio = Date.now();
  await Promise.all([1, 2, 3].map((n) => lerJson(`https://lento.invalid/${n}`)));
  assert.ok(Date.now() - inicio >= 110);
});

test("Société Générale: vagas com endereço em inglês e em francês, sem repetir a mesma", async () => {
  const o = "https://careers.societegenerale.com";
  simular((u) => {
    if (u.pathname === "/sitemap.xml") return `<urlset>${["/offres-d-emploi/ingenieur-cybersecurite-26000AAA-fr", "/offres-d-emploi/cyber-lead-26000BBB-fr", "/en/job-offers/cyber-lead-26000BBB-en"].map((c) => `<loc>${o}${c}</loc>`).join("")}</urlset>`;
    if (/26000(AAA|BBB)/.test(u.pathname)) return `<h1>${u.pathname.includes("AAA") ? "Ingénieur cybersécurité" : "Cyber Lead"}</h1><p>texto</p>`;
    return undefined;
  });
  const sg = EMPRESAS.find((e) => e.id === "societegenerale")!;
  const vagas = await sg.coletar(vazio());
  assert.deepEqual(vagas.map((v) => v.url).sort(), [`${o}/en/job-offers/cyber-lead-26000BBB-en`, `${o}/offres-d-emploi/ingenieur-cybersecurite-26000AAA-fr`]);
});
