// Aba "Radar de carreiras": todas as áreas, só com regras (sem IA).
const $ = (id) => document.getElementById(id);
const SEMANAS_PARA_TENDENCIA = 8;
const MINIMO_NO_ALERTA = 3;
const ALERTAS_INICIAIS = 8;
const CHAVE = "radar-decisoes";
const TIPOS = ["Emerging", "New Demand", "Traditional", "Not analyzed"];
const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const porcento = (n, total) => (total ? Math.round((n / total) * 100) : 0);
const dataCurta = (iso) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC" });

let histograma = null;
let dados = null;
let carregando = false;
let verDescartados = false;
let verTodos = false;

function el(tag, texto, classe) {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}

function link(texto, url) {
  const a = el("a", texto);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function contar(itens, nomesDe) {
  const total = new Map();
  for (const i of itens) for (const n of nomesDe(i)) total.set(n, (total.get(n) ?? 0) + 1);
  return [...total].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// Decisões ficam só neste aparelho: o site é público e não tem login.
function lerDecisoes() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) ?? {};
  } catch {
    return {};
  }
}
function decidir(id, decisao) {
  const todas = lerDecisoes();
  if (decisao) todas[id] = decisao;
  else delete todas[id];
  try {
    localStorage.setItem(CHAVE, JSON.stringify(todas));
  } catch {
    alert("Este navegador não permitiu guardar a decisão.");
  }
  mostrar();
}

/** Vagas de todas as empresas, com o filtro de empresa aplicado. */
function vagasFiltradas() {
  const empresa = $("radar-empresa").value;
  return dados.empresas
    .filter((e) => !empresa || e.nome === empresa)
    .flatMap((e) => e.vagas.map((v) => ({ ...v, empresa: e.nome })));
}

function criarAlertas(vagas) {
  const porFamilia = new Map(contar(vagas, (v) => [v.familia ?? "Not analyzed"]));
  const alertas = [];

  const emergentes = vagas.filter((v) => v.tipo === "Emerging");
  for (const [familia] of contar(emergentes, (v) => [v.familia ?? "New role"])) {
    const lista = emergentes.filter((v) => (v.familia ?? "New role") === familia);
    const titulos = contar(lista, (v) => [v.titulo]).slice(0, 3).map(([t]) => `“${t}”`);
    alertas.push({
      id: `Emerging|${familia}`,
      tipo: "Emerging",
      titulo: familia,
      lista,
      acao: "Avaliar a criação de cargo",
      motivo: `${plural(lista.length, "vaga aberta parece ser", "vagas abertas parecem ser")} de uma função que ganhou forma com a IA generativa, como ${titulos.join(", ")}.`,
    });
  }

  const novas = vagas.filter((v) => v.tipo === "New Demand");
  const pares = contar(novas, (v) => v.temas.map((t) => `${v.familia}|${t}`));
  for (const [par, n] of pares) {
    const [familia, tema] = par.split("|");
    const total = porFamilia.get(familia);
    if (n < MINIMO_NO_ALERTA || n / total < 0.1) continue;
    const parte = porcento(n, total);
    alertas.push({
      id: `New Demand|${par}`,
      tipo: "New Demand",
      titulo: `${familia}: ${tema}`,
      tema,
      lista: novas.filter((v) => v.familia === familia && v.temas.includes(tema))
        // Primeiro as vagas em que este é o tema principal: a evidência fala dele.
        .sort((a, b) => a.temas.indexOf(tema) - b.temas.indexOf(tema)),
      acao: parte >= 30 ? "Antecipar capacitação e contratação" : "Atualizar as skills do cargo",
      motivo: `${n} de ${plural(total, "vaga", "vagas")} da família (${parte}%) já citam este tema, que não é típico do cargo.`,
    });
  }

  for (const a of alertas) {
    const empresas = new Set(a.lista.map((v) => v.empresa)).size;
    const media = a.lista.length >= 5 && empresas >= 2;
    a.confianca = media ? "média" : "baixa";
    a.porQueConfianca = media
      ? `${a.lista.length} vagas em ${empresas} empresas; para ser alta, falta histórico e mais empresas`
      : `poucas vagas ou uma só empresa (${plural(a.lista.length, "vaga", "vagas")}, ${plural(empresas, "empresa", "empresas")})`;
  }
  return alertas.sort((a, b) => b.lista.length - a.lista.length);
}

