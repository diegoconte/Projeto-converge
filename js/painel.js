// Painel lateral das páginas restritas (Diego 18/12/2026).
// Só injeta o menu e o botão hambúrguer: não toca em nenhum ID, handler,
// navegação por ampliação, login/porta ou texto existente. A entrada
// pública não carrega este script.
(function () {
  var LINKS = [
    { href: "index.html#tproj", rotulo: "O projeto", pagina: "index.html", hash: "#tproj" },
    { href: "index.html#tmetas", rotulo: "Eixos, metas e ações", pagina: "index.html", hash: "#tmetas" },
    { href: "acompanhamento.html?gestao=1#vRes", rotulo: "Gestão (restrito)", pagina: "acompanhamento.html", hash: "#vRes" },
    { href: "acompanhamento.html?gestao=1#vPlano", rotulo: "Plano de Governo (interno)", pagina: "acompanhamento.html", hash: "#vPlano" },
    { href: "lancamento.html", rotulo: "Lançar meta", pagina: "lancamento.html", hash: "" },
    { href: "admin.html", rotulo: "Administração", pagina: "admin.html", hash: "" }
  ];

  function paginaAtual() {
    var p = location.pathname.split("/").pop();
    return p || "index.html";
  }

  function marcarAtivo(nav) {
    var pagina = paginaAtual(), hash = location.hash;
    var escolhido = null;
    LINKS.forEach(function (l, i) {
      if (l.pagina !== pagina) return;
      // Na mesma página, o hash decide; sem hash, vale o primeiro link dela.
      if (l.hash && hash && hash.indexOf(l.hash) === 0) escolhido = i;
      else if (escolhido === null && (!hash || !l.hash)) escolhido = i;
    });
    Array.prototype.forEach.call(nav.querySelectorAll("a"), function (a, i) {
      a.classList.toggle("ativo", i === escolhido);
      if (i === escolhido) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function montar() {
    if (document.querySelector(".painel-lateral")) return;

    var lateral = document.createElement("aside");
    lateral.className = "painel-lateral";
    lateral.setAttribute("aria-label", "Menu do sistema");

    var marca = document.createElement("a");
    marca.className = "painel-marca";
    marca.href = "index.html#tproj";
    marca.innerHTML = "Projeto<br>Converge<small>Horizontina · CGGI</small>";
    lateral.appendChild(marca);

    var nav = document.createElement("nav");
    nav.className = "painel-nav";
    nav.setAttribute("aria-label", "Seções do sistema");
    LINKS.forEach(function (l) {
      var a = document.createElement("a");
      a.href = l.href;
      a.textContent = l.rotulo;
      nav.appendChild(a);
    });
    lateral.appendChild(nav);

    var rodape = document.createElement("div");
    rodape.className = "painel-rodape";
    rodape.innerHTML = "<b>Nenhuma secretaria trabalha sozinha.</b><br>" +
      "O objetivo comum é o desenvolvimento de Horizontina.";
    lateral.appendChild(rodape);

    var fundo = document.createElement("div");
    fundo.className = "painel-fundo";
    fundo.setAttribute("aria-hidden", "true");

    var botao = document.createElement("button");
    botao.type = "button";
    botao.className = "painel-botao";
    botao.setAttribute("aria-label", "Abrir menu do sistema");
    botao.setAttribute("aria-expanded", "false");
    botao.innerHTML = "<span aria-hidden=\"true\">☰</span> Menu";

    function fechar() {
      document.body.classList.remove("painel-aberto");
      botao.setAttribute("aria-expanded", "false");
      botao.setAttribute("aria-label", "Abrir menu do sistema");
    }
    function alternar() {
      var aberto = document.body.classList.toggle("painel-aberto");
      botao.setAttribute("aria-expanded", String(aberto));
      botao.setAttribute("aria-label",
        aberto ? "Fechar menu do sistema" : "Abrir menu do sistema");
    }

    botao.addEventListener("click", alternar);
    fundo.addEventListener("click", fechar);
    nav.addEventListener("click", fechar);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") fechar();
    });
    window.addEventListener("hashchange", function () { marcarAtivo(nav); });

    document.body.appendChild(fundo);
    document.body.appendChild(lateral);
    document.body.appendChild(botao);
    document.body.classList.add("com-painel");
    marcarAtivo(nav);
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", montar);
  else montar();
})();
