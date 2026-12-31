// Consulta as APIs de verdade e mostra o resultado, sem gravar nada.
import { EMPRESAS } from "../src/empresas.ts";
import { ehVagaDeCyber } from "../src/filtro.ts";

for (const empresa of EMPRESAS) {
  const inicio = Date.now();
  try {
    const todas = await empresa.coletar({ lidas: new Set(), abertas: [], descartadas: new Set() });
    const cyber = todas.filter(ehVagaDeCyber);
    console.log(`\n${empresa.nome}: ${todas.length} vagas, ${cyber.length} de cyber (${Date.now() - inicio} ms)`);
    for (const v of cyber) console.log(`- ${v.titulo} | ${v.area} | ${v.locais.join("; ")} | ${v.url}`);
  } catch (erro) {
    process.exitCode = 1;
    console.error(`\n${empresa.nome}: FALHOU -`, erro);
  }
}
