// Aba "Radar de carreiras": todas as áreas, só com regras (sem IA).
import { graficoDeLinhas } from "./linhas.js";

const $ = (id) => document.getElementById(id);
const SEMANAS_PARA_TENDENCIA = 8;
const MINIMO_NO_ALERTA = 3;
const ALERTAS_INICIAIS = 8;
const CARGOS_POR_VEZ = 10;
const SKILLS_POR_CARGO = 6;
const PARTE_PARA_NOVO_ESCOPO = 30; // % das vagas do cargo
const CARGOS_NO_GRAFICO = 5;
const CHAVE = "radar-decisoes";
const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const porcento = (n, total) => (total ? Math.round((n / total) * 100) : 0);
const dataCurta = (iso) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC" });

let histograma = null;
let tempoAteFechar = null;
let cargosVisiveis = CARGOS_POR_VEZ;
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

const passaNoFiltro = (e) =>
  (!$("radar-setor").value || e.setor === $("radar-setor").value) &&
  (!$("radar-empresa").value || e.nome === $("radar-empresa").value);

/** Empresas com dados que passam nos filtros de setor e empresa. */
const escolhidas = () => dados.empresas.filter(passaNoFiltro);


function vagasFiltradas() {
  return escolhidas()
    .flatMap((e) => e.vagas.map((v) => ({ ...v, empresa: e.nome })));
}

const ESCOPOS = {
  nova: "⚠ Alerta de nova carreira",
  escopo: "Novo escopo",
  tradicional: "Tradicional",
  sem: "Não analisado",
};
const chaveDoCargo = (nome) => nome.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Uma vaga por linha vira um cargo por linha, com o escopo e o porquê. */
function agruparCargos(vagas) {
  const grupos = new Map();
  for (const v of vagas) {
    const chave = chaveDoCargo(v.cargo);
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(v);
  }
  const cargos = [...grupos].map(([chave, lista]) => ({
    chave,
    nome: contar(lista, (v) => [v.cargo])[0][0],
    vagas: lista,
    ...escopoDoCargo(lista, vagas),
  })).sort((a, b) => b.vagas.length - a.vagas.length || a.nome.localeCompare(b.nome));
  marcarParecidos(cargos);
  return cargos;
}

const MINIMO_PARA_COMPARAR = 5;
const DIFERENCA_RELEVANTE = 20; // pontos percentuais

const juntar = (itens) => new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(itens);
const percentuais = (lista, nomesDe) =>
  new Map(contar(lista, nomesDe).map(([nome, n]) => [nome, porcento(n, lista.length)]));

/** O que aparece mais e menos no cargo do que nas vagas tradicionais parecidas. */
function diferencas(lista, referencia, nomesDe) {
  const aqui = percentuais(lista, nomesDe);
  const la = percentuais(referencia, nomesDe);
  return [...new Set([...aqui.keys(), ...la.keys()])]
    .map((nome) => ({ nome, aqui: aqui.get(nome) ?? 0, la: la.get(nome) ?? 0 }))
    .filter((d) => Math.abs(d.aqui - d.la) >= DIFERENCA_RELEVANTE)
    .sort((a, b) => Math.abs(b.aqui - b.la) - Math.abs(a.aqui - a.la));
}

function medianaDosAnos(lista) {
  const anos = lista.map((v) => v.anos).filter((a) => a !== null).sort((a, b) => a - b);
  return anos.length ? { anos: anos[anos.length >> 1], vagas: anos.length } : null;
}

/** Até n trechos diferentes, um por vaga enquanto der. */
function trechos(lista, campo, n) {
  const vistos = new Set();
  const saida = [];
  for (let i = 0; i < 3; i++) {
    for (const v of lista) {
      const texto = v[campo][i];
      const chave = texto && chaveDoCargo(texto).slice(0, 60);
      if (!texto || vistos.has(chave)) continue;
      vistos.add(chave);
      saida.push({ texto, vaga: v });
      if (saida.length === n) return saida;
    }
  }
  return saida;
}

