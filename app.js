const ABAS = [
  ["tproj", "O projeto"], ["tmetas", "Eixos, metas, ações e subações"], ["tgov", "Governança"], ["tmet", "Metodologia"],
  ["tsec", "Por secretaria"],
  ["tig", "IGMA × Secretarias"], ["tppa", "PPA"], ["tcro", "Implantação"],
];
let D = null;
const $ = (s, el=document) => el.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const lista = v => Array.isArray(v) ? v.join(", ") : (v ?? "");
const norm = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const badge = v => v ? `<span class="badge ${esc(norm(v).replace(/[^a-z]+/g," ").trim().split(" ")[0])}">${esc(v)}</span>` : "—";

// Chips das unidades — ESPECIFICACAO-VISUAL-v2, seção 2 (SMECJL com texto escuro)
const COR_UNIDADE = {
  "Gabinete": ["#262262", "#fff"], "Geral de Governo": ["#3d3aa0", "#fff"], "Planejamento e Gestão de Projetos": ["#0d4527", "#fff"],
  "Fazenda": ["#37474f", "#fff"], "Administração": ["#546e7a", "#fff"], "Desenvolvimento Social e Habitação": ["#00695c", "#fff"],
  "Desenvolvimento Rural": ["#4e6b1a", "#fff"], "Desenvolvimento Econômico": ["#0d5876", "#fff"], "Saúde": ["#1f6b3a", "#fff"],
  "Educação": ["#8a6500", "#fff"], "Esporte, Cultura, Juventude e Lazer": ["#c9a227", "#1d1b3a"],
  "Infraestrutura, Logística e Trânsito": ["#1f3fbf", "#fff"],
};
function corUnidade(nome) {
  const P = window.ConvergePadrao;
  const n = P ? P.nomeSecretaria(nome)
    : String(nome ?? "").replace(/^Secretaria de /, "");
  if (n.startsWith("Gabinete") || String(nome).startsWith("GAB")) return COR_UNIDADE.Gabinete;
  return COR_UNIDADE[n] || ["#546e7a", "#fff"];
}
const chip = nome => { if (!nome) return "—"; const [c, t] = corUnidade(nome);
  const P = window.ConvergePadrao;
  const rotulo = P && P.SECRETARIAS[P.codigoSecretaria(nome)] ? P.rotuloSecretaria(nome) : nome;
  return `<span class="chip-unidade" style="background:${c};color:${t}">${esc(rotulo)}</span>`; };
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
  num_conv: "Percentual de compromissos que têm ao menos um indicador do IGMA medindo o resultado. Quanto maior, mais do Plano de Governo é medido pela régua externa; o restante precisa de indicador próprio (IGMA+).",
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
const CACHE_CHAVE = "converge-cache-v5"; // v5: restrição entre secretarias (Diego 23/12/2026); cache v4 tinha a base inteira
try { localStorage.removeItem("converge-cache-v4"); } catch (e) {}
// Restrição entre secretarias: papel/secretaria vêm do login; o interruptor
// (config/acesso) é lido do Firestore antes de qualquer dado. Secretaria
// restrita não usa cache da base nem o retrato público (que traz tudo).
const ctxAcesso = () => ({ papel: window.CONVERGE_PAPEL || null,
  secretaria: window.CONVERGE_SECRETARIA || null,
  grupos: window.CONVERGE_GRUPOS || [], soOSeu: window.CONVERGE_SO_O_SEU !== false });
const secretariaRestrita = () => window.ConvergePadrao.restrita(window.CONVERGE_PAPEL, window.CONVERGE_SO_O_SEU);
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
  const [{ initializeApp, getApps }, fs] =
    await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"),
    ]);
  const { getFirestore, collection, getDocs, doc, getDoc } = fs;
  const db = getFirestore(getApps().length ? getApps()[0] : initializeApp(config));
  const P = window.ConvergePadrao;
  window.CONVERGE_SO_O_SEU = await P.lerConfigAcesso(fs, db);
  const restrita = secretariaRestrita();
  const lerColecao = async nome => {
    const snap = await getDocs(collection(db, nome));
    return snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) ||
        String(a.codigo ?? a.id).localeCompare(String(b.codigo ?? b.id), "pt-BR", { numeric: true }));
  };
  // Retrato público (1 leitura em vez de ~270): gerado pelo admin.html. Se faltar ou não
  // bater, cai para a leitura das coleções. Secretaria restrita NUNCA usa o
  // retrato: ele traz compromissos e indicadores de todas as secretarias.
  if (!restrita) try {
    const r = await getDoc(doc(db, "config", "publico"));
    if (r.exists() && typeof r.data().json === "string") {
      const pub = JSON.parse(r.data().json);
      pub.projeto = normalizarProjeto(pub.projeto);
      if (dadosCoerentes(pub)) { pub._retrato = r.data().gerado_em || null; return pub; }
      console.warn("Retrato público incoerente; lendo as coleções.");
    }
  } catch (e) { console.info("Sem retrato público:", e.message); }
  // Restrita: compromissos/indicadores só os da própria secretaria (a
  // coleção inteira é negada pelas regras novas; se as regras antigas ainda
  // estiverem publicadas, a consulta direta já devolve só o seu).
  const lerMeus = async nome => {
    try { return await P.lerDaSecretaria(fs, db, nome, window.CONVERGE_SECRETARIA, ["secretaria"]); }
    catch (e) { return (await lerColecao(nome))
      .filter(x => P.ehDaSecretariaRegistro(window.CONVERGE_SECRETARIA, x)); }
  };
  const [projetoSnap, compromissos, indicadores, ppa, todasUnidades] = await Promise.all([
    getDoc(doc(db, "config", "projeto")),
    restrita ? lerMeus("compromissos") : lerColecao("compromissos"),
    restrita ? lerMeus("indicadores") : lerColecao("indicadores"),
    lerColecao("ppa"), lerColecao("secretarias"),
  ]);
  if (!projetoSnap.exists()) throw new Error("config/projeto ausente no Firestore");
  // Secretarias unificadas (17 = 12 unidades + 5 vinculadas ao Gabinete). A página
  // principal trabalha com as 12 unidades e mantém o id em slug (campo `slug`).
  const secretarias = todasUnidades.filter(u => u.tipo === "unidade" && u.slug
      && (!restrita || P.ehDaSecretariaRegistro(window.CONVERGE_SECRETARIA,
            { secretaria: u.codigo || u.slug || u.nome })))
    .map(u => { const cod = window.ConvergePadrao.codigoSecretaria(u.codigo || u.slug || u.nome);
      return { ...u, id: u.slug, codigo: cod, codigo_antigo: u.codigo || null,
        numero: window.ConvergePadrao.NUMERO_SECRETARIA[cod] || null,
        nome: window.ConvergePadrao.nomeSecretaria(cod) }; })
    .sort((a, b) => String(a.numero || "99").localeCompare(String(b.numero || "99")));
  const projetoDoc = normalizarProjeto(projetoSnap.data());
  const dados = { projeto: projetoDoc, compromissos, indicadores, ppa, secretarias };
  // Restrita enxerga recorte: contagem não bate com as métricas gerais de propósito.
  if (!restrita && !dadosCoerentes(dados)) throw new Error("Firestore incompleto ou divergente das métricas");
  if (restrita) dados._restrito = window.CONVERGE_SECRETARIA;
  return dados;
}

