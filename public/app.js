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
  if (select.selectedIndex < 0) select.value = "";
}

const setorDe = (nome) => painel.empresas.find((e) => e.nome === nome)?.setor ?? "";

function filtrar({ comStatus = true } = {}) {
  const campos = Object.fromEntries(new FormData(filtros));
  const { busca, setor, empresa, local, carreira } = campos;
  const status = comStatus ? campos.status : "";
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  return painel.vagas.filter((v) => {
    let texto = simples([v.empresa, v.titulo, v.area, ...v.locais].join(" "));
    // Buscar "cyber" ou "cybersecurity" precisa trazer as mesmas vagas.
    if (/\bcyber/.test(texto)) texto += " cybersecurity";
    return (
      (!setor || setorDe(v.empresa) === setor) &&
      (!empresa || v.empresa === empresa) &&
      (!carreira || v.analise?.carreira.tipo === carreira) &&
      (!local || v.locais.includes(local)) &&
      (!status || (status === "nova" ? v.nova : v.status === status)) &&
      palavras.every((p) => texto.includes(p))
    );
  });
}

const CARREIRAS = {
  nova: ["Possível nova carreira", "possível nova", "possíveis novas"],
  tradicional: ["Carreira tradicional", "tradicional", "tradicionais"],
  indefinida: ["Carreira indefinida", "indefinida", "indefinidas"],
};

/** Selo da carreira; ao tocar, mostra o motivo. */
function seloDaCarreira({ tipo, motivo }) {
  const detalhes = elemento("details", "", `carreira ${tipo}`);
  detalhes.append(elemento("summary", `${CARREIRAS[tipo][0]}: por quê?`), elemento("p", motivo));
  return detalhes;
}

function tempoNoAr(v) {
  const dias = v.diasAberta === null ? "" : v.diasAberta === 1 ? "1 dia" : `${v.diasAberta} dias`;
  if (v.status === "aberta") return v.diasAberta === 0 ? "desde hoje" : dias && `há ${dias}`;
  return `em ${data(v.fechadaEm)}${dias && `, após ${dias}`}${v.linkInvalido ? " (link fora do ar)" : ""}`;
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
  const cargo = elemento("div");
  cargo.append(elemento("span", v.titulo, "titulo"));
  if (v.analise) cargo.append(seloDaCarreira(v.analise.carreira));
  celula("", cargo, "cargo");
  celula("Área", v.area || "Não informada");
  celula("Local", v.locais.join("; ") || "Não informado");
  const status = elemento("span", situacao(v), v.nova ? "selo nova" : "selo");
  const tempo = elemento("span", tempoNoAr(v), "tempo");
  const conjunto = elemento("span");
  conjunto.append(status, " ", tempo);
  celula("Status", conjunto);
  celula("Vista pela 1ª vez", data(v.primeiraVez), "data");
  celula("", link);
  return tr;
}

function mostrar() {
  visiveis = filtrar();
  $("linhas").replaceChildren(...visiveis.map(linha));
  $("contagem").textContent = visiveis.length === 1 ? "1 vaga" : `${visiveis.length} vagas`;
  $("csv").disabled = visiveis.length === 0;
  mostrarSkills();
  mostrarCargos();
  mostrarReports();
  $("vazio").hidden = visiveis.length > 0;
  $("vazio").textContent = painel.ultimaColeta
    ? "Nenhuma vaga com esses filtros."
    : "O robô está buscando as vagas pela primeira vez. Esta página se atualiza sozinha.";
  const escolhida = painel.empresas.find((e) => e.nome === filtros.elements.empresa.value);
  if (escolhida && !visiveis.length) {
    if (escolhida.falha) $("vazio").textContent = `${escolhida.nome}: ${escolhida.falha}.`;
    else if (!escolhida.ultimoSucesso) $("vazio").textContent = `${escolhida.nome}: o robô ainda está buscando as vagas.`;
    const oficial = elemento("a", "Ver vagas no site oficial");
    oficial.href = escolhida.site;
    oficial.target = "_blank";
    oficial.rel = "noopener noreferrer";
    $("vazio").append(" ", oficial);
  }
}

const SKILLS_INICIAIS = 15;
let todasAsSkills = false;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const comTexto = (vagas) => vagas.filter((v) => v.analise?.comDescricao);

