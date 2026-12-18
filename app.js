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


// ODS — classificação proposta, em validação pelo CGGI. Chip neutro na paleta do
// projeto; a cor oficial da ONU fica desligada por padrão (ver styles.css, .ods-oficial).
const ODS_NOME = {1:"Erradicação da pobreza",2:"Fome zero e agricultura sustentável",3:"Saúde e bem-estar",4:"Educação de qualidade",5:"Igualdade de gênero",6:"Água potável e saneamento",7:"Energia limpa e acessível",8:"Trabalho decente e crescimento econômico",9:"Indústria, inovação e infraestrutura",10:"Redução das desigualdades",11:"Cidades e comunidades sustentáveis",12:"Consumo e produção responsáveis",13:"Ação contra a mudança global do clima",14:"Vida na água",15:"Vida terrestre",16:"Paz, justiça e instituições eficazes",17:"Parcerias e meios de implementação"};
const odsChips = v => (v || []).length ? (v || []).map(n => `<span class="ods-chip ods-${n}" title="ODS ${n} · ${esc(ODS_NOME[n])}">ODS ${n}</span>`).join("") : "—";

// Botões "i": explicação curta de cada card (o que é, de onde vem o número, como ler).
const INFO = {
  num_pg: "Total de compromissos do Plano de Governo 2025–2028 (Coligação Compromisso com Horizontina), contados item a item no documento original, nas 12 áreas.",
  num_igma: "Indicadores do IGMA, o índice usado no Prêmio Band Cidades Excelentes 2026, agrupados em 6 pilares. É a régua externa que compara Horizontina com outros municípios.",
  num_unid: "Unidades que respondem por compromissos e indicadores: as 11 secretarias e o Gabinete do Prefeito. As unidades vinculadas ao Gabinete (CGGI, Controle Interno, Escola de Gestão, Defesa Civil e Departamento da Mulher) somam no Gabinete.",
  num_conv: "Percentual de compromissos que têm ao menos um indicador do IGMA medindo o resultado. Quanto maior, mais do Plano de Governo é medido pela régua do prêmio; o restante precisa de indicador próprio (IGMA+).",
  inst_pg: "O que foi prometido: os compromissos do Plano de Governo, cada um com secretaria líder e corresponsáveis.",
  inst_ppa: "Com que recursos: as funções de governo do PPA 2026–2029 (Lei nº 4.338/2025). Programa e ação de cada compromisso ainda serão vinculados quando o anexo da lei for incorporado.",
  inst_igma: "Como se mede: os indicadores do IGMA. Cada um tem secretaria líder e nível de governabilidade (gerenciar, articular ou monitorar).",
  objetivo: "Objetivo do Projeto Converge, conforme o caderno metodológico apresentado ao CGGI.",
  mvv: "Planejamento estratégico do município de Horizontina. O Converge organiza o trabalho para cumprir esta missão e esta visão.",
  met_pg: "Compromissos com indicador direto do IGMA divididos pelo total de compromissos. O número de baixo mostra a contagem.",
  met_igma: "Indicadores do IGMA citados por ao menos um compromisso, divididos pelos 99. Indicador sem compromisso é decisão do CGGI: assumir como meta, articular ou só acompanhar.",
  met_alta: "Indicadores em que o município controla os meios (governabilidade alta, anel Gerenciar). É onde a meta municipal faz mais diferença.",
  achado: "Conclusão tirada do cruzamento entre Plano de Governo, IGMA e PPA. Serve de pauta para o CGGI.",
  produto: "Entregável previsto no Projeto Converge.",
  area: "Compromissos do Plano de Governo nesta área e quantos têm indicador direto do IGMA. Área com poucos vínculos indica necessidade de indicador próprio (IGMA+).",
  unidade: "Papel desta instância na governança do Converge.",
  etapa: "Etapa do método usado para montar a matriz. Se repete a cada revisão anual.",
  exemplo: "Exemplo de como um compromisso é cruzado com indicador e função do PPA.",
  anel: "Anel de governabilidade: indica quanto o resultado depende só do município. O número ao lado do título é a quantidade de indicadores neste anel.",
  sec_lid: "Compromissos do Plano de Governo em que esta unidade é a secretaria líder (responde pela entrega).",
  sec_cor: "Compromissos liderados por outra unidade em que esta participa como corresponsável.",
  sec_ind: "Indicadores do IGMA sob responsabilidade desta unidade.",
  sec_ppa: "Funções de governo do PPA em que esta unidade aparece como líder de compromisso ou indicador.",
  sec_ger: "Indicadores desta unidade no anel Gerenciar: o município controla os meios e responde pelo resultado.",
  funcao: "Função de governo do PPA (Portaria MOG nº 42/1999). Mostra quantos compromissos e indicadores caem nela e quais unidades lideram. Programa e ação: a vincular.",
  fase: "Fase do plano de implantação do Converge, com período previsto.",
};
const info = chave => `<button type="button" class="info-btn" data-info="${chave}" aria-label="Explicação deste card" aria-expanded="false">i</button>`;
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  const p = document.querySelector(".info-pop"); if (!p) return;
  const b = p.previousElementSibling; p.remove(); b?.setAttribute("aria-expanded", "false"); b?.focus();
});
document.addEventListener("click", e => {
  const b = e.target.closest(".info-btn");
  document.querySelectorAll(".info-pop").forEach(p => { if (!b || p.previousElementSibling !== b) { p.previousElementSibling?.setAttribute("aria-expanded", "false"); p.remove(); } });
  if (!b) return;
  if (b.nextElementSibling?.classList.contains("info-pop")) { b.nextElementSibling.remove(); b.setAttribute("aria-expanded", "false"); return; }
  b.insertAdjacentHTML("afterend", `<div class="info-pop" role="status" aria-live="polite">${esc(INFO[b.dataset.info] || "")}</div>`);
  b.setAttribute("aria-expanded", "true");
});