/** Valor presente em pelo menos metade das vagas: uma só não pode definir o cargo. */
function daMaioria(lista, campo) {
  const [mais] = contar(lista.filter((v) => v[campo]), (v) => [v[campo]]);
  return mais && mais[1] >= lista.length / 2 ? mais[0] : undefined;
}

function escopoDoCargo(lista, todas) {
  const total = lista.length;
  const empresas = new Set(lista.map((v) => v.empresa)).size;
  const familia = daMaioria(lista, "familia");
  const onet = daMaioria(lista, "onet");
  const comNovidade = lista.filter((v) => v.tipo === "New Demand" || v.tipo === "Emerging");
  const emergentes = lista.filter((v) => v.tipo === "Emerging");
  const parte = porcento(comNovidade.length, total);
  const temas = contar(comNovidade, (v) => v.temas).slice(0, 3);
  const comum = { familia, onet, empresas, temas };

  const motivoNova = lista.find((v) => v.motivoNova)?.motivoNova;
  const cyberNova = familia === "Cybersecurity" && emergentes.length >= total / 2;
  if (motivoNova || cyberNova) {
    const tradicionais = (filtro) =>
      todas.filter((v) => !v.motivoNova && v.tipo !== "Emerging" && filtro(v));
    let referencia = onet ? tradicionais((v) => v.onet === onet) : [];
    if (referencia.length < MINIMO_PARA_COMPARAR && familia) {
      referencia = tradicionais((v) => v.familia === familia);
    }
    const comparavel = referencia.length >= MINIMO_PARA_COMPARAR;
    const camposDe = (vagas) => contar(vagas, (v) => new Set(v.atividades.map((a) => dados.campos[a])))
      .filter(([, n]) => porcento(n, vagas.length) >= 40).map(([c]) => c);
    const deLa = comparavel ? camposDe(referencia) : [];
    return {
      ...comum,
      escopo: "nova",
      porQueNome: motivoNova
        ? `Pelo nome do cargo, ${motivoNova}.`
        : `${emergentes.length} de ${plural(total, "vaga", "vagas")} tratam de segurança de IA, fora das funções clássicas de cyber.`,
      camposNovos: comparavel ? camposDe(lista).filter((c) => !deLa.includes(c)) : [],
      referencia: comparavel ? nomesDoGrupo(referencia) : null,
      atividadesDiferentes: comparavel ? diferencas(lista, referencia, (v) => v.atividades) : [],
      skillsDiferentes: comparavel ? diferencas(lista, referencia, (v) => v.skills) : [],
    };
  }
  if (parte >= PARTE_PARA_NOVO_ESCOPO) {
    const sem = lista.filter((v) => !comNovidade.includes(v));
    return {
      ...comum,
      escopo: "escopo",
      motivo: `O cargo já existia, mas ${comNovidade.length} de ${plural(total, "vaga", "vagas")} (${parte}%) trazem temas novos` +
        (temas.length ? `: ${temas.map(([t, n]) => `${t} (${n})`).join(", ")}.` : " no título."),
      comNovidade,
      // Dentro do mesmo cargo: o que muda nas vagas com temas novos.
      atividadesDiferentes: sem.length >= 3 && comNovidade.length >= 3
        ? diferencas(comNovidade, sem, (v) => v.atividades).filter((d) => d.aqui > d.la) : [],
    };
  }
  if (!familia) {
    return { ...comum, escopo: "sem", motivo: "As regras não reconhecem este nome de cargo, então não dá para dizer se é tradicional ou novo." };
  }
  return {
    ...comum,
    escopo: "tradicional",
    motivo: `Cargo conhecido, da família ${familia}` + (onet ? ` (O*NET: ${dados.onet[onet]})` : "") +
      (comNovidade.length ? `. Só ${comNovidade.length} de ${plural(total, "vaga traz", "vagas trazem")} temas novos.` : ", sem temas novos relevantes nas vagas."),
  };
}

