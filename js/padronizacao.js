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

  // Secretarias oficiais (Diego 21/12/2026): número, sigla e nome que a
  // tela mostra. Código gravado antigo continua lendo pelo mapa abaixo:
  // item/perfil com SED, SSA, slug ou nome antigo cai no código novo sem
  // quebrar o que já está no Firebase nem o usuário de teste.
  var SECRETARIAS = {
    GAB: "Gabinete", SEPLAG: "Planejamento e Gestão de Projetos",
    SMA: "Administração", SMF: "Fazenda",
    SMILT: "Infraestrutura, Logística e Trânsito", SMS: "Saúde",
    SME: "Educação", SMDSH: "Desenvolvimento Social e Habitação",
    SMDE: "Desenvolvimento Econômico", SMDR: "Desenvolvimento Rural",
    SMECJL: "Esporte, Cultura, Juventude e Lazer", SGG: "Geral de Governo",
    "GAB:CGGI": "Comitê Gestor de Governança e Inovação",
    "GAB:CI": "Controle Interno", "GAB:EGP": "Escola de Gestão Pública",
    "GAB:DC": "Departamento de Defesa Civil", "GAB:MUL": "Departamento da Mulher"
  };
  var NUMERO_SECRETARIA = { GAB: "02", SEPLAG: "03", SMA: "04", SMF: "05",
    SMILT: "06", SMS: "07", SME: "08", SMDSH: "09", SMDE: "10",
    SMDR: "11", SMECJL: "12", SGG: "16" };
  var MAPA_SECRETARIA_ANTIGA = { SPL: "SEPLAG", SAD: "SMA", SFZ: "SMF",
    SILT: "SMILT", SSA: "SMS", SED: "SME", SDSH: "SMDSH", SDE: "SMDE",
    SDR: "SMDR", SECJL: "SMECJL", GAB: "GAB", SGG: "SGG" };
  var normSec = function (v) {
    return String(v || "").trim().toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9:]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };
  var ALIAS_SEC = {};
  Object.keys(SECRETARIAS).forEach(function (cod) {
    ALIAS_SEC[normSec(cod)] = cod;
    ALIAS_SEC[normSec(SECRETARIAS[cod])] = cod;
    ALIAS_SEC[normSec("Secretaria de " + SECRETARIAS[cod])] = cod;
    ALIAS_SEC[normSec("Secretaria Municipal de " + SECRETARIAS[cod])] = cod;
    if (NUMERO_SECRETARIA[cod]) ALIAS_SEC[NUMERO_SECRETARIA[cod]] = cod;
  });
  // Código antigo, slug e nome antigo -> código oficial novo.
  Object.assign(ALIAS_SEC, {
    "spl": "SEPLAG", "planejamento": "SEPLAG",
    "secretaria-de-planejamento": "SEPLAG",
    "secretaria-municipal-de-planejamento": "SEPLAG",
    "secretaria-de-planejamento-e-gestao-de-projetos": "SEPLAG",
    "sad": "SMA", "administracao": "SMA", "secretaria-de-administracao": "SMA",
    "sfz": "SMF", "fazenda": "SMF", "secretaria-de-fazenda": "SMF",
    "silt": "SMILT", "infraestrutura-logistica-e-transito": "SMILT",
    "secretaria-de-infraestrutura-logistica-e-transito": "SMILT",
    "ssa": "SMS", "saude": "SMS", "secretaria-de-saude": "SMS",
    "sed": "SME", "educacao": "SME", "secretaria-de-educacao": "SME",
    "sdsh": "SMDSH", "desenvolvimento-social-e-habitacao": "SMDSH",
    "secretaria-de-desenvolvimento-social-e-habitacao": "SMDSH",
    "sde": "SMDE", "desenvolvimento-economico": "SMDE",
    "secretaria-de-desenvolvimento-economico": "SMDE",
    "sdr": "SMDR", "desenvolvimento-rural": "SMDR",
    "secretaria-de-desenvolvimento-rural": "SMDR",
    "secjl": "SMECJL", "esporte-cultura-juventude-e-lazer": "SMECJL",
    "secretaria-de-esporte-cultura-juventude-e-lazer": "SMECJL",
    "gabinete": "GAB", "gabinete-do-prefeito": "GAB",
    "geral-de-governo": "SGG", "secretaria-geral": "SGG",
    "secretaria-geral-de-governo": "SGG", "cggi": "GAB:CGGI",
    "controle-interno": "GAB:CI", "escola-de-gestao-publica": "GAB:EGP",
    "defesa-civil": "GAB:DC", "departamento-da-mulher": "GAB:MUL",
    "mulher": "GAB:MUL", "gabinete-cggi": "GAB:CGGI",
    "gabinete-controle-interno": "GAB:CI",
    "gabinete-escola-de-gestao-publica": "GAB:EGP",
    "gabinete-depto-de-defesa-civil": "GAB:DC",
    "gabinete-departamento-de-defesa-civil": "GAB:DC",
    "gabinete-depto-da-mulher": "GAB:MUL",
    "gabinete-departamento-da-mulher": "GAB:MUL"
  });
  function codigoSecretaria(v) {
    if (!v) return "";
    var bruto = String(v).trim();
    if (SECRETARIAS[bruto]) return bruto;
    if (MAPA_SECRETARIA_ANTIGA[bruto]) return MAPA_SECRETARIA_ANTIGA[bruto];
    return ALIAS_SEC[normSec(bruto)] || bruto.toUpperCase();
  }
  function nomeSecretaria(v) {
    var cod = codigoSecretaria(v);
    return SECRETARIAS[cod] || String(v || "Sem secretaria");
  }
  function rotuloSecretaria(v) {
    var cod = codigoSecretaria(v);
    if (!SECRETARIAS[cod]) return String(v || "Sem secretaria");
    return (NUMERO_SECRETARIA[cod] ? NUMERO_SECRETARIA[cod] + " · " : "")
      + cod + " · " + SECRETARIAS[cod];
  }
  // Lista oficial na ordem dos números (02, 03, ..., 12, 16) + subunidades.
  function listaSecretarias(incluirSubunidades) {
    var codigos = Object.keys(NUMERO_SECRETARIA)
      .sort(function (a, b) { return NUMERO_SECRETARIA[a].localeCompare(NUMERO_SECRETARIA[b]); });
    if (incluirSubunidades) codigos = codigos.concat(
      Object.keys(SECRETARIAS).filter(function (c) { return c.indexOf(":") >= 0; }));
    return codigos.map(function (cod) {
      return { codigo: cod, numero: NUMERO_SECRETARIA[cod] || null,
        nome: SECRETARIAS[cod], rotulo: rotuloSecretaria(cod) };
    });
  }
  // Todos os valores que já podem estar gravados para a mesma secretaria
  // (novo, antigo, slug e nomes) — para consultar itens sem perder os
  // gravados antes da troca de siglas.
  function valoresSecretaria(v) {
    var cod = codigoSecretaria(v), valores = [v, cod, SECRETARIAS[cod],
      "Secretaria de " + SECRETARIAS[cod], rotuloSecretaria(cod)];
    Object.keys(MAPA_SECRETARIA_ANTIGA).forEach(function (antigo) {
      if (MAPA_SECRETARIA_ANTIGA[antigo] === cod) valores.push(antigo);
    });
    Object.keys(ALIAS_SEC).forEach(function (alias) {
      if (ALIAS_SEC[alias] === cod) valores.push(alias);
    });
    // Compromissos/indicadores gravam a subunidade como "Gabinete · Controle
    // Interno" (e "Depto." abreviado); a unidade-mãe GAB enxerga todas.
    if (cod.indexOf("GAB:") === 0) valores.push("Gabinete · " + SECRETARIAS[cod]);
    if (cod === "GAB:MUL") valores.push("Gabinete · Depto. da Mulher");
    if (cod === "GAB:DC") valores.push("Gabinete · Depto. de Defesa Civil");
    if (cod === "GAB") Object.keys(SECRETARIAS).filter(function (c) { return c.indexOf("GAB:") === 0; })
      .forEach(function (c) { valores.push("Gabinete · " + SECRETARIAS[c], c); });
    if (cod === "SGG") valores.push("Secretaria-Geral");
    return [...new Set(valores.filter(Boolean).map(String))];
  }
  // Secretaria efetiva do item: campo próprio (secretaria/secretaria_codigo/
  // setor, em código novo/antigo, slug ou nome) ou herdada da mãe.
  function secretariaDoItem(i, itens) {
    var porId = {};
    (itens || []).forEach(function (x) { porId[x.id] = x; });
    var atual = i, guarda = 0;
    while (atual && guarda++ < 6) {
      var v = atual.secretaria || atual.secretaria_codigo || atual.setor;
      if (v) return codigoSecretaria(v);
      atual = porId[atual.acao_pai] || porId[atual.meta_pai];
    }
    return "";
  }
  // Secretaria edita o seu: código exato (GAB:CI) ou unidade-mãe (GAB edita
  // GAB:CI) — sempre comparando códigos oficiais dos dois lados, então
  // perfil antigo (SED/slug) casa com item antigo (SED) e novo (SME).
  function ehDaSecretaria(perfilSec, item, itens) {
    var minha = codigoSecretaria(perfilSec), dele = secretariaDoItem(item, itens);
    return !!minha && !!dele && (dele === minha || dele.split(":")[0] === minha);
  }


  // Restrição entre secretarias (Diego 23/12/2026): problema entre
  // secretários — por enquanto cada secretaria vê e edita SÓ o seu, em
  // todas as telas. Interruptor no Admin grava config/acesso
  // { secretaria_so_o_seu: true|false }; sem o documento/campo, vale
  // LIGADO (padrão novo). Admin vê tudo; visualizador (prefeito) vê tudo
  // sem editar. Grupo e corresponsável NÃO abrem item de outra secretaria
  // enquanto ligado — só a secretaria principal do item conta. Item
  // "privado" continua só admin/visualizador, mesmo sendo da secretaria.
  function soOSeuDeConfig(dados) {
    return !(dados && dados.secretaria_so_o_seu === false);
  }
  function restrita(papel, soOSeu) { return papel === "secretaria" && soOSeu !== false; }
  // Registro (compromisso/indicador/item) é da minha secretaria? Compara
  // todos os campos de secretaria gravados, em código oficial dos dois
  // lados; qualquer campo casando basta (ex.: secretaria_id da unidade-mãe
  // + secretaria com o nome da subunidade).
  function ehDaSecretariaRegistro(perfilSec, reg) {
    var minha = codigoSecretaria(perfilSec);
    if (!minha || !reg) return false;
    return ["secretaria", "secretaria_codigo", "setor", "secretaria_id"].some(function (campo) {
      var dele = codigoSecretaria(reg[campo]);
      return !!dele && (dele === minha || dele.split(":")[0] === minha);
    });
  }
  // Quem pode VER o item. ctx: { papel, secretaria, grupos, soOSeu }.
  function podeVerItem(i, itens, ctx) {
    ctx = ctx || {};
    if (ctx.papel === "admin" || ctx.papel === "visualizador") return true;
    if (ctx.papel !== "secretaria") return false;
    var vis = (i && i.visibilidade) || "publico";
    if (restrita(ctx.papel, ctx.soOSeu))
      return vis !== "privado" && ehDaSecretaria(ctx.secretaria, i, itens);
    return vis === "publico"
      || (vis === "grupos" && (i.grupos || []).some(function (g) {
           return (ctx.grupos || []).indexOf(g) >= 0; }));
  }
  function filtrarVisiveis(itens, ctx) {
    itens = itens || [];
    return itens.filter(function (i) { return podeVerItem(i, itens, ctx); });
  }
  // Lê config/acesso; ausência ou falha de leitura = restrição LIGADA
  // (falha fechado: melhor esconder demais que vazar outra secretaria).
  function lerConfigAcesso(fs, db) {
    return fs.getDoc(fs.doc(db, "config", "acesso"))
      .then(function (d) { return soOSeuDeConfig(d.exists() ? d.data() : null); })
      .catch(function () { return true; });
  }
  // Consulta só documentos da própria secretaria. Necessário porque, com
  // a restrição ligada nas regras, ler a coleção inteira (ou "publico") é
  // NEGADO — há documento de outra secretaria no resultado potencial.
  // Tenta `in` por campo e cai para igualdade valor a valor se negado.
  function lerDaSecretaria(fs, db, colecao, perfilSec, campos) {
    campos = campos || ["secretaria", "secretaria_codigo", "setor"];
    var valores = valoresSecretaria(perfilSec), vistos = new Map();
    var juntar = function (snap) { snap.docs.forEach(function (d) { vistos.set(d.id, d); }); };
    var porCampo = campos.map(function (campo) {
      var lotes = [];
      for (var k = 0; k < valores.length; k += 30) lotes.push(valores.slice(k, k + 30));
      return Promise.all(lotes.map(function (lote) {
        return fs.getDocs(fs.query(fs.collection(db, colecao), fs.where(campo, "in", lote)))
          .then(juntar)
          .catch(function () {
            return Promise.all(lote.map(function (v) {
              return fs.getDocs(fs.query(fs.collection(db, colecao), fs.where(campo, "==", v)))
                .then(juntar).catch(function () {});
            }));
          });
      }));
    });
    return Promise.all(porCampo).then(function () {
      return [...vistos.values()].map(function (d) { return Object.assign({ id: d.id }, d.data()); });
    });
  }
  // Itens da própria secretaria + filhas sem secretaria própria cuja mãe
  // (meta/ação) é da secretaria — herança que a consulta por campo perde.
  function lerItensDaSecretaria(fs, db, perfilSec) {
    return lerDaSecretaria(fs, db, "itens", perfilSec).then(function (meus) {
      var ids = meus.map(function (i) { return i.id; }), vistos = new Map();
      meus.forEach(function (i) { vistos.set(i.id, i); });
      var lotes = [];
      for (var k = 0; k < ids.length; k += 30) lotes.push(ids.slice(k, k + 30));
      return Promise.all(lotes.flatMap(function (lote) {
        return ["meta_pai", "acao_pai"].map(function (campo) {
          return fs.getDocs(fs.query(fs.collection(db, "itens"), fs.where(campo, "in", lote)))
            .then(function (snap) { snap.docs.forEach(function (d) {
              if (!vistos.has(d.id)) vistos.set(d.id, Object.assign({ id: d.id }, d.data())); }); })
            .catch(function () {});
        });
      })).then(function () {
        // Filha de outra secretaria sob mãe minha veio na consulta da mãe:
        // fora. Só fica quem é da secretaria (própria ou herdada sem campo).
        var todos = [...vistos.values()];
        return todos.filter(function (i) { return ehDaSecretaria(perfilSec, i, todos); });
      });
    });
  }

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


  // Árvore de processo (Diego 21/12/2026): a hierarquia é
  // eixo → meta → ação → subação. Indicador/KPI é atributo da meta (régua
  // de medição), nunca nível da árvore. Órfão nunca aparece solto: entra sob
  // meta/ação de enquadramento nomeada pelo objetivo.
  function codIndicador(c) { return String(c || "").trim().split(/\s+/)[0] || ""; }
  // Indicador/KPI associado à meta (ou herdado das ações), só como atributo.
  // Sem indicador cadastrado, devolve null — não inventa nível nem código.
  function indicadorDe(i, itens, catalogo) {
    var porId = {}; (itens || []).forEach(function (x) { porId[x.id] = x; });
    var atual = i, guarda = 0;
    while (atual && guarda++ < 6) {
      var cod = (atual.indicadores || []).map(codIndicador).filter(Boolean)[0];
      if (cod && !/^ENQ-/.test(cod)) {
        var cat = (catalogo || []).find(function (x) { return x.codigo === cod || x.id === cod; });
        return { id: "IND-" + cod, codigo: cod, nome: cat ? cat.nome : cod,
          eixo: (i && i.eixo) || null };
      }
      atual = porId[atual.acao_pai] || porId[atual.meta_pai];
    }
    if (i && i.nivel === "meta") {
      var filha = (itens || []).find(function (x) { return x.meta_pai === i.id
        && (x.indicadores || []).map(codIndicador).some(function (c) { return c && !/^ENQ-/.test(c); }); });
      if (filha) return indicadorDe(filha, itens, catalogo);
    }
    return null;
  }
  function orfaosDe(itens) {
    var porId = {}; (itens || []).forEach(function (x) { porId[x.id] = x; });
    return {
      acaoSemMeta: (itens || []).filter(function (i) { return i.nivel !== "meta" && i.nivel !== "subacao"
        && !(i.meta_pai && porId[i.meta_pai] && porId[i.meta_pai].nivel === "meta"); }).length,
      subSemAcao: (itens || []).filter(function (i) { return i.nivel === "subacao"
        && !(i.acao_pai && porId[i.acao_pai] && porId[i.acao_pai].nivel !== "meta"); }).length
    };
  }
  // Monta eixo → meta → ação → subação. `filtro` recorta itens reais;
  // nós de enquadramento só existem se tiverem filho visível. O indicador
  // acompanha a meta como atributo (`meta.indicador`), sem virar nível.
  function montarArvore(itens, catalogo, filtro) {
    itens = itens || []; filtro = filtro || function () { return true; };
    var porId = {}; itens.forEach(function (x) { porId[x.id] = x; });
    var metaReal = function (id) { return id && porId[id] && porId[id].nivel === "meta" ? porId[id] : null; };
    var acaoReal = function (id) { return id && porId[id] && porId[id].nivel !== "meta" && porId[id].nivel !== "subacao" ? porId[id] : null; };
    var nosMeta = {}; // chave meta/grupo -> nó
    function noMeta(chave, item, grupo, eixo) {
      if (!nosMeta[chave]) nosMeta[chave] = { id: chave, nivel: "meta", item: item || null,
        grupo: grupo || null, eixo: eixo || (item && item.eixo) || "SEM",
        titulo: item ? tituloClaro(item) : grupo.titulo, ods: item ? odsEfetivas(item, itens) : grupo.ods,
        indicador: null, acoes: [], _acoes: {} };
      return nosMeta[chave];
    }
    function noAcao(meta, chave, item, virtual) {
      if (!meta._acoes[chave]) { var n = { id: chave, nivel: "acao", item: item || null,
        virtual: virtual || null, titulo: item ? tituloClaro(item) : virtual.titulo, subacoes: [] };
        meta._acoes[chave] = n; meta.acoes.push(n); }
      return meta._acoes[chave];
    }
    // Metas reais primeiro (mesmo sem ação visível, se passam no filtro).
    itens.filter(function (i) { return i.nivel === "meta" && filtro(i); })
      .forEach(function (m) { noMeta(m.id, m, null, m.eixo); });
    itens.filter(function (i) { return i.nivel !== "meta" && i.nivel !== "subacao" && filtro(i); })
      .forEach(function (a) {
        var mae = metaReal(a.meta_pai);
        var meta = mae ? noMeta(mae.id, mae, null, mae.eixo)
          : noMeta(grupoDe(a).id, null, grupoDe(a), a.eixo);
        noAcao(meta, a.id, a, null);
      });
    itens.filter(function (i) { return i.nivel === "subacao" && filtro(i); })
      .forEach(function (s) {
        var acao = acaoReal(s.acao_pai), meta;
        if (acao) {
          var mae = metaReal(acao.meta_pai);
          meta = mae ? noMeta(mae.id, mae, null, mae.eixo)
            : noMeta(grupoDe(acao).id, null, grupoDe(acao), acao.eixo);
          noAcao(meta, acao.id, acao, null).subacoes.push(s);
        } else {
          // Subação órfã (ou filha direta de meta): ação de enquadramento
          // nomeada pelo objetivo, dentro da meta real ou da meta-grupo.
          var mae2 = metaReal(s.meta_pai) || metaReal(s.acao_pai);
          meta = mae2 ? noMeta(mae2.id, mae2, null, mae2.eixo)
            : noMeta(grupoDe(s).id, null, grupoDe(s), s.eixo);
          var chave = "ACAO-ENQ-" + meta.id;
          noAcao(meta, chave, null, { id: chave, nivel: "acao", enquadramento: true,
            titulo: "Executar as entregas de " + meta.titulo.charAt(0).toLowerCase() + meta.titulo.slice(1) })
            .subacoes.push(s);
        }
      });
    var porEixo = {};
    Object.values(nosMeta).forEach(function (meta) {
      var ref = meta.item || (meta.acoes[0] && meta.acoes[0].item) ||
        (meta.acoes[0] && meta.acoes[0].subacoes[0]) || { eixo: meta.eixo };
      meta.indicador = indicadorDe(meta.item || ref, itens, catalogo);
      var eixo = meta.eixo || "SEM";
      porEixo[eixo] = porEixo[eixo] || [];
      porEixo[eixo].push(meta);
      delete meta._acoes;
    });
    var eixos = Object.keys(porEixo).sort().map(function (eixo) {
      return { id: eixo, metas: porEixo[eixo]
        .sort(function (a, b) { return String(a.titulo).localeCompare(String(b.titulo), "pt-BR", { numeric: true }); }) };
    });
    return { eixos: eixos, orfaosAntes: orfaosDe(itens), orfaosDepois: 0 };
  }
  // Vínculos propostos para gravar (botão do admin): cria meta/ação de
  // enquadramento determinística e só preenche campo vazio/inválido —
  // vínculo válido e edição manual nunca são sobrescritos. Idempotente.
  // Indicador/KPI não entra: é atributo da meta, não nível da árvore.
  function vinculosPropostos(itens) {
    itens = itens || [];
    var porId = {}; itens.forEach(function (x) { porId[x.id] = x; });
    var criar = {}, patches = {};
    function patch(id, p) { patches[id] = Object.assign({}, patches[id] || {}, p); }
    function metaGrupoDe(i) {
      var g = grupoDe(i);
      if (!porId[g.id] && !criar[g.id]) criar[g.id] = { id: g.id, nivel: "meta", titulo: g.titulo,
        eixo: g.eixo === "SEM" ? null : g.eixo, ods: g.ods, ods_status: "proposta",
        enquadramento: true, origem: "enquadramento_arvore", secretaria: i.secretaria || null };
      return g.id;
    }
    itens.forEach(function (i) {
      if (i.nivel !== "meta" && i.nivel !== "subacao"
          && !(i.meta_pai && porId[i.meta_pai] && porId[i.meta_pai].nivel === "meta"))
        patch(i.id, { meta_pai: metaGrupoDe(i) });
      if (i.nivel === "subacao"
          && !(i.acao_pai && porId[i.acao_pai] && porId[i.acao_pai].nivel !== "meta")) {
        var maeId = (i.meta_pai && porId[i.meta_pai] && porId[i.meta_pai].nivel === "meta")
          ? i.meta_pai : metaGrupoDe(i);
        var acaoId = "ACAO-ENQ-" + maeId;
        if (!porId[acaoId] && !criar[acaoId]) criar[acaoId] = { id: acaoId, nivel: "acao",
          titulo: "Executar as entregas da meta de enquadramento", meta_pai: maeId, acao_pai: null,
          eixo: i.eixo || null, ods: odsEfetivas(i, itens), ods_status: "proposta",
          enquadramento: true, origem: "enquadramento_arvore", secretaria: i.secretaria || null };
        patch(i.id, { acao_pai: acaoId, meta_pai: maeId });
      }
    });
    return { criar: Object.values(criar),
      patches: Object.keys(patches).map(function (id) { return { id: id, patch: patches[id] }; }),
      orfaosAntes: orfaosDe(itens) };
  }

  // Auditoria de vínculos da retrospectiva (Diego 21/12/2026): na exibição,
  // notícia de item RETRO-xx só aparece se estiver na lista auditada de
  // data/retrospectiva-2025-2026.json. Vínculo velho gravado no Firestore
  // fora da auditoria não exibe — mesmo antes de clicar em "Corrigir
  // vínculos" para limpar o banco. Se a lista não carregar, falha fechado:
  // nenhuma notícia de RETRO aparece.
  var auditoriaNoticias = null, auditoriaPromessa = null;
  function normalizarLink(u) { return String(u || "").trim().replace(/\/+$/, ""); }
  function carregarAuditoriaNoticias() {
    if (auditoriaNoticias) return Promise.resolve(auditoriaNoticias);
    if (!auditoriaPromessa) auditoriaPromessa = fetch("data/retrospectiva-2025-2026.json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("auditoria de notícias indisponível"); return r.json(); })
      .then(function (dados) {
        auditoriaNoticias = {};
        (dados.linhas || []).forEach(function (l, idx) {
          var id = "RETRO-" + String(idx + 1).padStart(2, "0");
          auditoriaNoticias[id] = new Set([l.link_noticia].concat(l.links_noticia || [])
            .map(normalizarLink).filter(Boolean));
        });
        return auditoriaNoticias;
      })
      .catch(function () { auditoriaNoticias = {}; return auditoriaNoticias; });
    return auditoriaPromessa;
  }
  function linksNoticiaAuditados(i, links) {
    links = links || [];
    if (!i || !/^RETRO-\d+$/.test(String(i.id || ""))) return links;
    if (!auditoriaNoticias) { carregarAuditoriaNoticias(); return []; }
    var permitidos = auditoriaNoticias[i.id];
    if (!permitidos) return [];
    return links.filter(function (u) { return permitidos.has(normalizarLink(u)); });
  }
  var LEGENDA = '<footer class="legenda-padrao" aria-label="Como ler a numeração do Converge">' +
    '<b>Como ler o código:</b> <span class="legenda-cod">M2.4.A1.S1</span> = ' +
    '<b>M</b>eta <b>4</b> do <b>Eixo 2</b> · <b>A1</b> = Ação 1 dessa meta · <b>S1</b> = Subação 1 dessa ação. ' +
    'A hierarquia é <b>eixo → meta → ação → subação</b>: toda subação tem uma ação, toda ação tem uma meta e toda meta está num eixo — nada fica solto. A subação feita alimenta a ação, as ações alimentam a meta e as metas alimentam o eixo — o percentual sobe de baixo para cima e a folha é feita ou não feita. ' +
    '<b>ODS</b> é o Objetivo de Desenvolvimento Sustentável da ONU ligado à entrega (selo na meta, na ação e na subação). ' +
    '<b>Indicador/KPI</b> é atributo da meta — a régua que mede o resultado, sempre selecionado entre os cadastrados em Cadastros; não é nível da árvore. ' +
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
    validarMetaNova: validarMetaNova, proximoCodigoMeta: proximoCodigoMeta, legendaHTML: LEGENDA,
    codIndicador: codIndicador, indicadorDe: indicadorDe,
    carregarAuditoriaNoticias: carregarAuditoriaNoticias, linksNoticiaAuditados: linksNoticiaAuditados,
    orfaosDe: orfaosDe, montarArvore: montarArvore, vinculosPropostos: vinculosPropostos,
    SECRETARIAS: SECRETARIAS, NUMERO_SECRETARIA: NUMERO_SECRETARIA,
    MAPA_SECRETARIA_ANTIGA: MAPA_SECRETARIA_ANTIGA,
    listaSecretarias: listaSecretarias, rotuloSecretaria: rotuloSecretaria,
    valoresSecretaria: valoresSecretaria, codigoSecretaria: codigoSecretaria,
    nomeSecretaria: nomeSecretaria, secretariaDoItem: secretariaDoItem,
    ehDaSecretaria: ehDaSecretaria, soOSeuDeConfig: soOSeuDeConfig,
    restrita: restrita, ehDaSecretariaRegistro: ehDaSecretariaRegistro,
    podeVerItem: podeVerItem, filtrarVisiveis: filtrarVisiveis,
    lerConfigAcesso: lerConfigAcesso, lerDaSecretaria: lerDaSecretaria,
    lerItensDaSecretaria: lerItensDaSecretaria
  };
})();
