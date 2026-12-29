import type { Empresa } from "./tipos.ts";
import { coletarAshby } from "./coletores/ashby.ts";
import { coletarGreenhouse } from "./coletores/greenhouse.ts";

// Fase 1. As próximas empresas entram aqui, cada uma com seu coletor.
export const EMPRESAS: Empresa[] = [
  { id: "anthropic", nome: "Anthropic", coletar: () => coletarGreenhouse("anthropic") },
  { id: "openai", nome: "OpenAI", coletar: () => coletarAshby("openai") },
];