const AVISO_PRELIMINAR = `<p class="aviso-preliminar">Classificação preliminar (secretaria líder, corresponsáveis, vínculo e governabilidade), proposta pelo CGGI e validada com cada secretaria nas oficinas.</p>`;
const opcoes = (itens, campo) => [...new Set(itens.map(x => x[campo]).filter(Boolean))].sort();


// Só aceita dados (do Firestore ou do cache) completos e coerentes com as
// métricas: 129 compromissos, 99 indicadores, 12 unidades, PPA não vazio.
// Garante a forma de config/projeto: campo ausente vira lista/objeto vazio, para
// nenhuma aba quebrar por documento parcial (o aviso aparece só na seção afetada).
function normalizarProjeto(p) {
  if (!p) return p;
  if (!p.conteudo && typeof p.conteudo_json === "string") { try { p.conteudo = JSON.parse(p.conteudo_json); } catch (e) { console.warn("conteudo_json inválido:", e.message); } }
  const c = p.conteudo = p.conteudo || {};
  for (const k of ["objetivos", "produtos", "governanca_unidades", "responsabilidades", "metodologia_etapas", "metodologia_exemplo", "aneis", "criterios", "implantacao_fases", "referencia", "decisoes"])
    if (!Array.isArray(c[k])) c[k] = [];
  if (!c.ppa_observacoes || typeof c.ppa_observacoes !== "object") c.ppa_observacoes = {};
  if (typeof c.sucesso !== "string") c.sucesso = "";
  if (!Array.isArray(p.achados)) p.achados = [];
  p.plano_governo = p.plano_governo || {};
  if (!Array.isArray(p.plano_governo.apresentacao)) p.plano_governo.apresentacao = [];
  if (!Array.isArray(p.plano_governo.areas)) p.plano_governo.areas = [];
  p.metricas = p.metricas || {};
  return p;
}
function dadosCoerentes(dados) {
  const m = dados?.projeto?.metricas ?? {};
  return Array.isArray(dados?.compromissos) && Array.isArray(dados?.indicadores) &&
    Array.isArray(dados?.ppa) && Array.isArray(dados?.secretarias) &&
    dados.compromissos.length === m.compromissos_plano_governo &&
    dados.indicadores.length === m.indicadores_igma &&
    dados.secretarias.length === m.unidades && dados.ppa.length > 0 &&
    typeof dados?.projeto?.conteudo?.o_que_e === "string";
}