/** Quem está no grupo de comparação, com os nomes de cargo dos próprios anúncios. */
function nomesDoGrupo(vagas) {
  const nomes = contar(vagas, (v) => [v.cargo]);
  return {
    vagas: vagas.length,
    nome: nomes[0][0],
    composicao: nomes.slice(0, 4).map(([c, n]) => `${c} (${n})`).join(", ") + (nomes.length > 4 ? ` e outros ${nomes.length - 4} cargos` : ""),
    empresas: juntar([...new Set(vagas.map((v) => v.empresa))].sort()),
  };
}

/** Cargos novos com quase o mesmo perfil podem ser o mesmo trabalho com outro nome. */
function marcarParecidos(cargos) {
  const novos = cargos.filter((c) => c.escopo === "nova");
  const perfis = novos.map((c) => percentuais(c.vagas, (v) => [...v.atividades, ...v.skills]));
  const tamanho = (p) => Math.sqrt([...p.values()].reduce((s, n) => s + n * n, 0));
  novos.forEach((c, i) => {
    c.parecidos = novos.filter((outro, j) => {
      if (i === j || perfis[i].size < 5 || perfis[j].size < 5) return false;
      const produto = [...perfis[i]].reduce((s, [k, n]) => s + n * (perfis[j].get(k) ?? 0), 0);
      return produto / (tamanho(perfis[i]) * tamanho(perfis[j])) >= 0.85;
    }).map((outro) => outro.nome).slice(0, 3);
  });
}

/** Idioma do trecho, para o leitor de tela pronunciar certo. */
const idiomaDoTrecho = (t) => (/[ãõç]|\b(?:para|com|uma)\b/i.test(t) ? "pt-BR" : "en");

function blocoDeTrechos(titulo, itens) {
  if (!itens.length) return [];
  const ul = el("ul", "", "trechos");
  ul.append(...itens.map(({ texto, vaga }) => {
    const li = el("li", `“${texto}” `);
    li.lang = idiomaDoTrecho(texto);
    const fonte = link(vaga.empresa, vaga.url);
    fonte.title = vaga.titulo;
    li.append(fonte);
    return li;
  }));
  return [el("p", titulo, "rotulo-skills"), ul];
}

const lista3 = (ds, texto) => juntar(ds.slice(0, 3).map(texto));

function resumoDoTrabalho(c) {
  const atividades = contar(c.vagas, (v) => v.atividades).slice(0, 4);
  if (!atividades.length) return [];
  const partes = atividades.map(([a, n]) => (c.vagas.length > 1 ? `${a} (${porcento(n, c.vagas.length)}%)` : a));
  const p = el("p");
  p.append(el("strong", "O que a pessoa faz: "), `${juntar(partes)}.`);
  return [p];
}

