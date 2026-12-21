// Botão "Instalar app" (PWA): aparece só quando o navegador oferece
// instalação; some se já instalado ou sem suporte.
(function () {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  const botao = document.getElementById("instalar-app");
  if (!botao) return;
  let promptInstalar = null;
  const jaInstalado = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  if (jaInstalado) return;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    promptInstalar = e;
    botao.hidden = false;
  });
  botao.addEventListener("click", async () => {
    if (!promptInstalar) return;
    promptInstalar.prompt();
    await promptInstalar.userChoice;
    promptInstalar = null;
    botao.hidden = true;
  });
  window.addEventListener("appinstalled", () => { botao.hidden = true; });
})();