function cartaoDeAlerta(a, decisao) {
  const cartao = el("article", "", decisao ?? "");
  const topo = el("p", "", "nota");
  topo.append(el("span", a.tipo, `selo ${a.tipo === "Emerging" ? "nova" : ""}`), ` Confiança ${a.confianca}`);
  cartao.append(topo, el("h3", a.titulo), el("p", a.motivo));
  const acao = el("p");
  acao.append(el("strong", "Sugestão: "), a.acao);
  cartao.append(acao);

  const exemplo = a.lista[0];
  if (a.tipo === "New Demand" && exemplo.evidencia && exemplo.temas[0] === a.tema) {
    const citacao = el("blockquote", `“${exemplo.evidencia}”`);
    citacao.lang = "en";
    cartao.append(citacao);
  }
  const fonte = el("p", "", "nota");
  fonte.append("Exemplo: ", link(`${exemplo.titulo} (${exemplo.empresa})`, exemplo.url));
  cartao.append(fonte, el("p", `Por que confiança ${a.confianca}: ${a.porQueConfianca}.`, "nota"));

  const botoes = el("div", "", "decisao");
  const botao = (texto, valor) => {
    const b = el("button", texto);
    b.type = "button";
    b.addEventListener("click", () => decidir(a.id, valor));
    botoes.append(b);
  };
  if (decisao) {
    botoes.append(el("span", decisao === "confirmado" ? "✓ Confirmado por você" : "Descartado por você"));
    botao("Desfazer", null);
  } else {
    botao("Confirmar", "confirmado");
    botao("Descartar", "descartado");
  }
  cartao.append(botoes);
  return cartao;
}

function mostrarAlertas(vagas) {
  const decisoes = lerDecisoes();
  const alertas = criarAlertas(vagas);
  const descartados = alertas.filter((a) => decisoes[a.id] === "descartado");
  const ativos = alertas
    .filter((a) => decisoes[a.id] !== "descartado")
    .sort((a, b) => Boolean(decisoes[b.id]) - Boolean(decisoes[a.id]));
  const mais = $("radar-mais-alertas");
  mais.hidden = ativos.length <= ALERTAS_INICIAIS;
  mais.textContent = verTodos ? "Mostrar menos" : `Ver todos os ${ativos.length} alertas`;
  $("radar-alertas").replaceChildren(
    ...[...(verTodos ? ativos : ativos.slice(0, ALERTAS_INICIAIS)), ...(verDescartados ? descartados : [])].map((a) => cartaoDeAlerta(a, decisoes[a.id])),
  );
  if (!ativos.length) $("radar-alertas").prepend(el("p", "Nenhum alerta com esse filtro.", "nota"));
  const alternar = $("radar-descartados");
  alternar.hidden = descartados.length === 0;
  alternar.textContent = verDescartados
    ? "Esconder descartados"
    : `Ver ${plural(descartados.length, "descartado", "descartados")}`;
  return ativos;
}

/** Soma as empresas do filtro, só nas semanas em que TODAS têm retrato. */
function semanasComparaveis() {
  const empresa = $("radar-empresa").value;
  const escolhidas = dados.empresas.filter((e) => !empresa || e.nome === empresa);
  const comuns = (escolhidas[0]?.semanas ?? [])
    .map((s) => s.inicio)
    .filter((i) => escolhidas.every((e) => e.semanas.some((s) => s.inicio === i)));
  return comuns.sort().map((inicio) => {
    const familias = {};
    const empresas = {};
    for (const e of escolhidas) {
      const semana = e.semanas.find((s) => s.inicio === inicio);
      for (const [f, { vagas, skills }] of Object.entries(semana.familias)) {
        const alvo = (familias[f] ??= { vagas: 0, skills: {} });
        alvo.vagas += vagas;
        empresas[e.nome] = (empresas[e.nome] ?? 0) + vagas;
        for (const [s, n] of Object.entries(skills)) alvo.skills[s] = (alvo.skills[s] ?? 0) + n;
      }
    }
    return { inicio, familias, empresas };
  });
}

function celulaComBarra(fracao, rotulo) {
  const td = el("td", "", "medida");
  const trilho = el("span", "", "trilho");
  const barra = el("span", "", "barra-skill");
  barra.style.width = `${fracao * 100}%`;
  barra.hidden = fracao === 0;
  trilho.append(barra);
  td.append(trilho, el("span", rotulo, "numero"));
  return td;
}

/** Skills cujo percentual na família mais subiu em 8 semanas. */
function skillsEmAlta(semanas) {
  const antes = semanas.at(-SEMANAS_PARA_TENDENCIA).familias;
  const agora = semanas.at(-1).familias;
  return Object.entries(agora)
    .filter(([f]) => antes[f] && f !== "Not analyzed")
    .flatMap(([f, { vagas, skills }]) =>
      Object.entries(skills)
        .filter(([, n]) => n >= MINIMO_NO_ALERTA)
        .map(([s, n]) => [`${s} em ${f}`, porcento(n, vagas) - porcento(antes[f].skills[s] ?? 0, antes[f].vagas)]),
    )
    .filter(([, d]) => d >= 5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([nome, d]) => `${nome} (+${d} p.p.)`)
    .join(", ") || "nenhuma subiu 5 pontos percentuais ou mais";
}