function analiseDeNovaCarreira(c) {
  const total = c.vagas.length;
  const mais = c.atividadesDiferentes.filter((d) => d.aqui > d.la);
  const menos = c.atividadesDiferentes.filter((d) => d.aqui < d.la);
  const skillsMais = c.skillsDiferentes.filter((d) => d.aqui > d.la);
  const saida = [...resumoDoTrabalho(c), ...blocoDeTrechos("Nas palavras das vagas", trechos(c.vagas, "faz", 3))];

  const muda = el("p");
  muda.append(el("strong", "O que muda em relação a cargos conhecidos: "));
  saida.push(muda);
  const linhas = [
    ...mais.slice(0, 3).map((d) => ["▲", d]),
    ...skillsMais.filter((s) => !mais.slice(0, 3).some((m) => m.nome === s.nome)).slice(0, 2).map((d) => ["▲", { ...d, nome: `Skill: ${d.nome}` }]),
    ...menos.slice(0, 2).map((d) => ["▼", d]),
  ];
  if (!c.referencia) {
    muda.append("sem comparação, porque o painel não tem vagas suficientes de um cargo conhecido parecido.");
  } else if (!linhas.length) {
    muda.append(`quase nada. O trabalho descrito é praticamente o mesmo das ${c.referencia.vagas} vagas do grupo de comparação: ${c.referencia.composicao}.`);
  } else {
    muda.append(`comparação com ${c.referencia.vagas} vagas deste painel: ${c.referencia.composicao}.`);
    const tabela = el("table", "", "comparacao");
    const cabeca = el("tr");
    cabeca.append(el("th", "Em % das vagas"), el("th", "Este cargo"), el("th", "Grupo comparado"));
    tabela.append(cabeca, ...linhas.map(([seta, d]) => {
      const tr = el("tr");
      tr.append(el("td", `${seta} ${d.nome}`), el("td", `${d.aqui}%`, "numero"), el("td", `${d.la}%`, "numero"));
      return tr;
    }));
    saida.push(tabela, el("p", `Fonte: anúncios abertos de ${c.referencia.empresas} neste painel, não o mercado em geral. O percentual é a parte das vagas em que as regras encontraram o tema.`, "nota"));
  }

  const anos = medianaDosAnos(c.vagas);
  const pedem = trechos(c.vagas, "pede", 2);
  if (anos) {
    const p = el("p");
    p.append(el("strong", "Experiência pedida: "), `${plural(anos.anos, "ano", "anos")} (mediana de ${plural(anos.vagas, "vaga que informa", "vagas que informam")}).`);
    saida.push(p);
  }
  saida.push(...blocoDeTrechos("O que exigem", pedem));

  const favor = [c.porQueNome];
  if (c.camposNovos.length) favor.push(`Reúne trabalho de campos pouco comuns no grupo comparado: ${juntar(c.camposNovos.slice(0, 3))}.`);
  if (mais.length + skillsMais.length >= 2) favor.push("O conteúdo das vagas é diferente do grupo comparado.");
  if (c.temas.some(([, n]) => n >= total / 2)) favor.push(`Ao menos metade das vagas pede ${c.temas[0][0]}.`);
  if (c.empresas >= 2) favor.push(`Mais de uma empresa contrata com este nome (${c.empresas}).`);
  const contra = [];
  if (total < 3) contra.push(`Há só ${plural(total, "vaga", "vagas")}: pode ser uma necessidade pontual.`);
  if (c.empresas < 2) contra.push(`Só ${c.vagas[0].empresa} usa este nome; pode ser nomenclatura interna.`);
  if (c.referencia && mais.length + skillsMais.length < 2) contra.push(`O conteúdo é muito próximo do grupo comparado, em que o cargo mais comum é ${c.referencia.nome}: pode ser um cargo conhecido com nome novo.`);
  if (c.parecidos.length) contra.push(`O perfil é muito parecido com ${juntar(c.parecidos)}: podem ser nomes diferentes para o mesmo trabalho.`);
  const setores = new Set(c.vagas.map((v) => dados.empresas.find((e) => e.nome === v.empresa)?.setor));
  if (setores.size === 1 && setores.has("Big techs e IA")) contra.push("Neste painel, só big techs e laboratórios de IA contratam com este nome.");
  if (!contra.length) contra.push("O painel acompanha poucas empresas; falta ver o mercado em geral.");
  const ul = (itens) => {
    const u = el("ul");
    u.append(...itens.map((t) => el("li", t)));
    return u;
  };
  saida.push(
    el("p", "A favor de ser nova carreira", "rotulo-skills"), ul(favor),
    el("p", "Contra", "rotulo-skills"), ul(contra),
    el("p", `Confiança ${favor.length >= 4 && total >= 3 ? "média" : "baixa"}: ${plural(favor.length, "sinal", "sinais")} de 5 a favor. É um indício, não uma confirmação.`, "nota"),
  );
  return saida;
}

