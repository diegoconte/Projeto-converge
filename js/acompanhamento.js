// Projeto Converge – acompanhamento (visão pública + restrita)
// Dados públicos: Firestore coleção `itens` (reserva: data/itens.json).
// Dados restritos: Firestore coleção `itens_privado/{id}` (responsável, prioridade, evidência, histórico)
// e perfis em `usuarios/{email}` = { perfil: "admin" | "secretaria", secretaria: "SSA" }.
// Configuração do Firebase: js/firebase-config.js deve exportar `firebaseConfig` (o mesmo da lancamento.html).

const FBV = "https://www.gstatic.com/firebasejs/10.12.2/";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const HOJE = new Date().toISOString().slice(0, 10);

// Cores das unidades – ESPECIFICACAO-VISUAL-v2.md, seção 2
const COR = { GAB: ["#262262", "#fff"], SGG: ["#3d3aa0", "#fff"], SPL: ["#0d4527", "#fff"], SFZ: ["#37474f", "#fff"], SAD: ["#546e7a", "#fff"],
  SDSH: ["#00695c", "#fff"], SDR: ["#4e6b1a", "#fff"], SDE: ["#0d5876", "#fff"], SSA: ["#1f6b3a", "#fff"], SED: ["#8a6500", "#fff"],
  SECJL: ["#c9a227", "#1d1b3a"], SILT: ["#1f3fbf", "#fff"] };
const STATUS = { nao_iniciado: "Não iniciado", em_andamento: "Em andamento", concluido: "Concluído", atrasado: "Atrasado", suspenso: "Suspenso" };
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
const stChip = i => { const s = stOf(i); return `<span class="st st-${s}">${STATUS[s]}</span>`; };
const diasAtraso = i => Math.max(0, Math.round((new Date(HOJE) - new Date(i.prazo)) / 864e5));
const fmtData = d => d ? d.split("-").reverse().join("/") : "sem prazo";

// ---------- dados ----------
async function carregarJSON(p) { const r = await fetch(p, { cache: "no-cache" }); if (!r.ok) throw new Error(p); return r.json(); }

async function initFirebase() {
  try {
    const { firebaseConfig } = await import("./firebase-config.js");
    const [app, fs, auth] = await Promise.all([import(FBV + "firebase-app.js"), import(FBV + "firebase-firestore.js"), import(FBV + "firebase-auth.js")]);
    const a = app.initializeApp(firebaseConfig);
    S.fb = { fs, auth, db: fs.getFirestore(a), au: auth.getAuth(a) };
  } catch (e) { S.fb = null; console.info("Firebase indisponível; usando JSON local.", e.message); }
}

