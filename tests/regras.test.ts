// Todos os dados destes testes são fictícios; nada daqui vai para o site.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nomeDoCargo, tituloSemNivel } from "../src/cargos.ts";
import { analisar, cargoDe, carreiraDe, FORA_DE_CYBER, semTextoInstitucional, textoDoHtml } from "../src/analise.ts";
import { ehVagaDeCyber } from "../src/filtro.ts";
import { aplicarColeta, estadoVazio, registrarFalha } from "../src/historico.ts";
import { conferirLinks } from "../src/links.ts";
import { montarPainel } from "../src/painel.ts";
import type { VagaColetada } from "../src/tipos.ts";

const vaga = (id: string, titulo = "Security Engineer"): VagaColetada => ({
  id, titulo, area: "", locais: ["Teste"], url: `https://exemplo.invalid/${id}`, publicadaEm: null, descricao: "",
});
const varias = (n: number) => Array.from({ length: n }, (_, i) => vaga(String(i)));
const dia = (n: number) => `2026-01-${String(n).padStart(2, "0")}T09:00:00.000Z`;

test("filtro inclui os termos pedidos, no título ou na área", () => {
  for (const titulo of [
    "Security Engineer", "Cybersecurity Analyst", "Cyber Risk", "AppSec Lead", "InfoSec Manager",
    "SOC Analyst", "IAM Engineer", "GRC Specialist", "Red Team Operator", "Red-Teamer", "Threat Hunter",
    "Vulnerability Researcher", "Incident Response Lead", "Detection Engineer", "Offensive Researcher",
    "Penetration Tester",
  ]) assert.ok(ehVagaDeCyber({ titulo, area: "" }), titulo);
  assert.ok(ehVagaDeCyber({ titulo: "Software Engineer", area: "Security" }));
});

test("filtro ignora palavras parecidas e aplica as exclusões", () => {
  for (const titulo of [
    "Social Media Manager", "Securities Trader", "Associate", "Diamond Analyst", "Software Engineer",
    "Physical Security Manager", "Security Guard", "Protective Intelligence Security Analyst",
    "Executive Protection Security Agent",
  ]) assert.ok(!ehVagaDeCyber({ titulo, area: "" }), titulo);
  assert.ok(!ehVagaDeCyber({ titulo: "Security Manager", area: "Physical Security" }));
});

test("identifica vagas novas, fechadas e reabertas", () => {
  const d1 = aplicarColeta(estadoVazio(), [vaga("a"), vaga("b")], dia(1));
  assert.ok(d1.vagas.a?.daPrimeiraColeta);
  const d2 = aplicarColeta(d1, [vaga("b"), vaga("c")], dia(2));
  assert.equal(d2.vagas.a?.status, "fechada");
  assert.equal(d2.vagas.a?.fechadaEm, dia(2));
  assert.equal(d2.vagas.b?.primeiraVez, dia(1));
  assert.equal(d2.vagas.c?.daPrimeiraColeta, false);
  const d3 = aplicarColeta(d2, [vaga("a"), vaga("b"), vaga("c")], dia(3));
  assert.equal(d3.vagas.a?.status, "aberta");
  assert.equal(d3.vagas.a?.primeiraVez, dia(1));

  const painel = montarPainel([{ empresa: { id: "x", nome: "X", setor: "Bancos", site: "https://exemplo.invalid" }, estado: d2 }], Date.parse(dia(3)));
  assert.deepEqual(painel.vagas.filter((v) => v.nova).map((v) => v.url), ["https://exemplo.invalid/c"]);
  // Publicada em 1/jan (primeira vez vista depois da primeira coleta) e fechada em 5/jan.
  const x = { ...vaga("n"), publicadaEm: dia(1) };
  const aberta = aplicarColeta(d1, [vaga("b"), x, vaga("s")], dia(2));
  const fechada = aplicarColeta(aberta, [vaga("b")], dia(5));
  const dias = Object.fromEntries(
    montarPainel([{ empresa: { id: "x", nome: "X", setor: "Bancos", site: "https://exemplo.invalid" }, estado: fechada }], Date.parse(dia(9)))
      .vagas.map((v) => [v.url.at(-1), v.diasAberta]),
  );
  // "a" já existia na primeira coleta e não tem data: a duração é desconhecida.
  assert.deepEqual(dias, { a: null, b: null, n: 4, s: 3 });

  const depois = montarPainel([{ empresa: { id: "x", nome: "X", setor: "Bancos", site: "https://exemplo.invalid" }, estado: d2 }], Date.parse(dia(20)));
  assert.equal(depois.vagas.filter((v) => v.nova).length, 0);
  assert.match(depois.empresas[0]?.falha ?? "", /36 horas/);
});