const comSinal = (n) => (n > 0 ? `+${n}` : String(n));

function mostrarSkills(vagas, semanas) {
  const familia = $("radar-familia").value;
  const lista = vagas.filter((v) => v.familia === familia);
  const temTendencia = semanas.length >= SEMANAS_PARA_TENDENCIA;
  const antiga = semanas.at(-SEMANAS_PARA_TENDENCIA)?.familias[familia];
  const skills = contar(lista, (v) => v.skills).slice(0, 12);
  $("radar-skills").replaceChildren(
    ...skills.map(([nome, n]) => {
      const agora = porcento(n, lista.length);
      const tr = el("tr");
      let evolucao = "–";
      if (temTendencia && antiga) {
        const antes = porcento(antiga.skills[nome] ?? 0, antiga.vagas);
        evolucao = `${comSinal(agora - antes)} p.p.${antes === 0 && n >= MINIMO_NO_ALERTA ? " (termo novo)" : ""}`;
      }
      tr.append(el("td", nome), celulaComBarra(n / skills[0][1], `${agora}% (${n})`), el("td", evolucao, "numero"));
      return tr;
    }),
  );
  $("radar-nota-skills").textContent = lista.length
    ? `Percentual das ${plural(lista.length, "vaga aberta", "vagas abertas")} da família que citam a skill.` +
      (temTendencia ? " Evolução em 8 semanas." : " Evolução: histórico insuficiente.")
    : "Nenhuma vaga dessa família com esse filtro.";
}

function mostrarResumo(vagas, ativos, semanas) {
  const desde = dados.empresas.map((e) => e.desde).filter(Boolean).sort().at(-1);
  const faltam = SEMANAS_PARA_TENDENCIA - semanas.length;
  const itens = [];
  const emergentes = ativos.filter((a) => a.tipo === "Emerging").length;
  itens.push(`${plural(ativos.length, "alerta ativo", "alertas ativos")}: ${emergentes} Emerging e ${ativos.length - emergentes} New Demand.`);
  const temas = contar(vagas.filter((v) => v.tipo === "New Demand"), (v) => v.temas).slice(0, 3);
  if (temas.length) {
    itens.push(`Temas novos mais citados em cargos conhecidos: ${temas.map(([t, n]) => `${t} (${plural(n, "vaga", "vagas")})`).join(", ")}.`);
  }
  const [antes, agora] = semanas.slice(-2);
  if (agora) {
    const variacao = (campo, valor) =>
      [...new Set([...Object.keys(antes[campo]), ...Object.keys(agora[campo])])]
        .map((k) => [k, valor(agora[campo][k]) - valor(antes[campo][k])])
        .filter(([, d]) => d !== 0)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
        .slice(0, 4)
        .map(([k, d]) => `${k} ${comSinal(d)}`)
        .join(", ") || "sem mudança";
    itens.push(`Vagas em relação à semana anterior, por família: ${variacao("familias", (f) => f?.vagas ?? 0)}.`);
    itens.push(`Por empresa: ${variacao("empresas", (n) => n ?? 0)}.`);
  } else {
    itens.push("Variação por família e empresa: aparece a partir da segunda semana de dados.");
  }
  itens.push(faltam > 0
    ? `Skills em alta: histórico insuficiente. Há dados desde a semana de ${dataCurta(desde)}; faltam ${plural(faltam, "semana", "semanas")} para falar em tendência.`
    : `Skills em alta nas últimas 8 semanas: ${skillsEmAlta(semanas)}. Há dados desde a semana de ${dataCurta(desde)}.`);
  $("radar-resumo").replaceChildren(...itens.map((t) => el("li", t)));
}

function mostrarFamilias(vagas) {
  const familias = contar(vagas.filter((v) => v.familia), (v) => [v.familia]);
  $("radar-familias").replaceChildren(
    ...familias.map(([familia, n]) => {
      const lista = vagas.filter((v) => v.familia === familia);
      const bloco = el("details", "", "familia");
      const tipos = contar(lista, (v) => [v.tipo]).map(([t, q]) => `${t}: ${q}`).join(" · ");
      const resumo = el("summary", `${familia} (${n})`);
      const referencias = el("p", "Referência no O*NET: ", "nota");
      const codigos = contar(lista.filter((v) => v.onet), (v) => [v.onet]);
      codigos.forEach(([codigo], i) => {
        if (i) referencias.append("; ");
        referencias.append(link(`${dados.onet[codigo]} (${codigo})`, `https://www.onetonline.org/link/summary/${codigo}`));
      });
      if (!codigos.length) referencias.append("sem equivalente claro");
      const ul = el("ul");
      // Preenche só ao abrir: são centenas de vagas.
      bloco.addEventListener("toggle", () => {
        if (!bloco.open || ul.childElementCount) return;
        ul.append(...lista.map((v) => {
          const li = el("li");
          li.append(link(`${v.titulo} (${v.empresa})`, v.url), ` · ${v.tipo}`);
          return li;
        }));
      });
      bloco.append(resumo, el("p", tipos, "nota"), referencias, ul);
      return bloco;
    }),
  );
}