async function carregarItens() {
  const base = await carregarJSON("data/itens.json");
  S.eixos = base.eixos;
  // cache diário: 1 leitura por dia, ?atualizar=1 força
  const forcar = new URLSearchParams(location.search).has("atualizar");
  let cache = null; try { cache = JSON.parse(localStorage.getItem("converge_itens") || "null"); } catch (e) {}
  if (S.fb && !S.user && cache && cache.dia === HOJE && !forcar) { S.itens = cache.itens; S.fonte = "Firebase (cache de hoje)"; return; }
  if (S.fb) {
    try {
      const snap = await S.fb.fs.getDocs(S.fb.fs.collection(S.fb.db, "itens"));
      if (!snap.empty) {
        S.itens = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        try { localStorage.setItem("converge_itens", JSON.stringify({ dia: HOJE, itens: S.itens })); } catch (e) {}
        S.fonte = "Firebase"; return;
      }
    } catch (e) { console.info("Leitura do Firebase falhou; usando JSON.", e.message); }
  }
  S.itens = base.itens; S.fonte = "arquivo data/itens.json";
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
  const conc = I.filter(i => stOf(i) === "concluido").length, and = I.filter(i => stOf(i) === "em_andamento").length;
  const med = I.length ? Math.round(I.reduce((a, i) => a + (+i.percentual || 0), 0) / I.length) : 0;
  kpis("#pubKpi", [[I.length, "metas e ações acompanhadas"], [I.filter(i => i.origem === "plano_governo").length, "do Plano de Governo"], [I.filter(i => i.origem === "premio_igma").length, "do prêmio IGMA"], [conc, "concluídas", "k-ok"], [and, "em andamento"], [med + "%", "andamento médio"]]);
  $("#pubEixos").innerHTML = S.eixos.map(e => { const x = I.filter(i => i.eixo === e.id); const p = x.length ? Math.round(x.reduce((a, i) => a + (+i.percentual || 0), 0) / x.length) : 0;
    return `<div><span><b style="text-align:left">${e.id}</b> · ${esc(e.nome)}</span><div class="bar"><i style="width:${p}%"></i></div><b>${p}% · ${x.length}</b></div>`; }).join("");
  const us = [...new Set(I.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => uNome(a).localeCompare(uNome(b)));
  $("#pubSec tbody").innerHTML = us.map(u => { const x = I.filter(i => uKey(i.secretaria) === u); const p = Math.round(x.reduce((a, i) => a + (+i.percentual || 0), 0) / x.length);
    return `<tr><td data-l="Unidade">${chip(u)}</td><td data-l="Itens">${x.length}</td><td data-l="Concluídos">${x.filter(i => stOf(i) === "concluido").length}</td><td data-l="Andamento médio">${p}%</td></tr>`; }).join("");
  renderLista();
}
function card(i, restrito) {
  const [c] = COR[uKey(i.secretaria)] || ["#546e7a"];
  const pv = S.priv[i.id] || {};
  return `<div class="card" style="--c:${c}">
    <div style="display:flex;gap:10px;align-items:baseline">${restrito && pv.prioridade ? `<span class="pri">#${pv.prioridade}</span>` : ""}<span class="id">${esc(i.id)}</span>${stChip(i)}${i.teste ? '<span class="tag demo">demonstração</span>' : ""}</div>
    <div class="t">${esc(i.titulo)}</div>
    <div class="meta">${chip(i.secretaria)}${(i.corresponsaveis || []).map(chip).join("")}<span class="tag">${i.origem === "plano_governo" ? "Plano de Governo " + esc(i.compromisso) : "Prêmio IGMA"}</span><span class="tag">${i.nivel === "meta" ? "Meta" : "Ação"}</span><span class="tag">${esc(i.eixo)}</span></div>
    <div class="meta"><span>Prazo: ${fmtData(i.prazo)}</span>${(i.indicadores || []).length ? `<span>IGMA: ${i.indicadores.map(esc).join(", ")}</span>` : ""}</div>
    <div class="pbar"><i style="width:${+i.percentual || 0}%"></i></div><div class="meta"><span>${+i.percentual || 0}% concluído</span>${restrito ? `<span>Responsável: ${esc(pv.responsavel_nome || "a definir")}</span><span>Evidência: ${pv.evidencia ? "sim" : "não"}</span>` : `<span>Com evidência: ${i.tem_evidencia ? "sim" : "não"}</span>`}</div>
    ${restrito && podeEditar(i) ? `<button class="btn ghost" data-ed="${esc(i.id)}">Atualizar</button>` : ""}
  </div>`;
}
function renderLista() {
  const f = { e: $("#fEixo").value, s: $("#fSec").value, o: $("#fOrig").value, st: $("#fSt").value };
  const r = S.itens.filter(i => (!i.teste || S.user) && (!f.e || i.eixo === f.e) && (!f.s || uKey(i.secretaria) === f.s) && (!f.o || i.origem === f.o) && (!f.st || stOf(i) === f.st));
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
  kpis("#resKpi", [[I.length, "itens"], [I.filter(i => stOf(i) === "concluido").length, "concluídos", "k-ok"], [I.filter(i => stOf(i) === "em_andamento").length, "em andamento"], [atr.length, "atrasados", "k-atr"], [I.filter(i => !(S.priv[i.id] || {}).responsavel_nome).length, "sem responsável"], [I.filter(i => !(S.priv[i.id] || {}).prioridade).length, "sem prioridade"]]);
  const por = {}; atr.forEach(i => { const u = uKey(i.secretaria); por[u] = por[u] || { n: 0, d: 0 }; por[u].n++; por[u].d += diasAtraso(i); });
  const ord = Object.entries(por).sort((a, b) => b[1].d - a[1].d), max = Math.max(1, ...ord.map(x => x[1].d));
  $("#resAtrSec").className = "bars atr";
  $("#resAtrSec").innerHTML = ord.map(([u, v]) => `<div><span>${chip(u)}</span><div class="bar"><i style="width:${v.d / max * 100}%"></i></div><b>${v.n} · ${v.d} d</b></div>`).join("") || '<p class="small">Nenhum item atrasado.</p>';
  $("#resAtr tbody").innerHTML = atr.sort((a, b) => diasAtraso(b) - diasAtraso(a)).map(i => { const pv = S.priv[i.id] || {};
    return `<tr><td data-l="Item"><b>${esc(i.id)}</b> ${esc(i.titulo)}${i.teste ? ' <span class="tag demo">demonstração</span>' : ""}</td><td data-l="Secretaria">${chip(i.secretaria)}</td><td data-l="Responsável">${esc(pv.responsavel_nome || "a definir")}</td><td data-l="Prazo">${fmtData(i.prazo)}</td><td data-l="Dias de atraso"><b>${diasAtraso(i)}</b></td><td data-l="Atualizado">${fmtData((i.atualizado_em || "").slice(0, 10)) }</td></tr>`; }).join("") || '<tr><td colspan="6">Nenhum item atrasado.</td></tr>';
  const sel = $("#rSec");
  if (!sel.options.length) { const us = [...new Set(I.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => uNome(a).localeCompare(uNome(b)));
    sel.innerHTML = us.map(u => `<option value="${u}">${esc(uNome(u))}</option>`).join(""); sel.value = (S.perfil && S.perfil.secretaria) || (us.includes("SSA") ? "SSA" : us[0]); sel.onchange = renderPri; }
  renderPri();
}
function renderPri() {
  const u = $("#rSec").value;
  const x = S.itens.filter(i => uKey(i.secretaria) === u).sort((a, b) => ((S.priv[a.id] || {}).prioridade || 999) - ((S.priv[b.id] || {}).prioridade || 999) || (a.nivel === "meta" ? -1 : 1));
  $("#resPri").innerHTML = x.map(i => card(i, true)).join("");
}


// ---------- importação pelo navegador (admin) — alternativa ao script Node ----------
async function importarNoNavegador(arquivo) {
  const { fs, db } = S.fb; const msg = $("#impMsg");
  try {
    const dados = await carregarJSON(arquivo); const itens = Array.isArray(dados) ? dados : dados.itens;
    for (let k = 0; k < itens.length; k += 200) {
      const lote = fs.writeBatch(db);
      for (const it of itens.slice(k, k + 200)) {
        const { id, ...pub } = it;
        lote.set(fs.doc(db, "itens", id), { ...pub, tem_evidencia: false, atualizado_em: new Date().toISOString() }, { merge: true });
        lote.set(fs.doc(db, "itens_privado", id), { prioridade: null, responsavel_nome: null, responsavel_email: null, evidencia: null }, { merge: true });
      }
      await lote.commit();
    }
    msg.textContent = `${itens.length} itens gravados no Firebase a partir de ${arquivo}.`;
    try { localStorage.removeItem("converge_itens"); } catch (e) {}
    await carregarItens(); await carregarPrivado(); renderTudo();
  } catch (e) { msg.textContent = "Não foi possível importar: " + e.message; }
}
function painelImportacao() {
  if (!isAdmin() || !S.fb) return "";
  const noFirebase = S.fonte.startsWith("Firebase");
  return `<div class="aviso" id="impBox"><b>Importação (só administradores).</b> ${noFirebase ? "Os 150 itens já estão no Firebase (não há botão de reimportar, para não apagar status e responsáveis já lançados)." : "Os itens ainda não estão no Firebase: a página está lendo o arquivo."}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
    ${noFirebase ? "" : '<button class="btn" data-imp="data/itens.json">Importar os 150 itens</button>'}
    <button class="btn ghost" data-imp="data/itens-demo.json">Importar 3 itens de demonstração</button></div>
    <p id="impMsg" class="small"></p></div>`;
}

// ---------- edição ----------
let editando = null;
function abrirEdicao(id) {
  const i = S.itens.find(x => x.id === id), pv = S.priv[id] || {}; editando = i;
  $("#eTit").textContent = `${i.id} · ${i.titulo}`;
  $("#eSt").innerHTML = Object.entries(STATUS).filter(([k]) => k !== "atrasado").map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  $("#eSt").value = i.status || "nao_iniciado"; $("#ePc").value = +i.percentual || 0; $("#ePz").value = i.prazo || ""; $("#ePr").value = pv.prioridade || "";
  $("#eRn").value = pv.responsavel_nome || ""; $("#eRe").value = pv.responsavel_email || ""; $("#eEv").value = pv.evidencia || ""; $("#eNt").value = "";
  document.querySelectorAll("#dlgEdit .adm").forEach(e => e.hidden = !isAdmin()); $("#eErro").hidden = true;
  $("#dlgEdit").showModal();
}
async function salvarEdicao(ev) {
  ev.preventDefault(); const i = editando, { fs, db } = S.fb || {};
  if (!fs) { $("#eErro").textContent = "Sem conexão com o Firebase."; $("#eErro").hidden = false; return; }
  const agora = new Date().toISOString(), pc = Math.min(100, Math.max(0, +$("#ePc").value || 0));
  const pub = { status: $("#eSt").value, percentual: pc, tem_evidencia: !!$("#eEv").value.trim(), atualizado_em: agora };
  if (isAdmin()) pub.prazo = $("#ePz").value || null;
  const priv = { evidencia: $("#eEv").value.trim() || null };
  if (isAdmin()) Object.assign(priv, { prioridade: +$("#ePr").value || null, responsavel_nome: $("#eRn").value.trim() || null, responsavel_email: $("#eRe").value.trim() || null });
  const hist = { data: agora, quem: S.user.email, mudanca: { ...pub, ...("prioridade" in priv ? { prioridade: priv.prioridade } : {}) }, nota: $("#eNt").value.trim() || null };
  try {
    await fs.setDoc(fs.doc(db, "itens", i.id), pub, { merge: true });
    await fs.setDoc(fs.doc(db, "itens_privado", i.id), { ...priv, historico: fs.arrayUnion(hist) }, { merge: true });
    Object.assign(i, pub); S.priv[i.id] = { ...(S.priv[i.id] || {}), ...priv };
    try { localStorage.removeItem("converge_itens"); } catch (e) {}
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
  await carregarItens(); await carregarPrivado(); renderTudo();
}
function renderTudo() { $("#fonte").textContent = `Dados: ${S.fonte} · atualizado em ${fmtData(HOJE)}`; renderPub(); renderPlano(); renderRes(); }
function mostrar(id) { document.querySelectorAll(".tab").forEach(t => t.setAttribute("aria-selected", t.dataset.t === id)); document.querySelectorAll(".panel").forEach(p => p.classList.toggle("on", p.id === id)); try { history.replaceState(null, "", "#" + id + location.search.replace(/^\?/, "?")); } catch (e) {} }

// ---------- início ----------
(async function () {
  document.querySelectorAll(".tab").forEach(t => t.onclick = () => mostrar(t.dataset.t));
  const [sec, comp] = await Promise.all([carregarJSON("data/secretarias-acompanhamento.json"), carregarJSON("data/compromissos-classificados.json").catch(() => [])]);
  sec.forEach(s => S.sec[s.id] = s); S.comp = comp;
  $("#fEixo").innerHTML += (await carregarJSON("data/itens.json")).eixos.map(e => `<option value="${e.id}">${e.id} · ${esc(e.nome)}</option>`).join("");
  $("#fSt").innerHTML += Object.entries(STATUS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  [$("#fEixo"), $("#fSec"), $("#fOrig"), $("#fSt")].forEach(s => s.onchange = renderLista);
  document.addEventListener("click", e => { const b = e.target.closest("[data-ed]"); if (b) abrirEdicao(b.dataset.ed);
    const imp = e.target.closest("[data-imp]"); if (imp) { imp.disabled = true; importarNoNavegador(imp.dataset.imp); } });
  $("#fEdit").addEventListener("submit", salvarEdicao);
  await initFirebase();
  await carregarItens();
  const us = [...new Set(S.itens.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => uNome(a).localeCompare(uNome(b)));
  $("#fSec").innerHTML += us.map(u => `<option value="${u}">${esc(uNome(u))}</option>`).join("");
  const q = new URLSearchParams(location.search); if (q.get("sec")) { $("#fSec").value = q.get("sec"); }
  renderTudo();
  const h = location.hash.slice(1); if (["vPub", "vPlano"].includes(h)) mostrar(h);
  if (S.fb) {
    S.fb.auth.onAuthStateChanged(S.fb.au, aoMudarUsuario);
    $("#btnLogin").onclick = () => { $("#lErro").hidden = true; $("#dlgLogin").showModal(); };
    $("#btnSair").onclick = () => S.fb.auth.signOut(S.fb.au);
    $("#fLogin").addEventListener("submit", async ev => { ev.preventDefault();
      try { await S.fb.auth.signInWithEmailAndPassword(S.fb.au, $("#lEmail").value.trim(), $("#lSenha").value); $("#dlgLogin").close(); }
      catch (e) { $("#lErro").textContent = "E-mail ou senha não conferem."; $("#lErro").hidden = false; } });
  } else { $("#btnLogin").hidden = true; }
})();