function analiseDeNovoEscopo(c) {
  const saida = [el("p", c.motivo, "motivo")];
  if (c.atividadesDiferentes.length) {
    const p = el("p");
    p.append(
      el("strong", "O que muda no trabalho: "),
      `nas vagas com temas novos aparece mais ${lista3(c.atividadesDiferentes, (d) => `${d.nome} (${d.aqui}%, contra ${d.la}% nas demais)`)}.`,
    );
    saida.push(p);
  }
  const provas = c.comNovidade.filter((v) => v.evidencia && v.tipo === "New Demand");
  const vistos = new Set();
  const unicas = provas.filter((v) => !vistos.has(v.evidencia) && vistos.add(v.evidencia)).slice(0, 2);
  saida.push(...resumoDoTrabalho(c));
  saida.push(...blocoDeTrechos("Onde o tema novo aparece", unicas.map((v) => ({ texto: v.evidencia, vaga: v }))));
  if (c.vagas.length < 3) saida.push(el("p", "Confiança baixa: são poucas vagas.", "nota"));
  return saida;
}

function analiseDoCargo(c) {
  if (c.escopo === "nova") return analiseDeNovaCarreira(c);
  if (c.escopo === "escopo") return analiseDeNovoEscopo(c);
  return [el("p", c.motivo, "motivo"), ...resumoDoTrabalho(c)];
}

function mostrarTotal(vagas, cargos) {
  const n = (escopo) => cargos.filter((c) => c.escopo === escopo).length;
  $("radar-total").textContent = vagas.length.toLocaleString("pt-BR");
  $("radar-total-detalhe").textContent =
    `em ${plural(cargos.length, "cargo", "cargos")}: ${n("tradicional")} de escopo tradicional, ${n("escopo")} com novo escopo, ${plural(n("nova"), "alerta", "alertas")} de nova carreira e ${plural(n("sem"), "não analisado", "não analisados")}`;
}

function cartaoDeCargo(c, posicao) {
  const cartao = el("article", "", "cartao-cargo");
  const topo = el("div", "", "topo-cargo");
  topo.append(el("h4", `${posicao}. ${c.nome}`), el("strong", plural(c.vagas.length, "vaga", "vagas")));
  const selo = el("p");
  selo.append(el("span", ESCOPOS[c.escopo], `selo escopo-${c.escopo}`));
  cartao.append(topo, selo, ...analiseDoCargo(c));

  const skills = contar(c.vagas, (v) => v.skills).slice(0, SKILLS_POR_CARGO);
  if (skills.length) {
    const tabela = el("table", "", "skills");
    const corpo = el("tbody");
    for (const [nome, n] of skills) {
      const tr = el("tr");
      tr.append(el("td", nome), celulaComBarra(n / c.vagas.length, `${porcento(n, c.vagas.length)}% (${n})`));
      corpo.append(tr);
    }
    tabela.append(corpo);
    cartao.append(el("p", "Skills mais pedidas", "rotulo-skills"), tabela);
  } else {
    cartao.append(el("p", "Nenhuma skill do nosso dicionário aparece nestas vagas.", "nota"));
  }

  const mais = el("details");
  mais.append(el("summary", "Ver vagas e histórico do cargo"));
  mais.addEventListener("toggle", () => {
    if (!mais.open || mais.childElementCount > 1) return;
    const ul = el("ul");
    ul.append(...c.vagas.map((v) => {
      const li = el("li");
      li.append(link(`${v.titulo} (${v.empresa})`, v.url));
      return li;
    }));
    mais.append(histograma(c.vagas), ul);
  });
  cartao.append(mais);
  return cartao;
}

function mostrarCargos(cargos) {
  const escopo = $("radar-escopo").value;
  const lista = cargos.filter((c) => !escopo || c.escopo === escopo);
  $("radar-cargos").replaceChildren(
    ...(lista.length
      ? lista.slice(0, cargosVisiveis).map((c, i) => cartaoDeCargo(c, i + 1))
      : [el("p", "Nenhum cargo com esse filtro.", "nota")]),
  );
  const restam = lista.length - cargosVisiveis;
  $("radar-mais-cargos").hidden = restam <= 0;
  $("radar-mais-cargos").textContent = `Ver mais cargos (faltam ${restam})`;
}