async function carregar() {
  let fonte = "";
  const cacheDia = window.CONVERGE_PAPEL === "secretaria" ? null : lerCache(true);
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
      if (window.CONVERGE_PAPEL !== "secretaria") salvarCache(D); // secretaria: sem cache da base no navegador
      fonte = (D._retrato ? `Firestore (retrato público de ${String(D._retrato).slice(0, 16).replace("T", " ")})` : "Firestore (projeto-converge)") + ` — dados de ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
    } catch (e) {
      // Sem reserva em arquivo: a base oficial é o Firebase. Se houver cópia válida
      // de leitura anterior do próprio Firebase, usa e avisa a data.
      const reserva = window.CONVERGE_PAPEL === "secretaria" ? null : lerCache(false);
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
  $("#fonte-dados").textContent = `Fonte dos dados: ${fonte}.` +
    (secretariaRestrita() ? " Restrição ligada: você vê só os itens da sua secretaria." : "");
  $("#abas").innerHTML = ABAS.map(([id, nome]) => `<a href="#${id}" data-aba="${id}">${nome}</a>`).join("");
  render();
}
function abaAtual() {
  const id = location.hash.replace("#", "").split("/")[0]; // tmetas/E1/PR-M1.1 → tmetas
  if (id === "tpg") return "tmetas"; // seção do Plano saiu do público (interno); link antigo cai nas metas
  return ABAS.some(([a]) => a === id) ? id : "tproj";
}
function render() {
  if (!D) return;
  const aba = abaAtual();
  document.querySelectorAll("#abas a").forEach(a => a.classList.toggle("ativa", a.dataset.aba === aba));
  try {
    ({tproj: vProjeto, tmetas: vMetas, tgov: vGovernanca, tmet: vMetodologia, tsec: vSecretaria,
      tig: vIgma, tppa: vPpa, tcro: vImplantacao}[aba])();
  } catch (e) {
    console.error(e);
    // Autocorreção: cache com forma antiga/parcial — apaga e relê o Firebase uma vez.
    try { localStorage.removeItem(CACHE_CHAVE); } catch (x) {}
    if (!new URLSearchParams(location.search).has("atualizar")) {
      location.replace(`${location.pathname}?atualizar=1${location.hash}`); return;
    }
    $("#app").innerHTML = `<section class="bloco"><p class="aviso"><strong>Esta aba não pôde ser montada.</strong> ${esc(e.message)}. As outras abas continuam disponíveis; avise o CGGI.</p></section>`;
  }
  if (aba !== "tmetas") window.scrollTo({top: 0});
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
          <a class="btn btn-amarelo" href="#tmetas/eixo">Eixos, metas e ações</a>
          <a class="btn btn-contorno" href="acompanhamento.html?gestao=1#vRes">Ver o acompanhamento</a>
        </div>
        </div>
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
    <details class="detalhe-nivel"><summary>Responsabilidades (abrir)</summary>
    ${tabela(["Papel", "Responsabilidade", "Frequência"],
      c.responsabilidades.map(r => [esc(r[0]), esc(r[1]), esc(r[2])]))}</details>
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
    <details class="detalhe-nivel"><summary>Critérios de classificação (abrir)</summary>
    ${tabela(["Critério", "Gerenciar", "Articular", "Monitorar"],
      c.criterios.map(r => r.map(esc)))}</details>
    </section>`;
}
function nomeCurto(nome) {
  return window.ConvergePadrao ? window.ConvergePadrao.nomeSecretaria(nome)
    : String(nome || "").replace(/^Secretaria de /, "");
}
function pertenceUnidade(unidade, s) {
  const curto = nomeCurto(s.nome);
  return unidade === curto || unidade.startsWith(curto + " ·") ||
    (s.id === "gabinete-do-prefeito" && unidade.startsWith("Gabinete"));
}
function vSecretaria() {
  // Página curta: cards das secretarias. Selecionar abre os eixos daquela
  // secretaria e daí meta → ação → subação (rota #tmetas/sec/COD).
  $("#app").innerHTML = heroInterno("sec", "Por secretaria · Quem lidera o quê", "Secretarias", "Escolha uma secretaria para ampliar: eixos da secretaria, metas, ações e subações.")
    + `<section class="bloco">${AVISO_PRELIMINAR}
    <div class="grade-cartoes">${D.secretarias.map(u => {
      const inds = D.indicadores.filter(i => i.secretaria_id === u.id || (i.secretaria && pertenceUnidade(i.secretaria, u)));
      const cod = u.codigo || u.id;
      return `<a class="cartao-texto nav-card" href="#tmetas/sec/${encodeURIComponent(cod)}">
        <span class="complemento">Secretaria</span><h4>${esc(P.rotuloSecretaria(u.codigo))}</h4>
        <p>${D.compromissos.filter(c => c.secretaria_id === u.id).length} compromissos liderados ·
           ${D.compromissos.filter(c => (c.corresponsaveis || []).some(x => pertenceUnidade(x, u))).length} como corresponsável ·
           ${inds.length} indicadores (${inds.filter(i => i.governabilidade === "Gerenciar").length} gerenciar)</p>
        ${u.observacoes ? `<p class="ajuda">${esc(u.observacoes)}</p>` : ""}
        <span class="nav-seta" aria-hidden="true">→</span></a>`; }).join("")}
    </div></section>`;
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
function vIgma() {
  // Ampliação: pilar → secretaria → indicadores (tabela só no último nível).
  const itens = D.indicadores;
  const [, pilar, sec] = location.hash.replace("#", "").split("/").map(decodeURIComponent);
  const mig = [["IGMA × Secretarias", "#tig"]];
  let corpo = "";
  if (!pilar) {
    const pilares = [...new Set(itens.map(i => i.pilar).filter(Boolean))].sort();
    corpo = `<div class="grade-cartoes">${pilares.map(p => { const x = itens.filter(i => i.pilar === p);
      return `<a class="cartao-texto nav-card" href="#tig/${encodeURIComponent(p)}"><span class="complemento">Pilar do IGMA</span>
        <h4>${esc(p)}</h4><p>${x.length} indicadores · ${x.filter(i => i.governabilidade === "Gerenciar").length} gerenciar ·
        ${x.filter(i => !(i.compromissos || []).length).length} sem compromisso</p><span class="nav-seta" aria-hidden="true">→</span></a>`; }).join("")}</div>`;
  } else if (!sec) {
    mig.push([pilar, null]);
    const secs = [...new Set(itens.filter(i => i.pilar === pilar).map(i => P.codigoSecretaria(i.secretaria)).filter(Boolean))]
      .sort((a, b) => (P.NUMERO_SECRETARIA[a.split(":")[0]] || "99").localeCompare(P.NUMERO_SECRETARIA[b.split(":")[0]] || "99"));
    corpo = `<h3>${esc(pilar)}</h3><div class="grade-cartoes">${secs.map(u => {
      const x = itens.filter(i => i.pilar === pilar && P.codigoSecretaria(i.secretaria) === u);
      return `<a class="cartao-texto nav-card" href="#tig/${encodeURIComponent(pilar)}/${encodeURIComponent(u)}"><span class="complemento">Secretaria responsável</span>
        <h4>${esc(P.rotuloSecretaria(u))}</h4><p>${x.length} indicadores neste pilar</p><span class="nav-seta" aria-hidden="true">→</span></a>`; }).join("")}</div>`;
  } else {
    const secCanonico = P.codigoSecretaria(sec);
    mig.push([pilar, `#tig/${encodeURIComponent(pilar)}`], [P.rotuloSecretaria(secCanonico), null]);
    const x = itens.filter(i => i.pilar === pilar && P.codigoSecretaria(i.secretaria) === secCanonico);
    corpo = `<h3>${esc(pilar)} · ${esc(P.rotuloSecretaria(secCanonico))}</h3>` + tabela(
      ["Código", "Indicador", "Governabilidade", "Compromissos que citam", "Leitura gerencial", "ODS (proposta)"],
      x.map(i => [`<button type="button" class="link-botao" data-indicador="${esc(i.codigo)}" title="Ver gráfico do indicador">${esc(i.codigo)}</button>`,
        `<button type="button" class="link-botao" data-indicador="${esc(i.codigo)}" title="Ver gráfico do indicador">${esc(i.nome || i.indicador)}</button>`, badge(i.governabilidade),
        esc(lista(i.compromissos)), esc(i.leitura || i.leitura_gerencial), odsChips(i.ods)]));
  }
  $("#app").innerHTML = heroInterno("tig", "Matriz · 99 indicadores", "IGMA × Secretarias", "Escolha um pilar, depois a secretaria, para ver os indicadores. Indicador é régua de medição do KPI — o objetivo de cada meta é o interesse público.")
    + `<section class="bloco">${AVISO_PRELIMINAR}
    <nav class="migalhas" aria-label="Caminho">${mig.map(([r, h]) => h ? `<a href="${h}">${esc(r)}</a>` : `<span aria-current="page">${esc(r)}</span>`).join(' <span aria-hidden="true">›</span> ')}</nav>
    ${itens.length ? corpo : vazio("indicadores", "99 indicadores")}</section>`;
}
function vPpa() {
  // Ampliação: cards por função; detalhe e tabela só da função selecionada.
  const itens = D.ppa;
  const [, cod] = location.hash.replace("#", "").split("/").map(decodeURIComponent);
  const p = itens.find(x => String(x.funcao_codigo) === cod);
  let corpo;
  if (!p) {
    corpo = `<div class="grade-cartoes">${itens.map(x => `
      <a class="cartao-texto funcao-card nav-card com-info" href="#tppa/${encodeURIComponent(x.funcao_codigo)}">${info("funcao")}
        <span class="funcao-rotulo">Função ${esc(x.funcao_codigo)}</span>
        <h4>${esc(x.funcao)}</h4>
        <p class="contagens">${x.compromissos} compromissos · ${x.indicadores_do_igma} indicadores</p>
        <div class="chips">${(x.unidades || []).map(chip).join("")}</div>
        <span class="nav-seta" aria-hidden="true">→</span></a>`).join("")}</div>`;
  } else {
    corpo = `<nav class="migalhas" aria-label="Caminho"><a href="#tppa">PPA por função</a> <span aria-hidden="true">›</span>
      <span aria-current="page">Função ${esc(p.funcao_codigo)} · ${esc(p.funcao)}</span></nav>
      <h3>Função ${esc(p.funcao_codigo)} · ${esc(p.funcao)}</h3>
      <div class="chips">${(p.unidades || []).map(chip).join("")}</div>
      ${D.projeto.conteudo.ppa_observacoes[p.funcao_codigo] ? `<p class="observacao">${esc(D.projeto.conteudo.ppa_observacoes[p.funcao_codigo])}</p>` : ""}
      ${tabela(["Código", "Função", "Unidades", "Compromissos", "Indicadores do IGMA", "Programa e ação do PPA"],
        [[esc(p.funcao_codigo), esc(p.funcao), chips(p.unidades), p.compromissos,
          p.indicadores_do_igma, esc(p.programa_e_acao_do_ppa)]])}
      <p class="ajuda">Programa, ação e valores: a vincular a partir dos anexos da Lei nº 4.338/2025. Nenhum valor foi inventado.</p>`;
  }
  $("#app").innerHTML = heroInterno("ppa", "Orçamento · Lei nº 4.338/2025", "PPA 2026–2029", "Escolha uma função do orçamento para ver a cobertura de compromissos e indicadores nela.")
    + `<section class="bloco">
    <p class="aviso">23 cartões por função do PPA, com programa e ação <strong>a vincular</strong>.</p>
    ${corpo}${itens.length ? "" : vazio("ppa", "23 cartões por função do PPA")}</section>`;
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

// ===================== Eixos → Metas → Ações (lote 025) =====================
// Navegação em camadas, pelo endereço: #tmetas · #tmetas/E1 · #tmetas/E1/PR-M1.1
// e, ao clicar numa ação ou na ficha da meta, uma janela com todos os dados.
// Dados: coleção `itens` do Firebase (só os públicos) + config/acompanhamento (eixos, ODS).
// ODS: a ação tem as suas; a meta soma as das ações; o eixo soma as das metas e ações.

// Objetivo de interesse público (decisão Diego 18/12/2026): nenhuma meta/ação/subação
// tem como objetivo garantir prêmio ou índice de prêmio. O IGMA/prêmio é só metodologia
// de medição (KPI) e origem do acompanhamento. Cópia idêntica de js/referencias.js.
const finalidadePremio = t => /premio|\bband\b|\bigma\b/.test(norm(t));
const TEMAS_OBJETIVO = [
  [/transparen|gasto|despesa|receita|orcament|fiscal|prestacao de contas|portal da transparencia/, "Garantir que a população tenha ciência das despesas e das receitas do município e possa exercer controle público sobre o uso dos recursos."],
  [/gestao|atendimento|servico publico|digital|processo|servidor/, "Melhorar a qualidade e a eficiência do serviço público prestado à população."],
  [/educac|ideb|aluno|professor|ensino|creche|merenda|escola municipal|escolas/, "Melhorar a aprendizagem e as condições de ensino das crianças e dos jovens de Horizontina."],
  [/saude|vacina|hospital|atendimento medico|doenca|mortalidade/, "Proteger e melhorar a saúde da população, com atendimento público acessível e de qualidade."],
  [/saneamento|agua|esgoto|residuo|lixo/, "Garantir saneamento e água de qualidade para a população, protegendo a saúde e o meio ambiente."],
  [/seguranca|violencia|crime|defesa civil/, "Proteger a população e reduzir os riscos e a violência no município."],
  [/assistencia social|vulnerav|pobreza|idoso|crianca e adolescente|protecao social/, "Proteger as famílias em situação de vulnerabilidade e garantir acesso aos direitos sociais."],
  [/mulher|genero/, "Garantir direitos, proteção e oportunidades para as mulheres de Horizontina."],
  [/habitac|moradia/, "Garantir moradia digna para as famílias de Horizontina."],
  [/\bcultura\b|esporte|lazer|juventude/, "Ampliar o acesso da população à cultura, ao esporte e ao lazer."],
  [/paviment|estrada|via|ponte|infraestrutura|obra|iluminac/, "Melhorar a infraestrutura pública e a mobilidade da população com segurança."],
  [/transito|mobilidade|transporte/, "Garantir deslocamento seguro e acessível para a população."],
  [/meio ambiente|ambiental|arboriz|\brio\b|clima/, "Proteger o meio ambiente e a qualidade de vida da população."],
  [/agricultura|rural|produtor|agro/, "Fortalecer a produção rural e a renda das famílias do campo."],
  [/emprego|economia|empresa|empreendedor|renda|turismo/, "Gerar emprego, renda e oportunidades para a população de Horizontina."],
];
function gerarObjetivoPublico(i = {}) {
  const t = norm([i.titulo, i.entregavel].filter(Boolean).join(" "));
  for (const [re, frase] of TEMAS_OBJETIVO) if (re.test(t)) return frase;
  const titulo = String(i.titulo || "").trim().replace(/\.$/, "");
  if (!titulo || finalidadePremio(titulo))
    return "Melhorar o serviço público prestado à população de Horizontina nesta área.";
  return `Promover, no interesse público, ${titulo.charAt(0).toLowerCase()}${titulo.slice(1)}.`;
}
const objetivoPublicoDe = i =>
  (i && typeof i.objetivo_publico === "string" && i.objetivo_publico.trim() && !finalidadePremio(i.objetivo_publico))
    ? i.objetivo_publico.trim() : gerarObjetivoPublico(i || {});
// Selo pequeno: a meta/ação foi pactuada no Plano de Governo (sem seção pública do plano).
const seloPlano = i => i && i.origem === "plano_governo"
  ? `<span class="selo-plano" title="Meta pactuada no Plano de Governo">Pactuada no Plano de Governo</span>` : "";

const M = { itens: null, eixos: [], ods: [], lido: null, erro: null };
const TTL_METAS = 15 * 60 * 1000;
const cacheMetas = () => "converge-metas-v5-" + (window.CONVERGE_PAPEL || "sem-acesso")
  + "-" + (window.CONVERGE_SECRETARIA || "-") + "-" + (window.CONVERGE_SO_O_SEU === false ? "aberto" : "so-o-seu")
  + "-" + [...(window.CONVERGE_GRUPOS || [])].sort().join(","); // cache por perfil+secretaria+restrição+grupos: nada vaza p/ outro usuário
async function carregarMetas() {
  await P.carregarAuditoriaNoticias(); // notícia RETRO fora da auditoria não exibe
  if (M.itens) return;
  const config = window.CONVERGE_FIREBASE_CONFIG;
  const [{ initializeApp, getApps }, fs] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")]);
  const app = getApps().length ? getApps()[0] : initializeApp(config);
  const db = fs.getFirestore(app);
  // Interruptor antes do cache: se Diego/Raquel ligarem/desligarem, o cache
  // do escopo anterior não é reaproveitado.
  window.CONVERGE_SO_O_SEU = await P.lerConfigAcesso(fs, db);
  try {
    const c = JSON.parse(sessionStorage.getItem(cacheMetas()) || "null");
    if (c && Date.now() - c.t < TTL_METAS && !new URLSearchParams(location.search).has("atualizar")) { Object.assign(M, c.m); return; }
  } catch (e) {}
  const lerItens = async () => {
    // Restrita: só itens da própria secretaria (coleção inteira e "publico"
    // são negados pelas regras novas e trariam outra secretaria).
    if (secretariaRestrita())
      return { docs: (await P.lerItensDaSecretaria(fs, db, window.CONVERGE_SECRETARIA))
        .map(i => ({ id: i.id, data: () => i })) };
    // Coleção inteira primeiro: item antigo sem campo visibilidade é público
    // pelas regras, mas some numa consulta visibilidade=="publico" (era o que
    // acontecia com a secretaria: index sem metas). Se houver item
    // privado/de grupo alheio, a lista é negada e cai para as consultas.
    try { return await fs.getDocs(fs.collection(db, "itens")); }
    catch (e) { console.info("Sem leitura completa das metas e ações; lendo públicas e dos meus grupos:", e.message); }
    const partes = [await fs.getDocs(fs.query(fs.collection(db, "itens"), fs.where("visibilidade", "==", "publico")))];
    const grupos = (window.CONVERGE_GRUPOS || []).slice(0, 10);
    if (grupos.length) try {
      partes.push(await fs.getDocs(fs.query(fs.collection(db, "itens"), fs.where("grupos", "array-contains-any", grupos))));
    } catch (e) { console.info("Itens de grupos indisponíveis:", e.message); }
    const vistos = new Map(); partes.forEach(p => p.docs.forEach(d => vistos.set(d.id, d)));
    return { docs: [...vistos.values()] };
  };
  const [snap, cfg] = await Promise.all([lerItens(), fs.getDoc(fs.doc(db, "config", "acompanhamento"))]);
  M.itens = P.filtrarVisiveis(snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(i => i && i.titulo && !i.teste), ctxAcesso()); // mesma base do admin + restrição entre secretarias
  const cf = cfg.exists() ? cfg.data() : {};
  M.eixos = Array.isArray(cf.eixos) ? cf.eixos : []; M.ods = Array.isArray(cf.ods) ? cf.ods : [];
  M.lido = new Date().toISOString();
  try { sessionStorage.setItem(cacheMetas(), JSON.stringify({ t: Date.now(), m: { itens: M.itens, eixos: M.eixos, ods: M.ods, lido: M.lido } })); } catch (e) {}
}
const mFeito = i => i.status === "concluido";
const mHoje = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)(new Date());
const mStatus = i => mFeito(i) ? ["feito", "Feito"] : i.status === "suspenso" ? ["susp", "Suspenso"] : (i.prazo && i.prazo < mHoje) ? ["atraso", "Prazo vencido"] : ["nao", "Não feito"];
const mData = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "a definir";
const mValor = v => (v === null || v === undefined || v === "" || isNaN(+v)) ? "a vincular ao PPA" : (+v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const mDef = v => (v === null || v === undefined || v === "") ? "a definir" : esc(v);
// Referência da entrega visível na própria ação/subação (Diego 21/12/2026):
// o que foi comprado/entregue, quando, quanto, empenho e notícia — sem
// precisar abrir a ficha para descobrir. Só aparece quando há referência.
const mUrlSegura = u => /^https?:\/\//i.test(String(u || "")) ? String(u) : "";
function referenciaEntregaHTML(i, detalhada = false) {
  if (!i) return "";
  const links = P.linksNoticiaAuditados(i, [...new Set([i.link_noticia, ...(Array.isArray(i.links_noticia) ? i.links_noticia : [])].map(mUrlSegura).filter(Boolean))]);
  const valor = i.valor_investido === null || i.valor_investido === undefined || i.valor_investido === "" || isNaN(+i.valor_investido) ? null : +i.valor_investido;
  const temReferencia = !!(i.data_conclusao || i.referencia_empenho || links.length || (valor !== null && valor > 0) || i.situacao_proposta || i.cruzamento);
  if (!temReferencia && !i.entregavel) return "";
  const entregue = i.entregavel || i.observacao || i.titulo;
  const linhas = [
    entregue ? `<span><b>O que foi comprado/entregue:</b> ${esc(entregue)}</span>` : "",
    `<span><b>Quando:</b> ${i.data_conclusao ? mData(i.data_conclusao) : "data de conclusão não registrada"}</span>`,
    valor !== null && valor > 0 ? `<span><b>Valor investido:</b> ${mValor(valor)}</span>` : "",
    i.referencia_empenho ? `<span><b>Empenho:</b> ${esc(i.referencia_empenho)}</span>` : "",
    links.length ? `<span><b>Notícia:</b> <a href="${esc(links[0])}" target="_blank" rel="noopener">abrir notícia da entrega</a>${links.length > 1 ? ` <span class="ajuda">(+${links.length - 1} notícia(s) relacionada(s) na ficha)</span>` : ""}</span>` : "",
  ].filter(Boolean);
  const extras = detalhada ? [
    i.situacao_proposta ? `<span><b>Situação registrada:</b> ${esc(i.situacao_proposta)}</span>` : "",
    i.cruzamento ? `<span><b>Cruzamento:</b> ${esc(i.cruzamento)}</span>` : "",
    links.length > 1 ? `<span><b>Notícias relacionadas:</b> ${links.slice(1).map((u, n) => `<a href="${esc(u)}" target="_blank" rel="noopener">notícia ${n + 2}</a>`).join(" · ")}</span>` : "",
  ].filter(Boolean) : [];
  return `<div class="referencia-entrega${detalhada ? " referencia-detalhada" : ""}"><b class="referencia-titulo">Referência da entrega</b>${[...linhas, ...extras].join("")}</div>`;
}
const P = window.ConvergePadrao;
const odsDe = i => P.odsEfetivas(i, M.itens || []);
const odsUniao = arr => [...new Set(arr.flatMap(i => odsDe(i)))].sort((a, b) => a - b);
let _codigos = null;
function codigos() {
  if (_codigos) return _codigos;
  const porId = Object.fromEntries(M.itens.map(i => [i.id, i]));
  const grupos = [...new Map(M.itens.filter(i => i.nivel !== "meta"
    && !(i.meta_pai && porId[i.meta_pai]?.nivel === "meta")
    && (i.nivel !== "subacao" || !porId[i.acao_pai]))
    .map(i => { const g = P.grupoDe(i); return [g.id, g]; })).values()];
  _codigos = P.mapaCodigos(M.itens, grupos);
  return _codigos;
}
const codDe = i => codigos()[(i && i.id) || i] || (i && i.id) || i;
const titDe = i => P.tituloClaro(i);
// Árvore de processo (Diego 21/12/2026): eixo → meta → ação → subação.
// Indicador/KPI é atributo da meta, não nível; ação/subação órfã entra sob
// meta-grupo de enquadramento na arvore().
const indicadorDe = i => P.indicadorDe(i && i.item ? i.item : i, M.itens || [], (D && D.indicadores) || []);
const rotuloIndicador = ind => ind ? `Indicador/KPI da meta: ${ind.codigo} · ${ind.nome}` : "Indicador/KPI da meta: a definir";
function caminhoArvore(i) {
  const porId = Object.fromEntries((M.itens || []).map(x => [x.id, x]));
  const eixo = (M.eixos || []).find(e => e.id === i.eixo);
  const partes = [eixo ? `Eixo ${eixo.id.replace(/^E/, "")} · ${eixo.nome}` : (i.eixo ? `Eixo ${String(i.eixo).replace(/^E/, "")}` : "Sem eixo definido")];
  const meta = i.nivel === "meta" ? i : porId[i.meta_pai];
  const acao = i.nivel === "subacao" ? porId[i.acao_pai] : null;
  if (i.nivel !== "meta") {
    if (meta && meta.nivel === "meta") partes.push(`Meta ${codDe(meta)}`);
    else partes.push(`Meta ${codDe(P.grupoDe(acao || i))} (enquadramento)`);
  }
  if (i.nivel === "subacao") partes.push(acao && acao.nivel !== "meta" ? `Ação ${codDe(acao)}` : "Ação de enquadramento");
  partes.push(`${{meta:"Meta",acao:"Ação",subacao:"Subação"}[i.nivel] || "Ação"} ${codDe(i)}`);
  return partes.join(" → ");
}

// Monta a árvore: eixo → metas → ações.
// Metas do prêmio = itens nivel "meta" (ações pelo meta_pai). Itens do Plano de Governo e lançados
// não têm meta-mãe: são agrupados numa "meta-grupo" por área do Plano, dentro do eixo, e isso é dito na tela.
// Navegação por ampliação (Diego 18/12/2026): página curta, card selecionável,
// próximo nível só aparece após selecionar. Rotas:
// #tmetas · #tmetas/eixo[/E1[/META[/ACAO]]] · #tmetas/sec[/COD[/E1[/META[/ACAO]]]]
// #tmetas/ods[/N[/E1[/META[/ACAO]]]] · #tmetas/busca
// Cada nível entra no histórico: Voltar do navegador volta um nível.
const secCod = i => P.codigoSecretaria(i?.secretaria || i?.secretaria_codigo || "").split(":")[0];
function arvore(filtro = () => true) {
  const I = M.itens.filter(filtro), porId = Object.fromEntries(M.itens.map(i => [i.id, i]));
  const conhecidos = new Set(M.eixos.map(e => e.id));
  const eixos = [...M.eixos, ...[...new Set(I.map(i => i.eixo || "SEM"))].filter(id => !conhecidos.has(id)).map(id => ({ id, nome: id === "SEM" ? "Sem eixo definido" : "Eixo " + id, pilares: "" }))];
  return eixos.map(e => {
    const metas = [];
    // meta entra se ela ou alguma ação dela passa no filtro
    M.itens.filter(i => i.nivel === "meta" && (i.eixo || "SEM") === e.id).forEach(m => {
      // Filha vale mesmo se eixo gravado divergir da meta (admin idem); ação
      // também entra quando só a subação dela passa no recorte (sec/ODS).
      const acoes = M.itens.filter(a => a.meta_pai === m.id && a.nivel !== "subacao"
        && (filtro(a) || mFilhas(a).some(filtro)));
      if (filtro(m) || acoes.length) metas.push({ id: m.id, tipo: "meta", item: m, titulo: titDe(m), ods: odsDe(m), acoes });
    });
    const soltos = M.itens.filter(i => (i.eixo || "SEM") === e.id && i.nivel !== "meta"
      && (filtro(i) || mFilhas(i).some(filtro))
      && !(i.meta_pai && porId[i.meta_pai]?.nivel === "meta")
      && (i.nivel !== "subacao" || !porId[i.acao_pai] || porId[i.acao_pai].nivel === "meta")); // subação órfã não some da árvore
    const grupos = {};
    soltos.forEach(i => { const g = P.grupoDe(i); (grupos[g.id] = grupos[g.id] || { ...g, acoes: [] }).acoes.push(i); });
    Object.values(grupos).sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true })).forEach(g => metas.push({
      id: g.id, tipo: "grupo", item: null, acoes: g.acoes, titulo: g.titulo, ods: g.ods }));
    metas.forEach(m => { if (m.tipo === "meta" && !m.acoes.length) m.semAcoes = true;
      m.indicador = indicadorDe(m.item || m.acoes[0] || { eixo: e.id }); });
    return { ...e, metas };
  }).filter(e => e.metas.length);
}
const mFilhas = i => M.itens.filter(x => i.nivel === "meta" ? (x.meta_pai === i.id && x.nivel !== "subacao") : x.acao_pai === i.id);
const mPct = (i, p = 0) => { const f = p < 4 ? mFilhas(i) : [];
  return f.length ? Math.round(f.reduce((a, x) => a + mPct(x, p + 1), 0) / f.length) : (mFeito(i) ? 100 : 0); };
