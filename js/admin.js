// Administração do Projeto Converge: metas/ações/subações, mensagens,
// solicitações, usuários e cadastros — tudo editável aqui, base no Firebase.
import { LISTAS_PADRAO, gerarObjetivoPublico, finalidadePremio } from "./referencias.js";
import { firebaseConfig } from "./firebase-config.js";
import { avisar } from "./alerta.js";
import { irParaEntrada, ADMIN_EMAILS } from "./acesso.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app), db = getFirestore(app);
const log = t => { const l = $("#log"); l.textContent = (l.textContent === "Aguardando." ? "" : l.textContent + "\n") + t; l.scrollTop = 1e9; };

let usuario = null;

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
  metasAdminCarregar().catch(e => log("Metas: " + (e.code || e.message)));
});
$("#btnSair").onclick = async () => { await signOut(auth); location.replace("entrada.html"); };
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
    mensagensAdmin(); metasAdminCarregar();
  } catch (e) { log("Erro ao criar subações de exemplo: " + (e.code || e.message)); }
  b.disabled = false;
};

// Enquadramento aprovado por Diego (18/12/2026): 64 ações do Plano de
// Governo sem meta_pai entram em meta existente correlata ou em 8 metas
// novas. Idempotente, eixo alinhado ao da meta, status/percentual intactos.
const ENQUADRAMENTO_EXISTENTES = {
  "PR-M1.1": ["PG-1.3", "PG-1.6"],
  "PR-M1.4": ["PG-1.7", "PG-1.10"],
  "PR-M2.2": ["PG-4.3", "PG-4.8", "PG-4.15"],
  "PR-M2.4": ["PG-4.19"],
  "PR-M3.1": ["PG-6.4", "PG-6.5", "PG-8.10", "PG-8.11"],
  "PR-M3.4": ["PG-6.6"],
  "PR-M4.2": ["PG-3.10"],
  "PR-M4.3": ["PG-7.4", "PG-7.6", "PG-7.7", "PG-8.3", "PG-8.5", "PG-8.6", "PG-8.7", "PG-8.12", "PG-9.8", "PG-9.9", "PG-9.10", "PG-9.11"],
  "PR-M4.4": ["PG-11.2", "PG-11.3", "PG-11.8"],
  "PG-8.2": ["PG-8.8", "PG-9.12"],
  "PG-9.5": ["PG-9.6"],
  "PR-M5.1": ["PG-3.2", "PG-3.3", "PG-3.4", "PG-3.6", "PG-3.7", "PG-9.2", "PG-12.3"],
  "PR-M5.3": ["PG-9.7"],
};
const ENQUADRAMENTO_NOVAS = [
  ["PG-M-ENQ1", "Valorizar e capacitar os servidores municipais", "E1", ["PG-1.4", "PG-1.9"]],
  ["PG-M-ENQ2", "Fortalecer a produção rural e o escoamento das safras", "E5", ["PG-2.1", "PG-2.2", "PG-2.10"]],
  ["PG-M-ENQ3", "Fortalecer cultura, turismo e eventos do município", "E5", ["PG-3.9", "PG-4.18", "PG-5.4", "PG-5.5", "PG-5.6"]],
  ["PG-M-ENQ4", "Ampliar tempo, tecnologia e oportunidades de aprendizagem", "E2", ["PG-4.7", "PG-4.12", "PG-4.13", "PG-4.16"]],
  ["PG-M-ENQ5", "Educação inclusiva, cidadã e sem violência", "E2", ["PG-5.1", "PG-12.4", "PG-12.5"]],
  ["PG-M-ENQ6", "Promover esporte e vida ativa", "E3", ["PG-10.4", "PG-10.6"]],
  ["PG-M-ENQ7", "Defesa Civil forte e prevenção de desastres", "E4", ["PG-9.13", "PG-11.11", "PG-11.13"]],
  ["PG-M-ENQ8", "Autonomia e direitos das mulheres", "E5", ["PG-12.6", "PG-12.7"]],
];
$("#bEnquadramento").onclick = async () => {
  const b = $("#bEnquadramento"); b.disabled = true;
  try {
    const snap = await getDocs(collection(db, "itens"));
    const itens = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const porId = new Map(itens.map(i => [i.id, i]));
    const agora = new Date().toISOString();
    const lote = writeBatch(db);
    let criadas = 0, enquadradas = 0, puladas = 0;
    const destinos = []; // [metaId, eixo, [acaoId...]]
    for (const [metaId, acoes] of Object.entries(ENQUADRAMENTO_EXISTENTES)) {
      const meta = porId.get(metaId);
      if (!meta) { puladas += acoes.length; log(`Enquadramento: meta ${metaId} não encontrada — ${acoes.length} ação(ões) pulada(s).`); continue; }
      destinos.push([metaId, meta.eixo, acoes]);
    }
    for (const [id, titulo, eixo, acoes] of ENQUADRAMENTO_NOVAS) {
      const existente = porId.get(id) || itens.find(i => i.nivel === "meta" && normTitulo(i.titulo) === normTitulo(titulo));
      if (existente) { destinos.push([existente.id, existente.eixo || eixo, acoes]); continue; }
      const primeira = porId.get(acoes[0]);
      const nova = { origem: "plano_governo", compromisso: null, titulo, entregavel: null,
        secretaria: primeira?.secretaria || "GAB", corresponsaveis: [], nivel: "meta",
        meta_pai: null, eixo, indicadores: [...new Set(acoes.flatMap(a => porId.get(a)?.indicadores || []))],
        ods: [...new Set(acoes.flatMap(a => porId.get(a)?.ods || []))], ods_status: "proposta",
        prazo: null, status: "nao_iniciado", percentual: 0, tem_evidencia: false, teste: false,
        kpis: [], valor_disponibilizado: null, secretario_responsavel: null,
        visibilidade: "publico", grupos: [],
        objetivo_publico: gerarObjetivoPublico({ titulo }), criado_em: agora, atualizado_em: agora };
      lote.set(doc(db, "itens", id), nova);
      lote.set(doc(db, "itens_privado", id),
        { responsavel_nome: null, responsavel_email: null, prioridade: null, evidencia: null, responsaveis: [] });
      lote.set(doc(collection(db, "itens_privado", id, "historico")),
        { data: serverTimestamp(), quem: usuario.email,
          mudanca: { criado: true, nivel: "meta", enquadramento: true },
          nota: "meta criada pelo enquadramento aprovado (admin)" });
      porId.set(id, { id, ...nova }); criadas++;
      destinos.push([id, eixo, acoes]);
    }
    for (const [metaId, eixo, acoes] of destinos) {
      for (const acaoId of acoes) {
        const acao = porId.get(acaoId);
        if (!acao) { puladas++; log(`Enquadramento: ação ${acaoId} não encontrada — pulada.`); continue; }
        if (acao.meta_pai === metaId && acao.eixo === eixo) { puladas++; continue; }
        if (acao.meta_pai && acao.meta_pai !== metaId) {
          puladas++; log(`Enquadramento: ${acaoId} já está em ${acao.meta_pai} — mantida, não sobrescrita.`); continue;
        }
        lote.update(doc(db, "itens", acaoId), { meta_pai: metaId, eixo, atualizado_em: agora });
        lote.set(doc(collection(db, "itens_privado", acaoId, "historico")),
          { data: serverTimestamp(), quem: usuario.email,
            mudanca: { meta_pai: metaId, eixo },
            nota: "enquadramento aprovado pelo admin" });
        enquadradas++;
      }
    }
    if (criadas || enquadradas) await lote.commit();
    if (criadas || enquadradas) avisar("Enquadramento aplicado",
      `${criadas} meta(s) nova(s), ${enquadradas} ação(ões) enquadrada(s), ${puladas} pulada(s)`, { email: usuario.email });
    log(`Enquadramento: ${criadas} meta(s) nova(s) criada(s), ${enquadradas} ação(ões) enquadrada(s), ${puladas} pulada(s) (já enquadrada, em outra meta ou não encontrada). Rodar de novo não duplica.`);
    mensagensAdmin(); metasAdminCarregar();
  } catch (e) { log("Erro ao aplicar enquadramento: " + (e.code || e.message)); }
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
        <p><a href="#metas-admin">Resolver aqui no admin</a></p></div>`).join("") +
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
  const p = metasPct(i), f = metasFilhas(i);
  if (p === 100) return "concluido";
  if (f.length && p > 0) return "parcial";
  if (i.status === "suspenso") return "suspenso";
  if (i.prazo && i.prazo < metasHoje()) return "atrasado";
  return "nao_iniciado";
}
const METAS_ROTULO = { nao_iniciado: "Não feito", parcial: "Parcial", concluido: "Feito",
  suspenso: "Suspenso", atrasado: "Prazo vencido" };
const metasResp = i => { const pv = metasAdmin.priv[i.id] || {};
  return pv.responsavel_nome || (pv.responsaveis || []).join(", ") || "a definir"; };
const metasData = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "sem prazo";

async function metasAdminCarregar() {
  const lista = $("#metasAdminLista"), msg = $("#metasAdminMsg");
  if (!lista) return;
  try {
    const [itensSnap, privSnap, cfg] = await Promise.all([
      getDocs(collection(db, "itens")),
      getDocs(collection(db, "itens_privado")).catch(() => ({ docs: [] })),
      getDoc(doc(db, "config", "acompanhamento")).catch(() => null),
    ]);
    metasAdmin.itens = itensSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    metasAdmin.priv = Object.fromEntries(privSnap.docs.map(d => [d.id, d.data()]));
    metasAdmin.eixos = (cfg && cfg.exists() && Array.isArray(cfg.data().eixos)) ? cfg.data().eixos : [];
    const sel = $("#metasSec"), atual = sel.value;
    sel.innerHTML = '<option value="">todas</option>' +
      [...new Set(metasAdmin.itens.map(i => i.secretaria).filter(Boolean))].sort()
        .map(c => `<option${c === atual ? " selected" : ""}>${escC(c)}</option>`).join("");
    metasAdminRender();
  } catch (e) {
    if (msg) msg.textContent = "Não foi possível ler as metas: " + (e.code || e.message);
    lista.innerHTML = "";
  }
}

function metasVisiveis() {
  const q = normTitulo($("#metasBusca")?.value || ""), nivel = $("#metasNivel")?.value || "",
    sec = $("#metasSec")?.value || "", st = $("#metasStatus")?.value || "";
  const bate = i => (!nivel || i.nivel === nivel) && (!sec || i.secretaria === sec)
    && (!st || metasStatusEfetivo(i) === st)
    && (!q || normTitulo([i.id, i.titulo, i.secretaria, metasResp(i)].join(" ")).includes(q));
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

function metasLinhaHTML(i) {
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
    <label>KPI — nome <input data-m-kpi-nome value="${escC(kpi.nome || "")}" placeholder="KPI a definir"></label>
    <label>KPI — unidade <input data-m-kpi-unidade value="${escC(kpi.unidade || "")}"></label>
    <label>KPI — meta <input type="number" step="any" data-m-kpi-meta value="${escC(kpi.meta ?? "")}"></label>
    <label>KPI — valor atual <input type="number" step="any" data-m-kpi-atual value="${escC(kpi.valor_atual ?? "")}"></label>
    <span class="usuario-acoes"><button class="btn" type="submit">Salvar</button>
    <button class="btn ghost" type="button" data-meta-cancelar>Cancelar</button>
    <span class="small" data-meta-msg></span></span>
    ${i.nivel !== "subacao" ? `<label class="larga">Nova ${i.nivel === "meta" ? "ação" : "subação"} filha — título
      <input data-m-filha-titulo placeholder="título da ${i.nivel === "meta" ? "ação" : "subação"}"></label>
    <label>Prazo da filha <input type="date" data-m-filha-prazo></label>
    <span><button class="btn ghost" type="button" data-meta-filha>+ Criar ${i.nivel === "meta" ? "ação" : "subação"} filha</button></span>` : ""}
  </form>`;
  const cabeca = `<div class="meta-topo"><span class="meta-nivel meta-nivel-${escC(i.nivel || "acao")}">${nivelNome}</span>
    <span class="small">${escC(i.id)}</span><span class="titulo">${escC(i.titulo || "")}</span>
    ${f.length ? `<span class="small">(${f.length} ${i.nivel === "meta" ? "ação(ões)" : "subação(ões)"})</span>` : ""}
    <span class="meta-pct">${p}% · ${METAS_ROTULO[st]}</span></div>
    <div class="meta-barra"><i style="width:${p}%"></i></div>
    <div class="meta-topo"><small>${escC(i.secretaria || "sem secretaria")} · prazo: ${metasData(i.prazo)} ·
      responsável: ${escC(metasResp(i))}${pv.prioridade ? ` · prioridade ${escC(pv.prioridade)}` : ""}${i.teste ? " · demonstração" : ""}</small>
    <span style="margin-left:auto"><button class="btn ghost" type="button" data-meta-editar="${escC(i.id)}">${editando ? "Fechar" : "Editar"}</button></span></div>`;
  const classes = "meta-linha" + (metasAdmin.acertos.has(i.id) ? " meta-acerto" : "");
  const estilo = estiloEixo(i.eixo);
  if (!f.length && !editando)
    return `<li><div class="${classes}" style="${estilo}">${cabeca}</div></li>`;
  // Sanfona fechada por padrão: meta abre ações, ação abre subações.
  // Abre sozinha na busca (mães do acerto) e ao editar.
  const aberta = metasAdmin.abertos.has(i.id) || metasAdmin.abrirBusca.has(i.id) || editando;
  return `<li><details class="meta-sanfona" data-sanfona="${escC(i.id)}" style="${estilo}"${aberta ? " open" : ""}>
    <summary class="${classes}">${cabeca}</summary>
    ${form}
    ${f.length ? `<ul>${f.map(metasLinhaHTML).join("")}</ul>` : ""}</details></li>`;
}

