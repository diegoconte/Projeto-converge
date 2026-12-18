// Projeto Converge – acompanhamento (visão pública + restrita)
// Dados: só Firestore — `itens`, `secretarias`, `compromissos` e `config/acompanhamento` (eixos e ODS). Sem arquivo de reserva.
// Dados restritos: Firestore coleção `itens_privado/{id}` (responsável, prioridade, evidência, histórico)
// e perfis em `usuarios/{email}` = { perfil: "admin" | "secretaria", secretaria: "SSA" }.
// Configuração do Firebase: js/firebase-config.js deve exportar `firebaseConfig` (o mesmo da lancamento.html).

const FBV = "https://www.gstatic.com/firebasejs/10.12.2/";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// Data LOCAL (Brasília), não UTC: com toISOString, depois das 21h o sistema já "vivia" no dia seguinte
// e marcava atraso um dia antes.
const HOJE = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)(new Date());

// Cores das unidades – ESPECIFICACAO-VISUAL-v2.md, seção 2
const COR = { GAB: ["#262262", "#fff"], SGG: ["#3d3aa0", "#fff"], SPL: ["#0d4527", "#fff"], SFZ: ["#37474f", "#fff"], SAD: ["#546e7a", "#fff"],
  SDSH: ["#00695c", "#fff"], SDR: ["#4e6b1a", "#fff"], SDE: ["#0d5876", "#fff"], SSA: ["#1f6b3a", "#fff"], SED: ["#8a6500", "#fff"],
  SECJL: ["#c9a227", "#1d1b3a"], SILT: ["#1f3fbf", "#fff"] };
const STATUS = { nao_iniciado: "Não feito", em_andamento: "Não feito", concluido: "Feito", atrasado: "Atrasado", suspenso: "Suspenso" }; // binário; "em_andamento" é legado
const DEST = {
  acompanhamento: ["Acompanhamento (cobrável)", "#1f6b3a", "Entrega, resultado ou estudo: vira item com prazo, responsável e evidência."],
  principio: ["Princípio do plano", "#262262", "Diretriz que orienta as ações. Não vira meta."],
  indicador_de_servico: ["Indicador de serviço", "#546e7a", "Rotina ou manutenção: acompanhada por indicador do serviço, não por entrega."],
  contrapartida: ["Contrapartida", "#b8860b", "Parceria ou incentivo: cobra-se a contrapartida e o repasse, não o resultado do parceiro."],
  decisao_cggi: ["Decisão do CGGI", "#37474f", "Item a revisar ou retirar, conforme decisão do Comitê."]
};

const S = { itens: [], eixos: [], sec: {}, comp: [], priv: {}, user: null, perfil: null, fb: null, fonte: "" };
const uKey = u => (u || "").split(":")[0];
const uNome = u => { if (!u) return "Sem unidade"; const x = S.sec[u]; return x ? x.nome : u; };
const uCurto = u => uNome(u).replace("Secretaria de ", "").replace("Secretaria-Geral de Governo", "Secretaria-Geral");
const chip = u => { const [c, t] = COR[uKey(u)] || ["#546e7a", "#fff"]; return `<span class="ch" style="--c:${c};--ct:${t}">${esc(uCurto(u))}</span>`; };
const stOf = i => (i.status !== "concluido" && i.status !== "suspenso" && i.prazo && i.prazo < HOJE) ? "atrasado" : (i.status || "nao_iniciado");
const odsChips = v => (v || []).map(n => { const o = (S.ods || []).find(x => x.numero === n); return `<span class="ods-chip ods-${n}" title="ODS ${n}${o ? " · " + esc(o.nome) : ""}">ODS ${n}</span>`; }).join("");
// Andamento binário (decisão do Diego, 18/12/2026): ação é feito ou não feito;
// percentual é calculado de baixo para cima, peso igual, nunca digitado.
const feito = i => i.status === "concluido";
function pctOf(i) {
  if (i.nivel === "meta") { const f = S.itens.filter(x => x.meta_pai === i.id);
    return f.length ? Math.round(f.filter(feito).length / f.length * 100) : (feito(i) ? 100 : 0); }
  return feito(i) ? 100 : 0;
}
// Unidades de contagem: ações + metas SEM ações filhas (ex.: as 8 metas do Plano de Governo,
// que antes ficavam fora de todos os percentuais). Meta com filhas é medida pelas filhas.
const temFilhas = id => S.itens.some(x => x.meta_pai === id);
const unidades = arr => arr.filter(i => i.nivel !== "meta" || !temFilhas(i.id));
const pctAcoes = arr => { const a = unidades(arr);
  return a.length ? Math.round(a.filter(feito).length / a.length * 100) : 0; };