// Exibição (Diego 18/12/2026): folha é binária (feito/não feito); quem tem
// filhas mostra o percentual numérico calculado de baixo para cima —
// 1 de 5 subações feitas = ação 20% concluída, não só "não feito".
// O percentual gravado da folha segue 0/100 (andamentoValido); o do pai
// é só calculado na tela, nunca gravado.
const mStatusExibicao = i => { const f = mFilhas(i); if (!f.length) return mStatus(i);
  const p = mPct(i);
  if (p === 100) return ["feito", "Feito (100%)"];
  if (p > 0) return ["parcial", `${p}% concluído`];
  if (i.status === "suspenso") return ["susp", "Suspenso (0%)"];
  if (i.prazo && i.prazo < mHoje) return ["atraso", "Prazo vencido (0%)"];
  return ["nao", "Não feito (0%)"]; };
const mAndamentoTxt = i => { const f = mFilhas(i), p = mPct(i);
  return f.length ? `${p}% concluído · ${f.filter(x => mPct(x) === 100).length} de ${f.length} ${i.nivel === "meta" ? "ações" : "subações"} totalmente feitas`
    : mFeito(i) ? "Feito (100%)" : i.status === "suspenso" ? "Suspenso (0%)" : "Não feito (0%)"; };
const mFolhas = arr => arr.flatMap(i => { const f = mFilhas(i); return f.length ? mFolhas(f) : [i]; });
const unidadesDe = m => mFolhas(m.semAcoes ? [m.item] : m.acoes);
const pctDe = arr => arr.length ? Math.round(arr.filter(mFeito).length / arr.length * 100) : 0;
const barraM = (arr) => { const p = pctDe(arr); return `<div class="barra"><i style="width:${p}%"></i></div><p class="detalhe">${arr.filter(mFeito).length} de ${arr.length} entregas feitas (subações/ações) · ${p}%</p>`; };