function fechadasFiltradas() {
  return escolhidas().flatMap((e) => e.fechadas);
}
const mediaDe = (ns) => Math.round(ns.reduce((s, n) => s + n, 0) / ns.length);

function mostrarFechamento() {
  const fechadas = fechadasFiltradas();
  const comTempo = fechadas.filter((v) => v.dias !== null);
  const desde = escolhidas().map((e) => e.fechamentosDesde).sort().at(-1);
  const cartao = (rotulo, valor, detalhe) => {
    const div = el("div");
    div.append(el("dt", rotulo), el("dd", valor, "valor"), el("dd", detalhe, "detalhe"));
    return div;
  };
  $("radar-fechamento").replaceChildren(
    cartao("Tempo médio", comTempo.length ? plural(mediaDe(comTempo.map((v) => v.dias)), "dia", "dias") : "–", "da publicação ao fechamento"),
    cartao("Vagas fechadas", fechadas.length.toLocaleString("pt-BR"), `desde ${dataCurta(desde)}`),
  );
  $("radar-faixas").replaceChildren(tempoAteFechar(fechadas.map((v) => ({ diasAberta: v.dias }))));

  const grupos = new Map();
  for (const v of comTempo) {
    const chave = chaveDoCargo(v.cargo);
    if (!grupos.has(chave)) grupos.set(chave, { nome: v.cargo, dias: [] });
    grupos.get(chave).dias.push(v.dias);
  }
  const ordem = [...grupos.values()].sort((a, b) => b.dias.length - a.dias.length).slice(0, 10);
  const blocos = [];
  if (ordem.length) {
    const tabela = el("table", "", "skills");
    const cabeca = el("thead");
    const linha = el("tr");
    linha.append(el("th", "Cargo"), el("th", "Tempo médio"), el("th", "Fechadas"));
    cabeca.append(linha);
    const corpo = el("tbody");
    const maior = Math.max(1, ...ordem.map((g) => mediaDe(g.dias)));
    for (const g of ordem) {
      const tr = el("tr");
      const media = mediaDe(g.dias);
      tr.append(el("td", g.nome), celulaComBarra(media / maior, plural(media, "dia", "dias")), el("td", String(g.dias.length), "numero"));
      corpo.append(tr);
    }
    tabela.append(cabeca, corpo);
    blocos.push(el("h4", "Por cargo"), tabela);
  }
  $("radar-fechamento-cargos").replaceChildren(...blocos);
  $("radar-nota-fechamento").textContent =
    "Uma vaga fecha quando sai do site da empresa ou quando o link deixa de abrir; não dá para saber se alguém foi contratado." +
    (fechadas.length && fechadas.length < 30 ? " Com poucas vagas fechadas, a média ainda pode mudar bastante." : "");
}