// Cache local: 1 leitura do Firebase por dia, por navegador. Se já houver
// cache do dia (data local de quem abre), usa o cache e não lê o Firestore
// de novo — economiza leituras. Sem cache do dia, lê o Firestore e salva.
// `?atualizar=1` na URL força reler o Firestore no mesmo dia (ex.: logo
// depois de Diego/Raquel alterarem um dado).
const CACHE_CHAVE = "converge-cache-v4"; // v4: cache curto de 1h (decisão Diego 18/12/2026)
const CACHE_MS = 60 * 60 * 1000;
const diaLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Lê o cache válido mais recente. `soHoje` = só o de hoje (uso normal); sem isso,
// serve de reserva quando o Firebase não responde (mostra a data da cópia).
function lerCache(soHoje = true) {
  try {
    if (soHoje && new URLSearchParams(location.search).has("atualizar")) return null;
    const cache = JSON.parse(localStorage.getItem(CACHE_CHAVE) ?? "null");
    if (cache?.dados) normalizarProjeto(cache.dados.projeto);
    if (cache && !dadosCoerentes(cache.dados)) { localStorage.removeItem(CACHE_CHAVE); return null; } // inválido
    if (!cache) return null;
    return (!soHoje || (cache.salvoEm && Date.now() - Date.parse(cache.salvoEm) < CACHE_MS)) ? cache : null;
  } catch (e) {
    console.info("Cache local indisponível:", e.message);
    return null;
  }
}
const lerCacheDoDia = () => lerCache(true)?.dados ?? null;
try { ["converge-cache-v1", "converge-cache-v2", "converge-cache-v3"].forEach(k => localStorage.removeItem(k)); } catch (e) {} // versões antigas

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
  // Retrato público (1 leitura em vez de ~270): gerado pelo admin.html. Se faltar ou não
  // bater, cai para a leitura das coleções.
  try {
    const r = await getDoc(doc(db, "config", "publico"));
    if (r.exists() && typeof r.data().json === "string") {
      const pub = JSON.parse(r.data().json);
      pub.projeto = normalizarProjeto(pub.projeto);
      if (dadosCoerentes(pub)) { pub._retrato = r.data().gerado_em || null; return pub; }
      console.warn("Retrato público incoerente; lendo as coleções.");
    }
  } catch (e) { console.info("Sem retrato público:", e.message); }
  const [projetoSnap, compromissos, indicadores, ppa, todasUnidades] = await Promise.all([
    getDoc(doc(db, "config", "projeto")),
    lerColecao("compromissos"), lerColecao("indicadores"),
    lerColecao("ppa"), lerColecao("secretarias"),
  ]);
  if (!projetoSnap.exists()) throw new Error("config/projeto ausente no Firestore");
  // Secretarias unificadas (17 = 12 unidades + 5 vinculadas ao Gabinete). A página
  // principal trabalha com as 12 unidades e mantém o id em slug (campo `slug`).
  const secretarias = todasUnidades.filter(u => u.tipo === "unidade" && u.slug)
    .map(u => ({ ...u, id: u.slug }));
  const projetoDoc = normalizarProjeto(projetoSnap.data());
  const dados = { projeto: projetoDoc, compromissos, indicadores, ppa, secretarias };
  if (!dadosCoerentes(dados)) throw new Error("Firestore incompleto ou divergente das métricas");
  return dados;
}