// ---------- Gráfico por seleção (Diego 18/12/2026): mesmo desenho da gestão
// (SVG próprio, índigo/verde/ouro). Ao selecionar meta/ação/subação ou
// indicador IGMA: total geral + prazo acumulado do item + executado do item,
// só com dado real — sem prazo, mostra o estado atual e não inventa data.
const gMesNome = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const gMesDe = d => /^\d{4}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 7) : null;
const gRotuloMes = m => gMesNome[Number(m.slice(5, 7)) - 1] + "/" + m.slice(2, 4);
const gSomaMes = (m, d) => { const [y, mm] = m.split("-").map(Number);
  const t = y * 12 + (mm - 1) + d;
  return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
function gMesesEntre(a, b) {
  const out = []; let [y, m] = a.split("-").map(Number); const [yf, mf] = b.split("-").map(Number);
  while ((y < yf || (y === yf && m <= mf)) && out.length < 60) {
    out.push(`${y}-${String(m).padStart(2, "0")}`); if (++m > 12) { m = 1; y++; }
  }
  return out;
}
function graficoLinhaSel(titulo, sub, rotulos, series) {
  const W = 720, H = 250, L = 46, R = 18, T = 16, B = 32, n = rotulos.length;
  const ymax = Math.max(1, ...series.flatMap(x => x.pontos));
  const x = i => L + (n === 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1));
  const y = v => T + (1 - v / ymax) * (H - T - B);
  const grade = [0, .25, .5, .75, 1].map(f => { const v = Math.round(ymax * f);
    return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e1f2"/>` +
      `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#5a5874">${v}</text>`; }).join("");
  const passoRot = Math.max(1, Math.ceil((n - 1) / 5));
  const rotX = [...new Set([...Array(n).keys()].filter(i => i % passoRot === 0 || i === n - 1))].map(i =>
    `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="#5a5874">${esc(rotulos[i])}</text>`).join("");
  const linhas = series.map(ser => {
    const pts = ser.pontos.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const area = ser.area ? `<polygon points="${x(0).toFixed(1)},${y(0)} ${pts} ${x(n - 1).toFixed(1)},${y(0)}" fill="${ser.cor}" opacity="0.12"/>` : "";
    const pontos = n <= 36 ? ser.pontos.map((v, i) =>
      `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.2" fill="#fff" stroke="${ser.cor}" stroke-width="2"><title>${esc(rotulos[i])}: ${v}</title></circle>`).join("") : "";
    return area + `<polyline points="${pts}" fill="none" stroke="${ser.cor}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"${ser.tracejado ? ' stroke-dasharray="7 5"' : ""}/>` + pontos +
      `<text x="${x(n - 1) - 4}" y="${y(ser.pontos[n - 1]) - 9}" text-anchor="end" font-size="14" font-weight="700" fill="${ser.cor}">${ser.pontos[n - 1]}</text>`;
  }).join("");
  const legenda = series.map(ser =>
    `<span><i class="grafico-traco ${ser.classe || ""}" style="border-top-color:${ser.cor}"></i>${esc(ser.nome)}</span>`).join("");
  return `<div class="grafico-cartao"><h3>${esc(titulo)}</h3><p class="grafico-sub">${sub}</p>` +
    `<svg class="grafico-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">${grade}${linhas}${rotX}</svg>` +
    `<div class="grafico-legenda">${legenda}</div></div>`;
}
function graficoSelecao(folhasItem, prazoFallback, eixoId) {
  const folhas = [...new Map((folhasItem || []).map(i => [i.id, i])).values()];
  const total = M.itens.filter(i => !mFilhas(i).length); // folhas da base, órfã incluída (igual à gestão)
  const feitas = folhas.filter(mFeito).length;
  const prazoDe = i => gMesDe(i.prazo) || gMesDe(prazoFallback);
  const execucaoDe = i => mFeito(i) ? (gMesDe(i.data_conclusao) || gMesDe(i.atualizado_em)) : null;
  const comPrazo = folhas.filter(i => prazoDe(i));
  const concluidas = folhas.filter(mFeito);
  const comDataExecucao = concluidas.filter(i => execucaoDe(i));
  if (!folhas.length || (!comPrazo.length && !comDataExecucao.length)) {
    return `<div class="grafico-cartao"><h3>Prazo × executado</h3>` +
      `<p class="grafico-sub">Estado atual: ${feitas} de ${folhas.length} entrega(s)-folha feita(s). ` +
      `Sem prazo nem data de conclusão nas entregas, a linha temporal não é desenhada — data não se inventa.</p></div>`;
  }
  const semData = concluidas.filter(i => !execucaoDe(i)).length;
  // O controle começa na primeira ação datada (conclusão de 2025 entra em
  // 2025), não no ano do prazo futuro.
  const mesesItem = [...comPrazo.map(prazoDe), ...comDataExecucao.map(execucaoDe)].sort();
  let ini = mesesItem[0], fim = mesesItem[mesesItem.length - 1];
  if (ini === fim) { ini = gSomaMes(ini, -1); fim = gSomaMes(fim, 1); }
  const meses = gMesesEntre(ini, fim);
  const acum = (arr, dataDe) => meses.map(m => arr.filter(i => dataDe(i) && dataDe(i) <= m).length);
  return graficoLinhaSel("Prazo × executado",
    `Executado atual: ${feitas} de ${folhas.length} entrega(s)-folha feita(s) (${folhas.length ? Math.round(feitas / folhas.length * 100) : 0}%). Entregas-folha acumuladas por mês: ${comPrazo.length} de ${folhas.length} deste item com prazo` +
    (prazoFallback && folhas.some(i => !gMesDe(i.prazo)) ? " (folha sem prazo usa o prazo do item selecionado)" : "") +
    `; total geral = ${total.length} entregas-folha do sistema. Executado = concluídas pela data de conclusão registrada (sem ela, pela última atualização)` +
    (semData ? ` (${semData} concluída(s) sem data fora da linha)` : "") + `. Período desde ${gRotuloMes(ini)}, primeira ação datada deste item.`,
    meses.map(gRotuloMes),
    [{ nome: "Total geral (prazo acumulado)", cor: "#c9a227", tracejado: true, classe: "meta ouro",
       pontos: acum(total, i => gMesDe(i.prazo)) },
     { nome: "Prazo acumulado deste item", cor: "#262262", tracejado: true, classe: "meta",
       pontos: acum(comPrazo, prazoDe) },
     { nome: "Executado deste item", cor: corEixo(eixoId || (folhas[0] || {}).eixo), area: true, classe: "executado",
       pontos: acum(concluidas, execucaoDe) }]);
}
const codIndicador = c => String(c || "").split(" ")[0];
function indicadorHTML(cod) {
  const codigo = codIndicador(cod);
  const ind = (D.indicadores || []).find(i => i.codigo === codigo);
  const ligados = M.itens.filter(i => (i.indicadores || []).some(c => codIndicador(c) === codigo));
  const folhas = ligados.flatMap(i => mFolhas([i]));
  return `<div class="ficha-cab"><span class="tag">Indicador IGMA</span><span class="tag">${esc(codigo)}</span></div>
    <h3>${esc(ind ? ind.nome || ind.indicador || codigo : codigo)}</h3>
    <p class="ajuda">Régua de medição (metodologia IGMA), não o objetivo. O gráfico soma as entregas-folha das metas e ações ligadas a este indicador.</p>
    ${graficoSelecao(folhas, null)}
    <h4>Metas e ações ligadas (${ligados.length})</h4>
    ${ligados.length ? `<ul class="ficha-filhas">${ligados.map(f =>
      `<li><button type="button" class="link-botao" data-ficha="${esc(f.id)}">${esc(codDe(f))} · ${esc(titDe(f))}</button> — ${mAndamentoTxt(f)}${referenciaEntregaHTML(f)}</li>`).join("")}</ul>`
      : "<p>Nenhuma meta ou ação ligada a este indicador no acompanhamento.</p>"}`;
}