/** [nome, vagas em que aparece, total de menções], da mais pedida para a menos. */
function contar(vagas, itensDe) {
  const total = new Map();
  for (const v of vagas) {
    for (const [nome, vezes] of itensDe(v.analise)) {
      const [emVagas, mencoes] = total.get(nome) ?? [0, 0];
      total.set(nome, [emVagas + 1, mencoes + vezes]);
    }
  }
  return [...total]
    .map(([nome, [emVagas, mencoes]]) => [nome, emVagas, mencoes])
    .sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[0].localeCompare(b[0], "pt-BR"));
}

function notaDeAnalise(quantidade) {
  if (quantidade) {
    return `Com base em ${plural(quantidade, "anúncio", "anúncios")}, de acordo com os filtros acima.`;
  }
  return aguardando()
    ? "O robô está lendo as descrições das vagas. Esta página se atualiza sozinha."
    : "Nenhuma descrição de vaga para analisar com esses filtros.";
}

const MESES_NO_GRAFICO = 12;
const mesDe = (iso) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: fuso }).slice(0, 7);

/** Histograma por mês (de publicação ou de fechamento), com a média móvel de 3 meses como tendência. */
function histograma(vagas, campo = "publicadaEm") {
  const verbo = campo === "publicadaEm" ? "publicada" : "fechada";
  const datadas = vagas.filter((v) => v[campo]);
  if (!datadas.length) return elemento("p", "Sem datas de publicação para montar o gráfico.", "nota");

  const porMes = new Map();
  for (const v of datadas) porMes.set(mesDe(v[campo]), (porMes.get(mesDe(v[campo])) ?? 0) + 1);
  const [anoAtual, mesAtual] = mesDe(new Date()).split("-").map(Number);
  // Dois meses a mais no início, para a média já começar completa.
  const meses = Array.from({ length: MESES_NO_GRAFICO + 2 }, (_, i) => {
    const d = new Date(Date.UTC(anoAtual, mesAtual - MESES_NO_GRAFICO - 2 + i, 1));
    const chave = d.toISOString().slice(0, 7);
    return { d, chave, n: porMes.get(chave) ?? 0 };
  });
  const media = meses.slice(2).map((_, i) => (meses[i].n + meses[i + 1].n + meses[i + 2].n) / 3);
  const visiveisNoGrafico = meses.slice(2);
  const maximo = Math.max(1, ...visiveisNoGrafico.map((m) => m.n), ...media);
  const altura = (n) => (n / maximo) * 85; // sobra espaço para o número

  const nomeDoMes = (d, opcoes) => d.toLocaleDateString("pt-BR", { timeZone: "UTC", ...opcoes });
  const colunas = elemento("div", "", "colunas");
  const eixo = elemento("div", "", "eixo");
  visiveisNoGrafico.forEach(({ d, n }, i) => {
    const coluna = elemento("div", "", "coluna");
    coluna.title = `${nomeDoMes(d, { month: "long", year: "numeric" })}: ${plural(n, "vaga", "vagas")}; tendência ${media[i].toLocaleString("pt-BR", { maximumFractionDigits: 1 })}`;
    const barra = elemento("span", "", "barra-mes");
    barra.style.height = `${altura(n)}%`;
    coluna.append(elemento("span", String(n), "contagem-mes"), barra);
    colunas.append(coluna);
    const rotulo = elemento("span", nomeDoMes(d, { month: "short" }).replace(".", ""));
    if (i === 0 || d.getUTCMonth() === 0) rotulo.append(elemento("small", String(d.getUTCFullYear())));
    eixo.append(rotulo);
  });

  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const curva = document.createElementNS(svgNs, "polyline");
  curva.setAttribute(
    "points",
    media.map((n, i) => `${((i + 0.5) / MESES_NO_GRAFICO) * 100},${100 - altura(n)}`).join(" "),
  );
  svg.append(curva);
  colunas.append(svg);

  const legenda = elemento("p", "", "legenda");
  legenda.append(
    elemento("span", `Vagas ${verbo}s`, "chave-barra"),
    elemento("span", "Tendência (média de 3 meses)", "chave-linha"),
  );
  const figura = elemento("figure");
  figura.append(legenda, colunas, eixo);
  const fora = datadas.length - visiveisNoGrafico.reduce((soma, m) => soma + m.n, 0);
  const semData = vagas.length - datadas.length;
  const avisos = [
    fora && `${plural(fora, `vaga ${verbo}`, `vagas ${verbo}s`)} há mais de ${MESES_NO_GRAFICO} meses`,
    semData && `${plural(semData, "vaga", "vagas")} sem data`,
  ].filter(Boolean);
  if (avisos.length) figura.append(elemento("figcaption", `Fora do gráfico: ${avisos.join(" e ")}.`, "nota"));
  return figura;
}