/** Até haver 8 semanas de retratos, usa a data de publicação das vagas. */
function mostrarTendencia(cargos) {
  const maiores = cargos.slice(0, CARGOS_NO_GRAFICO);
  const semanas = semanasComparaveis().filter((s) => s.cargos);
  if (semanas.length >= SEMANAS_PARA_TENDENCIA) {
    $("radar-tendencia").replaceChildren(graficoDeLinhas(
      semanas.map((s) => dataCurta(s.inicio).slice(0, 5)),
      maiores.map((c) => ({ nome: c.nome, valores: semanas.map((s) => s.cargos[c.chave] ?? 0) })),
      "Semana",
    ));
    $("radar-nota-tendencia").textContent = `Vagas abertas por semana nos ${maiores.length} cargos com mais vagas.`;
    return;
  }
  const mesDe = (iso) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
  const [ano, mes] = mesDe(new Date()).split("-").map(Number);
  // Dois meses a mais no início, para a média de 3 meses já começar completa.
  const meses = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(ano, mes - 14 + i, 1)));
  const fechadas = fechadasFiltradas();
  const series = maiores.map((c) => {
    const porMes = new Map(contar(
      [...c.vagas, ...fechadas.filter((v) => chaveDoCargo(v.cargo) === c.chave)].filter((v) => v.publicadaEm),
      (v) => [mesDe(v.publicadaEm)],
    ));
    const n = meses.map((d) => porMes.get(d.toISOString().slice(0, 7)) ?? 0);
    return {
      nome: c.nome,
      valores: n.slice(2).map((_, i) => (n[i] + n[i + 1] + n[i + 2]) / 3),
      contagens: n.slice(2),
    };
  });
  $("radar-tendencia").replaceChildren(graficoDeLinhas(
    meses.slice(2).map((d) => d.toLocaleDateString("pt-BR", { timeZone: "UTC", month: "short" }).replace(".", "")),
    series,
    "Mês",
  ));
  $("radar-nota-tendencia").textContent =
    `Vagas publicadas por mês nos ${maiores.length} cargos com mais vagas; a linha é a média de 3 meses. Atenção: vagas que fecharam antes de o radar existir não entram, então os meses antigos parecem menores e a subida pode estar exagerada. Com 8 semanas de coleta, o gráfico passa a mostrar as vagas abertas em cada semana.`;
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
    citacao.lang = idiomaDoTrecho(exemplo.evidencia);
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

/** Quem começou depois fica fora da evolução: a entrada pareceria um aumento de vagas. */
function empresasDaEvolucao() {
  const primeira = escolhidas().map((e) => e.semanas[0]?.inicio).filter(Boolean).sort()[0];
  return escolhidas().filter((e) => e.semanas[0]?.inicio === primeira);
}