const enc = encodeURIComponent;
function migalhasGen(partes) { // [[rótulo, href|null], ...]
  return `<nav class="migalhas" aria-label="Caminho">${partes.map(([r, h]) =>
    h ? `<a href="${h}">${esc(r)}</a>` : `<span aria-current="page">${esc(r)}</span>`).join(' <span aria-hidden="true">›</span> ')}</nav>`;
}
const cardNav = (href, comp, tit, extra = "", estilo = "") =>
  `<a class="cartao-texto nav-card" href="${href}"${estilo ? ` style="${estilo}"` : ""}><span class="complemento">${esc(comp)}</span><h4>${esc(tit)}</h4>${extra}<span class="nav-seta" aria-hidden="true">→</span></a>`;
function cardsEixos(A, base) {
  return `<div class="grade-cartoes eixos-grade">${A.map(x => { const u = x.metas.flatMap(unidadesDe);
    return cardNav(`${base}/${enc(x.id)}`, x.id === "SEM" ? "—" : "Eixo " + x.id.replace("E", ""), x.nome,
      `<p>${x.metas.length} metas/grupos · ${u.length} entregas-folha</p>${barraM(u)}<div class="ods-linha">${odsChips(odsUniao(x.metas.flatMap(mm => [mm.item, ...mFolhas(mm.acoes)].filter(Boolean))))}</div>`, estiloEixo(x.id)); }).join("")
    || "<p>Nenhum eixo com metas neste recorte.</p>"}</div>`;
}
function cardsMetas(e, base) {
  if (!e.metas.length) return "<p>Nenhuma meta neste eixo neste recorte.</p>";
  return `<div class="grade-cartoes arvore-recuo">${e.metas.map(x => { const u = unidadesDe(x);
    return cardNav(`${base}/${enc(x.id)}`, "Meta " + codDe(x), x.titulo,
      `${seloPlano(x.item)}<p>${x.semAcoes ? "meta sem ações cadastradas" : u.length + " entregas-folha"}</p><p class="ajuda">${esc(rotuloIndicador(x.indicador))}</p>${x.item ? `<div class="barra"><i style="width:${mPct(x.item)}%"></i></div><p class="detalhe">${mAndamentoTxt(x.item)}</p>` : barraM(u)}<div class="ods-linha">${odsChips([...new Set([...(x.ods || []), ...odsUniao([x.item, ...mFolhas(x.acoes)].filter(Boolean))])].sort((a, b) => a - b))}</div>`, estiloEixo(e.id)); }).join("")}
    </div>`;
}
function listaAcoes(acoes, base) {
  return `<div class="lista-acoes arvore-recuo">${acoes.map(a => { const [cl, st] = mStatusExibicao(a);
    return `<article class="acao-linha" style="${estiloEixo(a.eixo)}"><span class="st-m st-${cl}">${st}</span>
      <span class="acao-tit"><a href="${base}/${enc(a.id)}"><b>${esc(codDe(a))}</b> ${esc(titDe(a))}</a> ${seloPlano(a)}</span>
      <span class="acao-meta">Ação · ${esc(caminhoArvore(a))}</span>
      <span class="acao-meta">${chip(nomeUnidade(a.secretaria))} · prazo ${mData(a.prazo)} · ${mAndamentoTxt(a)}</span>
      ${referenciaEntregaHTML(a)}
      <span class="ods-linha">${odsChips(odsDe(a))}</span></article>`; }).join("") || "<p>Nenhuma ação aqui.</p>"}</div>`;
}
function nivelAcao(a, mig) {
  const subs = mFilhas(a);
  return mig + `<h3>${esc(codDe(a))} · ${esc(titDe(a))}</h3><div class="ods-linha">${odsChips(odsDe(a))}</div>${seloPlano(a)}
    <p><button type="button" class="btn btn-contorno-escuro" data-ficha="${esc(a.id)}">Ver a ficha completa</button></p>
    <p class="texto-largo"><b>Objetivo (interesse público):</b> ${esc(objetivoPublicoDe(a))}</p>
    <p class="texto-largo"><b>Andamento:</b> ${mAndamentoTxt(a)}</p>
    ${referenciaEntregaHTML(a, true)}
    <div class="barra" style="height:10px;background:#e8e7f2;border-radius:9px;overflow:hidden;max-width:560px"><i style="display:block;height:100%;background:#1f6b3a;width:${mPct(a)}%"></i></div>
    <p class="texto-largo"><b>Árvore:</b> ${esc(caminhoArvore(a))}</p>
    ${subs.length ? `<h4>Subações</h4><div class="lista-acoes arvore-recuo">${subs.map(x => { const [cl, st] = mStatus(x);
      return `<article class="acao-linha"><span class="st-m st-${cl}">${st}</span>
        <span class="acao-tit"><button type="button" class="link-botao" data-ficha="${esc(x.id)}"><b>${esc(codDe(x))}</b> ${esc(titDe(x))}</button></span>
        <span class="acao-meta">Subação · ${esc(caminhoArvore(x))}</span>
        <span class="acao-meta">${chip(nomeUnidade(x.secretaria))} · prazo ${mData(x.prazo)}</span>
        ${referenciaEntregaHTML(x)}
        <span class="ods-linha">${odsChips(odsDe(x))}</span></article>`; }).join("")}</div>`
    : `<p class="ajuda">Esta ação ainda não tem subações cadastradas. Subação é o passo pequeno e verificável que alimenta a ação, a meta e o KPI — cadastra-se na área restrita de gestão.</p>`}`;
}
function buscaHTML() {
  const secs = [...new Set(M.itens.map(secCod).filter(Boolean))].sort((a, b) => (P.NUMERO_SECRETARIA[a] || "99").localeCompare(P.NUMERO_SECRETARIA[b] || "99"));
  const contOds = {}; M.itens.forEach(i => odsDe(i).forEach(n => contOds[n] = 1));
  return `<div class="filtros">
      <input id="ap-busca" type="search" placeholder="Buscar por título, código, secretaria, objetivo…">
      <select id="ap-eixo"><option value="">Eixo: todos</option>${M.eixos.map(e => `<option value="${esc(e.id)}">${esc(e.id)} · ${esc(e.nome)}</option>`).join("")}</select>
      <select id="ap-sec"><option value="">Secretaria: todas</option>${secs.map(u => `<option value="${esc(u)}">${esc(nomeUnidade(u))}</option>`).join("")}</select>
      <select id="ap-origem"><option value="">Origem: todas</option>
        <option value="plano_governo">Pactuada no Plano de Governo</option>
        <option value="premio_igma">Metodologia IGMA (indicadores)</option>
        <option value="lancamento">Lançada no sistema</option></select>
      <select id="ap-ods"><option value="">ODS: todas</option>${Object.keys(contOds).sort((a, b) => a - b).map(n => `<option value="${n}">ODS ${n}</option>`).join("")}</select>
      <select id="ap-status"><option value="">Status: todos</option>
        <option value="feito">Feito</option><option value="parcial">Parcial (com %)</option><option value="nao">Não feito</option>
        <option value="atraso">Prazo vencido</option><option value="susp">Suspenso</option></select>
      <span id="ap-contador"></span></div>
    <div id="ap-lista" class="lista-acoes"><p class="ajuda">Digite ou escolha um filtro para ver as metas, ações e subações.</p></div>`;
}
function ligarBusca() {
  const desenhar = () => {
    const q = norm($("#ap-busca").value).split(/\s+/).filter(Boolean);
    const f = { e: $("#ap-eixo").value, s: $("#ap-sec").value, o: $("#ap-origem").value,
      ods: +$("#ap-ods").value || 0, st: $("#ap-status").value };
    if (!q.length && !f.e && !f.s && !f.o && !f.ods && !f.st) {
      $("#ap-contador").textContent = "";
      $("#ap-lista").innerHTML = `<p class="ajuda">Digite ou escolha um filtro para ver as metas, ações e subações.</p>`; return;
    }
    const r = M.itens.filter(i => {
      const alvo = norm([i.id, i.titulo, i.entregavel, objetivoPublicoDe(i), i.compromisso,
        i.secretaria, nomeUnidade(i.secretaria), (i.corresponsaveis || []).join(" "),
        i.secretario_responsavel, i.origem, i.referencia_empenho, i.data_conclusao, i.observacao,
        {meta:"meta",acao:"acao",subacao:"subacao"}[i.nivel] || "acao",
        i.eixo, (i.indicadores || []).join(" "), odsDe(i).map(n => "ods " + n).join(" ")].join(" "));
      return q.every(t => alvo.includes(t)) && (!f.e || i.eixo === f.e)
        && (!f.s || secCod(i) === f.s) && (!f.o || i.origem === f.o)
        && (!f.ods || odsDe(i).includes(f.ods)) && (!f.st || mStatusExibicao(i)[0] === f.st);
    });
    $("#ap-contador").textContent = `${r.length} de ${M.itens.length}`;
    $("#ap-lista").innerHTML = r.map(a => { const [cl, st] = mStatusExibicao(a);
      return `<article class="acao-linha"><span class="st-m st-${cl}">${st}</span>
        <span class="acao-tit"><button type="button" class="link-botao" data-ficha="${esc(a.id)}"><b>${esc(codDe(a))}</b> ${esc(titDe(a))}</button> ${seloPlano(a)}</span>
        <span class="acao-meta">${esc(caminhoArvore(a))}</span>
        <span class="acao-meta">${{meta:"Meta",acao:"Ação",subacao:"Subação"}[a.nivel] || "Ação"} · ${chip(nomeUnidade(a.secretaria))} · prazo ${mData(a.prazo)} · ${mAndamentoTxt(a)}</span>
        ${referenciaEntregaHTML(a)}
        <span class="ods-linha">${odsChips(odsDe(a))}</span></article>`; }).join("")
      || `<p class="ajuda">Nenhuma meta, ação ou subação com esses filtros.</p>`;
  };
  ["ap-busca", "ap-eixo", "ap-sec", "ap-origem", "ap-ods", "ap-status"].forEach(id =>
    document.getElementById(id)?.addEventListener("input", desenhar));
}