const FAIXAS = [
  ["Até 7 dias", 7], ["8 a 14 dias", 14], ["15 a 30 dias", 30],
  ["31 a 60 dias", 60], ["61 a 90 dias", 90], ["Mais de 90 dias", Infinity],
];
const medianaDe = (numeros) => {
  const n = numeros.toSorted ? numeros.toSorted((a, b) => a - b) : [...numeros].sort((a, b) => a - b);
  const meio = n.length >> 1;
  return n.length % 2 ? n[meio] : (n[meio - 1] + n[meio]) / 2;
};

function tempoAteFechar(fechadas) {
  const dias = fechadas.map((v) => v.diasAberta).filter((d) => d !== null);
  if (!dias.length) {
    const aviso = fechadas.length
      ? "As vagas que fecharam até agora não têm data de publicação para calcular o tempo."
      : "Ainda não há vagas fechadas. O gráfico aparece quando a primeira sair do site da empresa.";
    return elemento("p", aviso, "nota");
  }
  const contagens = FAIXAS.map(([nome, ate], i) => [
    nome, dias.filter((d) => d <= ate && d > (FAIXAS[i - 1]?.[1] ?? -1)).length,
  ]);
  const maximo = Math.max(...contagens.map(([, n]) => n));
  const tabela = elemento("table", "", "skills");
  const corpo = elemento("tbody");
  for (const [nome, n] of contagens) {
    const tr = elemento("tr");
    tr.append(elemento("td", nome), celulaComBarra(n / maximo, String(n)));
    corpo.append(tr);
  }
  tabela.append(corpo);
  return tabela;
}

function mostrarHistoricoDaSkill() {
  const skill = $("escolha-skill").value;
  const vagas = comTexto(visiveis).filter((v) => v.analise.skills.some(([nome]) => nome === skill));
  $("historico-skill").replaceChildren(histograma(vagas));
}

function celulaComBarra(fracao, rotulo) {
  const td = elemento("td", "", "medida");
  const barra = elemento("span", "", "barra-skill");
  barra.style.width = `${fracao * 100}%`;
  barra.hidden = fracao === 0;
  const trilho = elemento("span", "", "trilho");
  trilho.append(barra);
  td.append(trilho, elemento("span", rotulo, "numero"));
  return td;
}

function mostrarSkills() {
  const vagas = comTexto(visiveis);
  const skills = contar(vagas, (a) => a.skills);
  $("nota-skills").textContent = notaDeAnalise(vagas.length);
  $("tabela-skills").hidden = skills.length === 0;
  $("skills").replaceChildren(
    ...skills.slice(0, todasAsSkills ? undefined : SKILLS_INICIAIS).map(([nome, n, mencoes]) => {
      const tr = elemento("tr");
      const porcento = Math.round((n / vagas.length) * 100);
      const medida = celulaComBarra(n / skills[0][1], `${n} (${porcento}%)`);
      tr.append(elemento("td", nome), medida, elemento("td", String(mencoes), "numero"));
      return tr;
    }),
  );
  const escolha = $("escolha-skill");
  const anterior = escolha.value;
  escolha.replaceChildren(...skills.map(([nome, n]) => new Option(`${nome} (${n})`, nome)));
  if (skills.some(([nome]) => nome === anterior)) escolha.value = anterior;
  escolha.closest(".grafico").hidden = skills.length === 0;
  mostrarHistoricoDaSkill();
  $("mais-skills").hidden = skills.length <= SKILLS_INICIAIS;
  $("mais-skills").textContent = todasAsSkills
    ? "Mostrar menos"
    : `Mostrar todas as ${skills.length} skills`;
}

const juntar = (itens) => new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(itens);

const FORA_DE_CYBER = "Fora de cyber / TI geral";

