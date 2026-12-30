// Anúncios fictícios, no formato usado pelas empresas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { completarPerfis, secoes } from "../src/perfil.ts";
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