async function vMetas() {
  $("#app").innerHTML = heroInterno("met", "Do eixo à subação", "Eixos, metas, ações e subações", "Escolha um caminho e vá ampliando: eixo, meta, ação, subação e ficha. Cada meta e ação existe pelo interesse público — nunca para garantir prêmio; indicadores externos (IGMA) são só a régua de medição do KPI.")
    + `<section class="bloco" id="metasBloco"><p class="aviso">Carregando metas e ações…</p></section>`;
  try { await carregarMetas(); } catch (e) {
    $("#metasBloco").innerHTML = `<p class="aviso"><strong>Não foi possível ler as metas e ações no Firebase.</strong> ${esc(e.message)}. Recarregue em instantes.</p>`; return;
  }
  let partes = location.hash.replace("#", "").split("/").slice(1).map(decodeURIComponent).filter(Boolean);
  // link antigo #tmetas/E1[/META] → #tmetas/eixo/E1[/META]
  if (partes.length && !["eixo", "sec", "ods", "busca"].includes(partes[0])) {
    location.replace("#tmetas/eixo/" + partes.map(enc).join("/")); return;
  }
  if (partes.length) requestAnimationFrame(() => document.getElementById("metasBloco")?.scrollIntoView({ block: "start" }));
  const rodape = `<p class="ajuda">Classificação de eixo e ODS proposta pelo CGGI, em validação. Andamento: a folha (subação ou ação sem subações) é feita ou não feita; quem tem filhas mostra o percentual calculado de baixo para cima — 1 de 5 subações feitas é ação 20% concluída, e a meta é a média das suas ações. Dados lidos em ${mData(M.lido)} ${String(M.lido).slice(11, 16)}.</p>`;
  const B = $("#metasBloco"), raiz = [["Eixos, metas e ações", "#tmetas"]];

  if (!partes.length) { // nível 0: só os caminhos, página curta
    const folhas = M.itens.filter(i => !mFilhas(i).length);
    const conc = folhas.filter(mFeito).length;
    B.innerHTML = migalhasGen([["Eixos, metas e ações", null]]) + `
      <p class="texto-largo">${M.itens.length} itens acompanhados (${M.itens.filter(i=>i.nivel==="meta").length} metas · ${M.itens.filter(i=>i.nivel!=="meta"&&i.nivel!=="subacao").length} ações · ${M.itens.filter(i=>i.nivel==="subacao").length} subações) · ${conc}/${folhas.length} entregas feitas (${folhas.length ? Math.round(conc / folhas.length * 100) : 0}%). Escolha como ampliar:</p>
      <div class="grade-cartoes">
        ${cardNav("#tmetas/eixo", "Caminho 1", "Por eixo", `<p>Eixo → meta → ação → subação</p>`)}
        ${cardNav("#tmetas/sec", "Caminho 2", "Por secretaria", `<p>Secretaria → eixo → meta → ação → subação</p>`)}
        ${cardNav("#tmetas/ods", "Caminho 3", "Por ODS", `<p>ODS → eixo → meta → ação → subação</p>`)}
        ${cardNav("#tmetas/busca", "Caminho 4", "Buscar", `<p>Busca textual e filtros em metas, ações e subações</p>`)}
      </div>` + rodape;
    return;
  }

  if (partes[0] === "busca") {
    B.innerHTML = migalhasGen([...raiz, ["Buscar", null]]) + `<h3>Buscar metas, ações e subações</h3>` + buscaHTML() + rodape;
    ligarBusca(); return;
  }

  // Recorte conforme o caminho: eixo (tudo), sec (secretaria), ods (ODS)
  let filtro = () => true, base = "#tmetas/eixo", mig = [...raiz, ["Por eixo", "#tmetas/eixo"]], resto = partes.slice(1);
  if (partes[0] === "sec") {
    const cod = partes[1];
    if (!cod) {
      const secs = [...new Set(M.itens.map(secCod).filter(Boolean))]
        .sort((a, b) => (P.NUMERO_SECRETARIA[a] || "99").localeCompare(P.NUMERO_SECRETARIA[b] || "99"));
      B.innerHTML = migalhasGen([...raiz, ["Por secretaria", null]]) + `<h3>Secretarias</h3>
        <div class="grade-cartoes">${secs.map(u => { const x = M.itens.filter(i => secCod(i) === u);
          const f = x.filter(i => !mFilhas(i).length); // folha conta na secretaria dela, não na da mãe
          return cardNav(`#tmetas/sec/${enc(u)}`, "Secretaria", nomeUnidade(u),
            `<p>${x.filter(i => i.nivel === "meta").length} metas · ${x.filter(i => i.nivel !== "meta").length} ações e subações</p>${barraM(f)}`); }).join("")}</div>` + rodape;
      return;
    }
    const codCanonico = P.codigoSecretaria(cod).split(":")[0];
    filtro = i => secCod(i) === codCanonico; base = `#tmetas/sec/${enc(codCanonico)}`;
    mig = [...raiz, ["Por secretaria", "#tmetas/sec"], [nomeUnidade(codCanonico), base]];
    resto = partes.slice(2);
  } else if (partes[0] === "ods") {
    const n = +partes[1] || 0;
    if (!n) {
      const cont = {}; M.itens.forEach(i => odsDe(i).forEach(x => cont[x] = (cont[x] || 0) + 1));
      B.innerHTML = migalhasGen([...raiz, ["Por ODS", null]]) + `<h3>Objetivos de Desenvolvimento Sustentável</h3>
        <div class="grade-cartoes">${Object.keys(cont).sort((a, b) => a - b).map(x =>
          cardNav(`#tmetas/ods/${x}`, `ODS ${x}`, ODS_NOME[x] || "ODS " + x, `<p>${cont[x]} metas, ações e subações</p>`)).join("")}</div>
        <p class="ajuda">Toda meta, ação e subação tem ODS selecionada; faltando no item, herda da meta ou da área/eixo.</p>` + rodape;
      return;
    }
    filtro = i => odsDe(i).includes(n); base = `#tmetas/ods/${n}`;
    mig = [...raiz, ["Por ODS", "#tmetas/ods"], [`ODS ${n} · ${ODS_NOME[n] || ""}`, base]];
    resto = partes.slice(2);
  }

  const A = arvore(filtro);
  const [eId, mId, aId] = resto;
  if (!eId) { // eixos do recorte
    B.innerHTML = migalhasGen(mig.map((p, i) => i === mig.length - 1 ? [p[0], null] : p))
      + `<h3>Eixos</h3>` + cardsEixos(A, base) + rodape;
    return;
  }
  const e = A.find(x => x.id === eId);
  if (!e) { B.innerHTML = migalhasGen(mig) + `<p class="aviso">Eixo não encontrado neste recorte. <a href="${base}">Voltar aos eixos</a>.</p>`; return; }
  const nomeE = e.id === "SEM" ? e.nome : e.id + " · " + e.nome;
  if (!mId) { // metas do eixo
    B.innerHTML = migalhasGen([...mig, [nomeE, null]]) + `<h3>${esc(e.nome)}</h3>
      ${e.pilares ? `<p class="texto-largo">Pilares do IGMA: ${esc(e.pilares)}</p>` : ""}` + cardsMetas(e, `${base}/${enc(e.id)}`) + rodape;
    return;
  }
  const m = e.metas.find(x => x.id === mId);
  if (!m) { B.innerHTML = migalhasGen([...mig, [nomeE, `${base}/${enc(e.id)}`]]) + `<p class="aviso">Meta não encontrada neste recorte. <a href="${base}/${enc(e.id)}">Voltar às metas</a>.</p>`; return; }
  const baseMeta = `${base}/${enc(e.id)}/${enc(m.id)}`;
  if (!aId) { // ações da meta
    const lista = m.semAcoes ? [m.item] : m.acoes;
    B.innerHTML = migalhasGen([...mig, [nomeE, `${base}/${enc(e.id)}`], [`Meta ${codDe(m)} · ${m.titulo}`, null]])
      + `<h3>Meta ${esc(codDe(m))} · ${esc(m.titulo)}</h3>
      ${m.item ? `<p><button type="button" class="btn btn-contorno-escuro" data-ficha="${esc(m.item.id)}">Ver a ficha da meta</button></p>
        <p class="texto-largo"><b>Objetivo (interesse público):</b> ${esc(objetivoPublicoDe(m.item))}</p>`
      : `<p class="ajuda">Meta de agrupamento pelo objetivo: reúne ações do Plano de Governo e entregas ainda sem meta-mãe própria neste eixo. O selo indica as pactuadas no Plano de Governo.</p>`}
      <p class="texto-largo"><b>Árvore:</b> Eixo ${esc(String(e.id).replace(/^E/, ""))} → Meta ${esc(codDe(m))} → ações → subações. <span class="ajuda">${esc(rotuloIndicador(m.indicador))} (atributo da meta, não nível da árvore).</span></p>
      <p class="texto-largo"><b>ODS da meta</b> (soma das ODS das ações): ${odsChips([...new Set([...(m.ods || []), ...odsUniao([m.item, ...m.acoes].filter(Boolean))])].sort((a, b) => a - b))}</p>`
      + listaAcoes(lista, baseMeta) + rodape;
    return;
  }
  const a = M.itens.find(x => x.id === aId);
  if (!a) { B.innerHTML = migalhasGen([...mig, [nomeE, `${base}/${enc(e.id)}`], [`Meta ${codDe(m)} · ${m.titulo}`, baseMeta]]) + `<p class="aviso">Ação não encontrada. <a href="${baseMeta}">Voltar às ações</a>.</p>`; return; }
  B.innerHTML = nivelAcao(a, migalhasGen([...mig, [nomeE, `${base}/${enc(e.id)}`], [`Meta ${codDe(m)} · ${m.titulo}`, baseMeta], [`${codDe(a)} · ${titDe(a)}`, null]])) + rodape;
}
const nomeUnidade = cod => cod ? P.rotuloSecretaria(cod) : "—";
const nomeIndicador = cod => { const x = D.indicadores.find(i => i.codigo === String(cod).split(" ")[0]); return x ? `${x.codigo} · ${x.nome}` : cod; };