const contFeitas = arr => { const a = unidades(arr); return `${a.filter(feito).length} de ${a.length}`; };
const stChip = i => { const s = stOf(i); return `<span class="st st-${s}">${STATUS[s]}</span>`; };
const diasAtraso = i => Math.max(0, Math.round((new Date(HOJE) - new Date(i.prazo)) / 864e5));
const fmtData = d => d ? d.split("-").reverse().join("/") : "sem prazo";

// ---------- dados ----------

async function initFirebase() {
  try {
    const { firebaseConfig } = await import("./firebase-config.js");
    const [app, fs, auth] = await Promise.all([import(FBV + "firebase-app.js"), import(FBV + "firebase-firestore.js"), import(FBV + "firebase-auth.js")]);
    const a = app.initializeApp(firebaseConfig);
    S.fb = { fs, auth, db: fs.getFirestore(a), au: auth.getAuth(a) };
  } catch (e) { S.fb = null; console.info("Firebase indisponível; usando JSON local.", e.message); }
}

// Cache: 1 leitura por dia para o público (?atualizar=1 força; logado sempre lê o atual).
// O cache guarda a base de apoio junto com os itens e tem versão: cache de outra versão é descartado.
// Se o Firebase falhar, usa o último cache válido (de qualquer dia), avisando a data.
const CACHE_ACOMP = "converge-acomp-v3";
const itemValido = i => i && typeof i.id === "string" && typeof i.titulo === "string" && i.titulo && typeof i.origem === "string" && typeof i.secretaria === "string";
function lerCacheAcomp() { try { const c = JSON.parse(localStorage.getItem(CACHE_ACOMP) || "null"); return c && c.versao === 3 && Array.isArray(c.itens) && c.itens.length && c.base ? c : null; } catch (e) { return null; } }
function salvarCacheAcomp() { try { localStorage.setItem(CACHE_ACOMP, JSON.stringify({ versao: 3, dia: HOJE, itens: S.itens, base: { sec: S.sec, comp: S.comp, eixos: S.eixos, ods: S.ods } })); } catch (e) {} }
function usarCache(c, motivo) { S.itens = c.itens; Object.assign(S.sec, c.base.sec); S.comp = c.base.comp; S.eixos = c.base.eixos; S.ods = c.base.ods; S.fonte = motivo; }
try { ["converge_itens", "converge_itens_v2"].forEach(k => localStorage.removeItem(k)); } catch (e) {} // caches antigos

async function carregarItens() {
  const snap = await S.fb.fs.getDocs(S.fb.fs.collection(S.fb.db, "itens"));
  if (snap.empty) throw new Error("a coleção de metas e ações está vazia");
  const todos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  S.itens = todos.filter(itemValido);
  S.parciais = todos.length - S.itens.length; // documento parcial (sem título/origem/secretaria) não derruba a página
  if (S.parciais) console.warn(`${S.parciais} documento(s) parcial(is) em itens foram ignorados:`, todos.filter(i => !itemValido(i)).map(i => i.id));
  S.fonte = "Firebase";
}

// Base de apoio (secretarias, compromissos classificados, eixos, ODS) — também só no Firebase.
async function carregarBase() {
  const { fs, db } = S.fb;
  const [sec, comp, cfg] = await Promise.all([fs.getDocs(fs.collection(db, "secretarias")), fs.getDocs(fs.collection(db, "compromissos")), fs.getDoc(fs.doc(db, "config", "acompanhamento"))]);
  if (sec.empty || comp.empty || !cfg.exists()) throw new Error("a base (secretarias, compromissos ou config/acompanhamento) ainda não foi importada");
  sec.docs.forEach(d => { const x = d.data(); if (x.codigo) S.sec[x.codigo] = { id: x.codigo, ...x }; });
  S.comp = comp.docs.map(d => d.data()).filter(c => c && c.codigo).map(c => ({ ...c, secretaria: c.secretaria_codigo ?? c.secretaria }))
    .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), "pt-BR", { numeric: true }));
  const cf = cfg.data() || {};
  S.eixos = Array.isArray(cf.eixos) ? cf.eixos : []; S.ods = Array.isArray(cf.ods) ? cf.ods : [];
}

