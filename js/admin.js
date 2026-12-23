// Administração do Projeto Converge: metas/ações/subações, mensagens,
// solicitações, usuários e cadastros — tudo editável aqui, base no Firebase.
import { LISTAS_PADRAO, gerarObjetivoPublico, finalidadePremio } from "./referencias.js";
import { firebaseConfig } from "./firebase-config.js";
import { avisar } from "./alerta.js";
import { irParaEntrada, sair, ADMIN_EMAILS } from "./acesso.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
const P = window.ConvergePadrao;
const normTitulo = t => String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const app = initializeApp(firebaseConfig);
const auth = getAuth(app), db = getFirestore(app);
const log = t => { const l = $("#log"); if (l) { l.textContent = (l.textContent === "Aguardando." ? "" : l.textContent + "\n") + t; l.scrollTop = 1e9; }
  const u = $("#adminUltimoRegistro"); if (u) u.textContent = t; };
// Modais do admin (Diego 18/12/2026): seções inteiras dentro de <dialog>,
// mesmos nós/IDs/handlers — só muda onde aparecem. Mensagens ficam na tela.
function abrirModalAdmin(id) { const d = document.getElementById(id);
  if (d && !d.open) d.showModal(); return d; }
function fecharModalAdmin(d) { if (d && d.open) d.close(); }
document.addEventListener("click", ev => {
  const abrir = ev.target.closest("[data-abrir-modal]");
  if (abrir) { ev.preventDefault(); abrirModalAdmin(abrir.dataset.abrirModal); return; }
  const fechar = ev.target.closest("[data-fechar-modal]");
  if (fechar) { fecharModalAdmin(fechar.closest("dialog")); return; }
  if (ev.target.classList?.contains("admin-modal")) { // clique no fundo fecha
    const r = ev.target.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
      fecharModalAdmin(ev.target); }
});
function contagemAtalho(id, n, rotulo) { const el = document.getElementById(id);
  if (!el) return; el.hidden = !n; el.textContent = n ? `${n} ${rotulo}` : ""; }

let usuario = null;

