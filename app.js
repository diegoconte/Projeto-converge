const ABAS = [
  ["tproj", "O projeto"], ["tgov", "Governança"], ["tmet", "Metodologia"],
  ["tsec", "Por secretaria"], ["tpg", "Plano de Governo × IGMA"],
  ["tig", "IGMA × Secretarias"], ["tppa", "PPA"], ["tcro", "Implantação"],
];
let D = null;
const $ = (s, el=document) => el.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const lista = v => Array.isArray(v) ? v.join(", ") : (v ?? "");
const norm = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const badge = v => v ? `<span class="badge ${esc(norm(v).replace(/[^a-z]+/g," ").trim().split(" ")[0])}">${esc(v)}</span>` : "—";
const opcoes = (itens, campo) => [...new Set(itens.map(x => x[campo]).filter(Boolean))].sort();

const ARQUIVOS = ["projeto", "compromissos", "indicadores", "ppa", "secretarias"];

async function carregarJson() {
  const dados = await Promise.all(ARQUIVOS.map(async nome => {
    const r = await fetch(`data/${nome}.json`);
    if (!r.ok) throw new Error(`data/${nome}.json: HTTP ${r.status}`);
    return r.json();
  }));
  return Object.fromEntries(ARQUIVOS.map((nome, i) => [nome, dados[i]]));
}

// Só aceita dados (do Firestore ou do cache) completos e coerentes com as
// métricas: 129 compromissos, 99 indicadores, 12 unidades, PPA não vazio.
function dadosCoerentes(dados) {
  const m = dados?.projeto?.metricas ?? {};
  return Array.isArray(dados?.compromissos) && Array.isArray(dados?.indicadores) &&
    Array.isArray(dados?.ppa) && Array.isArray(dados?.secretarias) &&
    dados.compromissos.length === m.compromissos_plano_governo &&
    dados.indicadores.length === m.indicadores_igma &&
    dados.secretarias.length === m.unidades && dados.ppa.length > 0;
}

// Cache local: 1 leitura do Firebase por dia, por navegador. Se já houver
// cache do dia (data local de quem abre), usa o cache e não lê o Firestore
// de novo — economiza leituras. Sem cache do dia, lê o Firestore e salva.
// `?atualizar=1` na URL força reler o Firestore no mesmo dia (ex.: logo
// depois de Diego/Raquel alterarem um dado).
const CACHE_CHAVE = "converge-cache-v1";
const diaLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function lerCacheDoDia() {
  try {
    if (new URLSearchParams(location.search).has("atualizar")) return null;
    const cache = JSON.parse(localStorage.getItem(CACHE_CHAVE) ?? "null");
    if (cache?.dia === diaLocal() && dadosCoerentes(cache.dados)) return cache.dados;
    if (cache) localStorage.removeItem(CACHE_CHAVE); // cache de outro dia ou inválido
  } catch (e) {
    console.info("Cache local indisponível:", e.message);
  }
  return null;
}

function salvarCache(dados) {
  try {
    localStorage.setItem(CACHE_CHAVE,
      JSON.stringify({ dia: diaLocal(), salvoEm: new Date().toISOString(), dados }));
  } catch (e) {
    console.info("Não consegui salvar o cache local:", e.message);
  }
}

// Leitura do Firestore (somente leitura; escrita exige Auth + admin, ver
// firestore.rules). Qualquer erro/vazio/divergência volta para os JSON locais.
async function carregarFirestore() {
  const config = window.CONVERGE_FIREBASE_CONFIG;
  if (!config?.projectId) throw new Error("sem configuração do Firebase");
  const [{ initializeApp }, { getFirestore, collection, getDocs, doc, getDoc }] =
    await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"),
    ]);
  const db = getFirestore(initializeApp(config));
  const lerColecao = async nome => {
    const snap = await getDocs(collection(db, nome));
    return snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) ||
        String(a.codigo ?? a.id).localeCompare(String(b.codigo ?? b.id), "pt-BR", { numeric: true }));
  };
  const [projetoSnap, compromissos, indicadores, ppa, secretarias] = await Promise.all([
    getDoc(doc(db, "config", "projeto")),
    lerColecao("compromissos"), lerColecao("indicadores"),
    lerColecao("ppa"), lerColecao("secretarias"),
  ]);
  if (!projetoSnap.exists()) throw new Error("config/projeto ausente no Firestore");
  const dados = { projeto: projetoSnap.data(), compromissos, indicadores, ppa, secretarias };
  if (!dadosCoerentes(dados)) throw new Error("Firestore incompleto ou divergente das métricas");
  return dados;
}

