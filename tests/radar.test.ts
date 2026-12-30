// Dados fictícios.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nomeDoCargo } from "../src/cargos.ts";
import { atualizarRadar, classificar, ONET, semanaDe, type VagaRadar } from "../src/radar.ts";

const vaga = (titulo: string) => ({
  id: "1", titulo, area: "", locais: [], url: "https://exemplo.invalid/1", publicadaEm: null, descricao: "",
});
const c = (titulo: string, texto = ""): VagaRadar => ({
  ...classificar(vaga(titulo), texto), atividades: [], anos: null, faz: [], pede: [],
});

test("reconhece família e referência do O*NET", () => {
  for (const [titulo, familia, onet] of [
    ["Senior Software Engineer", "Software Engineering", "15-1252.00"],
    ["Technical Program Manager, Infrastructure", "Program & Project Management", "13-1082.00"],
    ["Research Engineer, Pre-training", "AI & ML Research", "15-1221.00"],
    ["Commercial Counsel", "Legal", "23-1011.00"],
    ["Technical Recruiter", "People & Recruiting", "13-1071.00"],
    ["Account Executive, Startups", "Sales & Partnerships", "41-4011.00"],
    ["Security Engineer", "Cybersecurity", "15-1299.05"],
    ["Product Manager", "Product Management", null],
  ] as const) {
    const r = c(titulo);
    assert.equal(r.familia, familia, titulo);
    assert.equal(r.onet, onet, titulo);
    assert.equal(r.tipo, "Traditional", titulo);
    if (onet) assert.ok(ONET[onet]);
  }
});

test("separa Emerging, New Demand e Not analyzed, com evidência", () => {
  assert.equal(c("Forward Deployed Engineer").tipo, "Emerging");
  assert.equal(c("AI Red Team Lead").tipo, "Emerging");
  assert.equal(c("Barista").tipo, "Not analyzed");
  // Uma menção isolada não basta.
  assert.equal(c("Commercial Counsel", "We build LLMs.").tipo, "Traditional");
  const r = c("Commercial Counsel", "Draft contracts. Experience using AI tools to review documents is required.\nOther.");
  assert.equal(r.tipo, "Traditional");
  const n = c("Commercial Counsel", "Draft contracts. Build AI agents that review documents.\nPrompt engineering is a plus.");
  assert.equal(n.tipo, "New Demand");
  assert.deepEqual(n.temas, ["AI agents", "Prompt engineering"]);
  assert.equal(n.evidencia, "Build AI agents that review documents.");
  const longo = c("Accountant", `${"palavra ".repeat(60)}agentic LLMs ${"palavra ".repeat(60)}`);
  assert.ok(longo.evidencia!.length <= 175 && /agentic/.test(longo.evidencia!));
});

test("guarda um retrato por semana", () => {
  assert.equal(semanaDe("2026-12-30T09:00:00Z"), "2026-12-28");
  assert.equal(semanaDe("2027-01-03T09:00:00Z"), "2026-12-28");
  const v = [c("Software Engineer", "Python")];
  const a = atualizarRadar(null, v, "2026-12-29T09:00:00Z");
  const b = atualizarRadar(a, [...v, ...v], "2026-12-30T09:00:00Z");
  assert.equal(b.semanas.length, 1);
  assert.deepEqual(b.semanas[0]?.familias["Software Engineering"], { vagas: 2, skills: { Python: 2 } });
  assert.equal(atualizarRadar(b, v, "2027-01-04T09:00:00Z").semanas.length, 2);
});

test("junta cargos pelo nome, sem nível nem especialidade", () => {
  for (const [titulo, cargo] of [
    ["Senior Software Engineer, Inference", "Software Engineer"],
    ["Staff+ Software Engineer, Data Infrastructure", "Software Engineer"],
    ["Senior / Staff Software Engineer", "Software Engineer"],
    ["Senior/Staff Software Engineer - London", "Software Engineer"],
    ["Software Engineer II (Remote)", "Software Engineer"],
    ["[Expression of Interest] Research Scientist", "Research Scientist"],
    ["Research Engineer / Research Scientist, Pre-training", "Research Engineer"],
    ["Full-Stack Engineer", "Full Stack Engineer"],
    ["Manager, Sales Development", "Sales Development Manager"],
    ["Lead, Security", "Security Lead"],
    ["Enterprise Account Executive, Healthcare", "Account Executive"],
    ["Member of Technical Staff", "Member of Technical Staff"],
    ["Chief of Staff", "Chief of Staff"],
    ["Associate General Counsel", "Associate General Counsel"],
    ["Software Engineer Intern", "Software Engineer"],
    ["Lead", "Lead"],
  ] as const) assert.equal(nomeDoCargo(titulo), cargo, titulo);
});

test("arquitetos de IA são comparados com quem projeta soluções, não com segurança", () => {
  assert.equal(c("Applied AI Architect, Industries").onet, c("Solutions Architect").onet);
  assert.equal(c("Applied AI Architect").familia, "Sales & Partnerships");
  assert.equal(c("Data Center Architect").familia, "Hardware & Data Centers");
  assert.equal(c("Security Architect").familia, "Cybersecurity");
});

test("nova carreira vem com motivo ligado ao nome do cargo", () => {
  assert.match(c("Forward Deployed Engineer, Tokyo").motivoNova!, /cliente/);
  // A especialidade é nova, mas o cargo continua sendo o mesmo.
  const r = c("Software Engineer, AI Safety");
  assert.equal(r.motivoNova, null);
  assert.equal(r.tipo, "Emerging");
});

test("registra o fechamento com o tempo no ar e desfaz se a vaga voltar", () => {
  const v = (n: number) => ({ ...c("Software Engineer"), url: `https://exemplo.invalid/${n}`, publicadaEm: "2026-12-01T00:00:00Z" });
  const a = atualizarRadar(null, [v(1), v(2)], "2026-12-20T09:00:00Z");
  assert.deepEqual(a.fechadas, []);
  const b = atualizarRadar(a, [v(1)], "2026-12-21T09:00:00Z");
  assert.deepEqual(b.fechadas?.map((f) => [f.url, f.cargo, f.dias]), [["https://exemplo.invalid/2", "Software Engineer", 20]]);
  assert.equal(b.fechamentosDesde, "2026-12-20T09:00:00Z");
  assert.equal(atualizarRadar(b, [v(1)], "2026-12-22T09:00:00Z").fechadas?.[0]?.dias, 20);
  assert.deepEqual(atualizarRadar(b, [v(1), v(2)], "2026-12-22T09:00:00Z").fechadas, []);
  // Endereços todos trocados: não é fechamento.
  const muitas = (de: number) => Array.from({ length: 30 }, (_, i) => v(de + i));
  const antes = atualizarRadar(null, muitas(0), "2026-12-20T09:00:00Z");
  assert.deepEqual(atualizarRadar(antes, muitas(100), "2026-12-21T09:00:00Z").fechadas, []);
});