test("falha, lista vazia e queda brusca não fecham vagas", () => {
  const d1 = aplicarColeta(estadoVazio(), varias(50), dia(1));
  assert.deepEqual(registrarFalha(d1, "erro", dia(2)).vagas, d1.vagas);
  const vazia = aplicarColeta(d1, [], dia(2));
  assert.deepEqual(vazia.vagas, d1.vagas);
  assert.ok(vazia.erro);
  const queda1 = aplicarColeta(d1, varias(5), dia(2));
  assert.deepEqual(queda1.vagas, d1.vagas);
  assert.match(queda1.erro ?? "", /Queda suspeita/);
  const queda3 = aplicarColeta(aplicarColeta(queda1, varias(5), dia(3)), varias(5), dia(4));
  assert.equal(queda3.erro, null);
  assert.equal(queda3.vagas["10"]?.status, "fechada");
});

test("conta skills por menção, sem confundir palavras parecidas", () => {
  const { skills, anos, atividades } = analisar(
    "Security Engineer",
    "Python, Go, and Rust. More python! Identity and Access Management (IAM) in AWS.\n" +
      "We go to market with JavaScript. 5+ years of security experience; 8-10 years of experience.\n" +
      "Founded 15 years ago. Automate the incident response.",
  );
  const conta = Object.fromEntries(skills);
  assert.equal(conta.Python, 2);
  assert.equal(conta.Go, 1);
  assert.equal(conta.Rust, 1);
  assert.equal(conta["Gestão de identidade e acesso (IAM)"], 1);
  assert.equal(conta["JavaScript/TypeScript"], 1);
  assert.equal(conta.Java, undefined);
  assert.equal(anos, 8);
  assert.ok(atividades.includes("investigar e responder a incidentes"));
  // Regras globais não podem guardar posição entre uma vaga e outra.
  assert.equal(Object.fromEntries(analisar("x", "python").skills).Python, 1);
});

test("agrupa cargos pelo título", () => {
  assert.equal(cargoDe("Detection & Response Engineer"), "Detection & Response");
  assert.equal(cargoDe("Red-Team Lead"), "Offensive Security");
  assert.equal(cargoDe("Security Compliance Manager"), "Governance, Risk & Compliance");
  assert.equal(cargoDe("Security Engineer"), "Security Engineering");
  assert.equal(cargoDe("Security Specialist"), "Other");
});

test("limpa o HTML e tira o texto institucional", () => {
  assert.equal(
    textoDoHtml("&lt;p&gt;C++ &amp;amp; Go&lt;/p&gt;&lt;ul&gt;&lt;li&gt;AWS&amp;nbsp;ok&lt;/li&gt;&lt;/ul&gt;"),
    "C++ & Go\nAWS ok",
  );
  assert.equal(textoDoHtml("<p>A &lt;b&gt;</p><p>B</p>"), "A <b>\nB");
  const textos = Array.from({ length: 10 }, (_, i) => `Sobre a empresa: Python\nVaga ${i}`);
  assert.equal(semTextoInstitucional(textos)[3], "Vaga 3");
});

test("separa carreira tradicional de possível nova carreira e explica", () => {
  const nova = carreiraDe("AI Red Team Engineer", "");
  assert.equal(nova.tipo, "nova");
  assert.match(nova.motivo, /“AI”.*Offensive Security/);
  const tradicional = carreiraDe("Threat Modeling and Incident Response Lead", "Work on prompt injection.");
  assert.equal(tradicional.tipo, "tradicional");
  assert.match(tradicional.motivo, /“prompt injection”/);
  assert.equal(carreiraDe("Security Specialist", "").tipo, "indefinida");
});