/** Soma essas empresas, só nas semanas em que TODAS têm retrato. */
function semanasComparaveis() {
  const base = empresasDaEvolucao();
  const comuns = (base[0]?.semanas ?? [])
    .map((s) => s.inicio)
    .filter((i) => base.every((e) => e.semanas.some((s) => s.inicio === i)));
  return comuns.sort().map((inicio) => {
    const familias = {};
    const empresas = {};
    for (const e of base) {
      const semana = e.semanas.find((s) => s.inicio === inicio);
      for (const [f, { vagas, skills }] of Object.entries(semana.familias)) {
        const alvo = (familias[f] ??= { vagas: 0, skills: {} });
        alvo.vagas += vagas;
        empresas[e.nome] = (empresas[e.nome] ?? 0) + vagas;
        for (const [s, n] of Object.entries(skills)) alvo.skills[s] = (alvo.skills[s] ?? 0) + n;
      }
    }
    let cargos = {};
    for (const e of base) {
      const semana = e.semanas.find((s) => s.inicio === inicio);
      // Semana guardada antes de o radar contar por cargo.
      if (!semana.cargos) { cargos = null; break; }
      for (const [c, n] of Object.entries(semana.cargos)) {
        const chave = chaveDoCargo(c);
        cargos[chave] = (cargos[chave] ?? 0) + n;
      }
    }
    return { inicio, familias, empresas, cargos };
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
  const recente = semanas.at(-1)?.familias[familia];
  const skills = contar(lista, (v) => v.skills).slice(0, 12);
  $("radar-skills").replaceChildren(
    ...skills.map(([nome, n]) => {
      const agora = porcento(n, lista.length);
      const tr = el("tr");
      let evolucao = "–";
      if (temTendencia && antiga && recente) {
        const antes = porcento(antiga.skills[nome] ?? 0, antiga.vagas);
        evolucao = `${comSinal(porcento(recente.skills[nome] ?? 0, recente.vagas) - antes)} p.p.${antes === 0 && n >= MINIMO_NO_ALERTA ? " (termo novo)" : ""}`;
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
  const desde = semanas[0]?.inicio;
  const base = empresasDaEvolucao();
  const fora = escolhidas().filter((e) => !base.includes(e)).map((e) => e.nome);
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
  if (fora.length) itens.push(`Fora da evolução, por terem começado a ser lidas depois: ${juntar(fora)}.`);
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

function mostrarFiltros() {
  opcoes($("radar-setor"), [...new Set(dados.todas.map((e) => e.setor))].sort(), "Todos");
  const setor = $("radar-setor").value;
  const nomes = dados.todas.filter((e) => !setor || e.setor === setor).map((e) => e.nome);
  opcoes($("radar-empresa"), nomes.sort((a, b) => a.localeCompare(b, "pt-BR")), "Todas");
}

/** Empresas do filtro que ainda não têm vagas aqui, com o motivo. */
function mostrarSemDados() {
  const faltam = dados.todas.filter((e) => passaNoFiltro(e) && !dados.empresas.some((d) => d.nome === e.nome));
  const caixa = $("radar-sem-dados");
  caixa.hidden = !faltam.length;
  if ($("radar-empresa").value && faltam.length) {
    const [e] = faltam;
    caixa.replaceChildren(`${e.nome}: ${e.falha ?? "o robô ainda está buscando as vagas"}. `, link("Ver vagas no site oficial", e.site));
  } else {
    caixa.textContent = `Ainda sem vagas nesta aba: ${juntar(faltam.map((e) => e.nome))}. Escolha a empresa no filtro para ver o motivo.`;
  }
}

function mostrar() {
  mostrarSemDados();
  $("radar-corpo").hidden = !escolhidas().length;
  if (!escolhidas().length) return;
  const vagas = vagasFiltradas();
  const semanas = semanasComparaveis();
  opcoes($("radar-familia"), contar(vagas.filter((v) => v.familia), (v) => [v.familia]).map(([f]) => f));
  const cargos = agruparCargos(vagas);
  mostrarTotal(vagas, cargos);
  mostrarCargos(cargos);
  mostrarFechamento();
  mostrarTendencia(cargos);
  $("radar-historico").replaceChildren(histograma(vagas));
  $("radar-coleta").textContent = escolhidas()
    .map((e) => `${e.nome}: coleta de ${new Date(e.coletadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}${e.avisoLinks ? ` (${e.avisoLinks})` : ""}`)
    .join(" · ");
  const ativos = mostrarAlertas(vagas);
  mostrarResumo(vagas, ativos, semanas);
  mostrarSkills(vagas, semanas);
  mostrarFamilias(vagas);
  mostrarFila(vagas);
}

export async function abrirRadar(graficos) {
  ({ histograma, tempoAteFechar } = graficos);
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
          ? "O robô ainda está lendo as vagas de algumas empresas. Os números abaixo estão incompletos."
          : "O robô está lendo as vagas. Esta aba se atualiza sozinha.";
      if (pronto) {
        mostrarFiltros();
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

for (const filtro of ["radar-setor", "radar-empresa"]) {
  $(filtro).addEventListener("change", () => {
    cargosVisiveis = CARGOS_POR_VEZ;
    mostrarFiltros();
    mostrar();
  });
}
$("radar-escopo").addEventListener("change", () => {
  cargosVisiveis = CARGOS_POR_VEZ;
  mostrar();
});
$("radar-mais-cargos").addEventListener("click", () => {
  cargosVisiveis += CARGOS_POR_VEZ;
  mostrar();
});
$("radar-familia").addEventListener("change", () => mostrarSkills(vagasFiltradas(), semanasComparaveis()));
$("radar-mais-alertas").addEventListener("click", () => {
  verTodos = !verTodos;
  mostrar();
});
$("radar-descartados").addEventListener("click", () => {
  verDescartados = !verDescartados;
  mostrar();
});
