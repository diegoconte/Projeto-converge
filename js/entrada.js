// Página pública de entrada: só institucional + login. Não lê nenhum dado
// pontual do Firestore (meta, ação, número) — só autentica e confere o perfil.
import { firebase, sessao } from "./acesso.js";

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
