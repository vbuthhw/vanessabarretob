// Dados fictícios.
import assert from "node:assert/strict";
import { test } from "node:test";
import { atualizarRadar, classificar, ONET, semanaDe } from "../src/radar.ts";

const vaga = (titulo: string) => ({
  id: "1", titulo, area: "", locais: [], url: "https://exemplo.invalid/1", publicadaEm: null, descricao: "",
});
const c = (titulo: string, texto = "") => classificar(vaga(titulo), texto);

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
