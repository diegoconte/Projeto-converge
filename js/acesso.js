// Guarda de acesso do Projeto Converge (bloqueio decidido por Diego em 18/12/2026).
// A página pública é entrada.html (só institucional). Todo o restante exige login
// prévio com perfil em usuarios/{email}: "admin" (Diego e Raquel, edita tudo),
// "secretaria" (edita o seu) ou "visualizador" (prefeito: abre e visualiza tudo,
// sem editar/excluir/incluir). Admin por e-mail verificado (mesma lista do
// firestore.rules) continua valendo, para Diego nunca ficar trancado fora.
import { firebaseConfig } from "./firebase-config.js";

const FBV = "https://www.gstatic.com/firebasejs/10.14.1/";
export const ADMIN_EMAILS = ["diegoconte@horizontina.rs.gov.br"];
export const PAPEIS = ["admin", "secretaria", "visualizador"];

let ctx = null;
export async function firebase() {
  if (ctx) return ctx;
  const [appM, authM, fsM] = await Promise.all([
    import(FBV + "firebase-app.js"), import(FBV + "firebase-auth.js"), import(FBV + "firebase-firestore.js")]);
  const app = appM.getApps().length ? appM.getApps()[0] : appM.initializeApp(firebaseConfig);
  ctx = { app, authM, fsM, au: authM.getAuth(app), db: fsM.getFirestore(app) };
  return ctx;
}

// Espera o primeiro estado de autenticação (evita redirecionar quem já está logado
// só porque a sessão ainda estava restaurando).
export async function sessao() {
  const { authM, fsM, au, db } = await firebase();
  const user = await new Promise(res => {
    const parar = authM.onAuthStateChanged(au, u => { parar(); res(u); });
  });
  if (!user) { try { localStorage.removeItem("converge-sessao"); } catch (e) {}
    return { user: null, perfil: null, papel: null }; }
  let perfil = null;
  try {
    const d = await fsM.getDoc(fsM.doc(db, "usuarios", (user.email || "").toLowerCase()));
    perfil = d.exists() ? d.data() : null;
  } catch (e) { console.info("Sem leitura do perfil:", e.message); }
  const adminEmail = ADMIN_EMAILS.includes((user.email || "").toLowerCase()); // Diego nunca fica fora; regras do Firestore seguem exigindo e-mail verificado para escrita
  const papel = adminEmail || perfil?.perfil === "admin" ? "admin"
    : PAPEIS.includes(perfil?.perfil) ? perfil.perfil : null;
  try { if (papel) localStorage.setItem("converge-sessao", papel);
        else localStorage.removeItem("converge-sessao"); } catch (e) {}
  return { user, perfil, papel };
}

export function irParaEntrada(voltar) {
  const destino = voltar || (location.pathname.split("/").pop() || "index.html") + location.search + location.hash;
  location.replace("entrada.html?voltar=" + encodeURIComponent(destino));
}

// Páginas internas: sem login, volta para a entrada. Com login mas sem perfil,
// devolve a sessão com papel null para a página mostrar "sem acesso" (sem loop).
export async function exigirLogin() {
  const s = await sessao();
  if (!s.user) { irParaEntrada(); return null; }
  document.documentElement.classList.remove("aguardando-acesso");
  return s;
}

export async function sair() {
  const { authM, au } = await firebase();
  // Não deixa dado restrito em cache para o próximo usuário do mesmo navegador.
  try {
    localStorage.removeItem("converge-sessao");
    localStorage.removeItem("converge-cache-v4");
    localStorage.removeItem("converge-acomp-v4");
    Object.keys(sessionStorage).filter(k => k.startsWith("converge-metas")).forEach(k => sessionStorage.removeItem(k));
  } catch (e) {}
  await authM.signOut(au);
  location.replace("entrada.html");
}