test("confere links: redirecionamento sem o código da vaga e proteção contra erro em massa", async () => {
  const original = globalThis.fetch;
  const redireciona = (destino: string) =>
    Object.defineProperties(new Response("ok"), { redirected: { value: true }, url: { value: destino } });
  try {
    globalThis.fetch = async (url) =>
      String(url).endsWith("/111") ? redireciona("https://exemplo.invalid/vagas?error=true")
        : String(url).endsWith("/222") ? redireciona("https://exemplo.invalid/vagas")
        : String(url).endsWith("/333") ? redireciona("https://exemplo.invalid/carreiras?vaga=333")
        : new Response("ok");
    const r = await conferirLinks(["111", "222", "333", "444"].map((id) => vaga(id)), 0);
    assert.deepEqual([...r.invalidos].sort(), ["111", "222"]);
    globalThis.fetch = async () => new Response("", { status: 404 });
    const massa = await conferirLinks(varias(10), 0);
    assert.equal(massa.invalidos.size, 0);
    assert.match(massa.aviso ?? "", /10 de 10/);
  } finally {
    globalThis.fetch = original;
  }
});

test("departamento de segurança não transforma TI geral em cyber", () => {
  for (const titulo of [
    "IT Support Engineer", "AV Engineer", "Software Engineer, Business Technology", "IT Systems Engineer, M&A",
  ]) {
    const a = analisar(titulo, "Keep laptops secure and follow security rules. Report security issues. Security first.");
    assert.equal(a.cargo, FORA_DE_CYBER, titulo);
    assert.notEqual(a.carreira.tipo, "tradicional", titulo);
    assert.match(a.carreira.motivo, /Não parece ser uma vaga de cyber/);
  }
  assert.equal(cargoDe("IT Security Engineer"), "Security Engineering");
  const deSeguranca = "Responsibilities:\nBuild defenses against attackers across our fleet\nFix vulnerabilities in core services";
  assert.equal(analisar("Software Engineer, Platform", deSeguranca).cargo, "Cloud, Infrastructure & Network Security");
});

test("o foco do trabalho pesa mais que o título, e o motivo diz qual regra decidiu", () => {
  for (const tema of ["prompt injection", "agent security", "AI security", "jailbreaks", "model weights", "AI safety"]) {
    const a = analisar(
      "Security Engineer, Detection",
      `Responsibilities:\nLead our work on ${tema} across products\nBuild tools for ${tema} at scale every day`,
    );
    assert.equal(a.carreira.tipo, "nova", tema);
    assert.match(a.carreira.motivo, /responsabilidades citam .*2 menções/);
    assert.match(a.trecho!, new RegExp(tema));
  }
  const passagem = analisar("Security Engineer, Detection", "Responsibilities:\nInvestigate alerts and incidents in our cloud\nAbout us:\nWe care about AI safety.");
  assert.equal(passagem.carreira.tipo, "tradicional");
  assert.match(passagem.carreira.motivo, /de passagem \(1 menção\)/);
});

test("lista o cargo como no título, sem nível nem local", () => {
  assert.equal(tituloSemNivel("Senior Applied AI Architect, Cyber"), "Applied AI Architect, Cybersecurity");
  assert.equal(tituloSemNivel("Applied AI Architect, Cyber (London)", ["London, UK"]), "Applied AI Architect, Cybersecurity");
  assert.equal(tituloSemNivel("Staff / Senior Security Engineer - Remote", ["Remote"]), "Security Engineer");
  assert.equal(tituloSemNivel("Security Engineer (Red Team)"), "Security Engineer, Red Team");
  assert.equal(tituloSemNivel("Manager, Threat Intelligence"), "Manager, Threat Intelligence");
});

test("cyber, cyber security e cybersecurity são o mesmo cargo", () => {
  const nomes = ["Applied AI Architect, Cyber", "Senior Applied AI Architect, Cybersecurity", "Applied AI Architect (Cyber Security)", "Applied AI Architect - Cyber-Security"];
  assert.deepEqual([...new Set(nomes.map((n) => tituloSemNivel(n)))], ["Applied AI Architect, Cybersecurity"]);
  assert.equal(nomeDoCargo("Cyber Analyst"), nomeDoCargo("Senior Cybersecurity Analyst"));
  assert.equal(tituloSemNivel("Cyber-Physical Systems Engineer"), "Cyber-Physical Systems Engineer");
});
