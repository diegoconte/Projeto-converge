// Importação da base para o Firebase — Projeto Converge (lote 016).
// Regra de ouro: só CRIA documentos que não existem e só PREENCHE campos ausentes.
// Nunca apaga, nunca sobrescreve campo existente. Pode rodar mais de uma vez.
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
    t.semItem ? `<span class="falta">${t.semItem} itens não existem no banco (não serão criados aqui)</span><br>` : ""}${
    !t.faltaDoc && !t.faltaCampo ? '<span class="ok">completo</span>' :
    `<span class="falta">${t.faltaDoc ? t.faltaDoc + " documento(s) a criar" : ""}${t.faltaDoc && t.faltaCampo ? " · " : ""}${t.faltaCampo ? t.faltaCampo + " com campo a preencher" : ""}</span>`}</td></tr>`).join("");
  const pendente = tab.some(t => t.faltaDoc || t.faltaCampo);
  $("#bImportar").disabled = !pendente;
  $("#bImportar").textContent = pendente ? "Importar o que falta" : "Nada a importar";
  return tab;
}

async function importar() {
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
  catch (e) { log("Não foi possível ler as fontes: " + e.message + ". Se os arquivos já foram apagados do repositório, a importação já foi feita."); $("#bImportar").disabled = true; }
});
$("#fLogin").addEventListener("submit", async e => { e.preventDefault();
  try { await signInWithEmailAndPassword(auth, $("#lEmail").value.trim(), $("#lSenha").value); }
  catch (x) { $("#lErro").textContent = "E-mail ou senha não conferem."; } });
$("#btnSair").onclick = () => signOut(auth);
$("#bImportar").onclick = importar;
$("#bConferir").onclick = () => situacao();
