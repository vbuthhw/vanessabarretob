import { traduzirTitulo } from "./portugues.ts";

// Pontuação vira espaço, então "red-team" e "Cyber/Security" também são achados.
export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Só para classificar: aplica ao português as mesmas regras do inglês. */
export const tituloEmIngles = (titulo: string) => traduzirTitulo(normalizar(titulo));

// \b evita que "soc" ache "social" e que "security" ache "securities".
const INCLUIR =
  /\b(security|cyber\w*|appsec|infosec|soc|iam|grc|red team\w*|threats?|vulnerabilit(y|ies)|incident respon(se|der|ders)|detections?|offensive|penetration)\b/;

const EXCLUIR = /\b(physical security|security guards?|protective|executive protection)\b/;

/** A exclusão tem prioridade sobre a inclusão. */
export function ehVagaDeCyber(vaga: { titulo: string; area: string }): boolean {
  const campos = [tituloEmIngles(vaga.titulo), tituloEmIngles(vaga.area)];
  return campos.some((c) => INCLUIR.test(c)) && !campos.some((c) => EXCLUIR.test(c));
}
