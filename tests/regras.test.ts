// Todos os dados destes testes são fictícios; nada daqui vai para o site.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ehVagaDeCyber } from "../src/filtro.ts";
import { aplicarColeta, estadoVazio, registrarFalha } from "../src/historico.ts";
import { montarPainel } from "../src/painel.ts";
import type { VagaColetada } from "../src/tipos.ts";

const vaga = (id: string, titulo = "Security Engineer"): VagaColetada => ({
  id, titulo, area: "", locais: ["Teste"], url: `https://exemplo.invalid/${id}`,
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

  const painel = montarPainel([{ empresa: { id: "x", nome: "X" }, estado: d2 }], Date.parse(dia(3)));
  assert.deepEqual(painel.vagas.filter((v) => v.nova).map((v) => v.url), ["https://exemplo.invalid/c"]);
  const depois = montarPainel([{ empresa: { id: "x", nome: "X" }, estado: d2 }], Date.parse(dia(20)));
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
