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

// Chips das unidades — ESPECIFICACAO-VISUAL-v2, seção 2 (SECJL com texto escuro)
const COR_UNIDADE = {
  "Gabinete": ["#262262", "#fff"], "Secretaria-Geral": ["#3d3aa0", "#fff"], "Planejamento": ["#0d4527", "#fff"],
  "Fazenda": ["#37474f", "#fff"], "Administração": ["#546e7a", "#fff"], "Desenvolvimento Social e Habitação": ["#00695c", "#fff"],
  "Desenvolvimento Rural": ["#4e6b1a", "#fff"], "Desenvolvimento Econômico": ["#0d5876", "#fff"], "Saúde": ["#1f6b3a", "#fff"],
  "Educação": ["#8a6500", "#fff"], "Esporte, Cultura, Juventude e Lazer": ["#c9a227", "#1d1b3a"],
  "Infraestrutura, Logística e Trânsito": ["#1f3fbf", "#fff"],
};
function corUnidade(nome) {
  const n = String(nome ?? "").replace(/^Secretaria de /, "").replace(/^Secretaria-Geral de Governo$/, "Secretaria-Geral");
  if (n.startsWith("Gabinete")) return COR_UNIDADE.Gabinete;
  return COR_UNIDADE[n] || ["#546e7a", "#fff"];
}
const chip = nome => { if (!nome) return "—"; const [c, t] = corUnidade(nome);
  return `<span class="chip-unidade" style="background:${c};color:${t}">${esc(nome)}</span>`; };
