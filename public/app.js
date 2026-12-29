const $ = (id) => document.getElementById(id);
const filtros = $("filtros");
const fuso = "America/Sao_Paulo";
const data = (iso) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: fuso });
const dataHora = (iso) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: fuso, dateStyle: "short", timeStyle: "short" });
const simples = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const situacao = (v) => (v.nova ? "Nova" : v.status === "aberta" ? "Aberta" : "Fechada");

let painel = { ultimaColeta: null, empresas: [], vagas: [] };
let visiveis = [];

function elemento(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

function preencher(select, valores) {
  const escolhido = select.value;
  select.length = 1; // mantém só "Todas"/"Todos"
  for (const valor of [...new Set(valores)].sort((a, b) => a.localeCompare(b, "pt-BR"))) {
    select.append(new Option(valor, valor));
  }
  select.value = escolhido;
}

function filtrar() {
  const { busca, empresa, local, status } = Object.fromEntries(new FormData(filtros));
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  return painel.vagas.filter((v) => {
    const texto = simples([v.empresa, v.titulo, v.area, ...v.locais].join(" "));
    return (
      (!empresa || v.empresa === empresa) &&
      (!local || v.locais.includes(local)) &&
      (!status || (status === "nova" ? v.nova : v.status === status)) &&
      palavras.every((p) => texto.includes(p))
    );
  });
}

function linha(v) {
  const tr = elemento("tr", "", v.nova ? "nova" : "");
  const celula = (rotulo, conteudo, classe) => {
    const td = elemento("td", "", classe);
    if (rotulo) td.dataset.rotulo = rotulo;
    td.append(conteudo);
    tr.append(td);
  };
  const link = elemento("a", "Ver vaga");
  link.href = v.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", `Ver vaga: ${v.titulo}, ${v.empresa}`);
  celula("", v.empresa);
  celula("", v.titulo, "cargo");
  celula("Área", v.area || "Não informada");
  celula("Local", v.locais.join("; ") || "Não informado");
  celula("Status", elemento("span", situacao(v), v.nova ? "selo nova" : "selo"));
  celula("Vista pela 1ª vez", data(v.primeiraVez), "data");
  celula("", link);
  return tr;
}

function mostrar() {
  visiveis = filtrar();
  $("linhas").replaceChildren(...visiveis.map(linha));
  $("contagem").textContent = visiveis.length === 1 ? "1 vaga" : `${visiveis.length} vagas`;
  $("csv").disabled = visiveis.length === 0;
  $("vazio").hidden = visiveis.length > 0;
  $("vazio").textContent = painel.ultimaColeta
    ? "Nenhuma vaga com esses filtros."
    : "O robô está buscando as vagas pela primeira vez. Esta página se atualiza sozinha.";
}

function mostrarColeta() {
  $("coleta").textContent = painel.ultimaColeta
    ? `Última coleta: ${dataHora(painel.ultimaColeta)} (horário de Brasília)`
    : "Primeira coleta em andamento…";
  const falhas = painel.empresas.filter((e) => e.falha);
  $("falhas").hidden = falhas.length === 0;
  if (!falhas.length) return;
  const lista = elemento("ul");
  for (const e of falhas) {
    const desde = e.ultimoSucesso ? `dados de ${dataHora(e.ultimoSucesso)}` : "ainda sem dados";
    lista.append(elemento("li", `${e.nome}: ${e.falha} (${desde})`));
  }
  $("falhas").replaceChildren(elemento("p", "Empresas que falharam na última coleta:"), lista);
}

function exportar() {
  const campo = (valor) => {
    // O apóstrofo impede que a planilha execute um texto como fórmula.
    const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
    return `"${seguro.replaceAll('"', '""')}"`;
  };
  const linhas = [
    ["Empresa", "Cargo", "Área", "Local", "Status", "Vista pela 1ª vez", "Link"],
    ...visiveis.map((v) => [
      v.empresa, v.titulo, v.area, v.locais.join(" | "), situacao(v), data(v.primeiraVez), v.url,
    ]),
  ];
  // BOM e ponto e vírgula: o Excel em português abre com acentos e colunas certas.
  const csv = "\uFEFF" + linhas.map((l) => l.map(campo).join(";")).join("\r\n");
  const link = elemento("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = `vagas-cyber-${new Date().toLocaleDateString("sv-SE", { timeZone: fuso })}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const aguardando = () => painel.empresas.some((e) => !e.ultimoSucesso && !e.falha);

function mostrarPainel() {
  preencher(filtros.elements.empresa, painel.empresas.map((e) => e.nome));
  preencher(filtros.elements.local, painel.vagas.flatMap((v) => v.locais));
  mostrarColeta();
  mostrar();
}

filtros.addEventListener("input", mostrar);
filtros.addEventListener("submit", (e) => e.preventDefault());
$("csv").addEventListener("click", exportar);

try {
  const resposta = await fetch("/api/vagas");
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  painel = await resposta.json();
  mostrarPainel();
  // Primeira coleta em andamento: atualiza sozinho por até 5 minutos.
  for (let i = 0; i < 20 && aguardando(); i++) {
    await new Promise((r) => setTimeout(r, 15_000));
    const nova = await fetch("/api/vagas");
    if (!nova.ok) continue;
    painel = await nova.json();
    mostrarPainel();
  }
} catch (erro) {
  console.error(erro);
  $("coleta").textContent = "Não foi possível carregar as vagas. Recarregue a página em instantes.";
}
