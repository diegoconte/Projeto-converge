// Sinalização de preenchimento em TODOS os módulos de edição
// (Diego 21/12/2026): campo obrigatório vazio em vermelho, opcional vazio
// em amarelo clarinho, preenchido volta ao normal — com legenda clara do
// que preencher. Vale para formulário estático e dinâmico (admin, gestão,
// lançamento, entrada, atualização): observa o DOM e repinta ao digitar.
// Busca/filtro não é edição e nunca é pintado.
(function () {
  var SELETOR_RAIZ = "form, .usuario-cartao, [data-edicao]";
  var SELETOR_CAMPO = "input, select, textarea";
  var TIPOS_FORA = ["hidden", "button", "submit", "reset", "image", "search", "file"];
  var LEGENDA = '<div class="legenda-campos" role="note">' +
    '<b>Como preencher:</b>' +
    '<span><span class="amostra" aria-hidden="true"></span><b>vermelho</b> = obrigatório, precisa preencher</span>' +
    '<span><span class="amostra amostra-opcional" aria-hidden="true"></span><b>amarelo clarinho</b> = opcional, preencha se tiver a informação</span>' +
    '<span>preenchido volta ao normal</span></div>';

  function raizDe(el) { return el.closest(SELETOR_RAIZ); }
  function camposDaRaiz(raiz) {
    return Array.prototype.filter.call(raiz.querySelectorAll(SELETOR_CAMPO), function (el) {
      return TIPOS_FORA.indexOf((el.type || "").toLowerCase()) < 0 && !el.disabled && !el.readOnly && !el.hidden;
    });
  }
  function valorDe(raiz, seletores) {
    for (var k = 0; k < seletores.length; k++) {
      var el = raiz.querySelector(seletores[k]);
      if (el) return String(el.value || "").trim();
    }
    return "";
  }
  // Obrigatório de verdade: atributo required, data-obrigatorio, "*" no
  // rótulo ou regra condicional conhecida do Converge (evidência para
  // Feito, ODS ao menos uma, KPI selecionado pede números, latitude e
  // longitude andam juntas, grupos quando visibilidade=grupos, secretaria
  // quando perfil=secretaria).
  function ehObrigatorio(el, raiz) {
    if (el.required || el.getAttribute("aria-required") === "true" || el.hasAttribute("data-obrigatorio")) return true;
    var rotulo = el.closest("label");
    if (rotulo && /\*\s*$|\*\s/.test((rotulo.childNodes[0] || {}).textContent || "")) return true;
    var chave = el.id || "";
    var dados = Object.keys(el.dataset || {}).join(" ");
    if (/evidencia/i.test(chave + " " + dados)) {
      var status = valorDe(raiz, ["#eSt", "[data-m-status]", "#meta-status", "[data-andamento-status]"]);
      if (status === "concluido") return true;
    }
    if (/kpi/i.test(chave + " " + dados) && !/nome/i.test(chave + " " + dados)) {
      if (valorDe(raiz, ["[data-kpi='nome']", "[data-m-kpi-nome]", "#meta-kpi-nome"])) return true;
    }
    if (/lat/i.test(chave + " " + dados) && valorDe(raiz, ["#eLng", "[data-m-lng]"])) return true;
    if (/lng/i.test(chave + " " + dados) && valorDe(raiz, ["#eLat", "[data-m-lat]"])) return true;
    if (/grupo/i.test(chave) && valorDe(raiz, ["#eVis", "#meta-visibilidade"]) === "grupos") return true;
    if (/sec/i.test(chave + " " + dados) &&
        valorDe(raiz, ["[data-u-perfil]", "#nuPerfil", "[data-sol-perfil]"]) === "secretaria") return true;
    return false;
  }
  function estaVazio(el) {
    if ((el.type || "").toLowerCase() === "checkbox" || (el.type || "").toLowerCase() === "radio")
      return !el.checked;
    return String(el.value == null ? "" : el.value).trim() === "";
  }
  function selo(el, obrigatorio, vazio) {
    var rotulo = el.closest("label");
    if (!rotulo) return;
    rotulo.classList.toggle("campo-rotulo-obrigatorio", obrigatorio && vazio);
    var existente = rotulo.querySelector(":scope > .campo-tipo");
    if (!vazio) { if (existente) existente.remove(); return; }
    var texto = obrigatorio ? "obrigatório" : "opcional";
    if (!existente) {
      existente = document.createElement("span");
      existente.className = "campo-tipo";
      // Selo depois do texto do rótulo, antes do campo quando possível.
      rotulo.insertBefore(existente, el);
    }
    existente.textContent = texto;
    existente.className = "campo-tipo campo-tipo-" + texto;
  }
  function pintarGrupoOds(raiz) {
    // ODS: ao menos uma selecionada em meta/ação/subação (obrigatório).
    var caixas = raiz.querySelectorAll("[data-ods], [data-m-ods], [data-meta-ods]");
    if (!caixas.length) return;
    var alguma = Array.prototype.some.call(caixas, function (c) { return c.checked; });
    var caixa = caixas[0].closest(".ods-checks") || caixas[0].parentElement;
    if (caixa) caixa.classList.toggle("campo-grupo-obrigatorio-vazio", !alguma);
  }
  function pintarRaiz(raiz) {
    if (!raiz || raiz.dataset.semSinalizacao !== undefined && raiz.hasAttribute("data-sem-sinalizacao")) return;
    var campos = camposDaRaiz(raiz);
    if (!campos.length) return;
    // Legenda uma vez por módulo (diálogo/seção), não em cada formulário
    // repetido da árvore ou de cada cartão de usuário.
    var escopo = raiz.closest("dialog") || document;
    if (!escopo.querySelector(".legenda-campos"))
      raiz.insertAdjacentHTML("afterbegin", LEGENDA);
    campos.forEach(function (el) {
      // Checkbox solto opcional (grupo, responsável, ODS) não pinta: quem
      // manda é o grupo; termo obrigatório pinta.
      var tipo = (el.type || "").toLowerCase();
      var obrigatorio = ehObrigatorio(el, raiz);
      if ((tipo === "checkbox" || tipo === "radio") && !obrigatorio) {
        el.classList.remove("campo-obrigatorio-vazio", "campo-opcional-vazio");
        return;
      }
      var vazio = estaVazio(el);
      el.classList.toggle("campo-obrigatorio-vazio", vazio && obrigatorio);
      el.classList.toggle("campo-opcional-vazio", vazio && !obrigatorio);
      el.setAttribute("aria-required", obrigatorio ? "true" : "false");
      selo(el, obrigatorio, vazio);
    });
    pintarGrupoOds(raiz);
  }
  function pintarTudo() {
    document.querySelectorAll(SELETOR_RAIZ).forEach(pintarRaiz);
  }
  var agendado = false;
  function agendar() {
    if (agendado) return; agendado = true;
    requestAnimationFrame(function () { agendado = false; pintarTudo(); });
  }
  document.addEventListener("input", function (e) {
    var raiz = e.target && raizDe(e.target); if (raiz) pintarRaiz(raiz);
  }, true);
  document.addEventListener("change", function (e) {
    var raiz = e.target && raizDe(e.target); if (raiz) pintarRaiz(raiz);
  }, true);
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(function (mudancas) {
      // Ignora a própria pintura (classes/selo/legenda) para não girar.
      var relevante = mudancas.some(function (m) {
        return Array.prototype.some.call(m.addedNodes, function (n) {
          return n.nodeType === 1 && !n.classList.contains("legenda-campos") &&
            !n.classList.contains("campo-tipo");
        });
      });
      if (relevante) agendar();
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pintarTudo);
  else pintarTudo();
  window.ConvergeCampos = { pintarTudo: pintarTudo, pintarRaiz: pintarRaiz };
})();
