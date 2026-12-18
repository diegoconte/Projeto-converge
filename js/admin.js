// Importação da base para o Firebase — Projeto Converge (lote 016).
// Regra de ouro: só CRIA documentos que não existem e só PREENCHE campos ausentes.
// Nunca apaga, nunca sobrescreve campo existente. Pode rodar mais de uma vez.
import { LISTAS_PADRAO, gerarObjetivoPublico, finalidadePremio } from "./referencias.js";
import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, getDocs, doc, getDoc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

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
  usuario = u; $("#btnSair").hidden = !u; $("#fLogin").hidden = !!u; $("#painel").hidden = true;
  if (!u) { $("#quem").textContent = ""; return; }
  $("#quem").textContent = u.email;
  const p = await getDoc(doc(db, "usuarios", u.email.toLowerCase())).catch(() => null);
  if (!p || !p.exists() || p.data().perfil !== "admin") { $("#quem").textContent = u.email + " · sem perfil admin"; log("Esta conta não tem perfil admin em usuarios/{e-mail}."); return; }
  $("#painel").hidden = false;
  try { fontes = await montarFontes(); await situacao(); log("Fontes lidas: data/*.json e importacao/semente.js."); }
  catch (e) { log("Fontes de importação removidas do repositório — base já está no Firebase."); $("#bImportar").disabled = true; await situacao(); }
});
$("#fLogin").addEventListener("submit", async e => { e.preventDefault();
  try { await signInWithEmailAndPassword(auth, $("#lEmail").value.trim(), $("#lSenha").value); }
  catch (x) { $("#lErro").textContent = "E-mail ou senha não conferem."; } });
$("#btnSair").onclick = () => signOut(auth);
$("#bImportar").onclick = importar;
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
$("#bConferir").onclick = () => situacao();


// ---------- Retrato público (lote 023) ----------
// Junta matriz + config/projeto num único documento config/publico, para o visitante
// fazer 1 leitura em vez de ~270 (cota gratuita do Firestore: 50 mil leituras/dia).
// Gerar de novo sempre que a matriz for alterada no banco.
async function publicarRetrato() {
  const b = $("#bRetrato"); b.disabled = true;
  try {
    const ler = async n => (await getDocs(collection(db, n))).docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || String(a.codigo ?? a.id).localeCompare(String(b.codigo ?? b.id), "pt-BR", { numeric: true }));
    const [p, compromissos, indicadores, ppa, todas] = await Promise.all([getDoc(doc(db, "config", "projeto")), ler("compromissos"), ler("indicadores"), ler("ppa"), ler("secretarias")]);
    if (!p.exists()) throw new Error("config/projeto não existe");
    const projeto = p.data();
    if (!projeto.conteudo && typeof projeto.conteudo_json === "string") projeto.conteudo = JSON.parse(projeto.conteudo_json);
    delete projeto.conteudo_json;
    const secretarias = todas.filter(u => u.tipo === "unidade" && u.slug).map(u => ({ ...u, id: u.slug }));
    const m = projeto.metricas || {};
    const ok = compromissos.length === m.compromissos_plano_governo && indicadores.length === m.indicadores_igma && secretarias.length === m.unidades && ppa.length > 0;
    if (!ok) throw new Error(`contagens não batem com as métricas (compromissos ${compromissos.length}, indicadores ${indicadores.length}, unidades ${secretarias.length}, ppa ${ppa.length})`);
    const json = JSON.stringify({ projeto, compromissos, indicadores, ppa, secretarias });
    const kb = Math.round(new Blob([json]).size / 1024);
    if (kb > 900) throw new Error(`retrato com ${kb} KB passa do limite seguro de 900 KB por documento`);
    const lote = writeBatch(db);
    lote.set(doc(db, "config", "publico"), { json, gerado_em: new Date().toISOString(), por: usuario.email, tamanho_kb: kb,
      contagens: { compromissos: compromissos.length, indicadores: indicadores.length, ppa: ppa.length, secretarias: secretarias.length } });
    await lote.commit();
    log(`Retrato público gerado (${kb} KB). A página principal passa a ler 1 documento.`);
  } catch (e) { log("Retrato público NÃO gerado: " + e.message); }
  b.disabled = false;
}
$("#bRetrato").onclick = publicarRetrato;

// Listas de referência selecionáveis: config/listas + coleções ref_*.
// Só preenche o que falta (merge sem apagar valor já ajustado no banco? aqui regrava a lista
// padrão completa — rode só para semear/atualizar o padrão).
$("#bListas").onclick = async () => {
  const b = $("#bListas"); b.disabled = true;
  try {
    const atual = await getDoc(doc(db, "config", "listas"));
    const listas = { ...LISTAS_PADRAO, ...(atual.exists() ? atual.data() : {}) };
    const lote = writeBatch(db);
    lote.set(doc(db, "config", "listas"), { ...listas, atualizado_em: serverTimestamp(), por: usuario.email }, { merge: true });
    const slug = v => String(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
    listas.unidades_medida.forEach((n, i) => lote.set(doc(db, "ref_unidades_medida", slug(n)), { nome: n, ordem: i + 1 }, { merge: true }));
    listas.indicadores_kpi.forEach((n, i) => lote.set(doc(db, "ref_indicadores_kpi", slug(n)), { nome: n, ordem: i + 1 }, { merge: true }));
    listas.grupos.forEach((n, i) => lote.set(doc(db, "ref_grupos", slug(n)), { nome: n, ordem: i + 1 }, { merge: true }));
    listas.fontes.forEach((n, i) => lote.set(doc(db, "ref_fontes", slug(n)), { nome: n, ordem: i + 1 }, { merge: true }));
    await lote.commit();
    log("Listas de referência semeadas: config/listas + ref_unidades_medida, ref_indicadores_kpi, ref_grupos, ref_fontes.");
  } catch (e) { log("Erro ao semear listas: " + (e.code || e.message)); }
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
    log(`Objetivos de interesse público: ${alvo.length} meta(s)/ação(ões) atualizada(s); ${snap.size - alvo.length} já tinham objetivo válido.`);
  } catch (e) { log("Erro ao aplicar objetivos: " + (e.code || e.message)); }
  b.disabled = false;
};
