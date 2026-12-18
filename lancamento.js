// Lançamento de metas — Projeto Converge.
//
// Segurança em duas camadas:
// 1. esta tela só libera o formulário para usuário logado com custom claim
//    admin == true (checagem de conveniência, para não deixar lançar à toa);
// 2. quem decide de verdade são as regras do Firestore (firestore.rules):
//    coleção `metas` só aceita leitura/escrita de admin. Sem claim, a
//    gravação é recusada pelo servidor, mesmo chamando a API direto.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  signOut, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, getDocs, addDoc, serverTimestamp, doc, getDoc, writeBatch,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
const app = initializeApp(window.CONVERGE_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

let usuarioAdmin = null;

function mostrarAcesso(texto) {
  $("#estado-acesso").textContent = texto;
}

function liberarFormulario(liberado) {
  $("#salvar-meta").disabled = !liberado;
  document.querySelectorAll("#form-meta input, #form-meta select, #form-meta textarea")
    .forEach(campo => { campo.disabled = !liberado; });
}

// Compromissos e secretarias vêm só do Firestore (leitura pública). Sem JSON
// de reserva: se o banco estiver vazio, a tela avisa e não lança nada.
async function carregarOpcoes() {
  const ler = async nome => {
    const snap = await getDocs(collection(db, nome));
    if (snap.empty) throw new Error(`a coleção "${nome}" está vazia no Firebase — faça a importação em admin.html`);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) ||
        String(a.codigo ?? a.id).localeCompare(String(b.codigo ?? b.id), "pt-BR", { numeric: true }));
  };
  const [compromissosBrutos, secretariasBrutas] = await Promise.all([ler("compromissos"), ler("secretarias")]);
  // Ignora documento parcial ou do modelo antigo (sem código/nome), para a lista não mostrar "undefined".
  const compromissos = compromissosBrutos.filter(c => c.codigo && c.titulo);
  const secretarias = secretariasBrutas.filter(s => s.codigo && s.nome && s.tipo);
  if (!compromissos.length || !secretarias.length) throw new Error("compromissos ou secretarias incompletos no Firebase — confira em admin.html");

  $("#meta-compromisso").innerHTML =
    `<option value="">Selecione o compromisso…</option>` +
    compromissos.map(c =>
      `<option value="${c.codigo}" data-titulo="${(c.titulo ?? "").replaceAll('"', "&quot;")}">` +
      `${c.codigo} — ${c.titulo ?? ""}</option>`).join("");
  $("#meta-secretaria").innerHTML =
    `<option value="">Selecione a secretaria…</option>` +
    secretarias
      .map(s => `<option value="${s.codigo ?? s.id}">${s.tipo === "subunidade" ? "Gabinete · " : ""}${s.nome}</option>`).join("");
}

onAuthStateChanged(auth, async usuario => {
  usuarioAdmin = null;
  $("#sair").hidden = !usuario;
  if (!usuario) {
    liberarFormulario(false);
    mostrarAcesso("Você não está logado. Entre com a conta administradora para lançar metas.");
    return;
  }
  // Admin = custom claim (modelo antigo) OU perfil "admin" em usuarios/{email}
  // (mesmo perfil do acompanhamento). As regras do Firestore aceitam os dois.
  const token = await usuario.getIdTokenResult(true);
  let perfilAdmin = false;
  try {
    const p = await getDoc(doc(db, "usuarios", usuario.email.toLowerCase()));
    perfilAdmin = p.exists() && p.data().perfil === "admin";
  } catch (e) { console.info("Sem leitura do perfil:", e.message); }
  if (token.claims.admin === true || perfilAdmin) {
    usuarioAdmin = usuario;
    liberarFormulario(true);
    mostrarAcesso(`Logado como ${usuario.email} (administrador). Formulário liberado.`);
  } else {
    liberarFormulario(false);
    mostrarAcesso(`Logado como ${usuario.email}, mas sem permissão de administrador. ` +
      "Peça para criarem o documento usuarios/{seu e-mail} com perfil \"admin\" no Firebase.");
  }
});

$("#entrar-google").addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (e) {
    mostrarAcesso(`Não consegui entrar com Google: ${e.message}`);
  }
});

$("#form-login").addEventListener("submit", async evento => {
  evento.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, $("#login-email").value.trim(), $("#login-senha").value);
  } catch (e) {
    mostrarAcesso(`Não consegui entrar: ${e.message}`);
  }
});

