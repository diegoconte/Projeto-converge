// Importação da base para o Firebase — Projeto Converge (lote 016).
// Regra de ouro: só CRIA documentos que não existem e só PREENCHE campos ausentes.
// Nunca apaga, nunca sobrescreve campo existente. Pode rodar mais de uma vez.
import { LISTAS_PADRAO, gerarObjetivoPublico, finalidadePremio } from "./referencias.js";
import { firebaseConfig } from "./firebase-config.js";
import { avisar } from "./alerta.js";
import { irParaEntrada, ADMIN_EMAILS } from "./acesso.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app), db = getFirestore(app);
const log = t => { const l = $("#log"); l.textContent = (l.textContent === "Aguardando." ? "" : l.textContent + "\n") + t; l.scrollTop = 1e9; };

let semente = null, fontes = null, usuario = null;

async function lerJSON(p) { const r = await fetch(p, { cache: "no-cache" }); if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`); return r.json(); }

// Monta os documentos de destino a partir dos arquivos atuais.
async function montarFontes() {
  semente = await import("../importacao/semente.js");
  const [compromissos, indicadores, ppa, projeto, classificados] = await Promise.all([
    lerJSON("data/compromissos.json"), lerJSON("data/indicadores.json"), lerJSON("data/ppa.json"),
    lerJSON("data/projeto.json"), lerJSON("data/compromissos-classificados.json")]);
  const cls = Object.fromEntries(classificados.map(c => [c.codigo, c]));
  const S = semente;
  const comp = compromissos.map((c, i) => {
    const k = cls[c.codigo] || {};
    return [c.codigo, { ...c, ordem: i + 1, tipo_item: k.tipo_item ?? null, cobravel: k.cobravel ?? null,
      destino: k.destino ?? null, texto_plano: k.texto_plano ?? null, area_codigo: k.area_codigo ?? null,
      secretaria_codigo: k.secretaria ?? null, corresponsaveis_codigo: k.corresponsaveis ?? [],
      ods: S.ODS_COMPROMISSOS[c.codigo] ?? [], ods_origem: S.ODS_COMPROMISSOS_ORIGEM[c.codigo] ?? "sem", ods_status: "proposta" }];
  });
  const ind = indicadores.map((x, i) => [x.codigo, { ...x, ordem: i + 1, ods: S.ODS_INDICADORES[x.codigo] ?? [], ods_status: "proposta" }]);
  const pp = ppa.map((x, i) => [x.funcao_codigo, { ...x, ordem: i + 1 }]);
  const sec = S.SECRETARIAS.map(x => [x.codigo, x]);
  return {
    compromissos: { esperado: 129, docs: comp },
    indicadores: { esperado: 99, docs: ind },
    ppa: { esperado: 23, docs: pp },
    secretarias: { esperado: 17, docs: sec },
    config: { esperado: 2, docs: [
      // Firestore não aceita array dentro de array (conteudo.responsabilidades/criterios):
      // o conteudo vai como texto JSON e o app.js reconstrói ao ler.
      ["projeto", (() => { const { conteudo, ...resto } = projeto; return { ...resto, conteudo_json: JSON.stringify(conteudo ?? {}) }; })()],
      ["acompanhamento", { eixos: S.EIXOS, ods: S.ODS, ods_status: "proposta, em validação pelo CGGI", versao: "2026-12-18" }]] },
    itens: { esperado: 150, docs: Object.entries(S.ODS_ITENS).map(([id, ods]) => [id, { ods, ods_status: "proposta" }]), soCampos: true },
  };
}

async function situacao() {
  if (!fontes) { $("#tab").innerHTML = '<tr><td colspan="4">Fontes de importação já removidas do repositório — base no Firebase. Os botões abaixo seguem funcionando.</td></tr>'; $("#bImportar").disabled = true; $("#bImportar").textContent = "Nada a importar"; return []; }
  const tab = [];
  for (const [col, f] of Object.entries(fontes)) {
    const snap = await getDocs(collection(db, col));
    const existentes = new Map(snap.docs.map(d => [d.id, d.data()]));
    let faltaDoc = 0, faltaCampo = 0;
    for (const [id, dados] of f.docs) {
      const atual = existentes.get(id);
      if (!atual) { faltaDoc++; continue; }
      if (Object.keys(dados).some(k => !(k in atual))) faltaCampo++;
    }
    f.existentes = existentes;
    tab.push({ col, esperado: f.esperado, noBanco: snap.size, faltaDoc: f.soCampos ? 0 : faltaDoc, faltaCampo,
      semItem: f.soCampos ? faltaDoc : 0 });
  }
  $("#tab").innerHTML = tab.map(t => `<tr><td><b>${t.col}</b></td><td>${t.esperado}</td><td>${t.noBanco}</td><td>${
    t.semItem ? `<span class="falta">${t.semItem} metas/ações não existem no banco (não serão criadas aqui)</span><br>` : ""}${
    !t.faltaDoc && !t.faltaCampo ? '<span class="ok">completo</span>' :
    `<span class="falta">${t.faltaDoc ? t.faltaDoc + " documento(s) a criar" : ""}${t.faltaDoc && t.faltaCampo ? " · " : ""}${t.faltaCampo ? t.faltaCampo + " com campo a preencher" : ""}</span>`}</td></tr>`).join("");
  const pendente = tab.some(t => t.faltaDoc || t.faltaCampo);
  $("#bImportar").disabled = !pendente;
  $("#bImportar").textContent = pendente ? "Importar o que falta" : "Nada a importar";
  return tab;
}

async function importar() {
  if (!fontes) { log("Nada a importar: fontes removidas, base já está no Firebase."); return; }
  $("#bImportar").disabled = true;
  try {
    for (const [col, f] of Object.entries(fontes)) {
      const ops = [];
      for (const [id, dados] of f.docs) {
        const atual = f.existentes.get(id);
        if (!atual) { if (!f.soCampos) ops.push([id, dados, "criar"]); continue; }
        const faltam = Object.fromEntries(Object.entries(dados).filter(([k]) => !(k in atual)));
        if (Object.keys(faltam).length) ops.push([id, faltam, "completar"]);
      }
      for (let k = 0; k < ops.length; k += 300) {
        const lote = writeBatch(db);
        ops.slice(k, k + 300).forEach(([id, dados]) => lote.set(doc(db, col, id), dados, { merge: true }));
        await lote.commit();
      }
      if (ops.length) log(`${col}: ${ops.filter(o => o[2] === "criar").length} criado(s), ${ops.filter(o => o[2] === "completar").length} completado(s).`);
    }
    const reg = writeBatch(db);
    reg.set(doc(db, "config", "importacao"), { ultima_em: serverTimestamp(), por: usuario.email, lote: "016" }, { merge: true });
    await reg.commit();
    log("Importação concluída. Conferindo…");
  } catch (e) { log("ERRO: " + e.message + (e.code === "permission-denied" ? " — confira o perfil admin e as regras publicadas." : "")); }
  await situacao();
}

onAuthStateChanged(auth, async u => {
  usuario = u; $("#btnSair").hidden = !u; $("#painel").hidden = true;
  if (!u) { try{localStorage.removeItem("converge-sessao")}catch(e){} irParaEntrada("admin.html"); return; }
  document.documentElement.classList.remove("aguardando-acesso"); // bloqueio: login é na entrada.html
  $("#quem").textContent = u.email;
  const p = await getDoc(doc(db, "usuarios", u.email.toLowerCase())).catch(() => null);
  const adminEmail = ADMIN_EMAILS.includes((u.email||"").toLowerCase()); // Diego nunca fica fora; e-mail não verificado só limita escrita nas regras
  if (!adminEmail && (!p || !p.exists() || p.data().perfil !== "admin")) {
    $("#quem").textContent = u.email + " · sem perfil admin";
    log("Sem acesso ao admin: esta conta não tem perfil admin em usuarios/{e-mail} (visualizador e secretaria só veem o sistema, sem editar).");
    return; }
  $("#painel").hidden = false; const av = $("#adminAviso");
  if (av) { if (!u.emailVerified) { av.hidden = false;
      av.innerHTML = "Painel aberto. <b>Falta verificar seu e-mail</b> para as gravações funcionarem: na <a href=\"entrada.html\">página de entrada</a>, clique em \u201cEnviar e-mail de verificação\u201d e abra o link recebido."; }
    else av.hidden = true; }
  $("#quem").textContent = u.email + " · admin";
  cadCarregar().catch(e => log("Cadastros: " + (e.code || e.message)));
  try { fontes = await montarFontes(); await situacao(); log("Fontes lidas: data/*.json e importacao/semente.js."); }
  catch (e) { log("Fontes de importação removidas do repositório — base já está no Firebase."); $("#bImportar").disabled = true; await situacao(); }
});
$("#btnSair").onclick = async () => { await signOut(auth); location.replace("entrada.html"); };
$("#bImportar").onclick = importar;
$("#bConferir").onclick = () => situacao();
$("#bVisibilidade").onclick = async () => {
  const b = $("#bVisibilidade"); b.disabled = true;
  try {
    const snap = await getDocs(collection(db, "itens"));
    const sem = snap.docs.filter(d => !d.data().visibilidade);
    for (let i = 0; i < sem.length; i += 400) {
      const lote = writeBatch(db);
      sem.slice(i, i + 400).forEach(d => lote.update(doc(db, "itens", d.id), { visibilidade: "publico" }));
      await lote.commit();
    }
    log(`Visibilidade: ${sem.length} meta(s)/ação(ões) marcada(s) como pública(s); ${snap.size - sem.length} já tinham marcação.`);
  } catch (e) { log("Erro ao marcar visibilidade: " + (e.code || e.message)); }
  b.disabled = false;
};
$("#bListas").onclick = async () => {
  const b = $("#bListas"); b.disabled = true;
  try {
    const listas = structuredClone(LISTAS_PADRAO);
    listas.status = listas.status.map(([valor, nome]) => ({ valor, nome })); // Firestore não aceita array dentro de array
    const slug = v => String(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
    const lote = writeBatch(db);
    lote.set(doc(db, "config", "listas"), { ...listas, atualizado_em: serverTimestamp(), por: usuario.email }, { merge: true });
    listas.unidades_medida.forEach((n, i) => lote.set(doc(db, "ref_unidades_medida", slug(n)), { nome: n, ordem: i + 1 }, { merge: true }));
    listas.indicadores_kpi.forEach((n, i) => lote.set(doc(db, "ref_indicadores_kpi", slug(n)), { nome: n, ordem: i + 1 }, { merge: true }));
    listas.grupos.forEach((n, i) => lote.set(doc(db, "ref_grupos", slug(n)), { nome: n, ordem: i + 1 }, { merge: true }));
    listas.fontes.forEach((n, i) => lote.set(doc(db, "ref_fontes", slug(n)), { nome: n, ordem: i + 1 }, { merge: true }));
    await lote.commit();
    log("Listas de referência semeadas: config/listas + ref_unidades_medida, ref_indicadores_kpi, ref_grupos, ref_fontes.");
  } catch (e) { log("Erro ao semear listas: " + (e.code || e.message)); }
  b.disabled = false;
};

$("#bRetrato").onclick = async () => {
  const b = $("#bRetrato"); b.disabled = true;
  try {
    const ler = async nome => (await getDocs(collection(db, nome))).docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, c) => (a.ordem ?? 0) - (c.ordem ?? 0) || String(a.codigo ?? a.id).localeCompare(String(c.codigo ?? c.id), "pt-BR", { numeric: true }));
    const [p, compromissos, indicadores, ppa, todas] = await Promise.all([getDoc(doc(db, "config", "projeto")), ler("compromissos"), ler("indicadores"), ler("ppa"), ler("secretarias")]);
    if (!p.exists()) throw new Error("config/projeto ausente no Firestore");
    const projeto = p.data(), m = projeto.metricas || {};
    const secretarias = todas.filter(u => u.tipo === "unidade" && u.slug).map(u => ({ ...u, id: u.slug }));
    const ok = compromissos.length === m.compromissos_plano_governo && indicadores.length === m.indicadores_igma && secretarias.length === m.unidades && ppa.length > 0;
    if (!ok) throw new Error(`contagens não batem com as métricas (compromissos ${compromissos.length}, indicadores ${indicadores.length}, unidades ${secretarias.length}, ppa ${ppa.length})`);
    const json = JSON.stringify({ projeto, compromissos, indicadores, ppa, secretarias });
    const kb = Math.round(new Blob([json]).size / 1024);
    if (kb > 900) throw new Error(`retrato com ${kb} KB passa do limite seguro de 900 KB por documento`);
    const lote = writeBatch(db);
    lote.set(doc(db, "config", "publico"), { json, gerado_em: new Date().toISOString(), por: usuario.email,
      contagens: { compromissos: compromissos.length, indicadores: indicadores.length, ppa: ppa.length, secretarias: secretarias.length } });
    await lote.commit();
    log(`Retrato publicado em config/publico (${kb} KB). Regere sempre que a matriz mudar no banco.`);
  } catch (e) { log("Erro ao publicar retrato: " + (e.code || e.message)); }
  b.disabled = false;
};

// Objetivos de interesse público (decisão Diego 18/12/2026): grava objetivo_publico
// só onde estiver vazio ou contiver prêmio/Band/IGMA como finalidade. Não apaga o
// vínculo com IGMA/prêmio como origem/metodologia — só troca a finalidade.
$("#bObjetivos").onclick = async () => {
  const b = $("#bObjetivos"); b.disabled = true;
  try {
    const snap = await getDocs(collection(db, "itens"));
    const alvo = snap.docs.filter(d => { const x = d.data();
      return !x.objetivo_publico || finalidadePremio(x.objetivo_publico); });
    for (let i = 0; i < alvo.length; i += 400) {
      const lote = writeBatch(db);
      alvo.slice(i, i + 400).forEach(d => lote.update(doc(db, "itens", d.id),
        { objetivo_publico: gerarObjetivoPublico(d.data()) }));
      await lote.commit();
    }
    mensagensAdmin(); log(`Objetivos de interesse público: ${alvo.length} meta(s)/ação(ões) atualizada(s); ${snap.size - alvo.length} já tinham objetivo válido.`);
  } catch (e) { log("Erro ao aplicar objetivos: " + (e.code || e.message)); }
  b.disabled = false;
};

// Subações de exemplo — transparência (pedido do Diego, 18/12/2026): cria no
// Firebase, como se fosse manual, as subações da ação de revisar o portal
// da transparência item a item pela matriz do PNTP. Herdam eixo, secretaria,
// ODS, visibilidade, indicadores e prazo da ação; meta_pai/acao_pai corretos.
// Idempotente: ID determinístico + conferência por título normalizado —
// rodar de novo não duplica. Se a ação não for achada pelo título, avisa e
// não cria nada solto. Folha nasce binária: nao_iniciado, percentual 0.
const SUBS_TRANSPARENCIA = [
  ["Revisar os itens do PNTP no portal da transparência", "Checklist do PNTP conferido item a item no portal"],
  ["Corrigir os itens faltantes do PNTP", "Itens faltantes do PNTP publicados/corrigidos no portal"],
  ["Divulgar o portal da transparência no site da Prefeitura", "Link e chamada do portal da transparência no site oficial"],
  ["Realizar palestra/capacitação sobre transparência e controle público", "Palestra/capacitação realizada, com lista de presença"],
  ["Conferência final do portal e registro da evidência", "Conferência final registrada com evidência (link/captura do portal)"],
];
const normTitulo = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
$("#bSubTransparencia").onclick = async () => {
  const b = $("#bSubTransparencia"); b.disabled = true;
  try {
    const snap = await getDocs(collection(db, "itens"));
    const itens = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const pai = itens.find(i => normTitulo(i.titulo) === normTitulo("Revisar o portal da transparência item a item pela matriz do PNTP"))
      || itens.find(i => i.nivel !== "subacao" && normTitulo(i.titulo).includes("portal") && normTitulo(i.titulo).includes("transparencia") && normTitulo(i.titulo).includes("pntp"));
    if (!pai) {
      log("Subações de exemplo: ação de revisar o portal da transparência (PNTP) NÃO encontrada pelo título em itens/ — nada foi criado. Confira o título da ação no acompanhamento e tente de novo.");
      return;
    }
    const existentes = itens.filter(i => i.acao_pai === pai.id);
    const titulosExistentes = new Set(existentes.map(i => normTitulo(i.titulo)));
    const idsExistentes = new Set(itens.map(i => i.id));
    const agora = new Date().toISOString();
    const lote = writeBatch(db); let criadas = 0, jaTinham = 0;
    SUBS_TRANSPARENCIA.forEach(([titulo, entregavel], idx) => {
      const id = `${pai.id}-S${idx + 1}`;
      if (idsExistentes.has(id) || titulosExistentes.has(normTitulo(titulo))) { jaTinham++; return; }
      const nova = { origem: pai.origem || "lancamento", compromisso: pai.compromisso || null, titulo, entregavel,
        secretaria: pai.secretaria, corresponsaveis: pai.corresponsaveis || [], nivel: "subacao",
        meta_pai: pai.meta_pai || null, acao_pai: pai.id,
        eixo: pai.eixo || null, indicadores: pai.indicadores || [], ods: pai.ods || [], ods_status: pai.ods_status || "proposta",
        prazo: pai.prazo || null, status: "nao_iniciado", percentual: 0, tem_evidencia: false,
        teste: false, kpis: [], valor_disponibilizado: null, secretario_responsavel: pai.secretario_responsavel || null,
        visibilidade: pai.visibilidade || "publico", grupos: pai.grupos || [],
        objetivo_publico: pai.objetivo_publico || gerarObjetivoPublico({ titulo }),
        criado_em: agora, atualizado_em: agora };
      lote.set(doc(db, "itens", id), nova);
      lote.set(doc(db, "itens_privado", id),
        { responsavel_nome: null, responsavel_email: null, prioridade: null, evidencia: null, responsaveis: [] });
      lote.set(doc(collection(db, "itens_privado", id, "historico")),
        { data: serverTimestamp(), quem: usuario.email,
          mudanca: { criado: true, nivel: "subacao", pai: pai.id },
          nota: "subação de exemplo (transparência) criada pelo admin" });
      criadas++;
    });
    if (criadas) await lote.commit();
    if (criadas) avisar("Subações de exemplo criadas", `${criadas} subação(ões) de transparência em ${pai.id} — ${pai.titulo}`, { email: usuario.email });
    log(`Subações de exemplo (transparência) em ${pai.id} — "${pai.titulo}": ${criadas} criada(s), ${jaTinham} já existia(m) (não duplicadas). ` +
      `A ação passa a mostrar o percentual pelas subações: 1 de ${existentes.length + criadas} feita = ${existentes.length + criadas ? Math.round(100 / (existentes.length + criadas)) : 0}% (se forem só as 5 de exemplo, 20%).`);
    mensagensAdmin();
  } catch (e) { log("Erro ao criar subações de exemplo: " + (e.code || e.message)); }
  b.disabled = false;
};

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
}
function cadFormHTML() {
  const tipo = $("#cadTipo").value, e = cadEditando >= 0 ? cadListas[tipo][cadEditando] : null;
  const v = f => escC(e ? ((CAD[tipo].kpi || CAD[tipo].pessoa) ? (e[f] ?? "") : e) : "");
  const sel = (id, ops, atual) => `<select id="${id}"><option value="">—</option>${ops.map(o =>
    `<option${o === atual ? " selected" : ""}>${escC(o)}</option>`).join("")}</select>`;
  return `<label>Nome <input id="cadNome" required value="${v("nome")}" placeholder="novo registro"></label>` +
    (CAD[tipo].kpi ? `<label>Unidade ${sel("cadUnidade", cadListas.unidades_medida, e?.unidade)}</label>
      <label>Fonte ${sel("cadFonte", cadListas.fontes, e?.fonte)}</label>
      <label>Periodicidade ${sel("cadPeriod", cadListas.periodicidades, e?.periodicidade)}</label>` : "") +
    (CAD[tipo].pessoa ? `<label>E-mail <input id="cadEmail" type="email" value="${v("email")}"></label>
      <label>Telefone <input id="cadTelefone" value="${v("telefone")}"></label>
      <label>Secretaria (código) <input id="cadSecretaria" value="${v("secretaria")}" placeholder="SSA, SED…"></label>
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
    CAD[tipo].kpi ? `<small>${escC([x.unidade, x.fonte, x.periodicidade].filter(Boolean).join(" · ") || "sem unidade/fonte/periodicidade")}</small>` : CAD[tipo].pessoa ? `<small>${escC([x.email, x.telefone, x.secretaria, x.funcao].filter(Boolean).join(" · ") || "sem e-mail/telefone/secretaria")}</small>` : ""}</span>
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
    ? { nome, unidade: $("#cadUnidade").value, fonte: $("#cadFonte").value, periodicidade: $("#cadPeriod").value }
    : CAD[tipo].pessoa
    ? { nome, email: $("#cadEmail").value.trim().toLowerCase(), telefone: $("#cadTelefone").value.trim(),
        secretaria: $("#cadSecretaria").value.trim().toUpperCase(), funcao: $("#cadFuncao").value.trim() }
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
    secretaria: v("[data-u-sec]") || null, funcao: v("[data-u-funcao]"),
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
    const codigos = secs.docs.map(d => d.data().codigo || d.id).sort(); cadCodigosSec = codigos; novoUsuarioForm();
    const ordem = { "aguardando": 0, "ativo-sem-conta": 1, "ativo": 2, "sem-acesso": 3 };
    const lista = us.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => ordem[situacaoUsuario(a)] - ordem[situacaoUsuario(b)]
        || String(a.nome || a.id).localeCompare(String(b.nome || b.id), "pt-BR"));
    el.innerHTML = lista.map(u => { const email = u.id, sit = situacaoUsuario(u);
      const [classe, seloClasse, selo] = SELO_USUARIO[sit];
      const secsOpts = [...new Set([...codigos, u.secretaria].filter(Boolean))].sort();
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
        `<option${c === u.secretaria ? " selected" : ""}>${escC(c)}</option>`).join("")}</select></label>
      <label>Função/cargo <input data-u-funcao value="${escC(u.funcao || "")}" placeholder="secretário(a), ponto focal…"></label>
      <label>Responsável/chefia <input data-u-chefia value="${escC(u.responsavel_chefia || "")}" placeholder="chefia imediata"></label>
      <label>Perfil <select data-u-perfil><option value=""${!u.perfil ? " selected" : ""}>sem perfil</option>${[["admin","admin (edita tudo)"],["secretaria","secretaria (edita o seu)"],["visualizador","visualizador (só vê, sem editar)"]].map(([v,n]) => `<option value="${v}"${u.perfil === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>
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
      <option value="secretaria">secretaria (edita o seu)</option>
      <option value="visualizador">visualizador (só vê, sem editar)</option>
      <option value="admin">admin (edita tudo)</option></select></label>
    <label>Secretaria <select id="nuSec"><option value="">—</option>${cadCodigosSec.map(c => `<option>${escC(c)}</option>`).join("")}</select></label>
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
  const perfil = $("#nuPerfil").value, secretaria = $("#nuSec").value || null,
    telefone = $("#nuTelefone").value.trim(), funcao = $("#nuFuncao").value.trim(),
    grupos = [...document.querySelectorAll("[data-nu-grupo]:checked")].map(c => c.dataset.nuGrupo);
  btn.disabled = true; msg.textContent = "Criando…";
  try {
    const r = await criarContaAuth(email, senha, nome);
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
  await setDoc(doc(db, "usuarios", x.id),
    { nome: x.nome || "", telefone: x.telefone || "", secretaria: x.secretaria || null,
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
  if (x.secretaria && [...$("#nuSec").options].some(o => o.value === x.secretaria)) $("#nuSec").value = x.secretaria;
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
    el.innerHTML = pend.map(x => `<div class="cad-item usuario-cartao usuario-aguardando" data-sol="${escC(x.id)}">
      <span><b>${escC(x.nome || x.email || x.id)}</b><small>${escC([x.email || x.id, x.telefone, x.secretaria, x.funcao].filter(Boolean).join(" · "))}</small>
      <small>Chefia imediata: ${escC(x.responsavel_chefia || "—")} · termo aceito: ${x.termo_aceito ? "sim" : "não"}</small><small>Conta não confirmada — aprovar cria a conta no Authentication.</small></span><span class="selo-status selo-aguardando">Aguardando acesso</span>
      <label>Perfil ao aprovar <select data-sol-perfil>
        <option value="secretaria">secretaria (edita o seu)</option>
        <option value="visualizador">visualizador (só vê, sem editar)</option>
        <option value="admin">admin (edita tudo)</option></select></label>
      <span><button class="btn" data-sol-aprovar>Aprovar</button>
      <button class="btn ghost" data-sol-recusar>Recusar</button></span></div>`).join("")
      || '<p class="small">Nenhuma solicitação aguardando acesso.</p>';
    el.querySelectorAll("[data-sol-aprovar]").forEach(b => b.onclick = async () => {
      const box = b.closest("[data-sol]"), x = pend.find(y => y.id === box.dataset.sol); if (!x) return;
      b.disabled = true; b.textContent = "Aprovando…";
      try { await aprovarAcesso(x, box.querySelector("[data-sol-perfil]").value);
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
        <small>${escC([x.email || x.id, x.secretaria, x.funcao, x.telefone].filter(Boolean).join(" · "))}</small>
        <p><a href="#solicitacoes-acesso">Resolver solicitação</a></p></div>`).join("") +
      grupos.map(([nome, lista]) => `<div class="msg"><p><b>Importante rever — ${escC(nome)}:</b>
        ${lista.length} meta(s)/ação(ões)</p><small>${exemplos(lista)}</small>
        <p><a href="acompanhamento.html?gestao=1#vRes">Abrir na gestão</a></p></div>`).join("") +
      (!total ? '<p class="small">Nada pendente.</p>' : "");
  } catch (e) {
    titulo.textContent = "Mensagens para resolver (?)";
    corpo.innerHTML = `<p class="small">Não foi possível carregar as mensagens: ${escC(e.code || e.message)}</p>`;
  }
}
