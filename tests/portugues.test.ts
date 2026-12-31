import assert from "node:assert/strict";
import { test } from "node:test";
import { analisar, SKILLS } from "../src/analise.ts";
import { ehVagaDeCyber } from "../src/filtro.ts";
import { ATIVIDADES_DO_RADAR, completarPerfis } from "../src/perfil.ts";
import { ATIVIDADES_PT, SKILLS_PT } from "../src/portugues.ts";
import { classificar } from "../src/radar.ts";

const cyber = (titulo: string, area = "") => ehVagaDeCyber({ titulo, area });
const anuncio = `Responsabilidades:
Conduzir resposta a incidentes e investigar ameaças em nossa nuvem
Automatizar controles de segurança com Python
Requisitos:
Experiência mínima de 3 anos em segurança da informação
Conhecimento de LGPD, modelagem de ameaças e testes de invasão
Benefícios:
Vale-refeição`;

test("filtro reconhece cyber em português e recusa segurança patrimonial", () => {
  for (const t of ["Analista de Segurança da Informação", "Especialista em Cibersegurança", "Engenheira de Detecção", "Ingeniero de Seguridad", "Analista de Resposta a Incidentes"]) {
    assert.ok(cyber(t), t);
  }
  for (const t of ["Vigilante", "Técnico de Segurança do Trabalho", "Analista de Segurança Patrimonial", "Analista de Marketing"]) {
    assert.ok(!cyber(t), t);
  }
});

test("lê skills, experiência, trecho e carreira em português", () => {
  const a = analisar("Analista de Segurança da Informação", anuncio);
  const skills = a.skills.map(([n]) => n);
  for (const s of ["Python", "Resposta a incidentes", "LGPD", "Modelagem de ameaças", "Teste de invasão (pentest)", "Automação"]) assert.ok(skills.includes(s), s);
  assert.equal(a.anos, 3);
  assert.equal(a.cargo, "Information Security");
  assert.equal(a.carreira.tipo, "tradicional");
  assert.match(a.trecho!, /^Conduzir resposta/);
  const nova = analisar("Engenheiro de Segurança", "Responsabilidades:\nProteger produtos contra injeção de prompt em escala\nLiderar a segurança de IA do banco");
  assert.equal(nova.carreira.tipo, "nova");
  assert.equal(analisar("Analista de TI", "Atende colegas").carreira.tipo, "indefinida");
});

test("radar dá a mesma família a títulos em português e em inglês", () => {
  const f = (titulo: string) => classificar({ id: "1", titulo, area: "", locais: [], url: "https://exemplo.invalid", publicadaEm: null, descricao: "" }, "").familia;
  for (const [pt, en] of [["Engenheiro de Software", "Software Engineer"], ["Gerente de Produto", "Product Manager"], ["Cientista de Dados", "Data Scientist"], ["Analista de Segurança", "Security Analyst"], ["Advogado", "Attorney"]] as const) {
    assert.ok(f(en), en);
    assert.equal(f(pt), f(en), pt);
  }
  const [perfil] = completarPerfis([{ vaga: classificar({ id: "1", titulo: "Analista de Segurança", area: "", locais: [], url: "", publicadaEm: null, descricao: anuncio }, anuncio), bruto: anuncio, limpo: anuncio }]);
  assert.ok(perfil!.atividades.includes("encontrar falhas e responder a ataques"));
});

test("toda regra em português pertence a uma skill ou atividade que existe", () => {
  const todas = classificar({ id: "1", titulo: "x", area: "", locais: [], url: "", publicadaEm: null, descricao: "" }, "aprendizado de máquina, sistemas distribuídos, planilhas, estatística, negociação, partes interessadas").skills;
  assert.equal(todas.length, 6);
  const cargos = analisar("x", "automatizar, resposta a incidentes, alertas, modelagem de ameaças, vulnerabilidades, teste de invasão, políticas de segurança, auditoria, gestão de riscos, colaborar, mentoria, plantão").atividades;
  const conhecidas = new Set([...cargos, ...ATIVIDADES_DO_RADAR.map(([n]) => n)]);
  assert.deepEqual(Object.keys(ATIVIDADES_PT).filter((n) => !conhecidas.has(n)), []);
  const temasOuOutras = new Set(["AI agents", "Large language models (LLMs)", "Prompt engineering", "Model evaluations (evals)", "Working with AI tools", "AI governance & safety", "AI security", ...todas]);
  assert.deepEqual(Object.keys(SKILLS_PT).filter((n) => !temasOuOutras.has(n) && !SKILLS.some(([s]) => s === n)), []);
});
