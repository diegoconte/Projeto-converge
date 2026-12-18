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
// Grava solicitacoes_acesso/{email} (status pendente). NÃO grava direto no
// catálogo de pessoas: escrita pública em config/listas/ref_pessoas seria
// insegura; a sincronização do admin compila a solicitação no catálogo como
// "aguardando acesso", sem duplicar (chave: e-mail). Ver firestore.rules.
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
    await fsM.setDoc(fsM.doc(db, "solicitacoes_acesso", dados.email),
      { ...dados, status: "pendente", termo_versao: "2026-12-18", criado_em: fsM.serverTimestamp() });
    avisar("Solicitação de acesso", `${dados.nome} (${dados.secretaria}) pediu acesso. Telefone ${dados.telefone}, chefia ${dados.responsavel_chefia}, função ${dados.funcao}.`, dados);
    // Reserva: mailto pré-preenchido (script de e-mail automático fica
    // para depois; o corpo já vai pronto).
    const assunto = `Converge — solicitação de acesso: ${dados.nome} (${dados.secretaria})`;
    const corpo = ["Nova solicitação de acesso ao Projeto Converge:", "",
      `Nome: ${dados.nome}`, `E-mail: ${dados.email}`, `Telefone: ${dados.telefone}`,
      `Secretaria/unidade: ${dados.secretaria}`, `Responsável/chefia imediata: ${dados.responsavel_chefia}`,
      `Função: ${dados.funcao}`, "Termo de declaração de uso: aceito em " + new Date().toLocaleString("pt-BR"), "",
      "Dados já gravados em solicitacoes_acesso e prontos para compilar no catálogo.",
      "Aprovar no admin (Cadastros → Solicitações de acesso) e criar a conta no Authentication."].join("\n");
    $("#sol-mailto").href = "mailto:diegoconte@horizontina.rs.gov.br?subject="
      + encodeURIComponent(assunto) + "&body=" + encodeURIComponent(corpo);
    $("#form-solicitar").hidden = true;
    $("#sol-confirmacao").hidden = false;
    $("#sol-confirmacao").scrollIntoView({ behavior: "smooth" });
  } catch (e) {
    erroEl.textContent = e.code === "permission-denied"
      ? "Não foi possível registrar: já existe solicitação com este e-mail ou os dados não conferem. Se já solicitou, aguarde a aprovação."
      : "Não foi possível enviar agora. Confira a conexão e tente de novo.";
    erroEl.hidden = false;
    botao.disabled = false; botao.textContent = "Enviar solicitação";
  }
});
