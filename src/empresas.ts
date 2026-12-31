import type { Empresa } from "./tipos.ts";
import { coletarAshby } from "./coletores/ashby.ts";
import { coletarGreenhouse } from "./coletores/greenhouse.ts";

// As próximas empresas entram aqui, cada uma com seu coletor.
export const EMPRESAS: Empresa[] = [
  { id: "anthropic", nome: "Anthropic", setor: "Laboratório de IA", coletar: () => coletarGreenhouse("anthropic") },
  { id: "openai", nome: "OpenAI", setor: "Laboratório de IA", coletar: () => coletarAshby("openai") },
  // O link do Greenhouse evita que a conferência diária abra o site do próprio Nubank.
  { id: "nubank", nome: "Nubank", setor: "Banco/Fintech", coletar: () => coletarGreenhouse("nubank", true) },
];