function fichaHTML(i) {
  const [cl, st] = mStatusExibicao(i), filhas = mFilhas(i);
  const comp = i.compromisso ? D.compromissos.find(c => c.codigo === i.compromisso) : null;
  const mae = i.nivel === "subacao" ? M.itens.find(x => x.id === i.acao_pai) : i.meta_pai ? M.itens.find(x => x.id === i.meta_pai) : null;
  const inds = (i.indicadores || []).length ? i.indicadores : (mae?.indicadores || []); // ação herda os indicadores da meta
  const kpis = (i.kpis || []).length ? i.kpis.map(k => `<li><b>${mDef(k.nome)}</b> — base ${mDef(k.linha_base)} · atual ${mDef(k.valor_atual)} · meta ${mDef(k.meta)} ${esc(k.unidade || "")}${k.fonte ? ` · fonte: ${esc(k.fonte)}` : ""}</li>`).join("")
    : inds.length ? inds.map(c => `<li><button type="button" class="link-botao" data-indicador="${esc(c)}" title="Ver gráfico do indicador">${esc(nomeIndicador(c))}</button> <span class="ajuda">(indicador do IGMA${mae && !(i.indicadores || []).length ? " da meta" : ""}; linha de base e meta a definir)</span></li>`).join("") : "<li>KPI a definir</li>";
  const odsN = n => { const o = M.ods.find(x => x.numero === n); return o ? `ODS ${n} · ${esc(o.nome)}` : `ODS ${n}`; };
  const odsLista = filhas.length ? [...new Set([...odsDe(i), ...odsUniao(mFolhas(filhas))])].sort((a, b) => a - b) : odsDe(i);
  return `<div class="ficha-cab"><span class="st-m st-${cl}">${st}</span><span class="tag">${{meta:"Meta",acao:"Ação",subacao:"Subação"}[i.nivel] || "Ação"} ${esc(codDe(i))}</span>${i.eixo ? `<span class="tag tag-eixo" style="${estiloEixo(i.eixo)}">${esc(i.eixo)}</span>` : ""}${seloPlano(i)}</div>
    <h3>${esc(codDe(i))} · ${esc(titDe(i))}</h3>
    <div class="objetivo-publico"><span>Objetivo (interesse público)</span><p>${esc(objetivoPublicoDe(i))}</p></div>
    ${referenciaEntregaHTML(i, true)}
    <dl class="ficha-dl">
      <dt>O que é</dt><dd>${esc(titDe(i))}${i.entregavel ? `<br><span class="ajuda">Entregável: ${esc(i.entregavel)}</span>` : ""}</dd>
      <dt>Para que serve</dt><dd>${i.origem === "plano_governo" ? `Meta pactuada no Plano de Governo${i.compromisso ? ` (compromisso <b>${esc(i.compromisso)}</b>)` : ""}: compromisso assumido publicamente com a população, acompanhado aqui pelo seu resultado.` : mae ? `Contribui para a meta <button type="button" class="link-botao" data-ficha="${esc(mae.id)}">${esc(codDe(mae))} · ${esc(titDe(mae))}</button>. Os indicadores abaixo são a régua de medição (metodologia IGMA), não o objetivo.` : i.origem === "premio_igma" ? "Acompanhada com indicadores de metodologia externa (IGMA) como régua de medição; o objetivo é o interesse público acima." : mDef(i.observacao)}${i.observacao && i.origem === "plano_governo" ? `<br><span class="ajuda">${esc(i.observacao)}</span>` : ""}</dd>
      <dt>KPI</dt><dd><ul class="ficha-kpi">${kpis}</ul></dd>
      <dt>Andamento</dt><dd>${mAndamentoTxt(i)}<div class="barra" style="height:10px;background:#e8e7f2;border-radius:9px;overflow:hidden;max-width:420px;margin-top:6px"><i style="display:block;height:100%;background:#1f6b3a;width:${mPct(i)}%"></i></div>${filhas.length ? '<span class="ajuda">Percentual calculado de baixo para cima, peso igual por ' + (i.nivel === "meta" ? "ação" : "subação") + '; a folha continua feita ou não feita.</span>' : ""}</dd>
      <dt>Orçamento</dt><dd>${mValor(i.valor_disponibilizado)}</dd>
      <dt>Data de entrada</dt><dd>${mData(i.criado_em)}</dd>
      <dt>Prazo</dt><dd>${mData(i.prazo)}</dd>
      <dt>Última atualização</dt><dd>${mData(i.atualizado_em)}</dd>
      <dt>Setor responsável</dt><dd>${chip(nomeUnidade(i.secretaria))}${(i.corresponsaveis || []).length ? ` · corresponsáveis: ${i.corresponsaveis.map(u => esc(nomeUnidade(u))).join(", ")}` : ""}</dd>
      <dt>Responsável</dt><dd>${mDef(i.secretario_responsavel)}</dd>
      <dt>Evidência</dt><dd>${i.tem_evidencia ? "registrada" : "não registrada"}</dd>
      ${i.lat != null && i.lng != null ? `<dt>Localização</dt><dd>${esc(i.lat + ", " + i.lng)}${i.gps_padrao ? ' <span class="ajuda">(coordenada padrão da Prefeitura)</span>' : ""}</dd>` : ""}
      <dt>ODS</dt><dd>${odsLista.map(n => `<span class="ods-chip ods-${n}">${odsN(n)}</span>`).join(" ")}${i.nivel === "meta" && filhas.length ? '<br><span class="ajuda">Meta: soma das ODS das suas ações.</span>' : ""}</dd>
    </dl>
    ${graficoSelecao(mFolhas([i]), i.prazo, i.eixo)}
    ${filhas.length ? `<h4>${i.nivel === "meta" ? "Ações desta meta" : "Subações desta ação"}</h4><ul class="ficha-filhas">${filhas.map(f => `<li><button type="button" class="link-botao" data-ficha="${esc(f.id)}">${esc(codDe(f))} · ${esc(titDe(f))}</button> — ${mAndamentoTxt(f)}${referenciaEntregaHTML(f)}</li>`).join("")}</ul>` : ""}
    <p class="ajuda">Dados pessoais (nome e e-mail de quem executa) e evidências ficam na <a href="acompanhamento.html?gestao=1#vRes">área restrita de gestão</a>.</p>`;
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-indicador]"); if (!b) return;
  try { await carregarMetas(); } catch (e) { return; }
  let d = document.getElementById("dlgFicha");
  if (!d) {
    document.body.insertAdjacentHTML("beforeend", `<dialog id="dlgFicha" class="ficha" aria-labelledby="fichaTit"><div class="ficha-corpo" id="fichaCorpo"></div>
      <form method="dialog" class="ficha-acoes"><button class="btn btn-amarelo" value="fechar">Fechar</button></form></dialog>`);
    d = document.getElementById("dlgFicha");
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
  }
  document.getElementById("fichaCorpo").innerHTML = indicadorHTML(b.dataset.indicador);
  document.querySelector("#fichaCorpo h3")?.setAttribute("id", "fichaTit");
  if (!d.open) d.showModal();
  d.scrollTop = 0;
});
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-ficha]"); if (!b || !M.itens) return;
  const i = M.itens.find(x => x.id === b.dataset.ficha); if (!i) return;
  let d = document.getElementById("dlgFicha");
  if (!d) {
    document.body.insertAdjacentHTML("beforeend", `<dialog id="dlgFicha" class="ficha" aria-labelledby="fichaTit"><div class="ficha-corpo" id="fichaCorpo"></div>
      <form method="dialog" class="ficha-acoes"><button class="btn btn-amarelo" value="fechar">Fechar</button></form></dialog>`);
    d = document.getElementById("dlgFicha");
    d.addEventListener("click", e => { if (e.target === d) d.close(); }); // clique fora fecha
  }
  document.getElementById("fichaCorpo").innerHTML = fichaHTML(i);
  document.querySelector("#fichaCorpo h3")?.setAttribute("id", "fichaTit");
  if (!d.open) d.showModal();
  d.scrollTop = 0;
});

