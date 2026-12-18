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
  getFirestore, collection, getDocs, addDoc, serverTimestamp, doc, getDoc,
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

$("#form-meta").addEventListener("submit", async evento => {
  evento.preventDefault();
  const estado = $("#estado-salvar");
  if (!usuarioAdmin) {
    estado.textContent = "Bloqueado: é preciso estar logado como administrador.";
    return;
  }
  const compromisso = $("#meta-compromisso");
  const secretaria = $("#meta-secretaria");
  const meta = {
    compromisso_codigo: compromisso.value,
    compromisso_titulo: compromisso.selectedOptions[0]?.dataset.titulo ?? "",
    meta: $("#meta-descricao").value.trim(),
    secretaria_id: secretaria.value,
    secretaria: secretaria.selectedOptions[0]?.textContent ?? "",
    responsavel: $("#meta-responsavel").value.trim(),
    prazo: $("#meta-prazo").value,
    status: $("#meta-status").value,
    evidencia: $("#meta-evidencia").value.trim(),
    observacoes: $("#meta-observacoes").value.trim(),
    criado_por: usuarioAdmin.email,
    criado_em: serverTimestamp(),
    atualizado_em: serverTimestamp(),
  };
  $("#salvar-meta").disabled = true;
  estado.textContent = "Salvando no Firestore…";
  try {
    const doc = await addDoc(collection(db, "metas"), meta);
    estado.textContent = `Meta salva no Firestore (documento ${doc.id}).`;
    evento.target.reset();
  } catch (e) {
    estado.textContent = e.code === "permission-denied"
      ? "O Firestore recusou a gravação (sem permissão). Confira as regras publicadas e a permissão admin da conta."
      : `Não consegui salvar: ${e.message}`;
  } finally {
    $("#salvar-meta").disabled = !usuarioAdmin;
  }
});

liberarFormulario(false);
carregarOpcoes().catch(e => {
  $("#estado-salvar").textContent = `Não consegui carregar compromissos/secretarias: ${e.message}`;
});
