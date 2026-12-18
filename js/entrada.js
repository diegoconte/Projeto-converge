// Página pública de entrada: só institucional + login. Não lê nenhum dado
// pontual do Firestore (meta, ação, número) — só autentica e confere o perfil.
import { firebase, sessao } from "./acesso.js";
import { avisar } from "./alerta.js";

const $ = s => document.querySelector(s);
const PAGINAS = ["index.html", "acompanhamento.html", "admin.html", "lancamento.html"];
function destino() {
  const v = new URLSearchParams(location.search).get("voltar") || "";
  const pagina = v.split(/[?#]/)[0];
  return PAGINAS.includes(pagina) ? v : "index.html";
}
function erro(texto) { const e = $("#entrar-erro"); e.textContent = texto; e.hidden = !texto; }

// Quem já está logado com perfil não precisa digitar de novo: oferece continuar.
sessao().then(s => {
  if (!s.user) return;
  const el = $("#entrada-sessao");
  if (!s.user.emailVerified) {
    el.innerHTML = `Seu e-mail ainda não está verificado. <button type="button" id="btn-verificar">Enviar e-mail de verificação</button>`;
    el.hidden = false;
    document.querySelector("#btn-verificar").onclick = async () => {
      const { authM, au } = await firebase();
      await authM.sendEmailVerification(au.currentUser);
      el.textContent = "E-mail de verificação enviado. Clique no link e entre de novo.";
    };
    if (!s.papel) return;
  }
  if (s.papel) {
    if (new URLSearchParams(location.search).has("voltar")) { location.replace(destino()); return; }
    el.innerHTML = `Você já entrou como <b>${s.user.email}</b>. <a href="${destino()}">Continuar para o sistema</a>.`;
  } else {
    el.textContent = `Você entrou como ${s.user.email}, mas este e-mail ainda não tem acesso ao sistema. Peça a liberação ao CGGI.`;
  }
  el.hidden = false;
}).catch(() => {});

$("#form-entrar").addEventListener("submit", async ev => {
  ev.preventDefault(); erro("");
  const botao = $("#entrar-botao"); botao.disabled = true; botao.textContent = "Entrando…";
  try {
    const { authM, au } = await firebase();
    await authM.signInWithEmailAndPassword(au, $("#entrar-email").value.trim(), $("#entrar-senha").value);
    const s = await sessao();
    if (!s.papel) {
      erro("Login conferido, mas este e-mail ainda não tem acesso ao sistema. Peça a liberação ao CGGI.");
      botao.disabled = false; botao.textContent = "Entrar"; return;
    }
    location.replace(destino());
  } catch (e) {
    erro("E-mail ou senha não conferem. Confira e tente de novo.");
    botao.disabled = false; botao.textContent = "Entrar";
  }
});

// ---------- Solicitação de acesso (decisão Diego 18/12/2026) ----------
// Grava direto em usuarios/{email} (coleção que já existe), com
// status "aguardando_acesso" e perfil null: a pessoa já entra no catálogo,
// mas só ganha acesso quando o admin aprova e escolhe o perfil na interface.
// Regras impedem se dar perfil e sobrescrever usuário existente.
const solSecao = $("#solicitar");
document.querySelectorAll("[data-solicitar]").forEach(b => b.onclick = () => {
  solSecao.hidden = false;
  solSecao.scrollIntoView({ behavior: "smooth" });
  $("#sol-nome").focus({ preventScroll: true });
});
$("#form-solicitar").addEventListener("submit", async ev => {
  ev.preventDefault();
  const erroEl = $("#sol-erro"), botao = $("#sol-botao");
  const dados = {
    nome: $("#sol-nome").value.trim(),
    telefone: $("#sol-telefone").value.trim(),
    email: $("#sol-email").value.trim().toLowerCase(),
    secretaria: $("#sol-secretaria").value,
    responsavel_chefia: $("#sol-responsavel").value.trim(),
    funcao: $("#sol-funcao").value.trim(),
    termo_aceito: $("#sol-termo").checked,
  };
  erroEl.hidden = true;
  if (!dados.nome || !dados.telefone || !dados.email.includes("@") || !dados.secretaria
      || !dados.responsavel_chefia || !dados.funcao || !dados.termo_aceito) {
    erroEl.textContent = "Preencha todos os campos obrigatórios e aceite o termo de declaração de uso.";
    erroEl.hidden = false; return;
  }
  botao.disabled = true; botao.textContent = "Enviando…";
  try {
    const { fsM, db } = await firebase();
    await fsM.setDoc(fsM.doc(db, "usuarios", dados.email),
      { ...dados, status: "aguardando_acesso", perfil: null, grupos: [],
        termo_versao: "2026-12-18", criado_em: fsM.serverTimestamp() });
    avisar("Solicitação de acesso", `${dados.nome} (${dados.secretaria}) pediu acesso. Telefone ${dados.telefone}, chefia ${dados.responsavel_chefia}, função ${dados.funcao}.`, dados);
    $("#form-solicitar").hidden = true;
    $("#sol-confirmacao").hidden = false;
    $("#sol-confirmacao").scrollIntoView({ behavior: "smooth" });
  } catch (e) {
    erroEl.textContent = e.code === "permission-denied"
      ? "Não foi possível registrar: já existe usuário/solicitação com este e-mail ou os dados não conferem. Se já solicitou, aguarde a aprovação."
      : "Não foi possível enviar agora. Confira a conexão e tente de novo.";
    erroEl.hidden = false;
    botao.disabled = false; botao.textContent = "Enviar solicitação";
  }
});

// Cadeado: abre o login na própria página e, após entrar, vai ao admin.
document.querySelector("[data-cadeado]")?.addEventListener("click", ev => {
  ev.preventDefault();
  history.replaceState(null, "", "entrada.html?voltar=admin.html");
  const form = $("#form-entrar");
  form.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => $("#entrar-email")?.focus(), 400);
});