// Bloqueio (18/12/2026): a página principal exige login prévio com perfil.
// Sem login, volta para entrada.html; logado sem perfil, mostra "sem acesso"
// sem carregar dado nenhum. Visualizador vê tudo e não edita (sem botões de edição).
(async function iniciarProtegido() {
  let acesso;
  try { acesso = await import("./js/acesso.js"); }
  catch (e) { $("#app").innerHTML = `<p class="aviso"><strong>Não consegui conferir o acesso</strong> (${esc(e.message)}). Recarregue a página.</p>`; return; }
  const s = await acesso.exigirLogin();
  if (!s) return; // redirecionando para a entrada
  if (!s.papel) {
    $("#app").innerHTML = `<section class="bloco"><p class="aviso"><strong>Sem acesso ao sistema.</strong>
      Você entrou como ${esc(s.user.email)}, mas este e-mail ainda não tem perfil liberado.
      Peça a liberação ao CGGI ou <a href="entrada.html">volte à página de entrada</a>.</p></section>`;
    return;
  }
  window.CONVERGE_PAPEL = s.papel;
  window.CONVERGE_SECRETARIA = (s.perfil && s.perfil.secretaria) || null;
  window.CONVERGE_SO_O_SEU = true; // até ler config/acesso: falha fechado
  window.CONVERGE_GRUPOS = (s.perfil && s.perfil.grupos) || [];
  const quem = document.querySelector("#cabecalho-quem");
  if (quem) quem.textContent = `${s.user.email} · ${{ admin: "gestão", visualizador: "visualização", secretaria: "secretaria — só o seu" }[s.papel]}`;
  const sair = document.querySelector("#acao-sair");
  if (sair) { sair.hidden = false; sair.onclick = () => acesso.sair(); }
  const lancar = document.querySelector("#acao-lancar");
  if (lancar) lancar.hidden = s.papel !== "admin";
  carregar().catch(e => {
    $("#app").innerHTML = `<p class="aviso"><strong>Não consegui carregar os dados</strong> (${esc(e.message)}). Rode um servidor local na pasta do projeto — ver README — em vez de abrir o arquivo direto.</p>`;
  });
})();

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