// Carga completa: cache do dia → Firebase → último cache válido.
async function carregarTudo(forcarFirebase) {
  const forcar = forcarFirebase || new URLSearchParams(location.search).has("atualizar");
  const cache = lerCacheAcomp();
  if (!forcar && cache && cache.dia === HOJE) { usarCache(cache, "Firebase (cache de hoje)"); return; }
  try {
    await Promise.race([(async () => { await carregarBase(); await carregarItens(); })(),
      new Promise((_, r) => setTimeout(() => r(new Error("o Firebase demorou para responder")), 10000))]);
    if (!S.user) salvarCacheAcomp();
  } catch (e) {
    if (cache) { usarCache(cache, `cópia salva em ${fmtData(cache.dia)} (o Firebase não respondeu agora)`); return; }
    throw e;
  }
}
function falhaBase(e) {
  document.getElementById("avisoBase")?.remove();
  document.querySelector("main").insertAdjacentHTML("afterbegin", `<p id="avisoBase" class="aviso" style="margin-top:18px"><b>Não foi possível ler a base no Firebase:</b> ${esc(e.message)}. Se ainda não foi importada, um administrador deve usar <a href="admin.html">admin.html</a>; se for conexão, recarregue em instantes.</p>`);
}

async function carregarPrivado() {
  S.priv = {};
  if (!S.fb || !S.user) return;
  try {
    const snap = await S.fb.fs.getDocs(S.fb.fs.collection(S.fb.db, "itens_privado"));
    snap.docs.forEach(d => S.priv[d.id] = d.data());
  } catch (e) { console.info("Sem acesso aos dados restritos.", e.message); }
}

