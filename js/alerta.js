// Aviso por e-mail orientado a evento: chamado logo após cada gravação.
// Diego cola aqui a URL do Web App do Apps Script (ou grava em
// config/entrada.alerta_url). Vazia = sem aviso, sem erro.
export const ALERTA_URL = "https://script.google.com/macros/s/AKfycbxB4d-tNWiAyCB2zH0VP_6pzWND5jddRKroIuiNGhS_96UT0Cc8kw48VdqsOitzp3abzQ/exec";

let urlCache = ALERTA_URL;
export function definirAlertaUrl(u) { if (u) urlCache = u; }

export function avisar(tipo, detalhe, quem = {}) {
  try {
    if (!urlCache) return;
    fetch(urlCache, { method: "POST", mode: "no-cors",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ tipo, detalhe, nome: quem.nome || "", email: quem.email || "" }) })
      .catch(() => {});
  } catch (e) { /* aviso nunca quebra a gravação */ }
}