onAuthStateChanged(auth, async u => {
  usuario = u; $("#btnSair").hidden = !u; $("#painel").hidden = true;
  if (!u) { try{localStorage.removeItem("converge-sessao")}catch(e){} irParaEntrada("admin.html"); return; }
  document.documentElement.classList.remove("aguardando-acesso"); // bloqueio: login é na entrada.html
  $("#quem").textContent = u.email;
  const p = await getDoc(doc(db, "usuarios", u.email.toLowerCase())).catch(() => null);
  const adminEmail = ADMIN_EMAILS.includes((u.email||"").toLowerCase()); // Diego nunca fica fora; e-mail não verificado só limita escrita nas regras
  const statusOk = p && p.exists() && (!p.data().status || p.data().status === "ativo");
  if (!adminEmail && (!statusOk || p.data().perfil !== "admin")) {
    $("#quem").textContent = u.email + " · sem perfil admin";
    log("Sem acesso ao admin: esta conta não tem perfil admin em usuarios/{e-mail} (visualizador e secretaria só veem o sistema, sem editar).");
    return; }
  $("#painel").hidden = false; const av = $("#adminAviso");
  if (av) { if (!u.emailVerified) { av.hidden = false;
      av.hidden = true; }
    else av.hidden = true; }
  $("#quem").textContent = u.email + " · admin";
  cadCarregar().catch(e => log("Cadastros: " + (e.code || e.message)));
  metasAdminCarregar().catch(e => log("Metas: " + (e.code || e.message)));
});
$("#btnSair").onclick = () => sair(); // limpa marca e caches de dados restritos
// ---------- Cadastros (decisão Diego 18/12/2026) ----------
// Interface gráfica para editar tudo que é selecionável, sem entrar no Firebase.
// Grava em config/listas (fonte que referencias.js lê) e espelha nas coleções ref_*.
const CAD = {
  indicadores_kpi: { ref: "ref_indicadores_kpi", kpi: true },
  unidades_medida: { ref: "ref_unidades_medida" },
  fontes: { ref: "ref_fontes" },
  periodicidades: { ref: "ref_periodicidades" },
  grupos: { ref: "ref_grupos" },
  secretarios: { ref: "ref_secretarios", pessoa: true },
  setores: { ref: "ref_setores" },
};
let cadListas = null, cadEditando = -1;
const escC = v => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const slugC = v => String(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
const nomeDe = v => (v && typeof v === "object") ? (v.nome ?? "") : String(v ?? "");

async function cadCarregar() {
  const d = await getDoc(doc(db, "config", "listas")).catch(() => null);
  cadListas = { ...structuredClone(LISTAS_PADRAO), ...(d && d.exists() ? d.data() : {}) };
  cadListas.indicadores_kpi = (cadListas.indicadores_kpi || []).map(k =>
    (k && typeof k === "object") ? k : { nome: String(k), unidade: "", fonte: "", periodicidade: "" });
  cadListas.secretarios = (cadListas.secretarios || []).map(x =>
    (x && typeof x === "object") ? x : { nome: String(x), email: "", telefone: "", secretaria: "", funcao: "" });
  for (const k of Object.keys(CAD)) if (!CAD[k].kpi && !CAD[k].pessoa)
    cadListas[k] = (cadListas[k] || []).map(nomeDe).filter(Boolean);
  cadRender(); cadUsuarios(); cadSolicitacoes();
  if (typeof metasAdmin !== "undefined" && metasAdmin.itens?.length) metasAdminRender(); // KPI selecionável chega depois da lista
}
function cadFormHTML() {
  const tipo = $("#cadTipo").value, e = cadEditando >= 0 ? cadListas[tipo][cadEditando] : null;
  const v = f => escC(e ? ((CAD[tipo].kpi || CAD[tipo].pessoa) ? (e[f] ?? "") : e) : "");
  const sel = (id, ops, atual) => `<select id="${id}"><option value="">—</option>${ops.map(o =>
    `<option${o === atual ? " selected" : ""}>${escC(o)}</option>`).join("")}</select>`;
  return `<label>Nome <input id="cadNome" required value="${v("nome")}" placeholder="novo registro"></label>` +
    (CAD[tipo].kpi ? `<label>Unidade ${sel("cadUnidade", cadListas.unidades_medida, e?.unidade)}</label>
      <label>Fonte ${sel("cadFonte", cadListas.fontes, e?.fonte)}</label>
      <label>Periodicidade ${sel("cadPeriod", cadListas.periodicidades, e?.periodicidade)}</label>
      <label class="larga">Variáveis relacionadas <input id="cadVariaveis" value="${v("variaveis")}" placeholder="ex.: alunos matriculados, escolas da rede"></label>` : "") +
    (CAD[tipo].pessoa ? `<label>E-mail <input id="cadEmail" type="email" value="${v("email")}"></label>
      <label>Telefone <input id="cadTelefone" value="${v("telefone")}"></label>
      <label>Secretaria (código) <input id="cadSecretaria" value="${v("secretaria")}" placeholder="SMS, SME…"></label>
      <label>Função <input id="cadFuncao" value="${v("funcao")}" placeholder="secretário(a)"></label>` : "") +
    `<button class="btn" type="submit">${cadEditando >= 0 ? "Salvar alteração" : "Adicionar"}</button>` +
    (cadEditando >= 0 ? `<button class="btn ghost" type="button" id="cadCancelar">Cancelar</button>` : "");
}
function cadRender() {
  if (!cadListas) return;
  const tipo = $("#cadTipo").value, q = $("#cadBusca").value.trim().toLowerCase();
  $("#cadForm").innerHTML = cadFormHTML();
  const canc = $("#cadCancelar"); if (canc) canc.onclick = () => { cadEditando = -1; cadRender(); };
  const itens = cadListas[tipo].map((x, i) => [x, i])
    .filter(([x]) => !q || JSON.stringify(x).toLowerCase().includes(q));
  $("#cadLista").innerHTML = itens.map(([x, i]) => `<div class="cad-item"><span><b>${escC(nomeDe(x))}</b>${
    CAD[tipo].kpi ? `<small>${escC([x.unidade, x.fonte, x.periodicidade, x.variaveis].filter(Boolean).join(" · ") || "sem unidade/fonte/periodicidade")}</small>` : CAD[tipo].pessoa ? `<small>${escC([x.email, x.telefone, x.secretaria, x.funcao].filter(Boolean).join(" · ") || "sem e-mail/telefone/secretaria")}</small>` : ""}</span>
    <span><button class="btn ghost" data-cad-ed="${i}">Editar</button>
    <button class="btn ghost" data-cad-ex="${i}">Excluir</button></span></div>`).join("")
    || '<p class="small">Nenhum registro. Adicione pelo formulário acima.</p>';
  document.querySelectorAll("[data-cad-ed]").forEach(b => b.onclick = () => { cadEditando = +b.dataset.cadEd; cadRender(); $("#cadNome").focus(); });
  document.querySelectorAll("[data-cad-ex]").forEach(b => b.onclick = async () => {
    const i = +b.dataset.cadEx;
    if (!confirm(`Excluir "${nomeDe(cadListas[tipo][i])}" da lista?`)) return;
    cadListas[tipo].splice(i, 1); cadEditando = -1; await cadSalvar(tipo);
  });
}
async function cadSalvar(tipo) {
  try {
    const lote = writeBatch(db);
    lote.set(doc(db, "config", "listas"),
      { [tipo]: cadListas[tipo], atualizado_em: serverTimestamp(), por: usuario.email }, { merge: true });
    const ref = CAD[tipo].ref, existentes = await getDocs(collection(db, ref)).catch(() => ({ docs: [] }));
    const ids = new Set();
    cadListas[tipo].forEach((x, i) => {
      let id = slugC(nomeDe(x)); while (ids.has(id)) id += "-2"; ids.add(id);
      lote.set(doc(db, ref, id), (CAD[tipo].kpi || CAD[tipo].pessoa) ? { ...x, ordem: i + 1 } : { nome: nomeDe(x), ordem: i + 1 });
    });
    existentes.docs.forEach(d => { if (!ids.has(d.id)) lote.delete(doc(db, ref, d.id)); });
    await lote.commit();
    log(`Cadastros: lista "${tipo}" salva (${cadListas[tipo].length} registro(s)).`);
    
  } catch (e) { log("Erro ao salvar cadastro: " + (e.code || e.message) + " — se for coleção nova (ref_periodicidades/secretarios/setores), publique as regras atualizadas."); }
  cadRender();
}
$("#cadTipo").onchange = () => { cadEditando = -1; cadRender(); };
$("#cadBusca").addEventListener("input", cadRender);
$("#cadForm").addEventListener("submit", async e => {
  e.preventDefault();
  const tipo = $("#cadTipo").value, nome = $("#cadNome").value.trim(); if (!nome) return;
  const reg = CAD[tipo].kpi
    ? { nome, unidade: $("#cadUnidade").value, fonte: $("#cadFonte").value, periodicidade: $("#cadPeriod").value,
        variaveis: $("#cadVariaveis")?.value.trim() || "" }
    : CAD[tipo].pessoa
    ? { nome, email: $("#cadEmail").value.trim().toLowerCase(), telefone: $("#cadTelefone").value.trim(),
        secretaria: P.codigoSecretaria($("#cadSecretaria").value.trim()), funcao: $("#cadFuncao").value.trim() }
    : nome;
  if (cadListas[tipo].some((x, i) => i !== cadEditando && nomeDe(x).toLowerCase() === nome.toLowerCase())) {
    log(`Cadastros: "${nome}" já existe na lista.`); return;
  }
  if (cadEditando >= 0) cadListas[tipo][cadEditando] = reg; else cadListas[tipo].push(reg);
  cadEditando = -1; await cadSalvar(tipo);
});


// ---------- Pessoas: catálogo único em usuarios/ ----------
// usuarios/ é a fonte única. ref_pessoas e config/listas.pessoas não são
// mais lidos nem gravados (coleção antiga pode ser apagada no console).
async function conferirPessoas({ silencioso = false } = {}) {
  const rel = $("#sincPessoasRel"), btn = $("#bSincPessoas");
  if (btn) btn.disabled = true;
  try {
    const us = await getDocs(collection(db, "usuarios"));
    const lista = us.docs.map(d => ({ id: d.id, ...d.data() }));
    const aguardando = lista.filter(u => u.status === "aguardando_acesso").length;
    const semConta = lista.filter(u => u.perfil && u.status === "ativo" && !u.conta_auth).length;
    const ativos = lista.filter(u => u.perfil && u.status === "ativo" && u.conta_auth).length;
    const txt = `${lista.length} pessoa(s) em usuarios/ · ${ativos} ativa(s) com conta · ` +
      `${aguardando} aguardando acesso · ${semConta} ativa(s) SEM conta no Authentication. ` +
      "ref_pessoas não é mais usada e pode ser apagada no console.";
    if (rel) rel.textContent = txt;
    if (!silencioso) log("Conferência de pessoas: " + txt);
    return lista;
  } catch (e) {
    const txt = "Erro ao conferir pessoas: " + (e.code || e.message);
    if (rel) rel.textContent = txt; log(txt); return null;
  } finally { if (btn) btn.disabled = false; }
}
$("#bSincPessoas")?.addEventListener("click", () => conferirPessoas());

// Situação visual do usuário: aguardando (âmbar), ativo (verde) ou
// desativado/recusado/sem perfil (cinza, sem acesso). Pelo HTML não dá para
// confirmar se a conta existe no Authentication; por isso "conta não
// confirmada" aparece só em quem está aguardando aprovação.
function situacaoUsuario(u) {
  if (u.status === "aguardando_acesso") return "aguardando";
  if (u.perfil && u.status !== "recusado" && u.status !== "desativado")
    return u.conta_auth ? "ativo" : "ativo-sem-conta";
  return "sem-acesso";
}
const SELO_USUARIO = {
  "aguardando": ["usuario-aguardando", "selo-aguardando", "Aguardando acesso"],
  "ativo": ["usuario-ativo", "selo-ativo", "Ativo"],
  "ativo-sem-conta": ["usuario-aguardando", "selo-aguardando", "Ativo sem conta — criar conta"],
  "sem-acesso": ["usuario-sem-acesso", "selo-sem-acesso", "Sem acesso"],
};
function dadosCartaoUsuario(box) {
  const v = sel => box.querySelector(sel)?.value.trim() || "";
  return {
    nome: v("[data-u-nome]"), telefone: v("[data-u-telefone]"),
    secretaria: P.codigoSecretaria(v("[data-u-sec]")) || null, funcao: v("[data-u-funcao]"),
    responsavel_chefia: v("[data-u-chefia]"),
    perfil: v("[data-u-perfil]") || null,
    status: v("[data-u-status]") || "aguardando_acesso",
    grupos: [...box.querySelectorAll("[data-u-grupo]:checked")].map(c => c.dataset.uGrupo),
  };
}

// Usuários: todos aparecem (inclusive aguardando), com todos os campos do
// cadastro editáveis. Criação pelo site usa app secundário, sem deslogar.
async function cadUsuarios() {
  const el = $("#cadUsuarios"); if (!el) return;
  try {
    const [us, secs] = await Promise.all([getDocs(collection(db, "usuarios")), getDocs(collection(db, "secretarias"))]);
    const codigos = [...new Set([...P.listaSecretarias(true).map(x => x.codigo),
      ...secs.docs.map(d => P.codigoSecretaria(d.data().codigo || d.id || d.data().nome))].filter(Boolean))]
      .sort((a, b) => (P.NUMERO_SECRETARIA[a.split(":")[0]] || "99").localeCompare(P.NUMERO_SECRETARIA[b.split(":")[0]] || "99") || a.localeCompare(b));
    cadCodigosSec = codigos; novoUsuarioForm();
    const ordem = { "aguardando": 0, "ativo-sem-conta": 1, "ativo": 2, "sem-acesso": 3 };
    const lista = us.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => ordem[situacaoUsuario(a)] - ordem[situacaoUsuario(b)]
        || String(a.nome || a.id).localeCompare(String(b.nome || b.id), "pt-BR"));
    contagemAtalho("contagemUsuarios", lista.length, lista.length === 1 ? "usuário" : "usuários");
    el.innerHTML = lista.map(u => { const email = u.id, sit = situacaoUsuario(u);
      const [classe, seloClasse, selo] = SELO_USUARIO[sit];
      const secsOpts = [...new Set([...codigos, P.codigoSecretaria(u.secretaria)].filter(Boolean))]
        .sort((a, b) => (P.NUMERO_SECRETARIA[a.split(":")[0]] || "99").localeCompare(P.NUMERO_SECRETARIA[b.split(":")[0]] || "99") || a.localeCompare(b));
      const statusAtual = u.status || (u.perfil ? "ativo" : "aguardando_acesso");
      return `<div class="cad-item usuario-cartao ${classe}" data-user="${escC(email)}" data-conta-auth="${u.conta_auth ? "1" : ""}">
      <div class="usuario-topo"><span><b>${escC(u.nome || email)}</b><small>${escC(email)}</small>
      ${sit === "aguardando" ? "<small>Sem conta — aprovar cria a conta no Authentication.</small>" : ""}
      ${sit === "ativo-sem-conta" ? "<small>Marcado ativo, mas a conta NÃO foi criada no Authentication.</small>" : ""}
      ${u.termo_aceito ? "<small>Termo de uso aceito.</small>" : ""}</span>
      <span class="selo-status ${seloClasse}">${selo}</span><span class="selo-status" title="Perfil: ${escC(u.perfil || "sem perfil")}">${{admin:"★ admin",secretaria:"◆ secretaria",visualizador:"● visualizador"}[u.perfil] || "○ sem perfil"}</span></div>
      <div class="usuario-campos">
      <label>Nome <input data-u-nome value="${escC(u.nome || "")}" placeholder="nome completo"></label>
      <label>E-mail <input value="${escC(email)}" readonly title="E-mail é a chave do cadastro"></label>
      <label>Telefone <input data-u-telefone value="${escC(u.telefone || "")}" placeholder="(55) 9…"></label>
      <label>Secretaria <select data-u-sec><option value="">—</option>${secsOpts.map(c =>
        `<option value="${escC(c)}"${c === P.codigoSecretaria(u.secretaria) ? " selected" : ""}>${escC(P.rotuloSecretaria(c))}</option>`).join("")}</select></label>
      <label>Função/cargo <input data-u-funcao value="${escC(u.funcao || "")}" placeholder="secretário(a), ponto focal…"></label>
      <label>Responsável/chefia <input data-u-chefia value="${escC(u.responsavel_chefia || "")}" placeholder="chefia imediata"></label>
      <label>Perfil <select data-u-perfil><option value=""${!u.perfil ? " selected" : ""}>sem perfil</option>${[["admin","admin (vê e edita tudo)"],["secretaria","secretaria (vê e edita só o seu)"],["visualizador","visualizador (vê tudo, sem editar)"]].map(([v,n]) => `<option value="${v}"${u.perfil === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label>Status <select data-u-status>${[["aguardando_acesso","aguardando acesso"],["ativo","ativo"],["recusado","desativado/recusado"]].map(([v,n]) => `<option value="${v}"${statusAtual === v || (v === "recusado" && statusAtual === "desativado") ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      </div>
      <span class="grupos-linha"><b class="small">Grupos:</b>${(cadListas?.grupos || []).map(g => `<label class="small"><input type="checkbox" data-u-grupo="${escC(g)}"${(u.grupos || []).includes(g) ? " checked" : ""}> ${escC(g)}</label>`).join(" ") || '<span class="small">nenhum grupo cadastrado</span>'}</span>
      <div class="usuario-acoes">
      ${sit === "aguardando" ? '<button class="btn" data-u-aprovar>Aprovar (cria conta)</button> <button class="btn ghost" data-u-recusar>Recusar</button>' : ""}
      ${sit === "sem-acesso" ? '<button class="btn" data-u-aprovar>Reativar/aprovar</button>' : ""}
      ${sit === "ativo-sem-conta" ? '<button class="btn" data-u-aprovar>Criar conta no Authentication</button>' : ""}
      <button class="btn ghost" data-u-salvar>Salvar</button>
      ${sit === "ativo" || sit === "ativo-sem-conta" ? '<button class="btn ghost" data-u-revogar>Revogar acesso</button>' : ""}
      <button class="btn ghost" data-u-excluir>Excluir acesso</button></div></div>`; }).join("")
      || '<p class="small">Nenhum usuário em usuarios/ ainda.</p>';

    el.querySelectorAll("[data-u-salvar]").forEach(b => b.onclick = async () => {
      const box = b.closest("[data-user]"), email = box.dataset.user, d = dadosCartaoUsuario(box);
      if (d.status === "ativo" && !d.perfil) { alert("Para ficar ativo, escolha um perfil."); return; }
      if (d.status === "ativo" && !box.dataset.contaAuth) {
        alert("Ativo só depois de criar a conta no Authentication. Use o botão Aprovar/Criar conta — salvar à mão não cria conta.");
        return;
      }
      if (d.status !== "ativo") d.perfil = null; // aguardando/recusado não acessa
      try {
        await setDoc(doc(db, "usuarios", email),
          { ...d, email, atualizado_em: serverTimestamp(), por: usuario.email }, { merge: true });
        log(`Usuário ${email} atualizado (${d.status}).`);
        cadUsuarios(); cadSolicitacoes(); conferirPessoas({ silencioso: true });
      } catch (e) { log("Erro ao salvar usuário: " + (e.code || e.message)); }
    });
    el.querySelectorAll("[data-u-aprovar]").forEach(b => b.onclick = async () => {
      const box = b.closest("[data-user]"), email = box.dataset.user, d = dadosCartaoUsuario(box);
      b.disabled = true; b.textContent = "Aprovando…";
      try { await aprovarAcesso({ id: email, email, ...d }, d.perfil || "secretaria"); }
      catch (e) { b.disabled = false; b.textContent = "Aprovar (cria conta)";
        log("Erro ao aprovar — status NÃO mudou, continua aguardando: " + (e.code || e.message));
        alert("Não foi possível criar a conta; o usuário continua aguardando acesso.\n" + (e.message || e.code)); }
    });
    el.querySelectorAll("[data-u-recusar]").forEach(b => b.onclick = async () => {
      const email = b.closest("[data-user]").dataset.user;
      if (!confirm(`Recusar a solicitação de ${email}?`)) return;
      try { await recusarAcesso(email); } catch (e) { log("Erro ao recusar: " + (e.code || e.message)); }
    });
    el.querySelectorAll("[data-u-revogar]").forEach(b => b.onclick = async () => {
      const email = b.closest("[data-user]").dataset.user;
      if (!confirm(`Revogar o acesso de ${email}? O perfil sai e a pessoa não entra mais; os dados ficam.`)) return;
      try {
        await updateDoc(doc(db, "usuarios", email),
          { perfil: null, status: "recusado", decidido_em: serverTimestamp(), decidido_por: usuario.email });
        log(`Acesso de ${email} revogado (perfil removido, dados mantidos).`);
        avisar("Acesso revogado", email, { email: usuario.email });
        cadUsuarios(); cadSolicitacoes(); conferirPessoas({ silencioso: true });
      } catch (e) { log("Erro ao revogar: " + (e.code || e.message)); }
    });
    el.querySelectorAll("[data-u-excluir]").forEach(b => b.onclick = async () => {
      const email = b.closest("[data-user]").dataset.user;
      if (!confirm(`Excluir o acesso de ${email}? Apaga usuarios/${email}. A conta do Authentication continua existindo, mas sem perfil não acessa nada.`)) return;
      try {
        await deleteDoc(doc(db, "usuarios", email));
        log(`Acesso de ${email} excluído de usuarios/. Conta do Authentication mantida, sem perfil.`);
        avisar("Acesso excluído", email, { email: usuario.email });
        cadUsuarios(); cadSolicitacoes(); conferirPessoas({ silencioso: true });
      } catch (e) { log("Erro ao excluir: " + (e.code || e.message)); }
    });
  } catch (e) { el.innerHTML = `<p class="small">Não foi possível ler usuários: ${escC(e.code || e.message)}</p>`; }
}


// Cria a conta no Authentication pelo app secundário (admin não desloga).
// Retorna "criada" ou "ja-existia"; lança erro claro se criação desativada.
async function criarContaAuth(email, senha, nome) {
  const secApp = initializeApp(firebaseConfig, "criar-usuario-" + Date.now());
  try {
    const secAuth = getAuth(secApp);
    try {
      const cred = await createUserWithEmailAndPassword(secAuth, email, senha);
      if (nome) await updateProfile(cred.user, { displayName: nome }).catch(() => {});
      await sendEmailVerification(cred.user).catch(() => {});
      await signOut(secAuth);
      return "criada";
    } catch (x) {
      if (x.code === "auth/email-already-in-use") return "ja-existia";
      if (x.code === "auth/operation-not-allowed")
        throw new Error("criação de contas DESATIVADA no Authentication. Ative em Firebase → Authentication → Configurações → Ações do usuário → “Ativar criação (inscrição)” e tente de novo.");
      throw x;
    }
  } finally { await deleteApp(secApp).catch(() => {}); }
}

// ---------- Novo usuário direto pelo site ----------
// App secundário: cria a conta sem deslogar o admin. Senha nunca vai ao Firestore.
const gerarSenha = () => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const buf = new Uint32Array(14); crypto.getRandomValues(buf);
  return [...buf].map(n => abc[n % abc.length]).join("") + "!7";
};
let cadCodigosSec = [];
function novoUsuarioForm() {
  const el = $("#novoUsuario"); if (!el) return;
  el.innerHTML = `<b style="flex-basis:100%">Novo usuário</b>
    <label>Nome <input id="nuNome" required placeholder="nome completo"></label>
    <label>E-mail <input id="nuEmail" type="email" required placeholder="pessoa@horizontina.rs.gov.br"></label>
    <label>Senha temporária <input id="nuSenha" type="password" required minlength="8" value="${gerarSenha()}"></label>
    <span><button class="btn ghost" type="button" id="nuMostrar">Mostrar</button>
    <button class="btn ghost" type="button" id="nuCopiar">Copiar senha</button>
    <button class="btn ghost" type="button" id="nuGerar">Gerar outra</button></span>
    <label>Perfil <select id="nuPerfil">
      <option value="secretaria">secretaria (vê e edita só o seu)</option>
      <option value="visualizador">visualizador (vê tudo, sem editar)</option>
      <option value="admin">admin (vê e edita tudo)</option></select></label>
    <label>Secretaria <select id="nuSec"><option value="">—</option>${cadCodigosSec.map(c => `<option value="${escC(c)}">${escC(P.rotuloSecretaria(c))}</option>`).join("")}</select></label>
    <label>Telefone <input id="nuTelefone" placeholder="(55) 9…"></label>
    <label>Função <input id="nuFuncao" placeholder="secretário(a), ponto focal…"></label>
    <span class="grupos-linha"><b class="small">Grupos:</b>${(cadListas?.grupos || []).map(g => `<label class="small"><input type="checkbox" data-nu-grupo="${escC(g)}"> ${escC(g)}</label>`).join(" ")}</span>
    <label class="small"><input type="checkbox" id="nuReset"> enviar e-mail de redefinição de senha (a pessoa define a própria)</label>
    <button class="btn" type="submit" id="nuCriar">Criar usuário</button>
    <span class="small" id="nuMsg"></span>`;
  $("#nuMostrar").onclick = () => { const i = $("#nuSenha"); i.type = i.type === "password" ? "text" : "password"; };
  $("#nuGerar").onclick = () => { $("#nuSenha").value = gerarSenha(); };
  $("#nuCopiar").onclick = async () => { await navigator.clipboard.writeText($("#nuSenha").value).catch(() => {});
    $("#nuMsg").textContent = "Senha copiada — entregue à pessoa por canal seguro."; };
}
$("#novoUsuario")?.addEventListener("submit", async e => {
  e.preventDefault();
  const nome = $("#nuNome").value.trim(), email = $("#nuEmail").value.trim().toLowerCase(),
    senha = $("#nuSenha").value, msg = $("#nuMsg"), btn = $("#nuCriar");
  const perfil = $("#nuPerfil").value, secretaria = P.codigoSecretaria($("#nuSec").value) || null,
    telefone = $("#nuTelefone").value.trim(), funcao = $("#nuFuncao").value.trim(),
    grupos = [...document.querySelectorAll("[data-nu-grupo]:checked")].map(c => c.dataset.nuGrupo);
  btn.disabled = true; msg.textContent = "Criando…";
  try {
    const r = await criarContaAuth(email, senha, nome);
    if (r === "ja-existia" && !confirm(
      `ATENÇÃO: já existia uma conta no Authentication para ${email}, criada fora daqui.\n\n` +
      `Quem criou essa conta conhece a senha dela. Conceder o perfil "${perfil}" agora dá acesso a essa pessoa.\n\n` +
      `Só continue se você sabe que a conta é da própria pessoa. Continuar?`)) {
      msg.textContent = "Cancelado: perfil NÃO concedido. Confira de quem é a conta existente antes de aprovar.";
      log(`Criação de ${email} cancelada: conta já existia no Authentication e o perfil não foi concedido.`);
      return;
    }
    msg.textContent = r === "criada"
      ? `Conta criada para ${email}; e-mail de verificação enviado. Entregue a senha temporária à pessoa.`
      : `E-mail ${email} já tinha conta no Authentication — só gravei/atualizei o perfil abaixo.`;
    await setDoc(doc(db, "usuarios", email),
      { nome, perfil, secretaria, grupos, telefone, funcao, status: "ativo", conta_auth: true, conta_criada_em: serverTimestamp(), atualizado_em: serverTimestamp(), por: usuario.email },
      { merge: true });
    if ($("#nuReset").checked) {
      await sendPasswordResetEmail(auth, email).catch(() => {});
      msg.textContent += " E-mail de redefinição de senha enviado.";
    }
    log(`Usuário ${email} criado/atualizado pelo site (perfil ${perfil}).`);
    avisar("Usuário criado/atualizado", `${nome} <${email}> perfil ${perfil}`, { email: usuario.email });
    await conferirPessoas({ silencioso: true });
    cadUsuarios();
  } catch (x) {
    msg.textContent = "Erro: " + (x.message || x.code);
    log("Erro ao criar usuário: " + (x.code || x.message));
  } finally { btn.disabled = false; }
});

// Aprovar/reativar: cria a conta no Authentication (se ainda não existir),
// grava perfil + status ativo com todos os dados do cadastro e avisa.
async function aprovarAcesso(x, perfil) {
  const email = (x.email || x.id).toLowerCase(), senha = gerarSenha();
  const r = await criarContaAuth(email, senha, x.nome || "");
  if (r === "ja-existia" && !confirm(
    `ATENÇÃO: já existia uma conta no Authentication para ${email}, criada fora daqui.\n\n` +
    `Quem criou essa conta conhece a senha dela — pode ser a própria pessoa ou alguém que se antecipou. ` +
    `Aprovar agora concede o perfil "${perfil}" a quem tem essa senha (o e-mail de redefinição não invalida a senha atual).\n\n` +
    `Só continue se você confirmou com a pessoa que a conta é dela. Continuar?`))
    throw new Error("aprovação cancelada: conta já existia no Authentication; perfil não concedido");
  await setDoc(doc(db, "usuarios", x.id),
    { nome: x.nome || "", telefone: x.telefone || "", secretaria: P.codigoSecretaria(x.secretaria) || null,
      funcao: x.funcao || "", responsavel_chefia: x.responsavel_chefia || "",
      grupos: x.grupos || [], perfil, status: "ativo", conta_auth: true, conta_criada_em: serverTimestamp(),
      decidido_em: serverTimestamp(), decidido_por: usuario.email,
      atualizado_em: serverTimestamp(), por: usuario.email }, { merge: true });
  await sendPasswordResetEmail(auth, email).catch(() => {});
  const aviso = r === "criada"
    ? `Conta criada no Authentication para ${email}. Senha temporária: ${senha} (copie e entregue à pessoa; e-mail de redefinição enviado).`
    : `${email} já tinha conta no Authentication — perfil atualizado para ${perfil}; e-mail de redefinição enviado.`;
  log(`Acesso de ${email} aprovado como ${perfil}. ${aviso}`);
  avisar("Solicitação de acesso aprovada", `${x.nome || email} <${email}> perfil ${perfil}`, { email: usuario.email });
  novoUsuarioForm();
  $("#nuNome").value = x.nome || ""; $("#nuEmail").value = email;
  $("#nuTelefone").value = x.telefone || ""; $("#nuFuncao").value = x.funcao || "";
  if (x.secretaria) $("#nuSec").value = P.codigoSecretaria(x.secretaria);
  $("#nuPerfil").value = perfil; $("#nuSenha").value = senha; $("#nuSenha").type = "text";
  $("#nuMsg").textContent = aviso;
  cadSolicitacoes(); cadUsuarios(); conferirPessoas({ silencioso: true });
  return aviso;
}
async function recusarAcesso(email) {
  await updateDoc(doc(db, "usuarios", email),
    { perfil: null, status: "recusado", decidido_em: serverTimestamp(), decidido_por: usuario.email });
  log(`Solicitação de ${email} recusada.`);
  avisar("Solicitação de acesso recusada", email, { email: usuario.email });
  cadSolicitacoes(); cadUsuarios(); conferirPessoas({ silencioso: true });
}

// ---------- Solicitações de acesso (em usuarios/, status aguardando_acesso) ----------
async function cadSolicitacoes() {
  const el = $("#cadSolicitacoes"); if (!el) return;
  try {
    const snap = await getDocs(collection(db, "usuarios"));
    const pend = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(x => x.status === "aguardando_acesso")
      .sort((a, b) => String(a.nome || a.email || a.id).localeCompare(String(b.nome || b.email || b.id), "pt-BR"));
    mensagensAdmin();
    contagemAtalho("contagemSolicitacoes", pend.length, pend.length === 1 ? "aguardando" : "aguardando");
    el.innerHTML = pend.map(x => `<div class="cad-item usuario-cartao usuario-aguardando" data-sol="${escC(x.id)}">
      <span><b>${escC(x.nome || x.email || x.id)}</b><small>${escC([x.email || x.id, x.telefone, x.secretaria ? P.rotuloSecretaria(x.secretaria) : "", x.funcao].filter(Boolean).join(" · "))}</small>
      <small>Chefia imediata: ${escC(x.responsavel_chefia || "—")} · termo aceito: ${x.termo_aceito ? "sim" : "não"}</small><small>Conta não confirmada — aprovar cria a conta no Authentication.</small></span><span class="selo-status selo-aguardando">Aguardando acesso</span>
      <label>Perfil ao aprovar <select data-sol-perfil>
        <option value="secretaria">secretaria (vê e edita só o seu)</option>
        <option value="visualizador">visualizador (vê tudo, sem editar)</option>
        <option value="admin">admin (vê e edita tudo)</option></select></label>
      <span><button class="btn" data-sol-aprovar>Aprovar</button>
      <button class="btn ghost" data-sol-recusar>Recusar</button></span></div>`).join("")
      || '<p class="small">Nenhuma solicitação aguardando acesso.</p>';
    el.querySelectorAll("[data-sol-aprovar]").forEach(b => b.onclick = async () => {
      const box = b.closest("[data-sol]"), x = pend.find(y => y.id === box.dataset.sol); if (!x) return;
      b.disabled = true; b.textContent = "Aprovando…";
      try { await aprovarAcesso(x, box.querySelector("[data-sol-perfil]").value);
        fecharModalAdmin(document.getElementById("modal-solicitacoes"));
        abrirModalAdmin("modal-usuarios");
        $("#novoUsuario").scrollIntoView({ behavior: "smooth" }); }
      catch (e) { b.disabled = false; b.textContent = "Aprovar";
        log("Erro ao aprovar: " + (e.code || e.message)); alert("Erro ao aprovar: " + (e.message || e.code)); }
    });
    el.querySelectorAll("[data-sol-recusar]").forEach(b => b.onclick = async () => {
      const box = b.closest("[data-sol]");
      if (!confirm(`Recusar a solicitação de ${box.dataset.sol}?`)) return;
      try { await recusarAcesso(box.dataset.sol); }
      catch (e) { log("Erro ao recusar: " + (e.code || e.message)); }
    });
  } catch (e) {
    el.innerHTML = `<p class="small">Não foi possível ler usuarios/: ${escC(e.code || e.message)} — publique as regras atualizadas uma vez.</p>`;
  }
}

// ---------- Mensagens para resolver (Diego 18/12/2026) ----------
// Sanfona fechada no topo do admin: vermelho = solicitação aguardando
// (fica até aprovar, recusar ou excluir); amarelo = dado faltante das
// metas/ações, agrupado por tipo, some conforme preenche.
async function mensagensAdmin() {
  const titulo = $("#mensagensTitulo"), corpo = $("#mensagensCorpo");
  if (!titulo || !corpo) return;
  try {
    const [us, itensSnap, privSnap] = await Promise.all([
      getDocs(collection(db, "usuarios")),
      getDocs(collection(db, "itens")),
      getDocs(collection(db, "itens_privado")).catch(() => ({ docs: [] })),
    ]);
    const urgentes = us.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(x => x.status === "aguardando_acesso")
      .sort((a, b) => String(a.nome || a.id).localeCompare(String(b.nome || b.id), "pt-BR"));
    const priv = Object.fromEntries(privSnap.docs.map(d => [d.id, d.data()]));
    const itens = itensSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(i => !i.teste);
    const temResp = i => { const pv = priv[i.id] || {};
      return !!(pv.responsavel_nome || pv.responsavel_email || (pv.responsaveis || []).length
        || i.responsavel_nome || i.responsavel_email); };
    const grupos = [
      ["Sem prazo", itens.filter(i => !i.prazo)],
      ["Sem responsável", itens.filter(i => !temResp(i))],
      ["Sem KPI", itens.filter(i => !(i.kpis || []).some(k => k && (k.nome || k.indicador)))],
      ["Sem valor disponibilizado", itens.filter(i => i.valor_disponibilizado === null
        || i.valor_disponibilizado === undefined || i.valor_disponibilizado === "")],
      ["Sem objetivo de interesse público", itens.filter(i => !i.objetivo_publico
        || finalidadePremio(i.objetivo_publico))],
      ["Feito sem evidência", itens.filter(i => i.status === "concluido"
        && !i.tem_evidencia && !(priv[i.id] || {}).evidencia)],
    ].filter(([, lista]) => lista.length);
    const total = urgentes.length + grupos.length;
    titulo.innerHTML = `Mensagens para resolver (${total})` +
      (urgentes.length ? ` <span class="msg-badge msg-badge-urgente">${urgentes.length} urgente${urgentes.length > 1 ? "s" : ""}</span>` : "");
    const exemplos = lista => lista.slice(0, 3)
      .map(i => `${escC(i.id)} ${escC(i.titulo || "")}`.trim()).join(" · ")
      + (lista.length > 3 ? ` · e mais ${lista.length - 3}` : "");
    corpo.innerHTML =
      urgentes.map(x => `<div class="msg msg-urgente"><p><b>Solicitação de acesso aguardando:</b>
        ${escC(x.nome || x.email || x.id)}</p>
        <small>${escC([x.email || x.id, x.secretaria ? P.rotuloSecretaria(x.secretaria) : "", x.funcao, x.telefone].filter(Boolean).join(" · "))}</small>
        <p><a href="#" data-abrir-modal="modal-solicitacoes">Resolver solicitação</a></p></div>`).join("") +
      grupos.map(([nome, lista]) => `<div class="msg"><p><b>Importante rever — ${escC(nome)}:</b>
        ${lista.length} meta(s)/ação(ões)</p><small>${exemplos(lista)}</small>
        <p><a href="#" data-abrir-modal="modal-metas">Resolver aqui no admin</a></p></div>`).join("") +
      (!total ? '<p class="small">Nada pendente.</p>' : "");
  } catch (e) {
    titulo.textContent = "Mensagens para resolver (?)";
    corpo.innerHTML = `<p class="small">Não foi possível carregar as mensagens: ${escC(e.code || e.message)}</p>`;
  }
}

// ---------- Metas, ações e subações editáveis no admin (Diego 18/12/2026) ----------
// Árvore eixo → meta → ação → subação dentro do próprio admin, sem sair
// para o index. Mesmo padrão da gestão: folha binária (feito exige
// evidência, andamentoValido nas regras), pai mostra percentual calculado
// das filhas, prioridade/responsável/evidência em itens_privado e
// histórico só-acréscimo em itens_privado/{id}/historico.
let metasAdmin = { itens: [], priv: {}, eixos: [], editando: null, abertos: new Set(), acertos: new Set(), abrirBusca: new Set(), filtrando: false };
const metasFilhas = i => metasAdmin.itens.filter(x =>
  i.nivel === "meta" ? (x.meta_pai === i.id && x.nivel !== "subacao") : x.acao_pai === i.id);
function metasPct(i, prof = 0) {
  const f = prof < 4 ? metasFilhas(i) : [];
  return f.length ? Math.round(f.reduce((a, x) => a + metasPct(x, prof + 1), 0) / f.length)
    : (i.status === "concluido" ? 100 : 0);
}
const metasHoje = () => new Date().toLocaleDateString("sv-SE");
function metasStatusEfetivo(i) {
  // pcts/temFilhas são da árvore completa: com filtro podando filhas, o
  // rótulo não pode divergir do percentual exibido ao lado.
  const p = metasAdmin.pcts?.[i.id] ?? metasPct(i);
  const temFilhas = metasAdmin.temFilhas?.[i.id] ?? metasFilhas(i).length > 0;
  if (p === 100) return "concluido";
  if (temFilhas && p > 0) return "parcial";
  if (i.status === "suspenso") return "suspenso";
  if (i.prazo && String(i.prazo).slice(0, 10) < metasHoje()) return "atrasado";
  return "nao_iniciado";
}
const metasFolhasDe = (i, prof = 0) => { const f = prof < 4 ? metasFilhas(i) : [];
  return f.length ? f.flatMap(x => metasFolhasDe(x, prof + 1)) : [i]; };
const METAS_ROTULO = { nao_iniciado: "Não feito", parcial: "Parcial", concluido: "Feito",
  suspenso: "Suspenso", atrasado: "Prazo vencido" };
const metasResp = i => { const pv = metasAdmin.priv[i.id] || {};
  return pv.responsavel_nome || (pv.responsaveis || []).join(", ") || "a definir"; };
const metasCodDe = i => (metasAdmin.codigos || {})[i.id] || i.codigo_padrao || i.id;
const metasOdsDe = i => P.odsEfetivas(i, metasAdmin.itens);
const metasOdsChips = i => metasOdsDe(i).map(n =>
  `<span class="ods-chip" title="ODS ${n} · ${escC(P.ODS_NOME[n] || "")}">ODS ${n}</span>`).join(" ");
const metasData = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "sem prazo";
// Referência da entrega na própria linha do admin (Diego 21/12/2026).
function metasReferenciaHTML(i) {
  const links = P.linksNoticiaAuditados(i, [...new Set([i.link_noticia, ...(Array.isArray(i.links_noticia) ? i.links_noticia : [])]
    .filter(u => /^https?:\/\//i.test(String(u || ""))))]);
  const valor = i.valor_investido === null || i.valor_investido === undefined || i.valor_investido === "" || isNaN(+i.valor_investido) ? null : +i.valor_investido;
  if (!(i.data_conclusao || i.referencia_empenho || links.length || (valor !== null && valor > 0) || i.situacao_proposta || i.cruzamento || i.entregavel)) return "";
  const entregue = i.entregavel || i.observacao || i.titulo;
  return `<div class="referencia-entrega"><b class="referencia-titulo">Referência da entrega</b>` +
    (entregue ? `<span><b>O que foi comprado/entregue:</b> ${escC(entregue)}</span>` : "") +
    `<span><b>Quando:</b> ${i.data_conclusao ? metasData(i.data_conclusao) : "data de conclusão não registrada"}</span>` +
    (valor !== null && valor > 0 ? `<span><b>Valor investido:</b> ${valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>` : "") +
    (i.referencia_empenho ? `<span><b>Empenho:</b> ${escC(i.referencia_empenho)}</span>` : "") +
    (links.length ? `<span><b>Notícia:</b> <a href="${escC(links[0])}" target="_blank" rel="noopener">abrir notícia da entrega</a>${links.length > 1 ? ` (+${links.length - 1} relacionada(s))` : ""}</span>` : "") +
    `</div>`;
}

async function metasAdminCarregar() {
  const lista = $("#metasAdminLista"), msg = $("#metasAdminMsg");
  if (!lista) return;
  try {
    const [, itensSnap, privSnap, cfg] = await Promise.all([P.carregarAuditoriaNoticias(),
      getDocs(collection(db, "itens")),
      getDocs(collection(db, "itens_privado")).catch(() => ({ docs: [] })),
      getDoc(doc(db, "config", "acompanhamento")).catch(() => null),
    ]);
    metasAdmin.itens = itensSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(i => i.titulo && !i.teste); // mesma base da principal
    metasAdmin.priv = Object.fromEntries(privSnap.docs.map(d => [d.id, d.data()]));
    metasAdmin.eixos = (cfg && cfg.exists() && Array.isArray(cfg.data().eixos)) ? cfg.data().eixos : [];
    const sel = $("#metasSec"), atual = sel.value;
    const atualCanonico = P.codigoSecretaria(atual);
    sel.innerHTML = '<option value="">todas</option>' +
      [...new Set(metasAdmin.itens.map(i => P.secretariaDoItem(i, metasAdmin.itens)).filter(Boolean))]
        .sort((a, b) => (P.NUMERO_SECRETARIA[a.split(":")[0]] || "99").localeCompare(P.NUMERO_SECRETARIA[b.split(":")[0]] || "99") || a.localeCompare(b))
        .map(c => `<option value="${escC(c)}"${c === atualCanonico ? " selected" : ""}>${escC(P.rotuloSecretaria(c))}</option>`).join("");
    contagemAtalho("contagemMetas", metasAdmin.itens.length, "itens acompanhados");
    metasAdminRender();
  } catch (e) {
    if (msg) msg.textContent = "Não foi possível ler as metas: " + (e.code || e.message);
    lista.innerHTML = "";
  }
}

function metasVisiveis() {
  const q = normTitulo($("#metasBusca")?.value || ""), nivel = $("#metasNivel")?.value || "",
    sec = $("#metasSec")?.value || "", st = $("#metasStatus")?.value || "";
  const termos = q.split(/\s+/).filter(Boolean);
  const bate = i => (!nivel || i.nivel === nivel) && (!sec || P.secretariaDoItem(i, metasAdmin.itens) === sec)
    && (!st || metasStatusEfetivo(i) === st)
    && termos.every(t => normTitulo([i.id, i.titulo, i.secretaria, P.rotuloSecretaria(i.secretaria), i.eixo, i.compromisso,
      i.objetivo_publico, i.secretario_responsavel, i.referencia_empenho, i.data_conclusao,
      i.observacao, metasResp(i)].join(" ")).includes(t));
  metasAdmin.filtrando = !!(q || nivel || sec || st);
  metasAdmin.acertos = new Set(); metasAdmin.abrirBusca = new Set();
  if (!metasAdmin.filtrando) return null; // sem filtro: sanfonas fechadas
  const porId = Object.fromEntries(metasAdmin.itens.map(i => [i.id, i])), vis = new Set();
  const comDescendentes = i => { vis.add(i.id); metasFilhas(i).forEach(comDescendentes); };
  metasAdmin.itens.filter(bate).forEach(i => {
    metasAdmin.acertos.add(i.id);
    comDescendentes(i);
    // Busca remete direto ao item: abre a sanfona das mães até ele.
    let pai = porId[i.acao_pai] || porId[i.meta_pai];
    while (pai) { vis.add(pai.id); metasAdmin.abrirBusca.add(pai.id);
      pai = porId[pai.acao_pai] || porId[pai.meta_pai]; }
  });
  return vis;
}

// KPI padrão (Diego 21/12/2026): KPI só nasce em Cadastros; na edição da
// meta/ação/subação é só seleção entre cadastrados, sem digitar nome novo.
// Unidade/fonte/periodicidade/variáveis vêm do cadastro; linha de base,
// meta e valor atual continuam por item.
const kpisCadastrados = () => (cadListas?.indicadores_kpi || [])
  .map(k => (k && typeof k === "object") ? k : { nome: String(k) }).filter(k => k.nome);
function kpiSelectHTML(kpi) {
  const cad = kpisCadastrados(), atual = kpi.nome || "";
  const conhecido = cad.some(k => k.nome === atual);
  const vars = cad.find(k => k.nome === atual) || kpi;
  const resumo = [vars.unidade, vars.fonte, vars.periodicidade, vars.variaveis].filter(Boolean).join(" · ");
  return `<label class="larga">KPI (só cadastrados em Cadastros)
    <select data-m-kpi-nome><option value="">— sem KPI —</option>${cad.map(k =>
      `<option value="${escC(k.nome)}"${k.nome === atual ? " selected" : ""}>${escC(k.nome)}</option>`).join("")}${
      atual && !conhecido ? `<option value="${escC(atual)}" selected>${escC(atual)} (fora do cadastro — cadastre em Cadastros ou remova)</option>` : ""}</select>
    <small data-m-kpi-vars>${escC(resumo || (cad.length ? "unidade/fonte/periodicidade/variáveis vêm do cadastro" : "nenhum KPI cadastrado ainda — cadastre em Cadastros"))}</small></label>
    <label>KPI — linha de base <input type="number" step="any" data-m-kpi-base value="${escC(kpi.linha_base ?? "")}"></label>`;
}

function metasLinhaHTML(i, filhosHTML = null) {
  const f = metasFilhas(i), p = metasAdmin.pcts?.[i.id] ?? metasPct(i), st = metasStatusEfetivo(i), pv = metasAdmin.priv[i.id] || {};
  const temFilhasReal = metasAdmin.temFilhas?.[i.id] ?? f.length > 0;
  const nivelNome = { meta: "Meta", acao: "Ação", subacao: "Subação" }[i.nivel] || "Ação";
  const editando = metasAdmin.editando === i.id;
  const kpi = (i.kpis || [])[0] || {};
  const form = !editando ? "" : `<form class="meta-editar" data-meta-form="${escC(i.id)}">
    <label class="larga">Título <input data-m-titulo required value="${escC(i.titulo || "")}"></label>
    <label>Prazo <input type="date" data-m-prazo value="${escC(String(i.prazo || "").slice(0, 10))}"></label>
    <label>Status ${temFilhasReal ? `<input value="${p}% calculado das filhas" disabled title="Com filhas, o andamento é o percentual calculado">`
      : `<select data-m-status>${[["nao_iniciado", "Não feito"], ["concluido", "Feito"], ["suspenso", "Suspenso"]]
          .map(([v, n]) => `<option value="${v}"${(i.status || "nao_iniciado") === v ? " selected" : ""}>${n}</option>`).join("")}</select>`}</label>
    <label>Prioridade <input type="number" min="1" data-m-prioridade value="${escC(pv.prioridade ?? "")}" placeholder="1 = primeiro"></label>
    <label>Responsável <input data-m-responsavel value="${escC(pv.responsavel_nome || "")}" placeholder="nome"></label>
    <label class="larga">Evidência (obrigatória para Feito) <textarea data-m-evidencia rows="2" placeholder="link ou descrição do documento">${escC(pv.evidencia || "")}</textarea></label>
    ${kpiSelectHTML(kpi)}
    <label>KPI — meta <input type="number" step="any" data-m-kpi-meta value="${escC(kpi.meta ?? "")}"></label>
    <label>KPI — valor atual <input type="number" step="any" data-m-kpi-atual value="${escC(kpi.valor_atual ?? "")}"></label>
    <div class="larga"><b>ODS (selecionar ao menos uma)</b><div class="ods-checks">${Object.entries(P.ODS_NOME).map(([n, nome]) =>
      `<label class="resp-item"><input type="checkbox" data-m-ods="${n}" ${metasOdsDe(i).includes(+n) ? "checked" : ""}> ODS ${n} · ${escC(nome)}</label>`).join("")}</div></div>
    <label>Latitude <input type="number" step="any" data-m-lat value="${escC(i.lat ?? "")}" placeholder="-27.101500"></label>
    <label>Longitude <input type="number" step="any" data-m-lng value="${escC(i.lng ?? "")}" placeholder="-53.400200"></label>
    <label class="larga">Colar coordenada <input data-m-coord-colada value="${window.ConvergeMapa?.coordDoItem(i) ? escC(i.lat + ", " + i.lng) : ""}" placeholder="-27.101500, -53.400200"></label>
    <span class="usuario-acoes"><button class="btn ghost" type="button" data-m-mapa-botao>Marcar no mapa</button>
    <button class="btn ghost" type="button" data-m-mapa-limpar>Limpar localização</button>
    <span class="small" data-m-mapa-msg></span></span>
    <div class="larga mapa-caixa pequeno" data-m-mapa hidden></div>
    <span class="usuario-acoes"><button class="btn" type="submit">Salvar</button>
    <button class="btn ghost" type="button" data-meta-cancelar>Cancelar</button>
    <span class="small" data-meta-msg></span></span>
    ${i.nivel !== "subacao" ? `<label class="larga">Nova ${i.nivel === "meta" ? "ação" : "subação"} filha — título
      <input data-m-filha-titulo placeholder="título da ${i.nivel === "meta" ? "ação" : "subação"}"></label>
    <label>Prazo da filha <input type="date" data-m-filha-prazo></label>
    <span><button class="btn ghost" type="button" data-meta-filha>+ Criar ${i.nivel === "meta" ? "ação" : "subação"} filha</button></span>` : ""}
  </form>`;
  const cabeca = `<div class="meta-topo"><span class="meta-nivel meta-nivel-${escC(i.nivel || "acao")}">${nivelNome}</span>
    <span class="small" title="id no banco: ${escC(i.id)}">${escC(metasCodDe(i))}</span><span class="titulo">${escC(P.tituloClaro(i))}</span>
    ${f.length ? `<span class="small">(${f.length} ${i.nivel === "meta" ? "ação(ões)" : "subação(ões)"})</span>` : ""}
    <span class="meta-pct">${p}% · ${METAS_ROTULO[st]}</span></div>
    <div class="meta-barra"><i style="width:${p}%"></i></div>
    <div class="meta-topo"><span>${metasOdsChips(i)}</span></div>
    <div class="meta-topo"><small>${escC(i.secretaria ? P.rotuloSecretaria(i.secretaria) : "sem secretaria")} · prazo: ${metasData(i.prazo)} ·
      responsável: ${escC(metasResp(i))}${pv.prioridade ? ` · prioridade ${escC(pv.prioridade)}` : ""}${i.teste ? " · demonstração" : ""}</small>
    <span style="margin-left:auto"><button class="btn ghost" type="button" data-meta-editar="${escC(i.id)}">${editando ? "Fechar" : "Editar"}</button></span></div>
    ${metasReferenciaHTML(i)}`;
  const classes = "meta-linha" + (metasAdmin.acertos.has(i.id) ? " meta-acerto" : "");
  const estilo = estiloEixo(i.eixo);
  const filhos = filhosHTML !== null ? filhosHTML : (f.length ? `<ul>${f.map(x => metasLinhaHTML(x)).join("")}</ul>` : "");
  if (!filhos && !editando)
    return `<li><div class="${classes}" style="${estilo}">${cabeca}</div></li>`;
  // Sanfona fechada por padrão: meta abre ações, ação abre subações.
  // Abre sozinha na busca (mães do acerto) e ao editar.
  const aberta = metasAdmin.abertos.has(i.id) || metasAdmin.abrirBusca.has(i.id) || editando;
  return `<li><details class="meta-sanfona" data-sanfona="${escC(i.id)}" style="${estilo}"${aberta ? " open" : ""}>
    <summary class="${classes}">${cabeca}</summary>
    ${form}
    ${filhos}</details></li>`;
}

function metasAdminRender() {
  const lista = $("#metasAdminLista"), msg = $("#metasAdminMsg");
  if (!lista) return;
  const vis = metasVisiveis();
  const mostrar = i => !vis || vis.has(i.id);
  const todas = metasAdmin.itens;
  // Percentual/status sempre da árvore completa, mesmo com filtro podando filhas.
  metasAdmin.pcts = Object.fromEntries(todas.map(i => [i.id, metasPct(i)]));
  const porIdCod = Object.fromEntries(todas.map(i => [i.id, i]));
  metasAdmin.codigos = P.mapaCodigos(todas, [...new Map(todas.filter(i => i.nivel !== "meta"
    && !(i.meta_pai && porIdCod[i.meta_pai]?.nivel === "meta")
    && (i.nivel !== "subacao" || !porIdCod[i.acao_pai]))
    .map(i => { const g = P.grupoDe(i); return [g.id, g]; })).values()]);
  metasAdmin.temFilhas = Object.fromEntries(todas.map(i => [i.id, metasFilhas(i).length > 0]));
  if (vis) metasAdmin.itens = todas.filter(i => vis.has(i.id));
  // Árvore de processo (Diego 21/12/2026): eixo → meta → ação → subação,
  // recuo por nível, nada solto fora da meta. Órfão entra sob meta/ação de
  // enquadramento nomeada pelo objetivo. Indicador/KPI é atributo da meta.
  const arvore = P.montarArvore(todas, [], mostrar);
  const nomeEixo = e => { const x = metasAdmin.eixos.find(y => y.id === e);
    return x ? x.nome : (e === "SEM" ? "Sem eixo definido" : e); };
  const noVirtual = (chave, nivel, codigo, titulo, filhos, eixo, nota) => {
    const aberta = metasAdmin.filtrando || metasAdmin.abertos.has(chave);
    return `<li><details class="meta-sanfona no-virtual" data-sanfona="${escC(chave)}" style="${estiloEixo(eixo)}"${aberta ? " open" : ""}>
      <summary class="meta-linha"><div class="meta-topo"><span class="meta-nivel meta-nivel-${nivel}">${{meta:"Meta",acao:"Ação"}[nivel]}</span>
      <span class="small">${escC(codigo)}</span><span class="titulo">${escC(titulo)}</span></div>
      ${nota ? `<div class="meta-topo"><small>${escC(nota)}</small></div>` : ""}</summary>
      <ul>${filhos}</ul></details></li>`; };
  const acaoHTML = no => no.item
    ? metasLinhaHTML(no.item, no.subacoes.length
        ? `<ul>${no.subacoes.map(x => metasLinhaHTML(x, "")).join("")}</ul>` : "")
    : noVirtual(no.id, "acao", metasAdmin.codigos[no.id] || "Ação de enquadramento", no.titulo,
        no.subacoes.map(x => metasLinhaHTML(x, "")).join(""), no.subacoes[0]?.eixo,
        "Ação de enquadramento: reúne subações ainda sem ação-mãe própria.");
  const metaHTML = no => no.item
    ? metasLinhaHTML(no.item, no.acoes.length ? `<ul>${no.acoes.map(acaoHTML).join("")}</ul>` : "")
    : noVirtual(no.id, "meta", metasAdmin.codigos[no.id] || "Meta de enquadramento", no.titulo,
        no.acoes.map(acaoHTML).join(""), no.eixo,
        "Meta de enquadramento pelo objetivo: reúne ações ainda sem meta-mãe própria.");
  lista.innerHTML = arvore.eixos.map(e => {
      const chave = "eixo:" + e.id;
      const aberta = metasAdmin.filtrando || metasAdmin.abertos.has(chave);
      const folhas = todas.filter(i => (i.eixo || "SEM") === e.id && mostrar(i) && !metasFilhas(i).length);
      const pct = folhas.length ? Math.round(folhas.filter(x => x.status === "concluido").length / folhas.length * 100) : 0;
      const nMetas = e.metas.length;
      return `<details class="eixo-sanfona" data-sanfona="${escC(chave)}" style="${estiloEixo(e.id)}"${aberta ? " open" : ""}>
      <summary class="eixo-titulo"><span class="tag tag-eixo" style="${estiloEixo(e.id)}">${escC(e.id)}</span>
      ${escC(nomeEixo(e.id))}
      <span class="small">· ${nMetas} meta(s) · ${pct}%</span></summary>
      <ul class="metas-arvore">${e.metas.map(metaHTML).join("")}</ul></details>`; }).join("")
    || '<p class="small">Nenhuma meta/ação/subação com esses filtros.</p>';
  metasAdmin.itens = todas;
  if (msg) msg.textContent = `${metasAdmin.itens.length} itens acompanhados (${metasAdmin.itens.filter(i=>i.nivel==="meta").length} metas · ${metasAdmin.itens.filter(i=>i.nivel!=="meta"&&i.nivel!=="subacao").length} ações · ${metasAdmin.itens.filter(i=>i.nivel==="subacao").length} subações) no Firebase` +
    (vis ? ` · ${vis.size} no filtro (com mães e filhas)` : "") + ". Editar aqui grava direto, com histórico.";
  lista.querySelectorAll("details[data-sanfona]").forEach(d => d.addEventListener("toggle", () => {
    if (metasAdmin.filtrando) return; // abertura da busca não vira estado fixo
    if (d.open) metasAdmin.abertos.add(d.dataset.sanfona);
    else metasAdmin.abertos.delete(d.dataset.sanfona);
  }));
  lista.querySelectorAll(".referencia-entrega a").forEach(a => a.onclick = ev => ev.stopPropagation());
  lista.querySelectorAll("[data-meta-editar]").forEach(b => b.onclick = ev => {
    ev.preventDefault(); ev.stopPropagation(); // botão no summary não fecha a sanfona
    metasAdmin.editando = metasAdmin.editando === b.dataset.metaEditar ? null : b.dataset.metaEditar;
    if (metasAdmin.editando) metasAdmin.abertos.add(metasAdmin.editando);
    metasAdminRender();
  });
  lista.querySelectorAll("[data-meta-form]").forEach(form => {
    form.addEventListener("submit", ev => { ev.preventDefault(); metasSalvar(form); });
    form.querySelector("[data-meta-cancelar]").onclick = () => { metasAdmin.editando = null; metasAdminRender(); };
    form.querySelector("[data-m-kpi-nome]")?.addEventListener("change", ev => {
      const cad = kpisCadastrados().find(k => k.nome === ev.target.value);
      const el = form.querySelector("[data-m-kpi-vars]");
      if (el) el.textContent = cad ? ([cad.unidade, cad.fonte, cad.periodicidade, cad.variaveis].filter(Boolean).join(" · ")
        || "sem unidade/fonte/periodicidade no cadastro") : "unidade/fonte/periodicidade/variáveis vêm do cadastro"; });
    const bf = form.querySelector("[data-meta-filha]");
    if (bf) bf.onclick = () => metasCriarFilha(form);
    const aplicarCoordAdmin = c => {
      form.querySelector("[data-m-lat]").value = c ? c[0] : "";
      form.querySelector("[data-m-lng]").value = c ? c[1] : "";
      form.querySelector("[data-m-coord-colada]").value = c ? c[0] + ", " + c[1] : "";
      form.querySelector("[data-m-mapa-msg]").textContent = c ? "Localização marcada — salve para gravar." : ""; };
    form.querySelector("[data-m-coord-colada]").addEventListener("change", ev => {
      const c = window.ConvergeMapa?.lerCoordenada(ev.target.value);
      if (ev.target.value.trim() && !c) {
        form.querySelector("[data-m-mapa-msg]").textContent = "Coordenada colada inválida."; return; }
      aplicarCoordAdmin(c); });
    form.querySelector("[data-m-mapa-limpar]").onclick = () => aplicarCoordAdmin(null);
    form.querySelector("[data-m-mapa-botao]").onclick = async () => {
      const caixa = form.querySelector("[data-m-mapa]"); caixa.hidden = false;
      form.querySelector("[data-m-mapa-msg]").textContent = "Clique no mapa para marcar o local.";
      const atual = window.ConvergeMapa?.coordDoItem({
        lat: form.querySelector("[data-m-lat]").value, lng: form.querySelector("[data-m-lng]").value });
      try { await window.ConvergeMapa.montarSeletor(caixa, atual, aplicarCoordAdmin); }
      catch (e) { form.querySelector("[data-m-mapa-msg]").textContent =
        e.message + " — você ainda pode digitar latitude e longitude."; } };
  });
}

async function metasSalvar(form) {
  const i = metasAdmin.itens.find(x => x.id === form.dataset.metaForm); if (!i) return;
  const v = sel => form.querySelector(sel)?.value.trim() || "";
  const msg = form.querySelector("[data-meta-msg]"), f = metasFilhas(i);
  const titulo = v("[data-m-titulo]"), evidencia = v("[data-m-evidencia]");
  if (!titulo) { msg.textContent = "Informe o título."; return; }
  const statusFolha = f.length ? null : (form.querySelector("[data-m-status]")?.value || "nao_iniciado");
  if (statusFolha === "concluido" && !evidencia) {
    msg.textContent = "Para marcar como Feito, registre a evidência."; return; }
  // Pai com filhas: status/percentual gravados seguem binários e válidos
  // (andamentoValido); o percentual exibido é calculado das filhas.
  const status = f.length
    ? (i.status === "concluido" && evidencia ? "concluido" : i.status === "suspenso" ? "suspenso" : "nao_iniciado")
    : statusFolha;
  const kpis = [...(i.kpis || [])], nomeKpi = v("[data-m-kpi-nome]");
  if (nomeKpi) {
    const cad = kpisCadastrados().find(k => k.nome === nomeKpi);
    if (!cad) { msg.textContent = "KPI fora do cadastro: cadastre o KPI em Cadastros ou selecione um cadastrado (ou — sem KPI —)."; return; }
    const num = sel => { const x = v(sel); return x === "" ? null : +x; };
    kpis[0] = { nome: cad.nome, unidade: cad.unidade || null, fonte: cad.fonte || null,
      periodicidade: cad.periodicidade || null, variaveis: cad.variaveis || null,
      linha_base: num("[data-m-kpi-base]"), meta: num("[data-m-kpi-meta]"),
      valor_atual: num("[data-m-kpi-atual]") };
  } else if (kpis.length) kpis.splice(0, 1); // — sem KPI — remove o KPI da tela
  const odsSel = [...form.querySelectorAll("[data-m-ods]:checked")].map(x => +x.dataset.mOds);
  if (!odsSel.length) { msg.textContent = "Selecione ao menos uma ODS — meta, ação e subação sempre têm ODS."; return; }
  const latTxt = v("[data-m-lat]"), lngTxt = v("[data-m-lng]");
  const lat = latTxt === "" ? null : Number(latTxt), lng = lngTxt === "" ? null : Number(lngTxt);
  if ((lat === null) !== (lng === null) || (lat !== null && !window.ConvergeMapa?.coordValida(lat, lng))) {
    msg.textContent = "Coordenada incompleta ou inválida: informe latitude e longitude válidas, ou limpe as duas."; return; }
  const agora = new Date().toISOString();
  const pub = { titulo, prazo: v("[data-m-prazo]") || null, status, lat, lng, ods: odsSel, ods_status: "selecionada", codigo_padrao: metasCodDe(i),
    percentual: status === "concluido" ? 100 : 0,
    tem_evidencia: !!evidencia,
    kpis, atualizado_em: agora };
  const priv = { prioridade: v("[data-m-prioridade]") ? +v("[data-m-prioridade]") : null,
    responsavel_nome: v("[data-m-responsavel]") || null, evidencia: evidencia || null };
  try {
    const lote = writeBatch(db); // item + privado + histórico: tudo ou nada
    lote.set(doc(db, "itens", i.id), pub, { merge: true });
    lote.set(doc(db, "itens_privado", i.id), priv, { merge: true });
    lote.set(doc(collection(db, "itens_privado", i.id, "historico")),
      { data: serverTimestamp(), quem: usuario.email,
        mudanca: { ...pub, prioridade: priv.prioridade }, nota: "editado no admin (Metas, ações e subações)" });
    await lote.commit();
    avisar("Meta/ação atualizada", `${i.id} — ${titulo} (${status})`, { email: usuario.email });
    log(`Metas: ${i.id} "${titulo}" salva no admin (${status}, ${metasPct({ ...i, ...pub })}% exibido).`);
    metasAdmin.editando = null;
    await metasAdminCarregar(); mensagensAdmin();
  } catch (e) { msg.textContent = "Não foi possível salvar: " + (e.code || e.message); }
}

async function metasCriarFilha(form) {
  const pai = metasAdmin.itens.find(x => x.id === form.dataset.metaForm); if (!pai) return;
  const v = sel => form.querySelector(sel)?.value.trim() || "";
  const msg = form.querySelector("[data-meta-msg]"), titulo = v("[data-m-filha-titulo]");
  if (!titulo) { msg.textContent = "Informe o título da filha."; return; }
  if (!pai.secretaria) { msg.textContent = "A mãe está sem secretaria — corrija a mãe antes de criar a filha."; return; }
  const nivel = pai.nivel === "meta" ? "acao" : "subacao";
  const id = (nivel === "acao" ? "AC-" : "SUB-") + Date.now().toString(36).toUpperCase();
  const agora = new Date().toISOString();
  const novo = { origem: pai.origem || "lancamento", compromisso: pai.compromisso || null, titulo,
    secretaria: P.codigoSecretaria(pai.secretaria), corresponsaveis: (pai.corresponsaveis || []).map(c => P.codigoSecretaria(c)), nivel,
    meta_pai: nivel === "acao" ? pai.id : (pai.meta_pai || null),
    acao_pai: nivel === "subacao" ? pai.id : null,
    eixo: pai.eixo || null, indicadores: pai.indicadores || [], ods: metasOdsDe(pai),
    ods_status: "selecionada", prazo: v("[data-m-filha-prazo]") || null,
    status: "nao_iniciado", percentual: 0, tem_evidencia: false, teste: false, kpis: [],
    valor_disponibilizado: null, secretario_responsavel: pai.secretario_responsavel || null,
    visibilidade: pai.visibilidade || "publico", grupos: pai.grupos || [],
    objetivo_publico: gerarObjetivoPublico({ titulo }), lat: null, lng: null, criado_em: agora, atualizado_em: agora };
  novo.codigo_padrao = P.mapaCodigos([...metasAdmin.itens, { id, ...novo }], [])[id] || null;
  try {
    const lote = writeBatch(db);
    lote.set(doc(db, "itens", id), novo);
    lote.set(doc(db, "itens_privado", id),
      { responsavel_nome: null, responsavel_email: null, prioridade: null, evidencia: null, responsaveis: [] });
    lote.set(doc(collection(db, "itens_privado", id, "historico")),
      { data: serverTimestamp(), quem: usuario.email,
        mudanca: { criado: true, nivel, pai: pai.id },
        nota: (nivel === "acao" ? "ação" : "subação") + " criada no admin a partir da mãe" });
    await lote.commit();
    avisar(nivel === "acao" ? "Ação criada" : "Subação criada",
      `${id} — ${titulo} (mãe ${pai.id})`, { email: usuario.email });
    log(`Metas: ${nivel} ${id} "${titulo}" criada no admin, filha de ${pai.id}.`);
    await metasAdminCarregar(); mensagensAdmin();
  } catch (e) { msg.textContent = "Não foi possível criar: " + (e.code || e.message); }
}
["#metasBusca", "#metasNivel", "#metasSec", "#metasStatus"].forEach(sel =>
  $(sel)?.addEventListener("input", metasAdminRender));
$("#bMetasAtualizar")?.addEventListener("click", () => metasAdminCarregar());

// Retrospectiva 2025–2026 (Diego aprovou gravar em 21/12/2026): 45 linhas
// com notícia/empenho/valor/data/GPS, IDs determinísticos RETRO-01..45.
// Idempotente: quem já existe é pulado — não duplica, não apaga, não
// sobrescreve edição posterior. Andamento binário: feito = concluido/100
// com evidência (link da notícia ou referência de empenho); parcial entra
// como nao_iniciado/0 preservando a situação proposta no documento.
async function importarRetrospectiva() {
  const btn = $("#bImportarRetrospectiva"), msg = $("#metasAdminMsg");
  if (!confirm("Importar a retrospectiva 2025-2026 (45 linhas RETRO-01 a RETRO-45)? Linhas já importadas são puladas, nada é apagado.")) return;
  btn.disabled = true;
  try {
    const dados = await (await fetch("data/retrospectiva-2025-2026.json")).json();
    const linhas = dados.linhas || [];
    if (linhas.length !== 45) throw new Error(`esperava 45 linhas, achei ${linhas.length}`);
    const agora = new Date().toISOString();
    let gravadas = 0, puladas = 0;
    for (let idx = 0; idx < linhas.length; idx++) {
      const l = linhas[idx], id = "RETRO-" + String(idx + 1).padStart(2, "0");
      if ((await getDoc(doc(db, "itens", id))).exists()) { puladas++; continue; }
      const feito = l.status === "feito";
      const evidencia = l.link_noticia || (l.referencia_empenho ? "Empenho " + l.referencia_empenho : null);
      if (feito && !evidencia) throw new Error(`${id} feito sem evidência (notícia/empenho)`);
      const item = { origem: "retrospectiva_2025_2026", compromisso: l.vinculo_base || null,
        titulo: P.tituloClaro(l), titulo_original: l.titulo_original || null, secretaria: P.codigoSecretaria(l.secretaria),
        corresponsaveis: [], nivel: l.nivel, meta_pai: l.meta_pai || null, acao_pai: null,
        eixo: l.eixo || null, indicadores: [], ods: P.odsPadrao({ eixo: l.eixo, compromisso: l.vinculo_base }), ods_status: "proposta",
        prazo: null, status: feito ? "concluido" : "nao_iniciado",
        percentual: feito ? 100 : 0, tem_evidencia: !!evidencia, teste: false, kpis: [],
        valor_disponibilizado: null, secretario_responsavel: null,
        visibilidade: "publico", grupos: [], objetivo_publico: gerarObjetivoPublico({ titulo: l.titulo }),
        lat: l.lat ?? null, lng: l.lng ?? null, criado_em: agora, atualizado_em: agora,
        bloco: l.bloco, vinculo_base: l.vinculo_base || null,
        situacao_proposta: l.situacao_proposta || null, cruzamento: l.cruzamento || null,
        observacao: l.observacao || null, data_conclusao: l.data_conclusao || null,
        valor_investido: l.valor_investido ?? null,
        valor_pago_2025: l.valor_pago_2025 ?? null, valor_pago_2026: l.valor_pago_2026 ?? null,
        referencia_empenho: l.referencia_empenho || null, n_empenhos: l.n_empenhos ?? null,
        link_noticia: l.link_noticia || null, links_noticia: l.links_noticia || [],
        n_noticias: l.n_noticias ?? null, gps_padrao: !!l.gps_padrao };
      const lote = writeBatch(db);
      lote.set(doc(db, "itens", id), item);
      lote.set(doc(db, "itens_privado", id),
        { responsavel_nome: null, responsavel_email: null, prioridade: null,
          evidencia, responsaveis: [] });
      lote.set(doc(collection(db, "itens_privado", id, "historico")),
        { data: serverTimestamp(), quem: usuario.email,
          mudanca: { criado: true, origem: "retrospectiva_2025_2026", bloco: l.bloco },
          nota: "retrospectiva 2025-2026 importada no admin" });
      await lote.commit(); gravadas++;
    }
    log(`Retrospectiva 2025-2026: ${gravadas} linhas gravadas, ${puladas} já existiam (puladas).`);
    if (msg) msg.textContent = `Retrospectiva importada: ${gravadas} gravadas, ${puladas} já existiam.`;
    avisar("Retrospectiva importada", `${gravadas} linhas gravadas, ${puladas} puladas`, { email: usuario.email });
    await metasAdminCarregar(); mensagensAdmin();
  } catch (e) {
    log("Retrospectiva: não foi possível importar — " + (e.code || e.message));
    if (msg) msg.textContent = "Não foi possível importar a retrospectiva: " + (e.code || e.message);
  } finally { btn.disabled = false; }
}
$("#bImportarRetrospectiva")?.addEventListener("click", importarRetrospectiva);
// Títulos claros da retrospectiva (Diego 21/12/2026): atualiza só quem ainda
// está com o título original importado; edição manual posterior é preservada.
// Idempotente: rodar de novo não muda quem já está com o título novo.
async function atualizarTitulosRetrospectiva() {
  const btn = $("#bTitulosRetrospectiva"), msg = $("#metasAdminMsg");
  if (!confirm("Atualizar os títulos das ações RETRO-01 a RETRO-45 para nomes claros? Título editado à mão depois da importação não é sobrescrito.")) return;
  btn.disabled = true;
  try {
    const dados = await (await fetch("data/retrospectiva-2025-2026.json")).json();
    const linhas = dados.linhas || [];
    let atualizadas = 0, jaNovas = 0, manuais = 0, ausentes = 0;
    for (let idx = 0; idx < linhas.length; idx++) {
      const l = linhas[idx], id = "RETRO-" + String(idx + 1).padStart(2, "0");
      const snap = await getDoc(doc(db, "itens", id));
      if (!snap.exists()) { ausentes++; continue; }
      const atual = snap.data().titulo || "";
      if (atual === l.titulo) { jaNovas++; continue; }
      if (l.titulo_original && atual !== l.titulo_original) { manuais++; continue; }
      const lote = writeBatch(db);
      lote.set(doc(db, "itens", id), { titulo: P.tituloClaro(l), titulo_original: l.titulo_original || atual,
        atualizado_em: new Date().toISOString() }, { merge: true });
      lote.set(doc(collection(db, "itens_privado", id, "historico")),
        { data: serverTimestamp(), quem: usuario.email,
          mudanca: { titulo: l.titulo, titulo_anterior: atual },
          nota: "título claro da retrospectiva 2025-2026" });
      await lote.commit(); atualizadas++;
    }
    const txt = `Títulos da retrospectiva: ${atualizadas} atualizados, ${jaNovas} já estavam claros, ${manuais} editados à mão (preservados), ${ausentes} não importados.`;
    log(txt); if (msg) msg.textContent = txt;
    await metasAdminCarregar();
  } catch (e) {
    log("Títulos da retrospectiva: " + (e.code || e.message));
    if (msg) msg.textContent = "Não foi possível atualizar os títulos: " + (e.code || e.message);
  } finally { btn.disabled = false; }
}
$("#bTitulosRetrospectiva")?.addEventListener("click", atualizarTitulosRetrospectiva);
// Auditoria grave de vinculos (Diego 21/12/2026): regra permanente — sem
// objeto+lugar+beneficiario batendo, nao relaciona; palavra solta nao vale.
async function corrigirVinculosRetrospectiva() {
  const btn = $("#bVinculosRetrospectiva"), msg = $("#metasAdminMsg");
  if (!confirm("Corrigir os vínculos da retrospectiva? Só remove notícia auditada como fraca (objeto/lugar não bate); nenhum item é apagado.")) return;
  btn.disabled = true;
  try {
    const dados = await (await fetch("data/retrospectiva-2025-2026.json")).json();
    let corrigidos = 0, removidos = 0;
    for (let idx = 0; idx < (dados.linhas || []).length; idx++) {
      const l = dados.linhas[idx], id = "RETRO-" + String(idx + 1).padStart(2, "0");
      const snap = await getDoc(doc(db, "itens", id)); if (!snap.exists()) continue;
      const atual = snap.data(), ruins = new Set(l.links_removidos_auditoria || []);
      const links = (atual.links_noticia || []).filter(x => !ruins.has(x));
      removidos += (atual.links_noticia || []).length - links.length;
      const lote = writeBatch(db);
      lote.set(doc(db, "itens", id), { links_noticia: links,
        link_noticia: links.includes(atual.link_noticia) ? atual.link_noticia : (links[0] || null),
        n_noticias: links.length, confianca_vinculo: l.confianca_vinculo,
        motivo_vinculo: l.motivo_vinculo, regra_vinculo: "Sem objeto+lugar batendo, nao relaciona.",
        atualizado_em: new Date().toISOString() }, { merge: true });
      lote.set(doc(collection(db, "itens_privado", id, "historico")),
        { data: serverTimestamp(), quem: usuario.email,
          mudanca: { vinculos_removidos: [...ruins] }, nota: "auditoria de vinculos retrospectiva" });
      await lote.commit(); corrigidos++;
    }
    const txt = `Vínculos corrigidos em ${corrigidos} itens; ${removidos} notícias fracas removidas.`;
    log(txt); if (msg) msg.textContent = txt; await metasAdminCarregar();
  } catch (e) { log("Vínculos: " + (e.code || e.message)); if (msg) msg.textContent = "Não foi possível corrigir vínculos: " + (e.code || e.message); }
  finally { btn.disabled = false; }
}
$("#bVinculosRetrospectiva")?.addEventListener("click", corrigirVinculosRetrospectiva);


// Secretarias oficiais (Diego 21/12/2026): grava número/sigla novos nos
// itens, usuários e coleção secretarias. Idempotente: quem já está no
// código oficial não é tocado; código antigo/slug/nome vira o novo e o
// antigo fica registrado em secretaria_antiga para auditoria.
async function gravarSecretariasOficiais() {
  const btn = $("#bSecretariasOficiais"), msg = $("#metasAdminMsg");
  if (!confirm("Gravar as secretarias oficiais (02 GAB, 03 SEPLAG, 04 SMA, 05 SMF, 06 SMILT, 07 SMS, 08 SME, 09 SMDSH, 10 SMDE, 11 SMDR, 12 SMECJL, 16 SGG) nos itens e usuários? Código antigo (SED, SSA, slug…) vira o novo; rodar de novo não duplica nem apaga nada.")) return;
  btn.disabled = true;
  try {
    const [itensSnap, usuariosSnap, secsSnap] = await Promise.all([
      getDocs(collection(db, "itens")), getDocs(collection(db, "usuarios")),
      getDocs(collection(db, "secretarias"))]);
    const agora = new Date().toISOString();
    const andamentoOk = i => ["nao_iniciado", "concluido", "suspenso"].includes(i.status)
      && [0, 100].includes(i.percentual)
      && (i.status === "concluido") === (i.percentual === 100)
      && (i.status !== "concluido" || i.tem_evidencia === true)
      ? {} : { status: "nao_iniciado", percentual: 0, tem_evidencia: !!i.tem_evidencia };
    const patches = [];
    itensSnap.docs.forEach(d => {
      const i = d.data(), patch = {};
      const cod = P.codigoSecretaria(i.secretaria || i.secretaria_codigo || i.setor);
      if (cod && i.secretaria !== cod) { patch.secretaria = cod; patch.secretaria_antiga = i.secretaria || i.secretaria_codigo || i.setor; }
      if (Array.isArray(i.corresponsaveis)) {
        const novos = [...new Set(i.corresponsaveis.map(c => P.codigoSecretaria(c)).filter(Boolean))];
        if (JSON.stringify(novos) !== JSON.stringify(i.corresponsaveis)) patch.corresponsaveis = novos;
      }
      if (Object.keys(patch).length) patches.push({ ref: doc(db, "itens", d.id),
        dados: { ...andamentoOk(i), ...patch, atualizado_em: agora }, historico: d.id, patch });
    });
    let usuarios = 0;
    usuariosSnap.docs.forEach(d => {
      const u = d.data(), cod = P.codigoSecretaria(u.secretaria);
      if (cod && u.secretaria !== cod) { usuarios++;
        patches.push({ ref: doc(db, "usuarios", d.id),
          dados: { secretaria: cod, secretaria_antiga: u.secretaria, atualizado_em: serverTimestamp() } }); }
    });
    let secretarias = 0;
    secsSnap.docs.forEach(d => {
      const x = d.data(), cod = P.codigoSecretaria(x.codigo || d.id || x.nome);
      if (!cod || !P.SECRETARIAS[cod]) return;
      const dados = { codigo: cod, nome: P.nomeSecretaria(cod),
        numero: P.NUMERO_SECRETARIA[cod.split(":")[0]] || null,
        ordem: P.NUMERO_SECRETARIA[cod.split(":")[0]] ? +P.NUMERO_SECRETARIA[cod.split(":")[0]] : (x.ordem ?? 99) };
      if (x.codigo !== dados.codigo || x.nome !== dados.nome
          || x.numero !== dados.numero || x.ordem !== dados.ordem) { secretarias++;
        patches.push({ ref: doc(db, "secretarias", d.id), dados }); }
    });
    let gravados = 0;
    for (let k = 0; k < patches.length; k += 100) {
      const lote = writeBatch(db);
      patches.slice(k, k + 100).forEach(p => {
        lote.set(p.ref, p.dados, { merge: true });
        if (p.historico) lote.set(doc(collection(db, "itens_privado", p.historico, "historico")),
          { data: serverTimestamp(), quem: usuario.email, mudanca: p.patch,
            nota: "secretaria oficial (número e sigla) — código antigo canonizado" });
      });
      await lote.commit(); gravados += Math.min(100, patches.length - k);
    }
    const txt = `Secretarias oficiais gravadas: ${gravados} documento(s) atualizado(s) (${usuarios} usuário(s), ${secretarias} secretaria(s) da coleção); o restante já estava no código novo.`;
    log(txt); if (msg) msg.textContent = txt;
    await metasAdminCarregar(); cadUsuarios();
  } catch (e) {
    log("Secretarias oficiais: " + (e.code || e.message));
    if (msg) msg.textContent = "Não foi possível gravar as secretarias oficiais: " + (e.code || e.message);
  } finally { btn.disabled = false; }
}
$("#bSecretariasOficiais")?.addEventListener("click", gravarSecretariasOficiais);

// Padronização (Diego 21/12/2026): código Mx.y[.Ay[.Sz]], nome pelo objetivo
// e ODS em toda meta/ação/subação já gravada. Idempotente e sem sobrescrever
// edição manual: ODS só preenche onde está vazia, título só troca onde está
// genérico ("Área PG-4" e afins), código é campo novo de exibição.
async function aplicarPadronizacao() {
  const btn = $("#bPadronizar"), msg = $("#metasAdminMsg");
  if (!confirm("Aplicar a padronização (código eixo.meta.ação.subação, nome pelo objetivo e ODS) às metas, ações e subações já gravadas? Edição manual não é sobrescrita: ODS só entra onde falta e título só muda onde está genérico.")) return;
  btn.disabled = true;
  try {
    if (!metasAdmin.itens.length) await metasAdminCarregar();
    const porId = Object.fromEntries(metasAdmin.itens.map(i => [i.id, i]));
    const codigos = P.mapaCodigos(metasAdmin.itens, [...new Map(metasAdmin.itens
      .filter(i => i.nivel !== "meta" && !(i.meta_pai && porId[i.meta_pai]?.nivel === "meta")
        && (i.nivel !== "subacao" || !porId[i.acao_pai]))
      .map(i => { const g = P.grupoDe(i); return [g.id, g]; })).values()]);
    const patches = [];
    metasAdmin.itens.forEach(i => {
      const patch = {};
      if (!P.odsValidas(i.ods).length) { patch.ods = P.odsEfetivas(i, metasAdmin.itens); patch.ods_status = i.ods_status || "proposta"; }
      const claro = P.tituloClaro(i);
      if (claro !== i.titulo) { patch.titulo = claro; patch.titulo_original = i.titulo_original || i.titulo; }
      if (codigos[i.id] && i.codigo_padrao !== codigos[i.id]) patch.codigo_padrao = codigos[i.id];
      if (Object.keys(patch).length) patches.push([i, patch]);
    });
    let gravados = 0;
    for (let k = 0; k < patches.length; k += 100) {
      const lote = writeBatch(db);
      patches.slice(k, k + 100).forEach(([i, patch]) => {
        lote.set(doc(db, "itens", i.id), { ...patch, atualizado_em: new Date().toISOString() }, { merge: true });
        lote.set(doc(collection(db, "itens_privado", i.id, "historico")),
          { data: serverTimestamp(), quem: usuario.email, mudanca: patch,
            nota: "padronização código/nome-objetivo/ODS" });
      });
      await lote.commit(); gravados += Math.min(100, patches.length - k);
    }
    const txt = `Padronização aplicada: ${gravados} item(ns) atualizado(s) de ${metasAdmin.itens.length}; o restante já estava no padrão ou é edição manual preservada.`;
    log(txt); if (msg) msg.textContent = txt;
    await metasAdminCarregar();
  } catch (e) {
    log("Padronização: " + (e.code || e.message));
    if (msg) msg.textContent = "Não foi possível aplicar a padronização: " + (e.code || e.message);
  } finally { btn.disabled = false; }
}
$("#bPadronizar")?.addEventListener("click", aplicarPadronizacao);


// Vínculos da árvore (Diego 21/12/2026): eixo → meta → ação → subação;
// toda subação tem ação e toda ação tem meta. Cria meta/ação de enquadramento
// determinística e só preenche vínculo vazio/inválido — edição manual e
// vínculo válido nunca são sobrescritos. Idempotente.
async function gravarVinculosArvore() {
  const btn = $("#bVinculosArvore"), msg = $("#metasAdminMsg");
  if (!confirm("Gravar os vínculos da árvore (eixo → meta → ação → subação)? Ação sem meta e subação sem ação ganham enquadramento nomeado pelo objetivo. Indicador/KPI é atributo da meta, não nível. Vínculo válido e edição manual não são sobrescritos.")) return;
  btn.disabled = true;
  try {
    if (!metasAdmin.itens.length) await metasAdminCarregar();
    const proposta = P.vinculosPropostos(metasAdmin.itens);
    const agora = new Date().toISOString();
    let criados = 0, vinculados = 0;
    const andamento = i => {
      const ok = ["nao_iniciado", "concluido", "suspenso"].includes(i.status)
        && [0, 100].includes(i.percentual)
        && (i.status === "concluido") === (i.percentual === 100)
        && (i.status !== "concluido" || i.tem_evidencia === true);
      return ok ? {} : { status: "nao_iniciado", percentual: 0, tem_evidencia: !!i.tem_evidencia };
    };
    for (const novo of proposta.criar) {
      if ((await getDoc(doc(db, "itens", novo.id))).exists()) continue;
      const lote = writeBatch(db);
      lote.set(doc(db, "itens", novo.id), { compromisso: null, corresponsaveis: [],
        meta_pai: novo.meta_pai || null, acao_pai: novo.acao_pai || null, prazo: null,
        status: "nao_iniciado", percentual: 0, tem_evidencia: false, teste: false, kpis: [],
        valor_disponibilizado: null, secretario_responsavel: null, visibilidade: "publico",
        grupos: [], objetivo_publico: novo.titulo, criado_em: agora, atualizado_em: agora, ...novo });
      lote.set(doc(db, "itens_privado", novo.id),
        { responsavel_nome: null, responsavel_email: null, prioridade: null, evidencia: null, responsaveis: [] });
      lote.set(doc(collection(db, "itens_privado", novo.id, "historico")),
        { data: serverTimestamp(), quem: usuario.email,
          mudanca: { criado: true, nivel: novo.nivel }, nota: "enquadramento da árvore eixo/meta/ação/subação" });
      await lote.commit(); criados++;
    }
    for (let k = 0; k < proposta.patches.length; k += 100) {
      const lote = writeBatch(db);
      proposta.patches.slice(k, k + 100).forEach(({ id, patch }) => {
        const atual = metasAdmin.itens.find(i => i.id === id) || {};
        lote.set(doc(db, "itens", id), { ...andamento(atual), ...patch, atualizado_em: agora }, { merge: true });
        lote.set(doc(collection(db, "itens_privado", id, "historico")),
          { data: serverTimestamp(), quem: usuario.email, mudanca: patch,
            nota: "vínculo da árvore eixo/meta/ação/subação" });
      });
      await lote.commit(); vinculados += Math.min(100, proposta.patches.length - k);
    }
    const o = proposta.orfaosAntes;
    const txt = `Vínculos da árvore gravados: ${criados} enquadramento(s) criado(s), ${vinculados} item(ns) vinculado(s). Antes: ${o.acaoSemMeta} ação(ões) sem meta, ${o.subSemAcao} subação(ões) sem ação. Na exibição, órfãos: 0.`;
    log(txt); if (msg) msg.textContent = txt;
    await metasAdminCarregar();
  } catch (e) {
    log("Vínculos da árvore: " + (e.code || e.message));
    if (msg) msg.textContent = "Não foi possível gravar os vínculos: " + (e.code || e.message);
  } finally { btn.disabled = false; }
}
$("#bVinculosArvore")?.addEventListener("click", gravarVinculosArvore);

// Valores IGMA coletados na fonte oficial (21/12/2026): grava valor/ano/
// fonte/link nos indicadores, idempotente, sem tocar meta/linha_base do CGGI.
async function gravarValoresIndicadores() {
  const btn = $("#bValoresIndicadores"), msg = $("#metasAdminMsg");
  if (!confirm("Gravar os valores coletados dos indicadores IGMA (fonte oficial) no Firebase? Meta definida pelo CGGI não é tocada; rodar de novo não duplica.")) return;
  btn.disabled = true;
  try {
    const cat = await (await fetch("data/indicadores-valores.json")).json();
    const snap = await getDocs(collection(db, "indicadores"));
    const porCodigo = {};
    snap.docs.forEach(d => { const x = d.data(); porCodigo[x.codigo || d.id] = d; });
    let gravados = 0, semDoc = 0;
    const lote = writeBatch(db);
    (cat.indicadores || []).forEach(i => {
      const d = porCodigo[i.codigo]; if (!d) { semDoc++; return; }
      const dados = { fonte_coleta: i.fonte, link_fonte: i.link_fonte,
        observacao_coleta: i.observacao, situacao_coleta: i.situacao_coleta,
        coletado_em: cat.coletado_em };
      if (i.valor_atual !== null && i.valor_atual !== undefined) {
        dados.valor_atual = i.valor_atual; dados.ano_valor = i.ano_valor; }
      lote.set(d.ref, dados, { merge: true }); gravados++;
    });
    await lote.commit();
    const txt = `Valores dos indicadores gravados: ${gravados} indicador(es) atualizado(s)` +
      (semDoc ? `, ${semDoc} sem documento no Firestore` : "") + ". Meta do CGGI intacta.";
    log(txt); if (msg) msg.textContent = txt;
  } catch (e) {
    log("Valores indicadores: " + (e.code || e.message));
    if (msg) msg.textContent = "Não foi possível gravar os valores: " + (e.code || e.message);
  } finally { btn.disabled = false; }
}
$("#bValoresIndicadores")?.addEventListener("click", gravarValoresIndicadores);

// Pedido Raquel, mensagem 029: ligar 5 indicadores IGMA sem meta às metas
// já existentes. Grava SÓ meta_ligada no documento do indicador (nenhum
// outro campo, nenhuma meta criada); histórico no padrão itens_privado.
// Idempotente: já ligado igual é pulado; vínculo diferente não é sobrescrito.
const VINCULOS_029 = [
  ["EDU-5", "M2.3"], ["EDU-6", "M2.3"], ["GOV-6", "M1.2"],
  ["EDU-20", "M2.2"], ["SAU-14", "M3.4"],
];
async function ligarIndicadores029() {
  const btn = $("#bLigarIndicadores029"), msg = $("#metasAdminMsg");
  if (!confirm("Ligar 5 indicadores às metas (029)? EDU-5 e EDU-6 → M2.3, GOV-6 → M1.2, EDU-20 → M2.2, SAU-14 → M3.4. Grava só o vínculo no indicador; nenhuma meta é criada e nenhum outro campo muda. Rodar de novo não duplica.")) return;
  btn.disabled = true;
  try {
    const [snapInd, snapItens] = await Promise.all([
      getDocs(collection(db, "indicadores")), getDocs(collection(db, "itens"))]);
    const indPorCodigo = {};
    snapInd.docs.forEach(d => { indPorCodigo[d.data().codigo || d.id] = d; });
    const itens = snapItens.docs.map(d => ({ id: d.id, ...d.data() }));
    const codigos = P && P.mapaCodigos ? P.mapaCodigos(itens, []) : {};
    const metaPorCodigo = cod => itens.find(i => i.nivel === "meta" &&
      (codigos[i.id] === cod || i.codigo_padrao === cod || i.id === "PR-" + cod));
    let ligados = 0, jaLigados = 0; const problemas = [];
    const lote = writeBatch(db);
    VINCULOS_029.forEach(([codInd, codMeta]) => {
      const d = indPorCodigo[codInd], meta = metaPorCodigo(codMeta);
      if (!d) { problemas.push(codInd + " sem documento"); return; }
      if (!meta) { problemas.push(codMeta + " não encontrada"); return; }
      const atual = d.data().meta_ligada;
      if (atual === meta.id) { jaLigados++; return; }
      if (atual) { problemas.push(codInd + " já ligado a " + atual + " (preservado)"); return; }
      lote.set(d.ref, { meta_ligada: meta.id }, { merge: true });
      lote.set(doc(collection(db, "itens_privado", meta.id, "historico")),
        { data: serverTimestamp(), quem: usuario.email,
          mudanca: { indicador_ligado: codInd, meta_ligada: meta.id },
          nota: "vínculo indicador IGMA → meta (mensagem 029)" });
      ligados++;
    });
    if (ligados) await lote.commit();
    const txt = `Indicadores ligados às metas (029): ${ligados} gravado(s), ${jaLigados} já estava(m) ligado(s)` +
      (problemas.length ? `; atenção: ${problemas.join("; ")}` : "") + ".";
    log(txt); if (msg) msg.textContent = txt;
  } catch (e) {
    log("Ligar indicadores 029: " + (e.code || e.message));
    if (msg) msg.textContent = "Não foi possível ligar os indicadores: " + (e.code || e.message);
  } finally { btn.disabled = false; }
}
$("#bLigarIndicadores029")?.addEventListener("click", ligarIndicadores029);