/** Uma linha por cargo da aba Vagas, sem separar por nível. */
function agruparCargos(vagas) {
  const grupos = new Map();
  for (const v of vagas) {
    const chave = simples(v.cargo).replace(/[^a-z0-9]+/g, " ").trim();
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(v);
  }
  const maisComum = (lista) => {
    const n = new Map();
    for (const x of lista) n.set(x, (n.get(x) ?? 0) + 1);
    return [...n].sort((x, y) => y[1] - x[1])[0][0];
  };
  return [...grupos.values()].map((lista) => {
    const area = maisComum(lista.map((v) => v.analise.cargo));
    const quantos = (tipo) => lista.filter((v) => v.analise.carreira.tipo === tipo).length;
    // No empate, prevalece o alerta de carreira nova.
    const tipo = ["nova", "tradicional", "indefinida"].sort((x, y) => quantos(y) - quantos(x))[0];
    return { nome: maisComum(lista.map((v) => v.cargo)), area, tipo, lista, fora: area === FORA_DE_CYBER && tipo !== "nova" };
  }).sort((x, y) => x.fora - y.fora || y.lista.length - x.lista.length || x.nome.localeCompare(y.nome));
}

/** Idioma do trecho, para o leitor de tela pronunciar certo. */
const idiomaDo = (texto) => (/[ãõç]|\b(?:para|com|uma)\b/i.test(texto) ? "pt-BR" : "en");

function porQueDoCargo({ tipo, lista }) {
  const doTipo = lista.filter((v) => v.analise.carreira.tipo === tipo);
  const motivos = [...new Set(doTipo.map((v) => v.analise.carreira.motivo))];
  const blocos = [];
  const p = elemento("p");
  p.append(elemento("strong", "Por quê: "), motivos[0]);
  blocos.push(p);
  const outras = lista.length - doTipo.length;
  if (outras) {
    const outra = lista.find((v) => v.analise.carreira.tipo !== tipo).analise.carreira;
    blocos.push(elemento("p", `As vagas não são iguais: ${doTipo.length} de ${lista.length} apontam para este julgamento. Em ${plural(outras, "outra", "outras")}, o resultado foi “${CARREIRAS[outra.tipo][0].toLowerCase()}”. ${outra.motivo}`, "nota"));
  }
  const prova = doTipo.find((v) => v.analise.trecho);
  if (prova) {
    const citacao = elemento("blockquote", `“${prova.analise.trecho}”`);
    citacao.lang = idiomaDo(prova.analise.trecho);
    blocos.push(citacao);
  }
  return blocos;
}

function cartaoDoCargo(c) {
  const cartao = elemento("article", "", "cartao-cargo");
  const topo = elemento("div", "", "topo-cargo");
  topo.append(elemento("h4", c.nome), elemento("strong", plural(c.lista.length, "vaga", "vagas")));
  const selos = elemento("p");
  const classe = c.fora ? "sem" : { nova: "nova", tradicional: "tradicional", indefinida: "sem" }[c.tipo];
  selos.append(
    elemento("span", c.fora ? "Fora de cyber" : CARREIRAS[c.tipo][0], `selo escopo-${classe}`),
    elemento("span", ` ${c.fora ? "TI geral" : `Cyber · ${c.area === "Other" ? "Outras áreas" : c.area}`}`, "nota"),
  );
  cartao.append(topo, selos, ...porQueDoCargo(c));

  const atividades = contar(c.lista, (a) => a.atividades.map((nome) => [nome, 1])).slice(0, 4);
  if (atividades.length) {
    const p = elemento("p");
    p.append(elemento("strong", "O que a pessoa faz: "), `${juntar(atividades.map(([nome]) => nome))}.`);
    cartao.append(p);
  }
  const skills = contar(c.lista, (a) => a.skills).slice(0, 6);
  if (skills.length) {
    const ul = elemento("ul", "", "etiquetas");
    ul.append(...skills.map(([nome, n]) => elemento("li", c.lista.length > 1 ? `${nome} · ${n}` : nome)));
    cartao.append(ul);
  }
  const detalhes = elemento("details");
  const titulos = elemento("ul");
  titulos.append(...c.lista.map((v) => {
    const li = elemento("li");
    const link = elemento("a", `${v.titulo} (${v.empresa})`);
    link.href = v.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    li.append(link);
    if (v.locais.length) li.append(` · ${v.locais.join("; ")}`);
    return li;
  }));
  detalhes.append(elemento("summary", c.lista.length > 1 ? "Ver as vagas" : "Ver a vaga"), titulos);
  if (c.lista.length >= 3) detalhes.append(histograma(c.lista));
  cartao.append(detalhes);
  return cartao;
}

