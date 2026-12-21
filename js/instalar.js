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
  // iPhone/iPad (Safari) não tem beforeinstallprompt: mostra o botão com o
  // caminho manual, senão quem usa iPhone nunca descobre que dá para instalar.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) botao.hidden = false;
  botao.addEventListener("click", async () => {
    if (!promptInstalar) {
      if (ios) alert("Para instalar no iPhone/iPad: toque em Compartilhar (quadrado com seta) e depois em “Adicionar à Tela de Início”.");
      return;
    }
    try {
      promptInstalar.prompt();
      await promptInstalar.userChoice;
    } catch (e) { /* prompt já usado/recusado */ }
    promptInstalar = null;
    botao.hidden = true;
  });
  window.addEventListener("appinstalled", () => { botao.hidden = true; });
})();