$("#sair").addEventListener("click", () => signOut(auth));

// Lançamento grava direto no ACOMPANHAMENTO (coleções itens + itens_privado), no mesmo
// modelo dos 150 itens. Antes gravava em `metas`, que nenhuma tela lia (lote 023).
$("#form-meta").addEventListener("submit", async evento => {
  evento.preventDefault();
  const estado = $("#estado-salvar");
  if (!usuarioAdmin) { estado.textContent = "Bloqueado: é preciso estar logado como administrador."; return; }
  const compromisso = $("#meta-compromisso"), secretaria = $("#meta-secretaria");
  const codigo = compromisso.value, feito = $("#meta-status").value === "concluida";
  const evidencia = $("#meta-evidencia").value.trim();
  if (feito && !evidencia) { estado.textContent = "Para lançar como concluída, informe a evidência."; return; }
  $("#salvar-meta").disabled = true;
  estado.textContent = "Salvando no acompanhamento…";
  try {
    // Herda eixo, indicadores e ODS do compromisso (e do item PG-<código>, quando existir).
    const [c, pg] = await Promise.all([getDoc(doc(db, "compromissos", codigo)), getDoc(doc(db, "itens", "PG-" + codigo))]);
    const cd = c.exists() ? c.data() : {}, pgd = pg.exists() ? pg.data() : {};
    const id = "LM-" + Date.now().toString(36).toUpperCase();
    const agora = new Date().toISOString();
    const item = {
      origem: "lancamento", compromisso: codigo, titulo: $("#meta-descricao").value.trim(),
      secretaria: secretaria.value, corresponsaveis: [], nivel: "acao", meta_pai: null, // vínculo pelo campo compromisso; não vira filha do item PG (evita contar em dobro)
      eixo: pgd.eixo ?? null, indicadores: (cd.indicadores || []).map(x => String(x).split(" ")[0]),
      ods: cd.ods ?? pgd.ods ?? [], ods_status: "proposta", prazo: $("#meta-prazo").value || null,
      status: feito ? "concluido" : "nao_iniciado", percentual: feito ? 100 : 0, tem_evidencia: !!evidencia,
      teste: false, observacao: $("#meta-observacoes").value.trim() || null, atualizado_em: agora, criado_em: agora,
      valor_disponibilizado: $("#meta-valor").value === "" ? null : +$("#meta-valor").value,
      secretario_responsavel: $("#meta-secretario").value.trim() || null,
      visibilidade: $("#meta-visibilidade").value,
      grupos: $("#meta-visibilidade").value === "grupos" ? $("#meta-grupos").value.split(",").map(x => x.trim()).filter(Boolean) : [],
      kpis: $("#meta-kpi-nome").value.trim() ? [{ nome: $("#meta-kpi-nome").value.trim(),
        unidade: $("#meta-kpi-unidade").value.trim() || null,
        linha_base: $("#meta-kpi-base").value === "" ? null : +$("#meta-kpi-base").value,
        meta: $("#meta-kpi-meta").value === "" ? null : +$("#meta-kpi-meta").value,
        valor_atual: null, fonte: $("#meta-kpi-fonte").value.trim() || null }] : [],
    };
    const lote = writeBatch(db);
    lote.set(doc(db, "itens", id), item);
    lote.set(doc(db, "itens_privado", id), { responsavel_nome: $("#meta-responsavel").value.trim() || null, responsavel_email: null, prioridade: null, evidencia: evidencia || null });
    await lote.commit();
    await addDoc(collection(db, "itens_privado", id, "historico"), { data: serverTimestamp(), quem: usuarioAdmin.email, mudanca: { criado: true, status: item.status }, nota: "lançado por lancamento.html" });
    estado.textContent = `Lançado no acompanhamento como ${id}, ligado ao compromisso ${codigo}.`;
    evento.target.reset();
  } catch (e) {
    estado.textContent = e.code === "permission-denied"
      ? "O Firestore recusou a gravação (sem permissão). Confira o perfil admin em usuarios/{e-mail} e as regras publicadas."
      : `Não consegui salvar: ${e.message}`;
  } finally {
    $("#salvar-meta").disabled = !usuarioAdmin;
  }
});

liberarFormulario(false);
carregarOpcoes().catch(e => {
  $("#estado-salvar").textContent = `Não consegui carregar compromissos/secretarias: ${e.message}`;
});