async function carregar() {
  let fonte = "JSON locais (data/)";
  D = lerCacheDoDia();
  if (D) {
    const [ano, mes, dia] = diaLocal().split("-");
    fonte = `cache local da leitura do Firestore de hoje (${dia}/${mes}/${ano}) — sem nova leitura no Firebase`;
  } else {
    try {
      D = await Promise.race([
        carregarFirestore(),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout Firestore")), 4000)),
      ]);
      salvarCache(D); // próximas aberturas hoje usam o cache, sem reler o Firebase
      fonte = "Firestore (projeto-converge), salvo no cache de hoje";
    } catch (e) {
      console.info("Firestore indisponível, usando JSON locais:", e.message);
      D = await carregarJson(); // JSON não entra no cache: amanhã tenta o Firestore de novo
    }
  }
  $("#fonte-dados").textContent = `Fonte dos dados: ${fonte}.`;
  $("#titulo").textContent = D.projeto.titulo;
  $("#subtitulo").textContent = `${D.projeto.orgao} · ${D.projeto.periodo}`;
  $("#abas").innerHTML = ABAS.map(([id, nome]) => `<a href="#${id}" data-aba="${id}">${nome}</a>`).join("");
  render();
}
function abaAtual() {
  const id = location.hash.replace("#", "");
  return ABAS.some(([a]) => a === id) ? id : "tproj";
}
function render() {
  if (!D) return;
  const aba = abaAtual();
  document.querySelectorAll("#abas a").forEach(a => a.classList.toggle("ativa", a.dataset.aba === aba));
  ({tproj: vProjeto, tgov: vGovernanca, tmet: vMetodologia, tsec: vSecretaria,
    tpg: vPlano, tig: vIgma, tppa: vPpa, tcro: vImplantacao}[aba])();
  window.scrollTo({top: 0});
}
addEventListener("hashchange", render);