// ---------- visão pública ----------
function kpis(el, arr) {
  $(el).innerHTML = arr.map(([v, l, c]) => `<div class="${c || ""}"><b>${v}</b><span>${l}</span></div>`).join("");
}
function renderPub() {
  const I = S.itens.filter(i => !i.teste || S.user); // itens de demonstração só aparecem logado
  const U = unidades(I), conc = U.filter(feito).length, atrasadas = U.filter(i => stOf(i) === "atrasado").length;
  const med = pctAcoes(I);
  kpis("#pubKpi", [[I.length, "metas e ações acompanhadas"], [I.filter(i => i.origem === "plano_governo").length, "do Plano de Governo"], [I.filter(i => i.origem === "premio_igma").length, "do prêmio IGMA"], [`${conc}/${U.length}`, "entregas concluídas (ações e metas sem ações)", "k-ok"], [med + "%", "andamento (entregas concluídas ÷ total)"], [I.filter(i => !i.prazo).length, "sem prazo definido"]]);
  $("#pubEixos").innerHTML = S.eixos.map(e => { const x = I.filter(i => i.eixo === e.id); const p = pctAcoes(x);
    return `<div><span><b style="text-align:left">${e.id}</b> · ${esc(e.nome)}</span><div class="bar"><i style="width:${p}%"></i></div><b>${p}% · ${x.length}</b></div>`; }).join("");
  const us = [...new Set(I.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => uNome(a).localeCompare(uNome(b)));
  $("#pubSec tbody").innerHTML = us.map(u => { const x = I.filter(i => uKey(i.secretaria) === u); const p = pctAcoes(x);
    return `<tr><td data-l="Unidade">${chip(u)}</td><td data-l="Itens">${x.length}</td><td data-l="Concluídos">${contFeitas(x)}</td><td data-l="Andamento médio">${p}%</td></tr>`; }).join("");
  const cont = {}; I.forEach(i => (i.ods || []).forEach(n => cont[n] = (cont[n] || 0) + 1));
  const maxO = Math.max(1, ...Object.values(cont));
  $("#pubOds").innerHTML = (S.ods || []).filter(o => cont[o.numero]).map(o => `<div><span>${odsChips([o.numero])} ${esc(o.nome)}</span><div class="bar"><i style="width:${cont[o.numero] / maxO * 100}%"></i></div><b>${cont[o.numero]}</b></div>`).join("")
    + `<p class="small">${I.filter(i => !(i.ods || []).length).length} itens sem ODS (sem relação clara; não se força vínculo). Um item pode ter mais de uma ODS.</p>`;
  renderLista();
}
function card(i, restrito) {
  const [c] = COR[uKey(i.secretaria)] || ["#546e7a"];
  const pv = S.priv[i.id] || {};
  return `<div class="card" style="--c:${c}">
    <div style="display:flex;gap:10px;align-items:baseline">${restrito && pv.prioridade ? `<span class="pri">#${pv.prioridade}</span>` : ""}<span class="id">${esc(i.id)}</span>${stChip(i)}${i.teste ? '<span class="tag demo">demonstração</span>' : ""}</div>
    <div class="t">${esc(i.titulo)}</div>
    <div class="meta">${chip(i.secretaria)}${(i.corresponsaveis || []).map(chip).join("")}<span class="tag">${i.origem === "plano_governo" ? "Plano de Governo " + esc(i.compromisso) : "Prêmio IGMA"}</span><span class="tag">${i.nivel === "meta" ? "Meta" : "Ação"}</span><span class="tag">${esc(i.eixo)}</span></div>
    ${(i.ods || []).length ? `<div class="meta">${odsChips(i.ods)}</div>` : ""}
    <div class="meta"><span>Prazo: ${fmtData(i.prazo)}</span>${(i.indicadores || []).length ? `<span>IGMA: ${i.indicadores.map(esc).join(", ")}</span>` : ""}</div>
    <div class="pbar"><i style="width:${pctOf(i)}%"></i></div><div class="meta"><span>${i.nivel === "meta" ? pctOf(i) + "% das ações concluídas" : (feito(i) ? "Feito" : "Não feito")}</span>${restrito ? `<span>Responsável: ${esc(pv.responsavel_nome || "a definir")}</span><span>Evidência: ${pv.evidencia ? "sim" : "não"}</span>` : `<span>Com evidência: ${i.tem_evidencia ? "sim" : "não"}</span>`}</div>
    ${restrito && podeEditar(i) ? `<button class="btn ghost" data-ed="${esc(i.id)}">Atualizar</button>` : ""}
  </div>`;
}

// Busca textual abrangente: sem acento, vários termos (todos precisam bater).
const normTxt = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function bateBusca(i, q) {
  const termos = normTxt(q).split(/\s+/).filter(Boolean); if (!termos.length) return true;
  const pv = S.priv[i.id] || {};
  const alvo = normTxt([i.id, i.titulo, i.entregavel, i.compromisso, i.eixo, uNome(uKey(i.secretaria)),
    (i.indicadores || []).join(" "), (i.ods || []).map(n => "ods " + n).join(" "),
    pv.responsavel_nome, STATUS[stOf(i)]].join(" "));
  return termos.every(t => alvo.includes(t));
}
function renderLista() {
  const f = { e: $("#fEixo").value, s: $("#fSec").value, o: $("#fOrig").value, st: $("#fSt").value, ods: +$("#fOds").value || 0 };
  const r = S.itens.filter(i => bateBusca(i, $("#fBusca").value) && (!i.teste || S.user) && (!f.e || i.eixo === f.e) && (!f.s || uKey(i.secretaria) === f.s) && (!f.o || i.origem === f.o) && (!f.st || stOf(i) === f.st) && (!f.ods || (i.ods || []).includes(f.ods)));
  $("#pubCount").textContent = `${r.length} itens`;
  $("#pubLista").innerHTML = r.map(i => card(i, !!S.user)).join("") || '<p class="small">Nenhum item com esses filtros.</p>';
}

// ---------- plano de governo ----------
function renderPlano() {
  const C = S.comp; if (!C.length) return;
  const cob = C.filter(c => c.cobravel).length;
  kpis("#planoKpi", [[C.length, "compromissos no Plano de Governo"], [cob, "viram item de acompanhamento", "k-ok"], [C.length - cob, "têm outro destino"]]);
  $("#planoDest").innerHTML = Object.entries(DEST).map(([k, [n, c, d]]) => { const x = C.filter(c => c.destino === k);
    return `<details style="--c:${c}"${k === "acompanhamento" ? "" : ""}><summary><b>${x.length}</b>${esc(n)}</summary><p>${esc(d)}</p><ul>${x.map(c => `<li><b>${esc(c.codigo)}</b> ${esc(c.titulo)} ${chip(c.secretaria)}</li>`).join("")}</ul></details>`; }).join("");
}

// ---------- visão restrita ----------
const isAdmin = () => S.perfil && S.perfil.perfil === "admin";
const podeEditar = i => isAdmin() || (S.perfil && S.perfil.perfil === "secretaria" && uKey(i.secretaria) === S.perfil.secretaria);
function renderRes() {
  if (!S.user) return;
  const I = S.itens, atr = I.filter(i => stOf(i) === "atrasado");
  $("#resImp").innerHTML = painelImportacao();
  kpis("#resKpi", [[I.length, "itens"], [contFeitas(I), "entregas concluídas", "k-ok"], [I.filter(i => !i.prazo).length, "sem prazo"], [atr.length, "atrasados", "k-atr"], [I.filter(i => !(S.priv[i.id] || {}).responsavel_nome).length, "sem responsável"], [I.filter(i => !(S.priv[i.id] || {}).prioridade).length, "sem prioridade"]]);
  // Qualidade do cadastro e ciclo de atualização, por secretaria (o que falta para cobrar com registro).
  const dias = d => d ? Math.max(0, Math.round((new Date(HOJE) - new Date(String(d).slice(0, 10))) / 864e5)) : null;
  const usC = [...new Set(I.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => uNome(a).localeCompare(uNome(b)));
  $("#resCad").innerHTML = usC.map(u => { const x = I.filter(i => uKey(i.secretaria) === u && !i.teste);
    const ult = x.map(i => i.atualizado_em).filter(Boolean).sort().pop(); const d = dias(ult);
    const semR = x.filter(i => !(S.priv[i.id] || {}).responsavel_nome).length, semP = x.filter(i => !i.prazo).length, semPr = x.filter(i => !(S.priv[i.id] || {}).prioridade).length;
    return `<tr><td data-l="Unidade">${chip(u)}</td><td data-l="Itens">${x.length}</td><td data-l="Sem responsável">${semR}</td><td data-l="Sem prazo">${semP}</td><td data-l="Sem prioridade">${semPr}</td><td data-l="Última atualização">${ult ? fmtData(String(ult).slice(0, 10)) : "—"}${d !== null && d > 30 ? ' <span class="tag demo">' + d + ' dias</span>' : ""}</td></tr>`; }).join("");
  const por = {}; atr.forEach(i => { const u = uKey(i.secretaria); por[u] = por[u] || { n: 0, d: 0 }; por[u].n++; por[u].d += diasAtraso(i); });
  const ord = Object.entries(por).sort((a, b) => b[1].d - a[1].d), max = Math.max(1, ...ord.map(x => x[1].d));
  $("#resAtrSec").className = "bars atr";
  $("#resAtrSec").innerHTML = ord.map(([u, v]) => `<div><span>${chip(u)}</span><div class="bar"><i style="width:${v.d / max * 100}%"></i></div><b>${v.n} · ${v.d} d</b></div>`).join("") || '<p class="small">Nenhum item atrasado.</p>';
  $("#resAtr tbody").innerHTML = atr.filter(i => bateBusca(i, $("#rBusca")?.value)).sort((a, b) => diasAtraso(b) - diasAtraso(a)).map(i => { const pv = S.priv[i.id] || {};
    return `<tr><td data-l="Item"><b>${esc(i.id)}</b> ${esc(i.titulo)}${i.teste ? ' <span class="tag demo">demonstração</span>' : ""}</td><td data-l="Secretaria">${chip(i.secretaria)}</td><td data-l="Responsável">${esc(pv.responsavel_nome || "a definir")}</td><td data-l="Prazo">${fmtData(i.prazo)}</td><td data-l="Dias de atraso"><b>${diasAtraso(i)}</b></td><td data-l="Atualizado">${fmtData((i.atualizado_em || "").slice(0, 10)) }</td></tr>`; }).join("") || '<tr><td colspan="6">Nenhum item atrasado.</td></tr>';
  const sel = $("#rSec");
  if (!sel.options.length) { const us = [...new Set(I.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => uNome(a).localeCompare(uNome(b)));
    sel.innerHTML = us.map(u => `<option value="${u}">${esc(uNome(u))}</option>`).join(""); sel.value = (S.perfil && S.perfil.secretaria) || (us.includes("SSA") ? "SSA" : us[0]); sel.onchange = renderPri; }
  renderPri();
}
function renderPri() {
  const u = $("#rSec").value;
  const x = S.itens.filter(i => uKey(i.secretaria) === u && bateBusca(i, $("#rBusca")?.value)).sort((a, b) => ((S.priv[a.id] || {}).prioridade || 999) - ((S.priv[b.id] || {}).prioridade || 999) || (a.nivel === "meta" ? -1 : 1));
  $("#resPri").innerHTML = x.map(i => card(i, true)).join("");
}


// Importação da base: página própria (admin.html), só para administradores.
function painelImportacao() {
  if (!isAdmin()) return "";
  return `<p class="aviso">Administração da base (importar o que falta, conferir contagens): <a href="admin.html">admin.html</a>.</p>`;
}

// ---------- edição ----------
let editando = null;
function abrirEdicao(id) {
  const i = S.itens.find(x => x.id === id), pv = S.priv[id] || {}; editando = i;
  $("#eTit").textContent = `${i.id} · ${i.titulo}`;
  // Binário: Não feito / Feito / Suspenso. "Em andamento" (modelo antigo) abre como Não feito.
  $("#eSt").innerHTML = [["nao_iniciado", "Não feito"], ["concluido", "Feito"], ["suspenso", "Suspenso"]].map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  $("#eSt").value = ["concluido", "suspenso"].includes(i.status) ? i.status : "nao_iniciado";
  // Meta com ações: o andamento vem das ações; o status da meta não é editado à mão.
  $("#eSt").disabled = i.nivel === "meta" && temFilhas(i.id); $("#ePz").value = i.prazo || ""; $("#ePr").value = pv.prioridade || "";
  $("#eRn").value = pv.responsavel_nome || ""; $("#eRe").value = pv.responsavel_email || ""; $("#eEv").value = pv.evidencia || ""; $("#eNt").value = "";
  document.querySelectorAll("#dlgEdit .adm").forEach(e => e.hidden = !isAdmin()); $("#eErro").hidden = true;
  $("#dlgEdit").showModal();
}
async function salvarEdicao(ev) {
  ev.preventDefault(); const i = editando, { fs, db } = S.fb || {};
  if (!fs) { $("#eErro").textContent = "Sem conexão com o Firebase."; $("#eErro").hidden = false; return; }
  if ($("#eSt").value === "concluido" && !$("#eEv").value.trim()) { $("#eErro").textContent = "Para marcar como Feito, registre a evidência (link ou descrição do documento)."; $("#eErro").hidden = false; return; }
  const agora = new Date().toISOString(), pc = $("#eSt").value === "concluido" ? 100 : 0; // binário: percentual calculado
  const pub = { status: $("#eSt").value, percentual: pc, tem_evidencia: !!$("#eEv").value.trim(), atualizado_em: agora };
  if (isAdmin()) pub.prazo = $("#ePz").value || null;
  const priv = { evidencia: $("#eEv").value.trim() || null };
  if (isAdmin()) Object.assign(priv, { prioridade: +$("#ePr").value || null, responsavel_nome: $("#eRn").value.trim() || null, responsavel_email: $("#eRe").value.trim() || null });
  const hist = { data: agora, quem: S.user.email, mudanca: { ...pub, ...("prioridade" in priv ? { prioridade: priv.prioridade } : {}) }, nota: $("#eNt").value.trim() || null };
  try {
    await fs.setDoc(fs.doc(db, "itens", i.id), pub, { merge: true });
    await fs.setDoc(fs.doc(db, "itens_privado", i.id), priv, { merge: true });
    // Trilha de auditoria só-acréscimo (regras impedem editar/apagar): data do servidor e autor.
    await fs.addDoc(fs.collection(db, "itens_privado", i.id, "historico"), { ...hist, data: fs.serverTimestamp(), quem: S.user.email });
    Object.assign(i, pub); S.priv[i.id] = { ...(S.priv[i.id] || {}), ...priv };
    try { localStorage.removeItem(CACHE_ACOMP); } catch (e) {}
    $("#dlgEdit").close(); renderTudo();
  } catch (e) { $("#eErro").textContent = "Não foi possível salvar: " + e.message; $("#eErro").hidden = false; }
}

// ---------- login ----------
async function aoMudarUsuario(u) {
  S.user = u; S.perfil = null;
  if (u && S.fb) { try { const d = await S.fb.fs.getDoc(S.fb.fs.doc(S.fb.db, "usuarios", u.email.toLowerCase())); S.perfil = d.exists() ? d.data() : null; } catch (e) {} }
  $("#btnLogin").hidden = !!u; $("#btnSair").hidden = !u; $("#tabRes").hidden = !u;
  $("#quem").textContent = u ? `${u.email}${S.perfil ? " · " + (S.perfil.perfil === "admin" ? "gestão" : uCurto(S.perfil.secretaria)) : " · sem perfil"}` : "";
  if (!u && $("#vRes").classList.contains("on")) mostrar("vPub");
  while (!S.pronto) await new Promise(r => setTimeout(r, 50));
  try { await S.pronto; } catch (e) { return; } // a carga inicial já mostrou o aviso
  if (u) { try { await carregarItens(); S.fonte = "Firebase"; } catch (e) { falhaBase(e); return; } }
  await carregarPrivado(); renderTudo();
}
function renderTudo() {
  $("#fonte").textContent = `Dados: ${S.fonte}${S.parciais ? ` · ${S.parciais} registro(s) incompleto(s) ignorado(s)` : ""}`;
  for (const f of [renderPub, renderPlano, renderRes]) {
    try { f(); } catch (e) { console.error(e); falhaBase(new Error(`parte da página não pôde ser montada (${e.message}); recarregue com ?atualizar=1`)); }
  }
}
function mostrar(id) { document.querySelectorAll(".tab").forEach(t => t.setAttribute("aria-selected", t.dataset.t === id)); document.querySelectorAll(".panel").forEach(p => p.classList.toggle("on", p.id === id)); try { history.replaceState(null, "", "#" + id + location.search.replace(/^\?/, "?")); } catch (e) {} }

// ---------- início ----------
(async function () {
  document.querySelectorAll(".tab").forEach(t => t.onclick = () => mostrar(t.dataset.t));
  await initFirebase();
  if (!S.fb) {
    // Sem Firebase: tenta a última cópia válida (somente leitura) antes de desistir.
    const c = lerCacheAcomp();
    if (!c) { falhaBase(new Error("o Firebase não carregou")); return; }
    usarCache(c, `cópia salva em ${fmtData(c.dia)} (o Firebase não carregou agora; só leitura)`);
    $("#btnLogin").hidden = true; S.pronto = Promise.resolve();
  } else {
  // login registrado antes da base: se a base falhar, Entrar continua funcionando
  S.fb.auth.onAuthStateChanged(S.fb.au, aoMudarUsuario);
  $("#btnLogin").onclick = () => { $("#lErro").hidden = true; $("#dlgLogin").showModal(); };
  $("#btnSair").onclick = () => S.fb.auth.signOut(S.fb.au);
  $("#fLogin").addEventListener("submit", async ev => { ev.preventDefault();
    try { await S.fb.auth.signInWithEmailAndPassword(S.fb.au, $("#lEmail").value.trim(), $("#lSenha").value); $("#dlgLogin").close(); }
    catch (e) { $("#lErro").textContent = "E-mail ou senha não conferem."; $("#lErro").hidden = false; } });
  S.pronto = carregarTudo(false);
  }
  try { await S.pronto; } catch (e) { falhaBase(e); return; }
  $("#fEixo").innerHTML += S.eixos.map(e => `<option value="${e.id}">${e.id} · ${esc(e.nome)}</option>`).join("");
  $("#fOds").innerHTML += S.ods.map(o => `<option value="${o.numero}">ODS ${o.numero} · ${esc(o.nome)}</option>`).join("");
  $("#fSt").innerHTML += Object.entries(STATUS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  [$("#fEixo"), $("#fSec"), $("#fOrig"), $("#fSt"), $("#fOds")].forEach(s => s.onchange = renderLista);
  $("#fBusca").addEventListener("input", renderLista);
  $("#rBusca").addEventListener("input", renderRes);
  document.addEventListener("click", e => { const b = e.target.closest("[data-ed]"); if (b) abrirEdicao(b.dataset.ed); });
  $("#fEdit").addEventListener("submit", salvarEdicao);
  const us = [...new Set(S.itens.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => uNome(a).localeCompare(uNome(b)));
  $("#fSec").innerHTML += us.map(u => `<option value="${u}">${esc(uNome(u))}</option>`).join("");
  const q = new URLSearchParams(location.search); if (q.get("sec")) { $("#fSec").value = q.get("sec"); }
  renderTudo();
  const h = location.hash.slice(1); if (["vPub", "vPlano"].includes(h)) mostrar(h);

})();