function mostrarCargos() {
  // Sem descrição ainda dá para julgar pelo título: a lista segue a aba Vagas.
  const vagas = visiveis.filter((v) => v.analise);
  const cargos = agruparCargos(vagas);
  const n = (tipo) => cargos.filter((c) => !c.fora && c.tipo === tipo).length;
  const fora = cargos.filter((c) => c.fora).length;
  $("nota-cargos").textContent = cargos.length
    ? `${plural(vagas.length, "vaga", "vagas")} da aba Vagas em ${plural(cargos.length, "cargo", "cargos")}: ${plural(n("nova"), "possível nova carreira", "possíveis novas carreiras")}, ${plural(n("tradicional"), "tradicional", "tradicionais")}, ${plural(n("indefinida"), "indefinido", "indefinidos")} e ${fora} fora de cyber. Os filtros acima também valem aqui.`
    : notaDeAnalise(0);
  $("cargos").replaceChildren(...cargos.map(cartaoDoCargo));
}

function ranking(id, vagas, nomesDe) {
  const total = new Map();
  for (const v of vagas) for (const nome of nomesDe(v)) total.set(nome, (total.get(nome) ?? 0) + 1);
  const ordem = [...total]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"))
    .slice(0, 10);
  $(id).replaceChildren(
    ...ordem.map(([nome, n]) => {
      const tr = elemento("tr");
      tr.append(elemento("td", nome), celulaComBarra(n / ordem[0][1], String(n)));
      return tr;
    }),
  );
}

function mostrarReports() {
  const todas = filtrar({ comStatus: false });
  const abertas = todas.filter((v) => v.status === "aberta");
  const lidas = comTexto(abertas);
  const skills = contar(lidas, (a) => a.skills);
  const anos = lidas.map((v) => v.analise.anos).filter((n) => n !== null);
  const mediana = medianaDe(anos);
  const fechadas = todas.filter((v) => v.status === "fechada");
  const diasAteFechar = fechadas.map((v) => v.diasAberta).filter((d) => d !== null);
  const numero = (n) => n.toLocaleString("pt-BR");

  const cartoes = [
    ["Vagas abertas", numero(abertas.length)],
    ["Vagas novas", numero(abertas.filter((v) => v.nova).length), "nos últimos 7 dias"],
    ["Vagas fechadas", numero(fechadas.length), "desde o início do monitoramento"],
    diasAteFechar.length
      ? ["Tempo típico até fechar", plural(Math.round(medianaDe(diasAteFechar)), "dia", "dias"),
        `mediana de ${plural(diasAteFechar.length, "vaga fechada", "vagas fechadas")}`]
      : ["Tempo típico até fechar", "–", fechadas.length ? "sem data de publicação" : "ainda sem vagas fechadas"],
    ["Empresas com vagas abertas", numero(new Set(abertas.map((v) => v.empresa)).size),
      `de ${painel.empresas.length} monitoradas`],
    ["Locais", numero(new Set(abertas.flatMap((v) => v.locais)).size), "com vagas abertas"],
    ["Menções a skills", numero(skills.reduce((soma, s) => soma + s[2], 0)),
      `${plural(skills.length, "skill diferente", "skills diferentes")}`],
  ];
  if (lidas.length) {
    const novas = lidas.filter((v) => v.analise.carreira.tipo === "nova").length;
    cartoes.push(["Possíveis novas carreiras", numero(novas),
      `${Math.round((novas / lidas.length) * 100)}% das vagas abertas analisadas`]);
  }
  if (skills.length) {
    const [nome, n] = skills[0];
    cartoes.push(["Skill mais pedida", nome, `em ${Math.round((n / lidas.length) * 100)}% dos anúncios`]);
  }
  if (anos.length) {
    cartoes.push(["Experiência mínima típica", `${numero(mediana)} ${mediana === 1 ? "ano" : "anos"}`,
      `mediana de ${plural(anos.length, "anúncio que informa", "anúncios que informam")}`]);
  }
  $("numeros").replaceChildren(
    ...cartoes.map(([rotulo, valor, detalhe]) => {
      const cartao = elemento("div");
      cartao.append(elemento("dt", rotulo), elemento("dd", valor, /^[\d–]/.test(valor) ? "valor" : "valor em-texto"));
      if (detalhe) cartao.append(elemento("dd", detalhe, "detalhe"));
      return cartao;
    }),
  );
  $("historico-geral").replaceChildren(histograma(todas));
  $("tempo-ate-fechar").replaceChildren(tempoAteFechar(fechadas));
  $("historico-fechadas").replaceChildren(
    fechadas.length
      ? histograma(fechadas, "fechadaEm")
      : elemento("p", "Nenhuma vaga fechou desde o início do monitoramento.", "nota"),
  );
  ranking("por-setor", abertas, (v) => [setorDe(v.empresa)]);
  ranking("por-empresa", abertas, (v) => [v.empresa]);
  ranking("por-cargo", lidas, (v) => [v.analise.cargo]);
  ranking("por-local", abertas, (v) => v.locais);
}

