// Painel lateral das páginas restritas (Diego 18/12/2026).
// Só injeta o menu e o botão hambúrguer: não toca em nenhum ID, handler,
// navegação por ampliação, login/porta ou texto existente. A entrada
// pública não carrega este script.
(function () {
  var LINKS = [
    { href: "index.html#tproj", rotulo: "O projeto", icone: "⌂", pagina: "index.html", hash: "#tproj" },
    { href: "index.html#tmetas", rotulo: "Eixos, metas, ações e subações", icone: "◎", pagina: "index.html", hash: "#tmetas" },
    { href: "index.html#tgov", rotulo: "Governança", icone: "⬡", pagina: "index.html", hash: "#tgov" },
    { href: "index.html#tmet", rotulo: "Metodologia", icone: "☰", pagina: "index.html", hash: "#tmet" },
    { href: "index.html#tsec", rotulo: "Por secretaria", icone: "▦", pagina: "index.html", hash: "#tsec" },
    { href: "index.html#tig", rotulo: "IGMA × Secretarias", icone: "◈", pagina: "index.html", hash: "#tig" },
    { href: "index.html#tppa", rotulo: "PPA", icone: "$", pagina: "index.html", hash: "#tppa" },
    { href: "index.html#tcro", rotulo: "Implantação", icone: "➤", pagina: "index.html", hash: "#tcro" },
    { href: "atualizacao.html", rotulo: "Atualização", icone: "✎", pagina: "atualizacao.html", hash: "", soEditavel: true },
    { href: "indicadores.html", rotulo: "Indicadores IGMA", icone: "◉", pagina: "indicadores.html", hash: "" },
    { href: "acompanhamento.html?gestao=1#vRes", rotulo: "Gestão (restrito)", icone: "▤", pagina: "acompanhamento.html", hash: "#vRes" },
    { href: "acompanhamento.html?gestao=1#vPlano", rotulo: "Plano de Governo (interno)", icone: "▣", pagina: "acompanhamento.html", hash: "#vPlano" },
    { href: "lancamento.html", rotulo: "Lançar meta", icone: "+", pagina: "lancamento.html", hash: "", soAdmin: true },
    { href: "admin.html", rotulo: "Administração", icone: "⚙", pagina: "admin.html", hash: "", soAdmin: true }
  ];
  // Lançar/Administração só para admin (visualizador e secretaria não veem
  // porta que não podem usar). É só menu: quem protege é login + regras.
  var papelMarca = null;
  try { papelMarca = localStorage.getItem("converge-sessao"); } catch (e) {}
  if (papelMarca !== "admin") LINKS = LINKS.filter(function (l) { return !l.soAdmin; });
  // Atualização é módulo de edição: visualizador (só vê) não recebe a porta.
  if (papelMarca !== "admin" && papelMarca !== "secretaria")
    LINKS = LINKS.filter(function (l) { return !l.soEditavel; });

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
      if (l.hash && hash && (hash === l.hash || hash.indexOf(l.hash + "/") === 0)) escolhido = i;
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
    marca.innerHTML = "<span class=\"painel-marca-icone\" aria-hidden=\"true\">C</span><span class=\"painel-marca-texto\">Projeto<br>Converge<small>Horizontina · CGGI</small></span>";
    lateral.appendChild(marca);

    var nav = document.createElement("nav");
    nav.className = "painel-nav";
    nav.setAttribute("aria-label", "Seções do sistema");
    LINKS.forEach(function (l) {
      var a = document.createElement("a");
      a.href = l.href;
      a.title = l.rotulo;
      a.setAttribute("aria-label", l.rotulo);
      a.innerHTML = "<span class=\"painel-icone\" aria-hidden=\"true\">" + l.icone +
        "</span><span class=\"painel-rotulo\">" + l.rotulo + "</span>";
      a.addEventListener("click", function (ev) {
        if (l.pagina !== paginaAtual() || !l.hash) return; // outra página: navegação normal
        ev.preventDefault();
        fechar();
        if (l.pagina === "acompanhamento.html") {
          // As abas da gestão trocam por botão (mostrar), não por hashchange:
          // clicar no botão correspondente alterna Gestão × Plano sempre.
          var botaoAba = document.querySelector("button.tab[data-t=\"" + l.hash.slice(1) + "\"]");
          if (botaoAba) { botaoAba.click();
            // mostrar() usa replaceState (sem hashchange): avisa a página para
            // sair de um nível interno (#vRes/cadastro) ao clicar em Gestão.
            window.dispatchEvent(new HashChangeEvent("hashchange"));
            marcarAtivo(nav); return; }
        }
        if (location.hash === l.hash) window.scrollTo({ top: 0 });
        else location.hash = l.hash; // index: app.js ouve hashchange e troca a aba
        marcarAtivo(nav);
      });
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