function vazio(nome, esperado) {
  return `<p class="aviso"><strong>Dados ainda não importados:</strong> ${nome} está vazio em <code>data/</code>. Esperado: ${esperado}. Veja <code>README.md</code> — importe a exportação do artifact ou alimente o JSON junto com a colega; a tela passa a mostrar sem mexer no código.</p>`;
}
function vProjeto() {
  const m = D.projeto.metricas;
  $("#app").innerHTML = `
    <div class="cards">
      <div class="card"><b>${m.compromissos_plano_governo}</b><span>compromissos do Plano de Governo (${m.areas_plano_governo} áreas)</span></div>
      <div class="card"><b>${m.indicadores_igma}</b><span>indicadores IGMA (${m.pilares_igma} pilares)</span></div>
      <div class="card"><b>${m.unidades}</b><span>unidades (11 secretarias + Gabinete)</span></div>
      <div class="card"><b>${m.percentual_compromissos_ligados}%</b><span>compromissos ligados ao IGMA (${m.compromissos_ligados_igma}/${m.compromissos_plano_governo})</span></div>
    </div>
    <section class="bloco"><h2>Matriz de convergência</h2>
      <p>Liga Plano de Governo 2025–2028, IGMA e PPA 2026–2029 para cada compromisso ter responsável, cobertura orçamentária e indicador, sob o guarda-chuva do CGGI.</p>
      <div class="barra"><i style="width:${m.percentual_compromissos_ligados}%"></i></div>
      <h3>Achados centrais</h3><ul>${D.projeto.achados.map(a => `<li>${esc(a)}</li>`).join("")}</ul>
      <h3>Produtos</h3><ul>${D.projeto.produtos.map(a => `<li>${esc(a)}</li>`).join("")}</ul>
      ${D.indicadores.length ? "" : vazio("indicadores.json", "99 indicadores do IGMA (extração separada ainda pendente); compromissos, secretarias e cartões PPA por função já importados")}
    </section>`;
}
function vGovernanca() {
  const g = D.projeto.governanca;
  $("#app").innerHTML = `<section class="bloco"><h2>Governança</h2>
    <p><strong>${esc(g.comite)}</strong></p><p>${esc(g.ciclo)}.</p>
    <p class="aviso">${esc(g.observacao)}</p>
    <p>Alimentar em <code>data/projeto.json</code> → <code>governanca</code>: rede nas secretarias, papéis/responsabilidades e riscos.</p></section>`;
}
function vMetodologia() {
  const m = D.projeto.metodologia;
  $("#app").innerHTML = `<section class="bloco"><h2>Metodologia</h2>
    <p><strong>Codificação:</strong> ${m.codificacao.map(esc).join(", ")}</p>
    <p><strong>Vínculo:</strong> ${m.vinculos.map(badge).join(" ")}</p>
    <p><strong>Governabilidade:</strong> ${m.governabilidade.map(badge).join(" ")}</p>
    <p>Fluxograma de ${m.etapas} etapas e limitações declaradas: completar em <code>data/projeto.json</code> → <code>metodologia</code>.</p></section>`;
}
function nomeCurto(nome) {
  if (nome === "Secretaria-Geral de Governo") return "Secretaria-Geral";
  return nome.replace(/^Secretaria de /, "");
}
function pertenceUnidade(unidade, s) {
  const curto = nomeCurto(s.nome);
  return unidade === curto || unidade.startsWith(curto + " ·") ||
    (s.id === "gabinete-do-prefeito" && unidade.startsWith("Gabinete"));
}
function vSecretaria() {
  $("#app").innerHTML = `<section class="bloco"><h2>Por secretaria</h2>
    <div class="filtros"><select id="sel-sec">${D.secretarias.map(s => `<option value="${esc(s.id)}">${esc(s.nome)}</option>`).join("")}</select></div>
    <div id="sec-detalhe"></div></section>`;
  const mostrar = () => {
    const s = D.secretarias.find(x => x.id === $("#sel-sec").value);
    const comps = D.compromissos.filter(c => c.secretaria_id === s.id);
    const corres = D.compromissos.filter(c => (c.corresponsaveis || []).some(u => pertenceUnidade(u, s)));
    const inds = D.indicadores.filter(i => i.secretaria_id === s.id || (i.secretaria && pertenceUnidade(i.secretaria, s)));
    const cartoes = D.ppa.filter(p => (p.unidades || []).some(u => pertenceUnidade(u, s)));
    $("#sec-detalhe").innerHTML = `
      <div class="cards">
        <div class="card"><b>${comps.length}</b><span>compromissos liderados</span></div>
        <div class="card"><b>${corres.length}</b><span>compromissos como corresponsável</span></div>
        <div class="card"><b>${inds.length}</b><span>indicadores sob responsabilidade${D.indicadores.length ? "" : " (extração pendente)"}</span></div>
        <div class="card"><b>${cartoes.length}</b><span>cartões PPA por função citando a unidade</span></div>
      </div>
      ${s.observacoes ? `<p>${esc(s.observacoes)}</p>` : ""}
      <h3>Compromissos liderados</h3>
      ${comps.length ? tabela(["Código", "Compromisso", "Líder", "Corresponsáveis", "Função PPA", "Indicadores", "Vínculo"],
        comps.map(c => [esc(c.codigo), esc(c.titulo), esc(c.secretaria), esc(lista(c.corresponsaveis)) || "—",
          esc(lista(c.funcao_ppa)), esc(lista(c.indicadores)), badge(c.vinculo)]))
        : "<p>Nenhum compromisso liderado nesta unidade.</p>"}
      <h3>Cartões PPA por função</h3>
      ${cartoes.length ? tabela(["Função", "Unidades citadas", "Compromissos", "Indicadores IGMA", "Programa e ação do PPA"],
        cartoes.map(p => [esc(`${p.funcao_codigo} ${p.funcao}`), esc(lista(p.unidades)), p.compromissos, p.indicadores_do_igma, esc(p.programa_e_acao_do_ppa)]))
        : "<p>Nenhum cartão PPA cita esta unidade.</p>"}`;
  };
  $("#sel-sec").addEventListener("change", mostrar); mostrar();
}
function tabela(cabecalhos, linhas) {
  if (!linhas.length) return `<p>Nenhum resultado.</p>`;
  return `<div class="tabela-wrap"><table><thead><tr>${cabecalhos.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
  <tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${c ?? "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function filtrosHTML(defs) {
  return `<div class="filtros"><input id="f-busca" type="search" placeholder="Buscar…">
    ${defs.map(([id, rotulo, valores]) => `<select id="f-${id}"><option value="">${rotulo}: todos</option>${valores.map(v => `<option>${esc(v)}</option>`).join("")}</select>`).join("")}
    <button id="f-limpar" type="button">Limpar</button><span id="f-contador"></span></div><div id="resultado"></div>`;
}
function ligarFiltros(itens, camposFiltro, desenhar) {
  const aplicar = () => {
    const busca = norm($("#f-busca").value);
    const filtrados = itens.filter(item =>
      (!busca || norm(JSON.stringify(item)).includes(busca)) &&
      camposFiltro.every(campo => !$(`#f-${campo}`).value || String(item[campo] ?? "") === $(`#f-${campo}`).value));
    $("#f-contador").textContent = `${filtrados.length} de ${itens.length}`;
    $("#resultado").innerHTML = desenhar(filtrados);
  };
  $("#f-busca").addEventListener("input", aplicar);
  camposFiltro.forEach(c => $(`#f-${c}`).addEventListener("change", aplicar));
  $("#f-limpar").addEventListener("click", () => {
    $("#f-busca").value = ""; camposFiltro.forEach(c => $(`#f-${c}`).value = ""); aplicar();
  });
  aplicar();
}
function vPlano() {
  const itens = D.compromissos;
  $("#app").innerHTML = `<section class="bloco"><h2>Plano de Governo × IGMA</h2>
    ${itens.length ? "" : vazio("compromissos.json", "129 compromissos")}
    ${filtrosHTML([["area", "Área", opcoes(itens, "area")], ["vinculo", "Vínculo", opcoes(itens, "vinculo")], ["secretaria", "Secretaria líder", opcoes(itens, "secretaria")], ["funcao_ppa", "Função PPA", [...new Set(itens.flatMap(c => c.funcao_ppa || []))].sort()]])}</section>`;
  ligarFiltros(itens, ["area", "vinculo", "secretaria", "funcao_ppa"], linhas => tabela(
    ["Código", "Compromisso", "Área", "Secretaria líder", "Corresponsáveis", "Função PPA", "Indicadores vinculados", "Vínculo"],
    linhas.map(c => [esc(c.codigo), esc(c.titulo || c.compromisso), esc(c.area), esc(c.secretaria),
      esc(lista(c.corresponsaveis)) || "—", esc(lista(c.funcao_ppa)), esc(lista(c.indicadores)), badge(c.vinculo)])));
}
function vIgma() {
  const itens = D.indicadores;
  $("#app").innerHTML = `<section class="bloco"><h2>IGMA × Secretarias</h2>
    ${itens.length ? "" : vazio("indicadores.json", "99 indicadores")}
    <div class="filtros"><label><input id="f-sem" type="checkbox"> só sem compromisso</label></div>
    ${filtrosHTML([["pilar", "Pilar", opcoes(itens, "pilar")], ["governabilidade", "Governabilidade", opcoes(itens, "governabilidade")], ["secretaria", "Secretaria", opcoes(itens, "secretaria")]])}</section>`;
  const desenhar = linhas => tabela(
    ["Código", "Indicador", "Pilar", "Governabilidade", "Secretaria responsável", "Compromissos que citam", "Leitura gerencial"],
    linhas.filter(i => !$("#f-sem").checked || !(i.compromissos || []).length)
      .map(i => [esc(i.codigo), esc(i.nome || i.indicador), esc(i.pilar), badge(i.governabilidade),
        esc(i.secretaria), esc(lista(i.compromissos)), esc(i.leitura || i.leitura_gerencial)]));
  ligarFiltros(itens, ["pilar", "governabilidade", "secretaria"], desenhar);
  $("#f-sem").addEventListener("change", () => $("#f-busca").dispatchEvent(new Event("input")));
}
function vPpa() {
  const itens = D.ppa;
  $("#app").innerHTML = `<section class="bloco"><h2>PPA 2026–2029 — cartões por função</h2>
    <p class="aviso">Formato real extraído do artifact: 23 cartões por função do PPA, sem programa, ação ou valores exibidos — todos com programa e ação <strong>a vincular</strong>. Nenhum valor foi inventado.</p>
    ${itens.length ? "" : vazio("ppa.json", "23 cartões por função do PPA")}
    ${filtrosHTML([["funcao", "Função", opcoes(itens, "funcao")], ["programa_e_acao_do_ppa", "Programa e ação", opcoes(itens, "programa_e_acao_do_ppa")]])}</section>`;
  ligarFiltros(itens, ["funcao", "programa_e_acao_do_ppa"], linhas => tabela(
    ["Código", "Função", "Unidades", "Compromissos", "Indicadores do IGMA", "Programa e ação do PPA"],
    linhas.map(p => [esc(p.funcao_codigo), esc(p.funcao), esc(lista(p.unidades)), p.compromissos,
      p.indicadores_do_igma, esc(p.programa_e_acao_do_ppa)])));
}
function vImplantacao() {
  const i = D.projeto.implantacao;
  $("#app").innerHTML = `<section class="bloco"><h2>Implantação ${esc(i.periodo)}</h2>
    <p class="aviso">${esc(i.observacao)}</p>
    <p>Alimentar em <code>data/projeto.json</code> → <code>implantacao</code>: fases, marcos, entregáveis, responsáveis e próximos passos.</p></section>`;
}
carregar().catch(e => {
  $("#app").innerHTML = `<p class="aviso"><strong>Não consegui carregar os dados</strong> (${esc(e.message)}). Rode um servidor local na pasta do projeto — ver README — em vez de abrir o arquivo direto.</p>`;
});