for (const botao of document.querySelectorAll("[data-aba]")) {
  botao.addEventListener("click", () => {
    for (const b of document.querySelectorAll("[data-aba]")) {
      b.setAttribute("aria-pressed", String(b === botao));
      $(`aba-${b.dataset.aba}`).hidden = b !== botao;
    }
    // O radar tem filtro próprio e só carrega quando é aberto.
    const radar = botao.dataset.aba === "radar";
    filtros.hidden = radar;
    if (radar) import("./radar.js").then((m) => m.abrirRadar({ histograma, tempoAteFechar }));
  });
}
$("escolha-skill").addEventListener("change", mostrarHistoricoDaSkill);
$("mais-skills").addEventListener("click", () => {
  todasAsSkills = !todasAsSkills;
  mostrarSkills();
});

function mostrarColeta() {
  $("coleta").textContent = painel.ultimaColeta
    ? `Última coleta: ${dataHora(painel.ultimaColeta)} (horário de Brasília)`
    : "Primeira coleta em andamento…";
  const falhas = painel.empresas.filter((e) => e.falha);
  const avisos = painel.empresas.filter((e) => !e.falha && e.avisoLinks);
  $("falhas").hidden = falhas.length + avisos.length === 0;
  $("falhas").replaceChildren();
  if (avisos.length) {
    const lista = elemento("ul");
    lista.append(...avisos.map((e) => elemento("li", `${e.nome}: ${e.avisoLinks}`)));
    $("falhas").append(elemento("p", "Conferência dos links:"), lista);
  }
  if (!falhas.length) return;
  const lista = elemento("ul");
  for (const e of falhas) {
    const desde = e.ultimoSucesso ? `dados de ${dataHora(e.ultimoSucesso)}` : "ainda sem dados";
    lista.append(elemento("li", `${e.nome}: ${e.falha} (${desde})`));
  }
  // Muitas falhas de uma vez não podem empurrar o painel para fora da tela.
  const bloco = elemento("details");
  bloco.open = falhas.length <= 3 || $("falhas").dataset.aberto === "sim";
  bloco.addEventListener("toggle", () => { $("falhas").dataset.aberto = bloco.open ? "sim" : ""; });
  const resumo = falhas.length === 1 ? "1 empresa falhou na última coleta" : `${falhas.length} empresas falharam na última coleta`;
  bloco.append(elemento("summary", resumo), lista);
  $("falhas").prepend(bloco);
}

function exportar() {
  const campo = (valor) => {
    // O apóstrofo impede que a planilha execute um texto como fórmula.
    const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
    return `"${seguro.replaceAll('"', '""')}"`;
  };
  const linhas = [
    ["Setor", "Empresa", "Cargo", "Área", "Local", "Status", "Vista pela 1ª vez", "Publicada em", "Fechada em", "Dias aberta", "Tipo de cargo", "Carreira", "Motivo da classificação", "Link"],
    ...visiveis.map((v) => [
      setorDe(v.empresa), v.empresa, v.titulo, v.area, v.locais.join(" | "), situacao(v), data(v.primeiraVez),
      v.publicadaEm ? data(v.publicadaEm) : "", v.fechadaEm ? data(v.fechadaEm) : "",
      String(v.diasAberta ?? ""), v.analise?.cargo ?? "",
      v.analise ? CARREIRAS[v.analise.carreira.tipo][0] : "", v.analise?.carreira.motivo ?? "", v.url,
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

const aguardando = () => painel.empresas.some((e) => !e.analisada && !e.falha);

/** Só as empresas do setor escolhido. */
function preencherEmpresas() {
  const setor = filtros.elements.setor.value;
  preencher(filtros.elements.empresa, painel.empresas.filter((e) => !setor || e.setor === setor).map((e) => e.nome));
}

function mostrarPainel() {
  preencher(filtros.elements.setor, painel.empresas.map((e) => e.setor));
  preencherEmpresas();
  preencher(filtros.elements.local, painel.vagas.flatMap((v) => v.locais));
  mostrarColeta();
  mostrar();
}

filtros.addEventListener("input", (e) => {
  if (e.target === filtros.elements.setor) preencherEmpresas();
  mostrar();
});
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