function metasAdminRender() {
  const lista = $("#metasAdminLista"), msg = $("#metasAdminMsg");
  if (!lista) return;
  const vis = metasVisiveis();
  const mostrar = i => !vis || vis.has(i.id);
  const ids = new Set(metasAdmin.itens.map(i => i.id));
  const raizes = metasAdmin.itens.filter(i =>
    (i.nivel === "meta" || (!ids.has(i.meta_pai) && !ids.has(i.acao_pai))) && mostrar(i));
  // Filhas de raiz filtrada continuam na árvore; render recursivo usa a lista
  // completa, então poda as que o filtro escondeu trocando a fonte por instante.
  const todas = metasAdmin.itens;
  // Percentual/status sempre da árvore completa, mesmo com filtro podando filhas.
  metasAdmin.pcts = Object.fromEntries(todas.map(i => [i.id, metasPct(i)]));
  metasAdmin.temFilhas = Object.fromEntries(todas.map(i => [i.id, metasFilhas(i).length > 0]));
  if (vis) metasAdmin.itens = todas.filter(i => vis.has(i.id));
  const porEixo = new Map();
  raizes.forEach(i => { const e = i.eixo || "Sem eixo";
    if (!porEixo.has(e)) porEixo.set(e, []); porEixo.get(e).push(i); });
  const ordemEixo = e => { const x = metasAdmin.eixos.findIndex(y => y.id === e);
    return x < 0 ? 999 : x; };
  const nomeEixo = e => { const x = metasAdmin.eixos.find(y => y.id === e);
    return x ? `Eixo ${x.id} · ${x.nome}` : e; };
  lista.innerHTML = [...porEixo.entries()].sort((a, b) => ordemEixo(a[0]) - ordemEixo(b[0]))
    .map(([eixo, itens]) => { const chave = "eixo:" + eixo;
      const aberta = metasAdmin.filtrando || metasAdmin.abertos.has(chave);
      const pct = itens.length ? Math.round(itens.reduce((a, i) => a + (metasAdmin.pcts[i.id] ?? 0), 0) / itens.length) : 0;
      return `<details class="eixo-sanfona" data-sanfona="${escC(chave)}" style="${estiloEixo(eixo)}"${aberta ? " open" : ""}>
      <summary class="eixo-titulo"><span class="tag tag-eixo" style="${estiloEixo(eixo)}">${escC(eixo)}</span>
      ${escC(nomeEixo(eixo).replace(/^Eixo \S+ · /, ""))}
      <span class="small">· ${itens.length} meta(s)/ação(ões) · ${pct}%</span></summary>
      <ul class="metas-arvore">${itens.map(metasLinhaHTML).join("")}</ul></details>`; }).join("")
    || '<p class="small">Nenhuma meta/ação/subação com esses filtros.</p>';
  metasAdmin.itens = todas;
  if (msg) msg.textContent = `${metasAdmin.itens.length} meta(s)/ação(ões)/subação(ões) no Firebase` +
    (vis ? ` · ${vis.size} no filtro (com mães e filhas)` : "") + ". Editar aqui grava direto, com histórico.";
  lista.querySelectorAll("details[data-sanfona]").forEach(d => d.addEventListener("toggle", () => {
    if (metasAdmin.filtrando) return; // abertura da busca não vira estado fixo
    if (d.open) metasAdmin.abertos.add(d.dataset.sanfona);
    else metasAdmin.abertos.delete(d.dataset.sanfona);
  }));
  lista.querySelectorAll("[data-meta-editar]").forEach(b => b.onclick = ev => {
    ev.preventDefault(); ev.stopPropagation(); // botão no summary não fecha a sanfona
    metasAdmin.editando = metasAdmin.editando === b.dataset.metaEditar ? null : b.dataset.metaEditar;
    if (metasAdmin.editando) metasAdmin.abertos.add(metasAdmin.editando);
    metasAdminRender();
  });
  lista.querySelectorAll("[data-meta-form]").forEach(form => {
    form.addEventListener("submit", ev => { ev.preventDefault(); metasSalvar(form); });
    form.querySelector("[data-meta-cancelar]").onclick = () => { metasAdmin.editando = null; metasAdminRender(); };
    const bf = form.querySelector("[data-meta-filha]");
    if (bf) bf.onclick = () => metasCriarFilha(form);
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
    ? (i.status === "concluido" && i.tem_evidencia ? "concluido" : i.status === "suspenso" ? "suspenso" : "nao_iniciado")
    : statusFolha;
  const kpis = [...(i.kpis || [])], nomeKpi = v("[data-m-kpi-nome]");
  if (nomeKpi) {
    const num = sel => { const x = v(sel); return x === "" ? null : +x; };
    kpis[0] = { ...(kpis[0] || {}), nome: nomeKpi, unidade: v("[data-m-kpi-unidade]") || null,
      meta: num("[data-m-kpi-meta]"), valor_atual: num("[data-m-kpi-atual]") };
  }
  const agora = new Date().toISOString();
  const pub = { titulo, prazo: v("[data-m-prazo]") || null, status,
    percentual: status === "concluido" ? 100 : 0,
    tem_evidencia: f.length ? !!(i.tem_evidencia || evidencia) : !!evidencia,
    kpis, atualizado_em: agora };
  const priv = { prioridade: v("[data-m-prioridade]") ? +v("[data-m-prioridade]") : null,
    responsavel_nome: v("[data-m-responsavel]") || null, evidencia: evidencia || null };
  try {
    await setDoc(doc(db, "itens", i.id), pub, { merge: true });
    await setDoc(doc(db, "itens_privado", i.id), priv, { merge: true });
    await addDoc(collection(db, "itens_privado", i.id, "historico"),
      { data: serverTimestamp(), quem: usuario.email,
        mudanca: { ...pub, prioridade: priv.prioridade }, nota: "editado no admin (Metas, ações e subações)" });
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
  const nivel = pai.nivel === "meta" ? "acao" : "subacao";
  const id = (nivel === "acao" ? "AC-" : "SUB-") + Date.now().toString(36).toUpperCase();
  const agora = new Date().toISOString();
  const novo = { origem: pai.origem || "lancamento", compromisso: pai.compromisso || null, titulo,
    secretaria: pai.secretaria, corresponsaveis: pai.corresponsaveis || [], nivel,
    meta_pai: nivel === "acao" ? pai.id : (pai.meta_pai || null),
    acao_pai: nivel === "subacao" ? pai.id : null,
    eixo: pai.eixo || null, indicadores: pai.indicadores || [], ods: pai.ods || [],
    ods_status: pai.ods_status || "proposta", prazo: v("[data-m-filha-prazo]") || null,
    status: "nao_iniciado", percentual: 0, tem_evidencia: false, teste: false, kpis: [],
    valor_disponibilizado: null, secretario_responsavel: pai.secretario_responsavel || null,
    visibilidade: pai.visibilidade || "publico", grupos: pai.grupos || [],
    objetivo_publico: gerarObjetivoPublico({ titulo }), criado_em: agora, atualizado_em: agora };
  try {
    const lote = writeBatch(db);
    lote.set(doc(db, "itens", id), novo);
    lote.set(doc(db, "itens_privado", id),
      { responsavel_nome: null, responsavel_email: null, prioridade: null, evidencia: null, responsaveis: [] });
    await lote.commit();
    await addDoc(collection(db, "itens_privado", id, "historico"),
      { data: serverTimestamp(), quem: usuario.email,
        mudanca: { criado: true, nivel, pai: pai.id },
        nota: (nivel === "acao" ? "ação" : "subação") + " criada no admin a partir da mãe" });
    avisar(nivel === "acao" ? "Ação criada" : "Subação criada",
      `${id} — ${titulo} (mãe ${pai.id})`, { email: usuario.email });
    log(`Metas: ${nivel} ${id} "${titulo}" criada no admin, filha de ${pai.id}.`);
    await metasAdminCarregar(); mensagensAdmin();
  } catch (e) { msg.textContent = "Não foi possível criar: " + (e.code || e.message); }
}
["#metasBusca", "#metasNivel", "#metasSec", "#metasStatus"].forEach(sel =>
  $(sel)?.addEventListener("input", metasAdminRender));
$("#bMetasAtualizar")?.addEventListener("click", () => metasAdminCarregar());
