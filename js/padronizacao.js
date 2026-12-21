// Padronização Converge (Diego 21/12/2026): toda meta/ação/subação tem
// código padrão eixo.meta.ação.subação, nome pelo objetivo e ODS selecionada.
//   M2.4       = Meta 4 do Eixo 2
//   M2.4.A1    = Ação 1 da meta M2.4
//   M2.4.A1.S1 = Subação 1 da ação M2.4.A1
// O código é de exibição/organização; o id do documento no Firebase não muda.
// Agrupamento de ações sem meta-mãe vira meta nomeada pelo objetivo (nunca
// "Área PG-4" cru na tela), com código Mx.y seguinte do eixo e ODS da área.
(function () {
  var AREAS = {
    1: { nome: "Gestão Pública", objetivo: "Melhorar a gestão pública e o atendimento ao cidadão", ods: [16, 17] },
    2: { nome: "Desenvolvimento Rural", objetivo: "Fortalecer a produção rural e a renda das famílias do interior", ods: [2, 8, 15] },
    3: { nome: "Desenvolvimento Econômico", objetivo: "Gerar emprego, renda e novas empresas em Horizontina", ods: [8, 9] },
    4: { nome: "Educação", objetivo: "Garantir aprendizagem e permanência de todos os alunos na escola", ods: [4] },
    5: { nome: "Cultura", objetivo: "Valorizar a cultura e ampliar o acesso da população às artes", ods: [4, 11] },
    6: { nome: "Saúde", objetivo: "Cuidar da saúde da população com atendimento perto de casa", ods: [3] },
    7: { nome: "Meio Ambiente", objetivo: "Proteger o meio ambiente e a qualidade de vida na cidade e no interior", ods: [6, 13, 15] },
    8: { nome: "Obras e Infraestrutura", objetivo: "Melhorar ruas, estradas e espaços públicos para a população", ods: [9, 11] },
    9: { nome: "Desenvolvimento Social", objetivo: "Proteger as famílias vulneráveis e ampliar a inclusão social", ods: [1, 10] },
    10: { nome: "Esporte e Lazer", objetivo: "Promover esporte, lazer e vida ativa para a população", ods: [3, 11] },
    11: { nome: "Segurança", objetivo: "Proteger a população e prevenir desastres e violência", ods: [11, 16] },
    12: { nome: "Políticas Públicas para Mulheres", objetivo: "Garantir autonomia, direitos e proteção às mulheres", ods: [5, 10] }
  };
  var ODS_EIXO = { E1: [16, 17], E2: [4], E3: [3], E4: [11, 6], E5: [8, 9, 10] };
  var OBJETIVO_EIXO = {
    E1: "Melhorar a gestão pública, a transparência e o atendimento ao cidadão",
    E2: "Garantir condições para os alunos frequentarem a escola e aprenderem",
    E3: "Cuidar da saúde e do bem-estar da população",
    E4: "Tornar a cidade mais sustentável, conectada e segura para a população",
    E5: "Gerar desenvolvimento econômico com inovação e inclusão social"
  };
  var ODS_NOME = { 1: "Erradicação da pobreza", 2: "Fome zero e agricultura sustentável", 3: "Saúde e bem-estar", 4: "Educação de qualidade", 5: "Igualdade de gênero", 6: "Água potável e saneamento", 7: "Energia limpa e acessível", 8: "Trabalho decente e crescimento econômico", 9: "Indústria, inovação e infraestrutura", 10: "Redução das desigualdades", 11: "Cidades e comunidades sustentáveis", 12: "Consumo e produção responsáveis", 13: "Ação contra a mudança global do clima", 14: "Vida na água", 15: "Vida terrestre", 16: "Paz, justiça e instituições eficazes", 17: "Parcerias e meios de implementação" };

  var eixoNum = function (e) { var m = String(e || "").match(/^E(\d+)$/); return m ? +m[1] : null; };
  // Área do Plano a partir de "4.7", "PG-4.7", "PG-4" ou compromisso numérico.
  function areaDe(i) {
    var fontes = [i && i.compromisso, i && i.vinculo_base, i && i.id];
    for (var k = 0; k < fontes.length; k++) {
      var m = String(fontes[k] || "").match(/^(?:PG-)?(\d{1,2})(?:\.\d+)?$/);
      if (m && AREAS[+m[1]]) return +m[1];
    }
    return null;
  }
  function odsValidas(v) {
    return [...new Set((Array.isArray(v) ? v : []).map(Number).filter(function (n) { return n >= 1 && n <= 17; }))]
      .sort(function (a, b) { return a - b; });
  }
  function odsPadrao(i) {
    var a = areaDe(i || {});
    if (a) return AREAS[a].ods.slice();
    return (ODS_EIXO[(i || {}).eixo] || [17]).slice();
  }
  // ODS efetiva: a selecionada no item; faltando, herda da mãe/avó; faltando,
  // a padrão da área do Plano ou do eixo. Nunca fica sem ODS na tela.
  function odsEfetivas(i, itens) {
    if (!i) return [];
    var proprias = odsValidas(i.ods);
    if (proprias.length) return proprias;
    var porId = {};
    (itens || []).forEach(function (x) { porId[x.id] = x; });
    var atual = porId[i.acao_pai] || porId[i.meta_pai], guarda = 0;
    while (atual && guarda++ < 5) {
      var herdadas = odsValidas(atual.ods);
      if (herdadas.length) return herdadas;
      atual = porId[atual.acao_pai] || porId[atual.meta_pai];
    }
    return odsPadrao(i);
  }
  var GENERICO = /^(área|area)\b|^outras ações$|^eixo \d+ \(nova|^compromissos agrupados/i;
  function tituloClaro(i) {
    var t = String((i && i.titulo) || "").trim();
    if (t && !GENERICO.test(t)) return t;
    var a = areaDe(i || {});
    if (a) return AREAS[a].objetivo;
    return OBJETIVO_EIXO[(i || {}).eixo] || "Entregar o resultado combinado para a população";
  }
  // Meta-grupo das ações sem meta-mãe: chave eixo+área (ou eixo+outros),
  // nome pelo objetivo, ODS da área/eixo. É o que substitui "Área PG-4".
  function grupoDe(i) {
    var eixo = (i && i.eixo) || "SEM", a = areaDe(i || {});
    return {
      id: "GRUPO-" + eixo + "-" + (a || "OUTROS"), tipo: "grupo", eixo: eixo, area: a,
      titulo: a ? AREAS[a].objetivo : (OBJETIVO_EIXO[eixo] || "Entregar o resultado combinado para a população"),
      ods: a ? AREAS[a].ods.slice() : odsPadrao(i)
    };
  }
  function codigoExistente(i) {
    var m = String((i && i.id) || "").match(/^(?:PR-)?M(\d+)\.(\d+)$/);
    return m ? "M" + m[1] + "." + m[2] : null;
  }
  // Mapa id -> código padrão de todos os itens (+ grupos virtuais).
  // Meta com código M já gravado mantém; as demais recebem o próximo número
  // livre do eixo, em ordem estável de id — mesmo código em todas as telas.
  function mapaCodigos(itens, grupos) {
    itens = itens || []; grupos = grupos || [];
    var porId = {}, cod = {}, maxMeta = {};
    itens.forEach(function (i) { porId[i.id] = i; });
    var metas = itens.filter(function (i) { return i.nivel === "meta"; })
      .concat(grupos.map(function (g) { return { id: g.id, eixo: g.eixo, nivel: "meta", grupo: true }; }));
    metas.forEach(function (m) {
      var c = codigoExistente(m);
      if (c) { cod[m.id] = c; var p = c.match(/^M(\d+)\.(\d+)$/);
        maxMeta[p[1]] = Math.max(maxMeta[p[1]] || 0, +p[2]); }
    });
    metas.filter(function (m) { return !cod[m.id]; })
      .sort(function (a, b) { return String(a.eixo).localeCompare(String(b.eixo)) || String(a.id).localeCompare(String(b.id), "pt-BR", { numeric: true }); })
      .forEach(function (m) {
        var n = eixoNum(m.eixo) || 0;
        maxMeta[n] = (maxMeta[n] || 0) + 1;
        cod[m.id] = "M" + n + "." + maxMeta[n];
      });
    var irmas = function (lista) {
      return lista.slice().sort(function (a, b) { return String(a.id).localeCompare(String(b.id), "pt-BR", { numeric: true }); });
    };
    // Ações: derivadas da meta-mãe; soltas, derivadas da meta-grupo do eixo/área.
    var acoesPorMae = {};
    itens.filter(function (i) { return i.nivel !== "meta" && i.nivel !== "subacao"; }).forEach(function (a) {
      var mae = (a.meta_pai && porId[a.meta_pai] && porId[a.meta_pai].nivel === "meta") ? a.meta_pai : grupoDe(a).id;
      (acoesPorMae[mae] = acoesPorMae[mae] || []).push(a);
    });
    Object.keys(acoesPorMae).forEach(function (mae) {
      // Grupo virtual pode não ter entrado em `grupos`: numera na hora, após as metas reais.
      if (!cod[mae]) {
        var g = grupoDe(acoesPorMae[mae][0]), n = eixoNum(g.eixo) || 0;
        maxMeta[n] = (maxMeta[n] || 0) + 1; cod[mae] = "M" + n + "." + maxMeta[n];
      }
      irmas(acoesPorMae[mae]).forEach(function (a, idx) { cod[a.id] = cod[mae] + ".A" + (idx + 1); });
    });
    var subsPorMae = {};
    itens.filter(function (i) { return i.nivel === "subacao"; }).forEach(function (s) {
      var mae = (s.acao_pai && porId[s.acao_pai]) ? s.acao_pai
        : (s.meta_pai && porId[s.meta_pai]) ? s.meta_pai : grupoDe(s).id;
      (subsPorMae[mae] = subsPorMae[mae] || []).push(s);
    });
    Object.keys(subsPorMae).forEach(function (mae) {
      if (!cod[mae]) cod[mae] = "M" + (eixoNum((porId[mae] || {}).eixo) || 0) + ".1";
      irmas(subsPorMae[mae]).forEach(function (s, idx) { cod[s.id] = cod[mae] + ".S" + (idx + 1); });
    });
    return cod;
  }
  // Padrão obrigatório de meta nova: código Mx.y livre, nome pelo objetivo,
  // ODS selecionada (ao menos a padrão do eixo), eixo e secretaria definidos.
  function validarMetaNova(dados, itens) {
    var erros = [];
    if (!dados || !eixoNum(dados.eixo)) erros.push("escolha o eixo (E1 a E5)");
    if (!String((dados || {}).titulo || "").trim() || GENERICO.test(dados.titulo))
      erros.push("nomeie a meta pelo objetivo claro para a população");
    if (!String((dados || {}).secretaria || "").trim()) erros.push("escolha a secretaria responsável");
    if (!odsValidas((dados || {}).ods).length) erros.push("selecione ao menos uma ODS");
    return erros;
  }
  function proximoCodigoMeta(eixo, itens) {
    var cod = mapaCodigos(itens || [], []), n = eixoNum(eixo) || 0, max = 0;
    Object.values(cod).forEach(function (c) {
      var m = String(c).match(/^M(\d+)\.(\d+)$/);
      if (m && +m[1] === n) max = Math.max(max, +m[2]);
    });
    return "M" + n + "." + (max + 1);
  }

  var LEGENDA = '<footer class="legenda-padrao" aria-label="Como ler a numeração do Converge">' +
    '<b>Como ler o código:</b> <span class="legenda-cod">M2.4.A1.S1</span> = ' +
    '<b>M</b>eta <b>4</b> do <b>Eixo 2</b> · <b>A1</b> = Ação 1 dessa meta · <b>S1</b> = Subação 1 dessa ação. ' +
    'A relação é <b>eixo → meta → ação → subação</b>: a subação feita alimenta a ação, as ações alimentam a meta e as metas alimentam o eixo — o percentual sobe de baixo para cima e a folha é feita ou não feita. ' +
    '<b>ODS</b> é o Objetivo de Desenvolvimento Sustentável da ONU ligado à entrega (selo na meta, na ação e na subação). ' +
    '<b>KPI</b> é o indicador que mede o resultado, sempre selecionado entre os cadastrados em Cadastros. ' +
    '<b>Referência da entrega</b> é a prova do que foi feito: o que foi comprado/entregue, quando, valor investido, empenho e link da notícia.' +
    '</footer>';
  function inserirLegenda() {
    if (document.querySelector(".legenda-padrao")) return;
    document.body.insertAdjacentHTML("beforeend", LEGENDA);
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inserirLegenda);
    else inserirLegenda();
  }

  window.ConvergePadrao = {
    AREAS: AREAS, ODS_NOME: ODS_NOME, ODS_EIXO: ODS_EIXO, OBJETIVO_EIXO: OBJETIVO_EIXO,
    areaDe: areaDe, odsValidas: odsValidas, odsPadrao: odsPadrao, odsEfetivas: odsEfetivas,
    tituloClaro: tituloClaro, grupoDe: grupoDe, mapaCodigos: mapaCodigos,
    validarMetaNova: validarMetaNova, proximoCodigoMeta: proximoCodigoMeta, legendaHTML: LEGENDA
  };
})();
