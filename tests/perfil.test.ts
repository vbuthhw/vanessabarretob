// Anúncios fictícios, no formato usado pelas empresas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATIVIDADES_DO_RADAR, completarPerfis } from "../src/perfil.ts";
import { secoes } from "../src/secoes.ts";
import { classificar } from "../src/radar.ts";

const ANUNCIO = `About the role
We are hiring for a small team.
In this role, you will:
Embed with customers to deploy Claude inside their systems
Write production code and integrations for enterprise customers
You might thrive in this role if you:
Have 5+ years of experience in software engineering
Enjoy travelling to customer sites every single month
Benefits
Free lunch for everyone in the office every day`;

test("separa responsabilidades, requisitos e o resto", () => {
  const s = secoes(ANUNCIO);
  assert.equal(s.faz.length, 2);
  assert.equal(s.pede.length, 2);
  assert.ok(![...s.faz, ...s.pede].some((l) => /lunch|small team/.test(l)));
  assert.deepEqual(secoes("Responsibilities:\nBuild things\nRequirements\nExperience with Python\nGood judgement"), {
    faz: ["Build things"], pede: ["Experience with Python", "Good judgement"],
  });
});

test("não confunde o cliente avaliando o produto com medir modelos, nem boas práticas com ensino", () => {
  const de = (nome: string) => ATIVIDADES_DO_RADAR.find(([n]) => n === nome)![2];
  const evals = de("medir a qualidade dos modelos (evals)");
  assert.ok(!evals.test("Guide customers from discovery to initial evaluation through deployment"));
  assert.ok(evals.test("Build evaluation frameworks") && evals.test("Evaluate the performance of models") && evals.test("Design evals"));
  assert.ok(!de("ensinar pessoas e produzir guias").test("Follow engineering best practices"));
});

test("cargos novos diferentes recebem perfis diferentes, com texto do anúncio", () => {
  const anuncio = (titulo: string, bruto: string) => ({
    vaga: classificar(
      { id: titulo, titulo, area: "", locais: [], url: "https://exemplo.invalid", publicadaEm: null, descricao: "" },
      bruto,
    ),
    bruto,
    limpo: bruto,
  });
  const [implanta, interpreta, comum] = completarPerfis([
    anuncio("Forward Deployed Engineer", ANUNCIO),
    anuncio("Interpretability Researcher", "Responsibilities:\nDesign and run experiments to understand model internals\nRequirements:\nTrack record of publishing research papers"),
    anuncio("Accountant", "Responsibilities:\nClose the books every month for the finance team"),
  ]);
  assert.ok(implanta!.atividades.includes("trabalhar diretamente com clientes"));
  assert.equal(implanta!.anos, 5);
  assert.ok(implanta!.faz.every((l) => ANUNCIO.includes(l)));
  assert.deepEqual(interpreta!.atividades, ["fazer experimentos e pesquisa"]);
  assert.notDeepEqual(implanta!.faz, interpreta!.faz);
  assert.notEqual(implanta!.motivoNova, interpreta!.motivoNova);
  assert.deepEqual(comum!.faz, []);
});
