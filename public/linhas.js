// Gráfico de linhas com legenda, leitura por toque e tabela com os números.
const NS = "http://www.w3.org/2000/svg";
const L = 340, A = 200, ESQ = 26, DIR = 8, TOPO = 8, BASE = 22;

function html(tag, texto, classe) {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}
function svg(tag, atributos, texto) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto) e.textContent = texto;
  return e;
}
const numero = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** series: { nome, valores, contagens? }[]; contagens são os números antes da média. */
export function graficoDeLinhas(rotulos, series, nomeDoPeriodo) {
  const figura = html("figure");
  if (!series.length) {
    figura.append(html("p", "Sem vagas para montar o gráfico.", "nota"));
    return figura;
  }
  const bruto = Math.max(1, ...series.flatMap((s) => s.valores));
  const ordem = 10 ** Math.floor(Math.log10(bruto));
  const maximo = [1, 2, 4, 5, 10].map((m) => m * ordem).find((m) => m >= bruto);
  const x = (i) => ESQ + (i / Math.max(1, rotulos.length - 1)) * (L - ESQ - DIR);
  const y = (v) => TOPO + (1 - v / maximo) * (A - TOPO - BASE);

  const legenda = html("p", "", "legenda");
  series.forEach((s, i) => legenda.append(html("span", s.nome, `chave-serie serie-${i + 1}`)));
  const desenho = svg("svg", {
    viewBox: `0 0 ${L} ${A}`, class: "linhas", role: "img",
    "aria-label": `Tendência por cargo: ${series.map((s) => s.nome).join(", ")}. Os números estão na tabela abaixo.`,
  });
  for (const v of [0, maximo / 2, maximo]) {
    desenho.append(
      svg("line", { x1: ESQ, x2: L - DIR, y1: y(v), y2: y(v), class: "grade" }),
      svg("text", { x: ESQ - 5, y: y(v) + 3, "text-anchor": "end" }, numero(v)),
    );
  }
  const passo = Math.ceil(rotulos.length / 6);
  rotulos.forEach((r, i) => {
    if ((rotulos.length - 1 - i) % passo) return;
    desenho.append(svg("text", {
      x: x(i), y: A - 6, "text-anchor": i === rotulos.length - 1 ? "end" : "middle",
    }, r));
  });
  const cursor = svg("line", { y1: TOPO, y2: A - BASE, class: "cursor", visibility: "hidden" });
  desenho.append(cursor);
  series.forEach((s, i) => {
    const fim = s.valores.length - 1;
    desenho.append(
      svg("polyline", { points: s.valores.map((v, j) => `${x(j)},${y(v)}`).join(" "), class: `serie-${i + 1}` }),
      svg("circle", { cx: x(fim), cy: y(s.valores[fim]), r: 4, class: `serie-${i + 1}` }),
    );
  });

  const leitura = html("p", "Toque no gráfico para ver os números de cada período.", "leitura");
  leitura.setAttribute("aria-live", "polite");
  const ler = (evento) => {
    const area = desenho.getBoundingClientRect();
    const px = ((evento.clientX - area.left) / area.width) * L;
    const i = Math.min(rotulos.length - 1, Math.max(0, Math.round(((px - ESQ) / (L - ESQ - DIR)) * (rotulos.length - 1))));
    cursor.setAttribute("x1", x(i));
    cursor.setAttribute("x2", x(i));
    cursor.setAttribute("visibility", "visible");
    leitura.textContent = `${rotulos[i]}: ${series.map((s) => `${s.nome} ${numero(s.valores[i])}`).join(" · ")}`;
  };
  desenho.addEventListener("pointermove", ler);
  desenho.addEventListener("pointerdown", ler);

  const detalhes = html("details");
  const rolagem = html("div", "", "rolagem");
  const tabela = html("table");
  const cabeca = html("tr");
  cabeca.append(html("th", nomeDoPeriodo), ...series.map((s) => html("th", s.nome)));
  tabela.append(cabeca, ...rotulos.map((r, i) => {
    const tr = html("tr");
    tr.append(html("td", r), ...series.map((s) => html("td", numero((s.contagens ?? s.valores)[i]), "numero")));
    return tr;
  }));
  rolagem.append(tabela);
  detalhes.append(html("summary", "Ver a contagem de vagas em tabela"), rolagem);
  figura.append(legenda, desenho, leitura, detalhes);
  return figura;
}