async function carregar() {
  let fonte = "";
  const cacheDia = lerCache(true);
  D = cacheDia?.dados ?? null;
  if (D) {
    const hora = cacheDia.salvoEm ? new Date(cacheDia.salvoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "?";
    fonte = `cache local (até 1h) da leitura do Firestore — dados de ${hora}`;
  } else {
    try {
      D = await Promise.race([
        carregarFirestore(),
        new Promise((_, reject) => setTimeout(() => reject(new Error("o Firebase demorou para responder")), 10000)),
      ]);
      salvarCache(D); // próximas aberturas hoje usam o cache, sem reler o Firebase
      fonte = (D._retrato ? `Firestore (retrato público de ${String(D._retrato).slice(0, 16).replace("T", " ")})` : "Firestore (projeto-converge)") + ` — dados de ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
    } catch (e) {
      // Sem reserva em arquivo: a base oficial é o Firebase. Se houver cópia válida
      // de leitura anterior do próprio Firebase, usa e avisa a data.
      const reserva = lerCache(false);
      if (reserva) {
        D = reserva.dados;
        const [ano, mes, dia] = reserva.dia.split("-");
        $("#fonte-dados").textContent = `Fonte dos dados: cópia da leitura do Firestore de ${dia}/${mes}/${ano} (o Firebase não respondeu agora: ${e.message}).`;
        $("#abas").innerHTML = ABAS.map(([id, nome]) => `<a href="#${id}" data-aba="${id}">${nome}</a>`).join("");
        render();
        return;
      }
      $("#app").innerHTML = `<section class="bloco"><p class="aviso"><strong>Não foi possível ler a base do Projeto Converge no Firebase.</strong>
        ${esc(e.message)}. Se o banco ainda não foi importado, um administrador deve usar <a href="admin.html">admin.html</a>.
        Se for falha de conexão, aperte Atualizar.</p></section>`;
      mostrarErro(e);
      $("#fonte-dados").textContent = "Fonte dos dados: indisponível.";
      return;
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
  try {
    ({tproj: vProjeto, tgov: vGovernanca, tmet: vMetodologia, tsec: vSecretaria,
      tpg: vPlano, tig: vIgma, tppa: vPpa, tcro: vImplantacao}[aba])();
  } catch (e) {
    console.error(e);
    // Autocorreção: cache com forma antiga/parcial — apaga e relê o Firebase uma vez.
    try { localStorage.removeItem(CACHE_CHAVE); } catch (x) {}
    if (!new URLSearchParams(location.search).has("atualizar")) {
      location.replace(`${location.pathname}?atualizar=1${location.hash}`); return;
    }
    $("#app").innerHTML = `<section class="bloco"><p class="aviso"><strong>Esta aba não pôde ser montada.</strong> ${esc(e.message)}. As outras abas continuam disponíveis; avise o CGGI.</p></section>`;
  }
  window.scrollTo({top: 0});
}
addEventListener("hashchange", render);

function vazio(nome, esperado) {
  return `<p class="aviso"><strong>Dados ainda não importados:</strong> ${nome} está vazio no Firebase. Esperado: ${esperado}. Um administrador deve usar <a href="admin.html">admin.html</a>.</p>`;
}
function cabeca(eyebrow, titulo, intro = "") {
  return `<div class="secao-cabeca"><span class="eyebrow">${eyebrow}</span><h2>${titulo}</h2>${intro ? `<p>${intro}</p>` : ""}</div>`;
}
function heroInterno(classe, selo, titulo, texto) {
  return `<section class="hero-interno ${classe}"><div class="hero-interno-inner">
    <span class="hero-selo">${selo}</span><h1>${titulo}</h1><p>${texto}</p>
    </div></section>`;
}
// Métricas calculadas a partir dos dados lidos (e não copiadas de config/projeto):
// se alguém corrigir um vínculo no banco, o número da tela acompanha. Divergência com
// o valor gravado é registrada no console e no rodapé, para o CGGI conferir.
function metricasAoVivo() {
  const g = D.projeto.metricas || {}, C = D.compromissos, I = D.indicadores;
  const lig = C.filter(c => c.vinculo === "direto").length;
  const cit = I.filter(i => (i.compromissos || []).length).length;
  const m = { ...g,
    compromissos_plano_governo: C.length, compromissos_ligados_igma: lig,
    percentual_compromissos_ligados: C.length ? Math.round(lig / C.length * 100) : 0,
    indicadores_igma: I.length, indicadores_citados: cit,
    percentual_indicadores_citados: I.length ? Math.round(cit / I.length * 100) : 0,
    indicadores_governabilidade_alta: I.filter(i => i.governabilidade === "Gerenciar").length,
    unidades: D.secretarias.length };
  const dif = Object.keys(m).filter(k => k in g && typeof g[k] === "number" && g[k] !== m[k]);
  if (dif.length) {
    console.warn("Métricas gravadas em config/projeto divergem dos dados:", dif.map(k => `${k}: gravado ${g[k]}, calculado ${m[k]}`));
    const f = document.getElementById("fonte-dados");
    if (f && !f.dataset.dif) { f.dataset.dif = 1; f.textContent += ` Números calculados a partir dos dados; ${dif.length} métrica(s) gravada(s) divergem (ver console).`; }
  }
  return m;
}
function vProjeto() {
  const m = metricasAoVivo();
  $("#app").innerHTML = `
    <section class="hero hero-com-capa">
      <div class="hero-inner">
        <div class="hero-texto-col">
        <span class="hero-selo">Prefeitura de Horizontina · Comitê Gestor de Governança e Inovação (CGGI)</span>
        <h1>Projeto<br>Converge</h1>
        <p class="hero-chamada">Um guarda-chuva para o planejamento de Horizontina.</p>
        <p class="hero-texto">O Plano de Governo diz o que foi prometido. O PPA diz com que
          programas e recursos. O IGMA diz como o país mede o resultado. O Projeto Converge
          liga os três numa única matriz, por secretaria, para que cada compromisso tenha
          dono, orçamento e indicador.</p>
        <div class="hero-acoes">
          <a class="btn btn-amarelo" href="#tpg">Explorar a matriz</a>
          <a class="btn btn-contorno" href="acompanhamento.html">Ver o acompanhamento</a>
        </div>
        </div>
        <figure class="hero-capa">
          <picture>
            <source type="image/webp" media="(max-width: 700px)" srcset="assets/cabeca-site-960.webp">
            <source type="image/webp" srcset="assets/cabeca-site.webp 1920w, assets/cabeca-site-960.webp 960w" sizes="(max-width: 980px) 100vw, 640px">
            <img src="assets/cabeca-site.jpg" width="1920" height="1080" alt="Brasão do Município de Horizontina e logotipo do CGGI sobre vista aérea da cidade, com a faixa Trabalho, Inovação e Progresso" fetchpriority="high">
          </picture>
        </figure>
      </div>
    </section>

    <div class="faixa-numeros"><div class="faixa-numeros-inner">
      <div class="numero-item com-info">${info("num_pg")}<div class="regua"></div>
        <p class="rotulo">Plano de Governo</p><b>${m.compromissos_plano_governo}</b>
        <span>compromissos em ${m.areas_plano_governo} áreas, 2025–2028</span></div>
      <div class="numero-item verde com-info">${info("num_igma")}<div class="regua"></div>
        <p class="rotulo">IGMA</p><b>${m.indicadores_igma}</b>
        <span>indicadores em ${m.pilares_igma} pilares do Prêmio Band Cidades Excelentes</span></div>
      <div class="numero-item ambar com-info">${info("num_unid")}<div class="regua"></div>
        <p class="rotulo">Estrutura</p><b>${m.unidades}</b>
        <span>unidades — 11 secretarias e o Gabinete do Prefeito</span></div>
      <div class="numero-item roxo com-info">${info("num_conv")}<div class="regua"></div>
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
          <div class="instrumento com-info">${info("inst_pg")}
            <h4>Plano de Governo</h4><div class="numero">${m.compromissos_plano_governo} <small>compromissos</small></div>
            <p>2025–2028, em ${m.areas_plano_governo} áreas, cada um com secretaria líder e corresponsáveis.</p></div>
          <div class="instrumento com-info">${info("inst_ppa")}
            <h4>PPA 2026–2029</h4><div class="numero">${D.ppa.length} <small>cartões por função</small></div>
            <p>Lei nº 4.338/2025 — a cobertura orçamentária de cada compromisso.</p></div>
          <div class="instrumento com-info">${info("inst_igma")}
            <h4>IGMA</h4><div class="numero">${m.indicadores_igma} <small>indicadores</small></div>
            <p>Em ${m.pilares_igma} pilares — como o resultado é medido e comparado.</p></div>
        </div>
        <p class="guarda-nota">Um só guarda-chuva de governança: compromisso sem indicador, indicador sem dono e meta sem orçamento aparecem na matriz — e ganham responsável, prazo e evidência.</p>
      </div>
      <blockquote class="frase-guia"><p>Nenhuma secretaria trabalha sozinha. O objetivo comum é o desenvolvimento de Horizontina.</p></blockquote>

      <h3>O que é o Converge</h3>
      <p class="texto-largo">${esc(D.projeto.conteudo.o_que_e)}</p>
      <div class="grade-cartoes">${D.projeto.conteudo.objetivos.map(o => `
        <div class="cartao-texto com-info">${info("objetivo")}<h4>${esc(o.titulo)}</h4><p>${esc(o.texto)}</p></div>`).join("")}
      </div>

      <h3>Missão, visão e valores</h3>
      <div class="grade-cartoes">
        <div class="cartao-texto com-info">${info("mvv")}<h4>Missão</h4><p>Garantir uma gestão pública com equidade, qualidade e eficácia, investindo no desenvolvimento e na sustentabilidade, por meio de uma governança inovadora.</p></div>
        <div class="cartao-texto com-info">${info("mvv")}<h4>Visão</h4><p>Estar entre os melhores municípios do Brasil para viver e empreender.</p></div>
        <div class="cartao-texto com-info">${info("mvv")}<h4>Valores</h4><p>Equidade, Eficiência, Transparência, Inovação, Compromisso.</p></div>
      </div>
      <p class="texto-largo">As Secretarias Municipais de Governo estão alinhadas à nova forma de gestão pública, com foco na governança e na excelência dos serviços públicos. <strong>Horizontina, meu lugar para viver e empreender.</strong></p>
      <h3>A matriz em números</h3>
      <div class="metricas">
        <div class="metrica com-info">${info("met_pg")}<span class="valor">${m.percentual_compromissos_ligados}%</span>
          <span class="descricao">dos compromissos ligados a indicador do IGMA</span>
          <div class="barra"><i style="width:${m.percentual_compromissos_ligados}%"></i></div>
          <p class="detalhe">${m.compromissos_ligados_igma} de ${m.compromissos_plano_governo} compromissos</p></div>
        <div class="metrica com-info">${info("met_igma")}<span class="valor">${m.percentual_indicadores_citados}%</span>
          <span class="descricao">dos indicadores citados por algum compromisso</span>
          <div class="barra verde"><i style="width:${m.percentual_indicadores_citados}%"></i></div>
          <p class="detalhe">${m.indicadores_citados} de ${m.indicadores_igma} indicadores</p></div>
        <div class="metrica com-info">${info("met_alta")}<span class="valor">${m.indicadores_governabilidade_alta}</span>
          <span class="descricao">indicadores de governabilidade alta</span>
          <div class="barra ambar"><i style="width:${Math.round(m.indicadores_governabilidade_alta / m.indicadores_igma * 100)}%"></i></div>
          <p class="detalhe">onde a ação municipal mais move o ponteiro</p></div>
      </div>

      <h3>Achados centrais</h3>
      <div class="achados">${D.projeto.achados.map((a, i) => `
        <div class="achado com-info">${info("achado")}<span class="num">${String(i + 1).padStart(2, "0")}</span><p>${esc(a)}</p></div>`).join("")}
      </div>

      <h3>Produtos</h3>
      <div class="produtos">${D.projeto.conteudo.produtos.map((a, i) => `
        <div class="produto com-info">${info("produto")}<span class="num">ENTREGÁVEL ${String(i + 1).padStart(2, "0")}</span><h4>${esc(a.titulo)}</h4><p>${esc(a.texto)}</p></div>`).join("")}
      </div>

      <h3>O Plano de Governo, área a área</h3>
      <p class="texto-largo">${esc(D.projeto.plano_governo.apresentacao[0])}</p>
      <div class="grade-cartoes">${[...new Set(D.compromissos.map(c => c.area))].map(area => {
        const comps = D.compromissos.filter(c => c.area === area);
        const ligados = comps.filter(c => c.vinculo === "direto").length;
        const intro = D.projeto.plano_governo.areas.find(a => a.area === area);
        return `<div class="cartao-texto area-card com-info">${info("area")}<h4>${esc(area)}</h4>
          <div class="contagem">${comps.length} <small>compromissos · ${ligados} com indicador direto</small></div>
          ${intro ? `<p>${esc(intro.introducao)}</p>` : ""}</div>`;
      }).join("")}
      </div>
      ${D.indicadores.length ? "" : vazio("indicadores", "99 indicadores do IGMA")}
    </section>`;
}
function vGovernanca() {
  const c = D.projeto.conteudo;
  $("#app").innerHTML = heroInterno("gov", "Estrutura de coordenação", "Governança", "O Converge não cria uma estrutura nova: usa o CGGI como instância de coordenação e distribui a responsabilidade pelas secretarias existentes, com um ponto focal em cada uma.") + `<section class="bloco">
    <div class="secao-cabeca"><span class="eyebrow">Governança</span><h2>Quem faz o quê</h2></div>
    <div class="grade-cartoes">${c.governanca_unidades.map(u => `
      <div class="cartao-texto unidade com-info" style="border-top-color:${esc(u.cor)}">
        ${info("unidade")}<span class="complemento">${esc(u.complemento)}</span>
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
      <div class="cartao-texto etapa com-info">${info("etapa")}<span class="num">${i + 1}</span>
        <h4>${esc(e.titulo)}</h4><p>${esc(e.texto)}</p></div>`).join("")}
    </div>
    <h3>Exemplo de cruzamento</h3>
    <div class="fluxo">${c.metodologia_exemplo.map(e => `
      <div class="cartao-texto com-info">${info("exemplo")}<span class="complemento">${esc(e.rotulo)}</span>
        <h4>${esc(e.titulo)}</h4><p>${esc(e.texto)}</p></div>`).join("")}
    </div>
    <h3>Anéis de governabilidade</h3>
    <div class="grade-cartoes">${c.aneis.map(a => `
      <div class="cartao-texto anel com-info" style="background:${esc(a.cor)}">${info("anel")}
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
        <div class="card com-info">${info("sec_lid")}<b>${comps.length}</b><span>compromissos liderados</span></div>
        <div class="card com-info">${info("sec_cor")}<b>${corres.length}</b><span>compromissos como corresponsável</span></div>
        <div class="card com-info">${info("sec_ind")}<b>${inds.length}</b><span>indicadores sob responsabilidade${D.indicadores.length ? "" : " (extração pendente)"}</span></div>
        <div class="card com-info">${info("sec_ppa")}<b>${cartoes.length}</b><span>cartões PPA por função citando a unidade</span></div>
        <div class="card com-info">${info("sec_ger")}<b>${inds.filter(i => i.governabilidade === "Gerenciar").length}</b><span>indicadores no nível gerenciar</span></div>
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
    ${itens.length ? "" : vazio("compromissos", "129 compromissos")}
    ${filtrosHTML([["area", "Área", opcoes(itens, "area")], ["vinculo", "Vínculo", opcoes(itens, "vinculo")], ["secretaria", "Secretaria líder", opcoes(itens, "secretaria")], ["funcao_ppa", "Função PPA", [...new Set(itens.flatMap(c => c.funcao_ppa || []))].sort()]])}</section>`;
  ligarFiltros(itens, ["area", "vinculo", "secretaria", "funcao_ppa"], linhas => tabela(
    ["Código", "Compromisso", "Área", "Secretaria líder", "Corresponsáveis", "Função PPA", "Indicadores vinculados", "Vínculo", "ODS (proposta)"],
    linhas.map(c => [esc(c.codigo), esc(c.titulo || c.compromisso), esc(c.area), chip(c.secretaria),
      chips(c.corresponsaveis), esc(lista(c.funcao_ppa)), esc(lista(c.indicadores)), badge(c.vinculo), odsChips(c.ods)])));
}
function vIgma() {
  const itens = D.indicadores;
  $("#app").innerHTML = heroInterno("tig", "Matriz · 99 indicadores", "IGMA × Secretarias", "Cada indicador, seu pilar, a governabilidade e a secretaria responsável.") + `<section class="bloco">${AVISO_PRELIMINAR}` + `
    ${itens.length ? "" : vazio("indicadores", "99 indicadores")}
    <div class="filtros"><label><input id="f-sem" type="checkbox"> só sem compromisso</label></div>
    ${filtrosHTML([["pilar", "Pilar", opcoes(itens, "pilar")], ["governabilidade", "Governabilidade", opcoes(itens, "governabilidade")], ["secretaria", "Secretaria", opcoes(itens, "secretaria")]])}</section>`;
  const desenhar = linhas => tabela(
    ["Código", "Indicador", "Pilar", "Governabilidade", "Secretaria responsável", "Compromissos que citam", "Leitura gerencial", "ODS (proposta)"],
    linhas.filter(i => !$("#f-sem").checked || !(i.compromissos || []).length)
      .map(i => [esc(i.codigo), esc(i.nome || i.indicador), esc(i.pilar), badge(i.governabilidade),
        chip(i.secretaria), esc(lista(i.compromissos)), esc(i.leitura || i.leitura_gerencial), odsChips(i.ods)]));
  ligarFiltros(itens, ["pilar", "governabilidade", "secretaria"], desenhar);
  $("#f-sem").addEventListener("change", () => $("#f-busca").dispatchEvent(new Event("input")));
}
function vPpa() {
  const itens = D.ppa;
  $("#app").innerHTML = heroInterno("ppa", "Orçamento · Lei nº 4.338/2025", "PPA 2026–2029", "Os cartões por função do orçamento e a cobertura de compromissos e indicadores em cada uma.") + `<section class="bloco">` + `
    <p class="aviso">Formato real extraído do artifact: 23 cartões por função do PPA, sem programa, ação ou valores exibidos — todos com programa e ação <strong>a vincular</strong>. Nenhum valor foi inventado.</p>
    <div class="grade-cartoes">${itens.map(p => `
      <div class="cartao-texto funcao-card com-info">${info("funcao")}
        <span class="funcao-rotulo">Função ${esc(p.funcao_codigo)}</span>
        <h4>${esc(p.funcao)}</h4>
        <p class="contagens">${p.compromissos} compromissos · ${p.indicadores_do_igma} indicadores</p>
        <div class="chips">${(p.unidades || []).map(chip).join("")}</div>
        ${D.projeto.conteudo.ppa_observacoes[p.funcao_codigo] ? `<p class="observacao">${esc(D.projeto.conteudo.ppa_observacoes[p.funcao_codigo])}</p>` : ""}
      </div>`).join("")}
    </div>
    ${itens.length ? "" : vazio("ppa", "23 cartões por função do PPA")}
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
      <div class="cartao-texto fase com-info">${info("fase")}<span class="num">${i + 1}</span>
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

// Cache curto + botão Atualizar + modal de erro com código (decisão Diego 18/12/2026).
function mostrarErro(e) {
  const d = document.querySelector("#dlg-erro"); if (!d) return;
  document.querySelector("#erro-msg").textContent = e.message || String(e);
  document.querySelector("#erro-codigo").textContent = e.code || "sem-codigo";
  if (!d.open) d.showModal();
}
function atualizarPagina() {
  try { localStorage.removeItem(CACHE_CHAVE); } catch (e) {}
  location.replace(`${location.pathname}?atualizar=1${location.hash}`);
}
document.querySelector("#btn-atualizar")?.addEventListener("click", atualizarPagina);
document.querySelector("#erro-atualizar")?.addEventListener("click", atualizarPagina);
document.querySelector("#erro-fechar")?.addEventListener("click", () => document.querySelector("#dlg-erro").close());