const chips = v => (Array.isArray(v) ? v : (v ? [v] : [])).map(chip).join(" ") || "—";
const AVISO_PRELIMINAR = `<p class="aviso-preliminar">Classificação preliminar (secretaria líder, corresponsáveis, vínculo e governabilidade), proposta pelo CGGI e validada com cada secretaria nas oficinas.</p>`;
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
function cabeca(eyebrow, titulo, intro = "") {
  return `<div class="secao-cabeca"><span class="eyebrow">${eyebrow}</span><h2>${titulo}</h2>${intro ? `<p>${intro}</p>` : ""}</div>`;
}
function heroInterno(classe, selo, titulo, texto) {
  return `<section class="hero-interno ${classe}"><div class="hero-interno-inner">
    <span class="hero-selo">${selo}</span><h1>${titulo}</h1><p>${texto}</p>
    </div></section>`;
}
function vProjeto() {
  const m = D.projeto.metricas;
  $("#app").innerHTML = `
    <section class="hero">
      <div class="hero-inner">
        <span class="hero-selo">Prefeitura de Horizontina · Comitê Gestor de Governança e Inovação (CGGI)</span>
        <h1>Projeto<br>Converge</h1>
        <p class="hero-chamada">Um guarda-chuva para o planejamento de Horizontina.</p>
        <p class="hero-texto">O Plano de Governo diz o que foi prometido. O PPA diz com que
          programas e recursos. O IGMA diz como o país mede o resultado. O Projeto Converge
          liga os três numa única matriz, por secretaria, para que cada compromisso tenha
          dono, orçamento e indicador.</p>
        <div class="hero-acoes">
          <a class="btn btn-amarelo" href="#tpg">Explorar a matriz</a>
          <a class="btn btn-contorno" href="lancamento.html">Lançar nova meta (administradores)</a>
        </div>
      </div>
    </section>

    <div class="faixa-numeros"><div class="faixa-numeros-inner">
      <div class="numero-item"><div class="regua"></div>
        <p class="rotulo">Plano de Governo</p><b>${m.compromissos_plano_governo}</b>
        <span>compromissos em ${m.areas_plano_governo} áreas, 2025–2028</span></div>
      <div class="numero-item verde"><div class="regua"></div>
        <p class="rotulo">IGMA</p><b>${m.indicadores_igma}</b>
        <span>indicadores em ${m.pilares_igma} pilares do Prêmio Band Cidades Excelentes</span></div>
      <div class="numero-item ambar"><div class="regua"></div>
        <p class="rotulo">Estrutura</p><b>${m.unidades}</b>
        <span>unidades — 11 secretarias e o Gabinete do Prefeito</span></div>
      <div class="numero-item roxo"><div class="regua"></div>
        <p class="rotulo">Convergência</p><b>${m.percentual_compromissos_ligados}<small>%</small></b>
        <span>dos compromissos ligados ao IGMA (${m.compromissos_ligados_igma} de ${m.compromissos_plano_governo})</span></div>
    </div></div>

    <section class="bloco">
      ${cabeca("O projeto", "Matriz de convergência", "Liga Plano de Governo 2025–2028, IGMA e PPA 2026–2029 para cada compromisso ter responsável, cobertura orçamentária e indicador — tudo sob o guarda-chuva do CGGI.")}
      <div class="guarda-chuva" role="img" aria-label="Diagrama: guarda-chuva do CGGI sobre Plano de Governo, PPA e IGMA">
        <div class="guarda-desenho">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -24 520 494" role="img" aria-label="Guarda-chuva com três partes: Plano de Governo, PPA e IGMA, sustentado pelo CGGI, cobrindo as 12 unidades da Prefeitura">
<path d="M260,210 L35.0,210.0 A225,225 0 0 1 147.5,15.1 Z" fill="#262262" stroke="#f5f5fa" stroke-width="4"></path><path d="M260,210 L147.5,15.1 A225,225 0 0 1 372.5,15.1 Z" fill="#1f6b3a" stroke="#f5f5fa" stroke-width="4"></path><path d="M260,210 L372.5,15.1 A225,225 0 0 1 485.0,210.0 Z" fill="#c9a227" stroke="#f5f5fa" stroke-width="4"></path>
<text x="139" y="106" text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="30" fill="#fafaff">Plano de</text><text x="139" y="134" text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="30" fill="#fafaff">Governo</text><text x="139" y="158" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-size="14" fill="#f0eff8">o que prometemos</text><text x="260" y="65" text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="30" fill="#fafaff">PPA</text><text x="260" y="89" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-size="14" fill="#f0eff8">com que recursos</text><text x="381" y="134" text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="30" fill="#1d1b3a">IGMA</text><text x="381" y="158" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-size="14" fill="#1d1b3a">como medimos</text>
<path d="M260,210 L260,400 q0,34 -32,34 q-22,0 -22,-22" fill="none" stroke="#262262" stroke-width="10" stroke-linecap="round"></path>
<rect x="198" y="268" width="124" height="40" rx="20" fill="#262262"></rect><text x="260" y="295" text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="26" fill="#c9a227">CGGI</text>
<text x="100" y="262" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-size="15" font-weight="700" fill="#262262">11 secretarias</text>
<text x="420" y="262" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-size="15" font-weight="700" fill="#262262">Gabinete do Prefeito</text>
<text x="100" y="282" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-size="13" fill="#4f4d68">execução</text>
<text x="420" y="282" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-size="13" fill="#4f4d68">coordenação e controle</text>
</svg>
          <p class="guarda-legenda">Comitê Gestor de Governança e Inovação — o guarda-chuva sobre os três instrumentos</p>
        </div>
        <div class="instrumentos">
          <div class="instrumento">
            <h4>Plano de Governo</h4><div class="numero">${m.compromissos_plano_governo} <small>compromissos</small></div>
            <p>2025–2028, em ${m.areas_plano_governo} áreas, cada um com secretaria líder e corresponsáveis.</p></div>
          <div class="instrumento">
            <h4>PPA 2026–2029</h4><div class="numero">${D.ppa.length} <small>cartões por função</small></div>
            <p>Lei nº 4.338/2025 — a cobertura orçamentária de cada compromisso.</p></div>
          <div class="instrumento">
            <h4>IGMA</h4><div class="numero">${m.indicadores_igma} <small>indicadores</small></div>
            <p>Em ${m.pilares_igma} pilares — como o resultado é medido e comparado.</p></div>
        </div>
        <p class="guarda-nota">Um só guarda-chuva de governança: compromisso sem indicador, indicador sem dono e meta sem orçamento aparecem na matriz — e ganham responsável, prazo e evidência.</p>
      </div>
      <blockquote class="frase-guia"><p>Nenhuma secretaria trabalha sozinha. O objetivo comum é o desenvolvimento de Horizontina.</p></blockquote>

      <h3>O que é o Converge</h3>
      <p class="texto-largo">${esc(D.projeto.conteudo.o_que_e)}</p>
      <div class="grade-cartoes">${D.projeto.conteudo.objetivos.map(o => `
        <div class="cartao-texto"><h4>${esc(o.titulo)}</h4><p>${esc(o.texto)}</p></div>`).join("")}
      </div>

      <h3>Missão, visão e valores</h3>
      <div class="grade-cartoes">
        <div class="cartao-texto"><h4>Missão</h4><p>Garantir uma gestão pública com equidade, qualidade e eficácia, investindo no desenvolvimento e na sustentabilidade, por meio de uma governança inovadora.</p></div>
        <div class="cartao-texto"><h4>Visão</h4><p>Estar entre os melhores municípios do Brasil para viver e empreender.</p></div>
        <div class="cartao-texto"><h4>Valores</h4><p>Equidade, Eficiência, Transparência, Inovação, Compromisso.</p></div>
      </div>
      <p class="texto-largo">As Secretarias Municipais de Governo estão alinhadas à nova forma de gestão pública, com foco na governança e na excelência dos serviços públicos. <strong>Horizontina, meu lugar para viver e empreender.</strong></p>
      <h3>A matriz em números</h3>
      <div class="metricas">
        <div class="metrica"><span class="valor">${m.percentual_compromissos_ligados}%</span>
          <span class="descricao">dos compromissos ligados a indicador do IGMA</span>
          <div class="barra"><i style="width:${m.percentual_compromissos_ligados}%"></i></div>
          <p class="detalhe">${m.compromissos_ligados_igma} de ${m.compromissos_plano_governo} compromissos</p></div>
        <div class="metrica"><span class="valor">${m.percentual_indicadores_citados}%</span>
          <span class="descricao">dos indicadores citados por algum compromisso</span>
          <div class="barra verde"><i style="width:${m.percentual_indicadores_citados}%"></i></div>
          <p class="detalhe">${m.indicadores_citados} de ${m.indicadores_igma} indicadores</p></div>
        <div class="metrica"><span class="valor">${m.indicadores_governabilidade_alta}</span>
          <span class="descricao">indicadores de governabilidade alta</span>
          <div class="barra ambar"><i style="width:${Math.round(m.indicadores_governabilidade_alta / m.indicadores_igma * 100)}%"></i></div>
          <p class="detalhe">onde a ação municipal mais move o ponteiro</p></div>
      </div>

      <h3>Achados centrais</h3>
      <div class="achados">${D.projeto.achados.map((a, i) => `
        <div class="achado"><span class="num">${String(i + 1).padStart(2, "0")}</span><p>${esc(a)}</p></div>`).join("")}
      </div>

      <h3>Produtos</h3>
      <div class="produtos">${D.projeto.conteudo.produtos.map((a, i) => `
        <div class="produto"><span class="num">ENTREGÁVEL ${String(i + 1).padStart(2, "0")}</span><h4>${esc(a.titulo)}</h4><p>${esc(a.texto)}</p></div>`).join("")}
      </div>

      <h3>O Plano de Governo, área a área</h3>
      <p class="texto-largo">${esc(D.projeto.plano_governo.apresentacao[0])}</p>
      <div class="grade-cartoes">${[...new Set(D.compromissos.map(c => c.area))].map(area => {
        const comps = D.compromissos.filter(c => c.area === area);
        const ligados = comps.filter(c => c.vinculo === "direto").length;
        const intro = D.projeto.plano_governo.areas.find(a => a.area === area);
        return `<div class="cartao-texto area-card"><h4>${esc(area)}</h4>
          <div class="contagem">${comps.length} <small>compromissos · ${ligados} com indicador direto</small></div>
          ${intro ? `<p>${esc(intro.introducao)}</p>` : ""}</div>`;
      }).join("")}
      </div>
      ${D.indicadores.length ? "" : vazio("indicadores.json", "99 indicadores do IGMA (extração separada ainda pendente); compromissos, secretarias e cartões PPA por função já importados")}
    </section>`;
}
function vGovernanca() {
  const c = D.projeto.conteudo;
  $("#app").innerHTML = heroInterno("gov", "Estrutura de coordenação", "Governança", "O Converge não cria uma estrutura nova: usa o CGGI como instância de coordenação e distribui a responsabilidade pelas secretarias existentes, com um ponto focal em cada uma.") + `<section class="bloco">
    <div class="secao-cabeca"><span class="eyebrow">Governança</span><h2>Quem faz o quê</h2></div>
    <div class="grade-cartoes">${c.governanca_unidades.map(u => `
      <div class="cartao-texto unidade" style="border-top-color:${esc(u.cor)}">
        <span class="complemento">${esc(u.complemento)}</span>
        <h4>${esc(u.nome)}</h4><p>${esc(u.texto)}</p></div>`).join("")}
    </div>
    <h3>Responsabilidades</h3>
    ${tabela(["Papel", "Responsabilidade", "Frequência"],
      c.responsabilidades.map(r => [esc(r[0]), esc(r[1]), esc(r[2])]))}
    </section>`;
}
function vMetodologia() {
  const c = D.projeto.conteudo;
  const totalAneis = nivel => D.indicadores.filter(i => i.governabilidade === nivel).length;
  $("#app").innerHTML = heroInterno("met", "Como as matrizes foram construídas", "Metodologia", "Quatro movimentos: inventariar os três instrumentos, cruzar compromisso com indicador, classificar a governabilidade e vincular ao orçamento. O método é simples de propósito — para caber na rotina das secretarias.") + `<section class="bloco">
    <div class="secao-cabeca"><span class="eyebrow">Metodologia</span><h2>Etapas</h2></div>
    <div class="grade-cartoes">${c.metodologia_etapas.map((e, i) => `
      <div class="cartao-texto etapa"><span class="num">${i + 1}</span>
        <h4>${esc(e.titulo)}</h4><p>${esc(e.texto)}</p></div>`).join("")}
    </div>
    <h3>Exemplo de cruzamento</h3>
    <div class="fluxo">${c.metodologia_exemplo.map(e => `
      <div class="cartao-texto"><span class="complemento">${esc(e.rotulo)}</span>
        <h4>${esc(e.titulo)}</h4><p>${esc(e.texto)}</p></div>`).join("")}
    </div>
    <h3>Anéis de governabilidade</h3>
    <div class="grade-cartoes">${c.aneis.map(a => `
      <div class="cartao-texto anel" style="background:${esc(a.cor)}">
        <h4>${esc(a.titulo)} · ${totalAneis(a.titulo)}</h4><p>${esc(a.texto)}</p></div>`).join("")}
    </div>
    <h3>Critérios de classificação</h3>
    ${tabela(["Critério", "Gerenciar", "Articular", "Monitorar"],
      c.criterios.map(r => r.map(esc)))}
    </section>`;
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
  $("#app").innerHTML = heroInterno("sec", "Por secretaria · Quem lidera o quê", "Compromissos, indicadores e PPA de cada unidade", "Escolha a unidade para ver o que ela lidera, onde é corresponsável e quais cartões do PPA a citam.") + `<section class="bloco">${AVISO_PRELIMINAR}` + `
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
        <div class="card"><b>${inds.filter(i => i.governabilidade === "Gerenciar").length}</b><span>indicadores no nível gerenciar</span></div>
      </div>
      ${s.observacoes ? `<p>${esc(s.observacoes)}</p>` : ""}
      <h3>Compromissos liderados</h3>
      ${comps.length ? tabela(["Código", "Compromisso", "Líder", "Corresponsáveis", "Função PPA", "Indicadores", "Vínculo"],
        comps.map(c => [esc(c.codigo), esc(c.titulo), chip(c.secretaria), chips(c.corresponsaveis),
          esc(lista(c.funcao_ppa)), esc(lista(c.indicadores)), badge(c.vinculo)]))
        : "<p>Nenhum compromisso liderado nesta unidade.</p>"}
      <h3>Cartões PPA por função</h3>
      ${cartoes.length ? tabela(["Função", "Unidades citadas", "Compromissos", "Indicadores IGMA", "Programa e ação do PPA"],
        cartoes.map(p => [esc(`${p.funcao_codigo} ${p.funcao}`), chips(p.unidades), p.compromissos, p.indicadores_do_igma, esc(p.programa_e_acao_do_ppa)]))
        : "<p>Nenhum cartão PPA cita esta unidade.</p>"}`;
  };
  const visao = document.createElement("div");
  visao.innerHTML = `<h3>Visão geral</h3>` + tabela(
    ["Unidade", "Compromissos liderados", "Como corresponsável", "Indicadores", "Gerenciar"],
    D.secretarias.map(u => {
      const inds = D.indicadores.filter(i => i.secretaria_id === u.id || (i.secretaria && pertenceUnidade(i.secretaria, u)));
      return [chip(u.nome),
        D.compromissos.filter(c => c.secretaria_id === u.id).length,
        D.compromissos.filter(c => (c.corresponsaveis || []).some(x => pertenceUnidade(x, u))).length,
        inds.length, inds.filter(i => i.governabilidade === "Gerenciar").length];
    }));
  $(".bloco").appendChild(visao);
  const pedida = new URLSearchParams(location.search).get("sec");
  if (pedida && D.secretarias.some(x => x.id === pedida)) $("#sel-sec").value = pedida;
  $("#sel-sec").addEventListener("change", mostrar); mostrar();
}
function tabela(cabecalhos, linhas) {
  if (!linhas.length) return `<p>Nenhum resultado.</p>`;
  return `<div class="tabela-wrap"><table><thead><tr>${cabecalhos.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
  <tbody>${linhas.map(l => `<tr>${l.map((c, i) => `<td data-rotulo="${esc(cabecalhos[i])}">${c ?? "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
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
  $("#app").innerHTML = heroInterno("tpg", "Matriz · 129 compromissos", "Plano de Governo × IGMA", "Cada compromisso, sua secretaria líder, a função do PPA e os indicadores vinculados. Busque ou filtre por área, vínculo e secretaria.") + `<section class="bloco">${AVISO_PRELIMINAR}` + `
    <h3>Cobertura por área</h3>
    <div class="cobertura">${[...new Set(itens.map(c => c.area))].map(area => {
      const comps = itens.filter(c => c.area === area);
      const ligados = comps.filter(c => c.vinculo === "direto").length;
      return `<div class="cobertura-linha"><span class="area-nome">${esc(area)}</span>
        <div class="barra"><i style="width:${comps.length ? Math.round(ligados / comps.length * 100) : 0}%"></i></div>
        <span class="fracao">${ligados}/${comps.length}</span></div>`;
    }).join("")}
    <p class="ajuda">Compromissos com indicador direto do IGMA sobre o total da área. Área zerada é pauta do IGMA+.</p></div>
    ${itens.length ? "" : vazio("compromissos.json", "129 compromissos")}
    ${filtrosHTML([["area", "Área", opcoes(itens, "area")], ["vinculo", "Vínculo", opcoes(itens, "vinculo")], ["secretaria", "Secretaria líder", opcoes(itens, "secretaria")], ["funcao_ppa", "Função PPA", [...new Set(itens.flatMap(c => c.funcao_ppa || []))].sort()]])}</section>`;
  ligarFiltros(itens, ["area", "vinculo", "secretaria", "funcao_ppa"], linhas => tabela(
    ["Código", "Compromisso", "Área", "Secretaria líder", "Corresponsáveis", "Função PPA", "Indicadores vinculados", "Vínculo"],
    linhas.map(c => [esc(c.codigo), esc(c.titulo || c.compromisso), esc(c.area), chip(c.secretaria),
      chips(c.corresponsaveis), esc(lista(c.funcao_ppa)), esc(lista(c.indicadores)), badge(c.vinculo)])));
}
function vIgma() {
  const itens = D.indicadores;
  $("#app").innerHTML = heroInterno("tig", "Matriz · 99 indicadores", "IGMA × Secretarias", "Cada indicador, seu pilar, a governabilidade e a secretaria responsável.") + `<section class="bloco">${AVISO_PRELIMINAR}` + `
    ${itens.length ? "" : vazio("indicadores.json", "99 indicadores")}
    <div class="filtros"><label><input id="f-sem" type="checkbox"> só sem compromisso</label></div>
    ${filtrosHTML([["pilar", "Pilar", opcoes(itens, "pilar")], ["governabilidade", "Governabilidade", opcoes(itens, "governabilidade")], ["secretaria", "Secretaria", opcoes(itens, "secretaria")]])}</section>`;
  const desenhar = linhas => tabela(
    ["Código", "Indicador", "Pilar", "Governabilidade", "Secretaria responsável", "Compromissos que citam", "Leitura gerencial"],
    linhas.filter(i => !$("#f-sem").checked || !(i.compromissos || []).length)
      .map(i => [esc(i.codigo), esc(i.nome || i.indicador), esc(i.pilar), badge(i.governabilidade),
        chip(i.secretaria), esc(lista(i.compromissos)), esc(i.leitura || i.leitura_gerencial)]));
  ligarFiltros(itens, ["pilar", "governabilidade", "secretaria"], desenhar);
  $("#f-sem").addEventListener("change", () => $("#f-busca").dispatchEvent(new Event("input")));
}
function vPpa() {
  const itens = D.ppa;
  $("#app").innerHTML = heroInterno("ppa", "Orçamento · Lei nº 4.338/2025", "PPA 2026–2029", "Os cartões por função do orçamento e a cobertura de compromissos e indicadores em cada uma.") + `<section class="bloco">` + `
    <p class="aviso">Formato real extraído do artifact: 23 cartões por função do PPA, sem programa, ação ou valores exibidos — todos com programa e ação <strong>a vincular</strong>. Nenhum valor foi inventado.</p>
    <div class="grade-cartoes">${itens.map(p => `
      <div class="cartao-texto funcao-card">
        <span class="funcao-rotulo">Função ${esc(p.funcao_codigo)}</span>
        <h4>${esc(p.funcao)}</h4>
        <p class="contagens">${p.compromissos} compromissos · ${p.indicadores_do_igma} indicadores</p>
        <div class="chips">${(p.unidades || []).map(chip).join("")}</div>
        ${D.projeto.conteudo.ppa_observacoes[p.funcao_codigo] ? `<p class="observacao">${esc(D.projeto.conteudo.ppa_observacoes[p.funcao_codigo])}</p>` : ""}
      </div>`).join("")}
    </div>
    ${itens.length ? "" : vazio("ppa.json", "23 cartões por função do PPA")}
    ${filtrosHTML([["funcao", "Função", opcoes(itens, "funcao")], ["programa_e_acao_do_ppa", "Programa e ação", opcoes(itens, "programa_e_acao_do_ppa")]])}</section>`;
  ligarFiltros(itens, ["funcao", "programa_e_acao_do_ppa"], linhas => tabela(
    ["Código", "Função", "Unidades", "Compromissos", "Indicadores do IGMA", "Programa e ação do PPA"],
    linhas.map(p => [esc(p.funcao_codigo), esc(p.funcao), chips(p.unidades), p.compromissos,
      p.indicadores_do_igma, esc(p.programa_e_acao_do_ppa)])));
}
function vImplantacao() {
  const c = D.projeto.conteudo;
  $("#app").innerHTML = heroInterno("cro", "Do papel à rotina", "Implantação", "Sete fases, do ato de instituição à disseminação regional. As fases 1 a 5 cabem no primeiro semestre de 2027 e usam apenas estruturas que já existem.") + `<section class="bloco">
    <div class="secao-cabeca"><span class="eyebrow">Implantação</span><h2>Fases</h2></div>
    <div class="grade-cartoes">${c.implantacao_fases.map((f, i) => `
      <div class="cartao-texto fase"><span class="num">${i + 1}</span>
        <span class="periodo">${esc(f.periodo)}</span>
        <h4>${esc(f.titulo)}</h4><p>${esc(f.texto)}</p></div>`).join("")}
    </div>
    <h3>Horizontina como referência</h3>
    ${c.referencia.map(p => `<p class="texto-largo">${esc(p)}</p>`).join("")}
    <div class="destaque-sucesso"><p class="rotulo">Indicadores de sucesso do projeto</p>
      <p>${esc(c.sucesso)}</p></div>
    <h3>Decisões para iniciar</h3>
    <ol class="decisoes">${c.decisoes.map((d, i) => `
      <li><span class="num">${i + 1}</span><span>${esc(d)}</span></li>`).join("")}
    </ol>
    </section>`;
}
carregar().catch(e => {
  $("#app").innerHTML = `<p class="aviso"><strong>Não consegui carregar os dados</strong> (${esc(e.message)}). Rode um servidor local na pasta do projeto — ver README — em vez de abrir o arquivo direto.</p>`;
});