function mostrarFila(vagas) {
  const fila = contar(vagas.filter((v) => v.tipo === "Not analyzed"), (v) => [v.titulo]);
  $("radar-fila").textContent = fila.length
    ? `${plural(fila.length, "título ainda não foi analisado", "títulos ainda não foram analisados")}, porque as regras não reconhecem o cargo. A análise com IA está desligada e não consome nada.`
    : "Nenhum título na fila: as regras reconheceram todos.";
  $("radar-fila-lista").replaceChildren(
    ...fila.slice(0, 100).map(([t, n]) => el("li", n > 1 ? `${t} (${n} vagas)` : t)),
  );
  $("radar-fila-lista").closest("details").hidden = fila.length === 0;
}

function opcoes(select, valores, primeira) {
  const atual = select.value;
  select.replaceChildren(...(primeira ? [new Option(primeira, "")] : []), ...valores.map((v) => new Option(v, v)));
  if (valores.includes(atual)) select.value = atual;
}

function mostrar() {
  const vagas = vagasFiltradas();
  const semanas = semanasComparaveis();
  opcoes($("radar-familia"), contar(vagas.filter((v) => v.familia), (v) => [v.familia]).map(([f]) => f));
  const porTipo = new Map(contar(vagas, (v) => [v.tipo]));
  const cartao = (rotulo, n, detalhe) => {
    const div = el("div");
    div.append(el("dt", rotulo), el("dd", n.toLocaleString("pt-BR"), "valor"));
    if (detalhe) div.append(el("dd", detalhe, "detalhe"));
    return div;
  };
  $("radar-numeros").replaceChildren(
    cartao("Vagas abertas", vagas.length, "de todas as áreas"),
    ...TIPOS.map((t) => cartao(t, porTipo.get(t) ?? 0, `${porcento(porTipo.get(t) ?? 0, vagas.length)}% das vagas`)),
  );
  $("radar-historico").replaceChildren(histograma(vagas));
  $("radar-coleta").textContent = dados.empresas
    .map((e) => `${e.nome}: coleta de ${new Date(e.coletadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}${e.avisoLinks ? ` (${e.avisoLinks})` : ""}`)
    .join(" · ");
  const ativos = mostrarAlertas(vagas);
  mostrarResumo(vagas, ativos, semanas);
  mostrarSkills(vagas, semanas);
  mostrarFamilias(vagas);
  mostrarFila(vagas);
}

export async function abrirRadar(desenharHistograma) {
  histograma = desenharHistograma;
  if (carregando || dados?.completo) return;
  carregando = true;
  try {
    // Até 5 minutos, se o robô ainda estiver lendo as vagas pela primeira vez.
    for (let i = 0; i < 20 && !dados?.completo; i++) {
      if (i) await new Promise((r) => setTimeout(r, 15_000));
      const resposta = await fetch("/api/radar");
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      dados = await resposta.json();
      const pronto = dados.empresas.length > 0;
      $("radar-conteudo").hidden = !pronto;
      $("radar-aviso").textContent = dados.completo
        ? ""
        : pronto
          ? "O robô ainda está lendo as vagas de uma das empresas. Os números abaixo estão incompletos."
          : "O robô está lendo as vagas de todas as áreas. Esta aba se atualiza sozinha.";
      if (pronto) {
        opcoes($("radar-empresa"), dados.empresas.map((e) => e.nome), "Todas");
        mostrar();
      }
    }
  } catch (erro) {
    console.error(erro);
    $("radar-aviso").textContent = "Não foi possível carregar o radar. Recarregue a página em instantes.";
  } finally {
    carregando = false;
  }
}

$("radar-empresa").addEventListener("change", mostrar);
$("radar-familia").addEventListener("change", () => mostrarSkills(vagasFiltradas(), semanasComparaveis()));
$("radar-mais-alertas").addEventListener("click", () => {
  verTodos = !verTodos;
  mostrar();
});
$("radar-descartados").addEventListener("click", () => {
  verDescartados = !verDescartados;
  mostrar();
});
