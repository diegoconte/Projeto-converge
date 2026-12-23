// Módulo Indicadores IGMA (Diego 21/12/2026): quanto falta para chegar
// em cada indicador. Objetivo é sempre o interesse público; o prêmio
// Band/IGMA é consequência e metodologia de medição, nunca o objetivo.
// Sem valor coletado na fonte, mostra "a coletar na fonte" em vermelho —
// nenhum número é inventado nesta tela.
import { exigirLogin, sair, firebase } from "./acesso.js";

const P = window.ConvergePadrao;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>\"]/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Linha de base verificada da edição 2026 (contexto de 21/12/2026):
// 98 indicadores em 6 pilares; Horizontina venceu o IGMA Geral até
// 30 mil habitantes com 69,67. A base local ainda tem 99 (divergência
// marcada na tela, sem inventar nem apagar indicador).
const BASE_2026 = { nota: 69.67, indicadores: 98, faixa: "até 30 mil habitantes" };
const PILARES_2026 = {
  "Governança": "Governança, Eficiência Fiscal e Transparência",
  "Educação": "Educação",
  "Saúde": "Saúde e Bem-Estar",
  "Infraestrutura": "Infraestrutura e Sustentabilidade",
  "Segurança": "Segurança Pública (novidade na edição 2026)",
  "Socioeconômico": "Desenvolvimento Socioeconômico",
};
const CONTROLE = {
  "Gerenciar": "a prefeitura controla",
  "Articular": "a prefeitura articula",
  "Monitorar": "a prefeitura monitora",
};
const S = { indicadores: [], itens: [], eixos: {}, papel: null, perfil: null, origem: "Firestore" };
// Perfil secretaria nasce restrito (Diego 23/12/2026): vê só
// indicadores e itens ligados da própria secretaria. Admin/visualizador: tudo.
const restrita = () => P && P.restrita(S.papel);

const num = v => (v === null || v === undefined || v === "" || isNaN(Number(v))) ? null : Number(v);
const fmt = v => v === null ? null : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const valorAtual = i => num(i.valor_atual ?? i.valor ?? i.atual);
const metaDe = i => num(i.meta ?? i.meta_valor ?? i.meta_2028);
const baseDe = i => num(i.linha_base ?? i.base);
function fontePeriodicidade(i) {
  if (i.fonte || i.periodicidade)
    return { fonte: i.fonte || "a confirmar", periodicidade: i.periodicidade || "a confirmar" };
  const partes = String(i.leitura || "").split("·").map(s => s.trim()).filter(Boolean);
  return { fonte: partes[0] || "a confirmar na metodologia",
           periodicidade: partes[1] || "a confirmar" };
}
// Distância até a meta: com linha de base, progresso do caminho;
// sem base, distância relativa à meta. Sem valor ou sem meta, não calcula.
function distancia(i) {
  const v = valorAtual(i), m = metaDe(i), b = baseDe(i);
  if (v === null || m === null) return null;
  const falta = Math.abs(m - v);
  let progresso = null;
  if (b !== null && m !== b) progresso = Math.max(0, Math.min(100, (v - b) / (m - b) * 100));
  const relativa = m !== 0 ? falta / Math.abs(m) * 100 : falta;
  return { falta, progresso, relativa, chegou: falta === 0 };
}
const ligados = cod => S.itens.filter(i => (i.indicadores || [])
  .some(c => String(c).split(" ")[0] === cod));
// Vínculo gravado no próprio indicador (meta_ligada, mensagem 029):
// vale como ligação mesmo sem o código estar na lista da meta.
const metaLigada = i => !i.meta_ligada ? null
  : S.itens.find(x => x.id === i.meta_ligada || x.codigo_padrao === i.meta_ligada
      || x.id === "PR-" + i.meta_ligada) || { id: i.meta_ligada, titulo: "" };
const temLigacao = i => ligados(i.codigo).length > 0 || !!i.meta_ligada;
function caminho(i) {
  const porId = Object.fromEntries(S.itens.map(x => [x.id, x]));
  const codigos = P && P.mapaCodigos ? P.mapaCodigos(S.itens, []) : {};
  const rot = x => x ? `${codigos[x.id] || x.id} · ${P ? P.tituloClaro(x) : x.titulo}` : "";
  const eixo = S.eixos[i.eixo] ? `${i.eixo} · ${S.eixos[i.eixo]}` : (i.eixo || "sem eixo");
  if (i.nivel === "meta") return `${eixo} → Meta ${rot(i)}`;
  if (i.nivel === "subacao") {
    const acao = porId[i.acao_pai], meta = porId[i.meta_pai] || (acao && porId[acao.meta_pai]);
    return `${eixo} → Meta ${rot(meta) || "de enquadramento"} → Ação ${rot(acao) || "de enquadramento"} → Subação ${rot(i)}`;
  }
  const meta = porId[i.meta_pai];
  return `${eixo} → Meta ${rot(meta) || "de enquadramento"} → Ação ${rot(i)}`;
}

async function carregar() {
  const { fsM: fs, db } = await firebase();
  const ler = async nome => {
    const snap = await fs.getDocs(fs.collection(db, nome));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  };
  try {
    [S.indicadores, S.itens] = restrita()
      ? await Promise.all([
          P.lerDaSecretaria(fs, db, "indicadores", S.perfil.secretaria, ["secretaria"]),
          P.lerItensDaSecretaria(fs, db, S.perfil.secretaria)])
      : await Promise.all([ler("indicadores"), ler("itens")]);
    const cfg = await fs.getDoc(fs.doc(db, "config", "acompanhamento"));
    (cfg.exists() ? cfg.data().eixos || [] : []).forEach(e => S.eixos[e.id] = e.nome);
  } catch (e) { console.info("Firestore indisponível, usando base local:", e.message); }
  if (!S.indicadores.length) { // base local só como reserva, avisada na tela
    S.origem = "base local (Firestore vazio ou indisponível)";
    S.indicadores = await fetch("data/indicadores.json").then(r => r.json()).catch(() => []);
    if (!S.itens.length) {
      const raw = await fetch("data/itens.json").then(r => r.json()).catch(() => []);
      S.itens = Array.isArray(raw) ? raw : raw.itens || [];
    }
  }
  S.indicadores = S.indicadores.filter(i => i.codigo && i.nome)
    .filter(i => !restrita() || P.ehDaSecretariaRegistro(S.perfil.secretaria, i));
  S.itens = P.filtrarVisiveis(S.itens.filter(i => typeof i.titulo === "string" && i.titulo),
    { papel: S.papel, secretaria: S.perfil?.secretaria, grupos: S.perfil?.grupos || []});
}

function cartao(i) {
  const v = valorAtual(i), m = metaDe(i), d = distancia(i);
  const { fonte, periodicidade } = fontePeriodicidade(i);
  const itens = ligados(i.codigo);
  const unidade = i.unidade ? ` ${esc(i.unidade)}` : "";
  const tendencia = i.tendencia
    ? esc(i.tendencia)
    : (v !== null && baseDe(i) !== null
        ? (v > baseDe(i) ? "subiu desde a linha de base" : v < baseDe(i) ? "caiu desde a linha de base" : "igual à linha de base")
        : "a coletar (sem série)");
  return `<article class="ind-card" data-cod="${esc(i.codigo)}">
    <div class="ind-topo"><span class="ind-cod">${esc(i.codigo)}</span>
      <span class="ind-selo gov-${esc(norm(i.governabilidade))}">${esc(i.governabilidade || "a classificar")}</span>
      <span class="small">${esc(CONTROLE[i.governabilidade] || "controle a classificar")}</span></div>
    <h4>${esc(i.nome)}</h4>
    <dl class="ind-numeros">
      <div><dt>Valor atual${i.ano_valor ? ` (${esc(i.ano_valor)})` : ""}</dt>
        <dd>${v === null ? '<b class="falta-coletar">a coletar na fonte</b>' : `<b>${fmt(v)}${unidade}</b>`}</dd></div>
      <div><dt>Meta</dt><dd>${m === null ? '<b class="falta-meta">a definir pelo CGGI</b>' : `<b>${fmt(m)}${unidade}</b>`}</dd></div>
      <div><dt>Distância até a meta</dt><dd>${!d ? "— (sem valor ou sem meta)"
        : d.chegou ? "<b>chegou</b>"
        : `<b>faltam ${fmt(d.falta)}${unidade}</b>${d.progresso !== null
            ? ` · ${fmt(d.progresso)}% do caminho desde a base ${fmt(baseDe(i))}`
            : ` · ${fmt(d.relativa)}% da meta`}`}</dd></div>
      <div><dt>Tendência</dt><dd>${tendencia}</dd></div>
    </dl>
    ${d && d.progresso !== null ? `<div class="ind-barra" role="img" aria-label="${fmt(d.progresso)}% do caminho até a meta"><i style="width:${d.progresso}%"></i></div>` : ""}
    ${i.fonte_coleta ? `<p class="small">Coleta: <b>${esc(i.fonte_coleta)}</b>${i.observacao_coleta ? ` · ${esc(i.observacao_coleta)}` : ""}${i.link_fonte ? ` · <a href="${esc(i.link_fonte)}" target="_blank" rel="noopener">fonte</a>` : ""}</p>` : ""}
    <p class="small">Fonte oficial provável: <b>${esc(fonte)}</b> · periodicidade: ${esc(periodicidade)}<br>
    Secretaria responsável: <b>${esc(i.secretaria ? (P ? P.rotuloSecretaria(i.secretaria) : i.secretaria) : "a definir")}</b>
    ${i.corresponsaveis && i.corresponsaveis !== "–" ? ` · corresponsáveis: ${esc(i.corresponsaveis)}` : ""}</p>
    ${metaLigada(i) ? `<p class="small">Meta ligada: <b>${esc(metaLigada(i).titulo ? caminho(metaLigada(i)) : metaLigada(i).id)}</b></p>` : ""}
    <p class="small"><b>${itens.length}</b> meta(s)/ação(ões)/subação(ões) ligada(s) na árvore:</p>
    ${itens.length ? `<ul class="ind-arvore">${itens.map(x =>
      `<li>${esc(caminho(x))} <span class="small">(${esc(x.status || "sem situação")})</span></li>`).join("")}</ul>`
      : metaLigada(i) ? ""
      : '<p class="small falta-meta">Nenhuma meta/ação ligada — decisão do CGGI: assumir, articular ou só acompanhar.</p>'}
  </article>`;
}

function render() {
  const busca = norm($("#buscaInd").value), pilar = $("#pilarInd").value,
        gov = $("#govInd").value, situacao = $("#sitInd").value;
  const lista = S.indicadores.filter(i =>
    (!pilar || i.pilar === pilar) && (!gov || i.governabilidade === gov) &&
    (!situacao || (situacao === "sem-valor" ? valorAtual(i) === null
      : situacao === "com-valor" ? valorAtual(i) !== null
      : !temLigacao(i))) &&
    (!busca || norm([i.codigo, i.nome, i.pilar, i.secretaria].join(" ")).includes(busca)));
  $("#contagemInd").textContent = `${lista.length} de ${S.indicadores.length} indicadores`;
  const porPilar = {};
  lista.forEach(i => (porPilar[i.pilar || "Sem pilar"] ||= []).push(i));
  $("#pilaresInd").innerHTML = Object.keys(PILARES_2026).concat(
      Object.keys(porPilar).filter(p => !PILARES_2026[p]))
    .filter(p => porPilar[p]).map(p => {
      const xs = porPilar[p];
      return `<details class="ind-pilar" open>
        <summary><span class="ind-pilar-titulo">${esc(PILARES_2026[p] || p)}</span>
          <span class="small">${xs.length} indicadores · ${xs.filter(x => x.governabilidade === "Gerenciar").length} a prefeitura controla ·
          ${xs.filter(x => valorAtual(x) === null).length} a coletar</span></summary>
        <div class="ind-grade">${xs.map(cartao).join("")}</div></details>`;
    }).join("") || '<p class="lead">Nenhum indicador neste filtro.</p>';
}

function resumo() {
  const total = S.indicadores.length;
  const semValor = S.indicadores.filter(i => valorAtual(i) === null);
  const semMeta = S.indicadores.filter(i => metaDe(i) === null);
  const semLigacao = S.indicadores.filter(i => !temLigacao(i));
  const comDistancia = S.indicadores.map(i => ({ i, d: distancia(i) })).filter(x => x.d);
  const ordem = x => x.d.progresso !== null ? 100 - x.d.progresso : x.d.relativa;
  const perto = [...comDistancia].sort((a, b) => ordem(a) - ordem(b)).slice(0, 10);
  const longe = [...comDistancia].sort((a, b) => ordem(b) - ordem(a)).slice(0, 10);
  const linha = ({ i, d }) => `<li><b>${esc(i.codigo)} · ${esc(i.nome)}</b> — faltam ${fmt(d.falta)}${i.unidade ? " " + esc(i.unidade) : ""} para a meta ${fmt(metaDe(i))} (atual ${fmt(valorAtual(i))})</li>`;
  $("#resumoInd").innerHTML = `
    <div class="ind-nota"><span>IGMA Geral 2026 · ${esc(BASE_2026.faixa)}</span>
      <b>${fmt(BASE_2026.nota)}</b><span>linha de base — Horizontina venceu a faixa.
      Objetivo é o interesse público; o prêmio é consequência da medição.</span></div>
    <div class="kpis">
      <div><b>${total}</b><span>indicadores na nossa base ${total !== BASE_2026.indicadores
        ? `(divergência: edição 2026 tem ${BASE_2026.indicadores} — conferir qual saiu/entrou, sem apagar nem inventar)` : ""}</span></div>
      <div class="k-atr"><b>${semValor.length}</b><span>sem valor coletado na fonte</span></div>
      <div class="k-atr"><b>${semMeta.length}</b><span>sem meta definida pelo CGGI</span></div>
      <div><b>${semLigacao.length}</b><span>sem meta/ação ligada na árvore</span></div>
      <div class="k-ok"><b>${S.indicadores.filter(i => i.governabilidade === "Gerenciar").length}</b>
        <span>a prefeitura controla (gerenciar)</span></div>
    </div>
    <section class="ind-perto"><h3>Perto de chegar × mais distantes</h3>
    ${comDistancia.length ? `<div class="ind-duas">
      <div><h4>Mais próximos da meta</h4><ol>${perto.map(linha).join("")}</ol></div>
      <div><h4>Mais distantes da meta</h4><ol>${longe.map(linha).join("")}</ol></div></div>`
      : `<p><b>Ainda não dá para ranquear:</b> nenhum indicador tem valor atual e meta ao mesmo tempo.
         O ranking nasce quando a coleta na fonte e a meta do CGGI entrarem — sem inventar número.</p>`}
    <h4>O que falta coletar (${semValor.length})</h4>
    <p class="small">Por pilar: ${Object.keys(PILARES_2026).map(p =>
      `${esc(PILARES_2026[p])}: ${semValor.filter(i => i.pilar === p).length}`).join(" · ")}.
      Começar pelos que a prefeitura controla e têm fonte mensal/anual:
      ${semValor.filter(i => i.governabilidade === "Gerenciar").slice(0, 8)
        .map(i => esc(i.codigo)).join(", ") || "—"}.</p>
    </section>
    ${restrita() ? `<p class="small"><b>Perfil secretaria:</b> mostrando só os indicadores da sua secretaria (${esc(P.rotuloSecretaria(S.perfil.secretaria))}).</p>` : ""}
    <p class="small">Dados de: ${esc(S.origem)}. Valor, meta e tendência vêm dos campos
      valor_atual/meta/linha_base/tendencia do indicador no Firestore, quando coletados.</p>`;
}

(async function () {
  const sess = await exigirLogin();
  if (!sess) return;
  $("#btnSair").hidden = false;
  $("#btnSair").onclick = () => sair();
  S.papel = sess.papel; S.perfil = sess.perfil;
  $("#quem").textContent = `${sess.user.email} · ${sess.papel === "secretaria" ? "secretaria — só o seu" : (sess.papel || "sem perfil")}`;
  if (!sess.papel) {
    $("#resumoInd").innerHTML = "<p class='lead'>Sem acesso ao sistema: peça a liberação ao CGGI.</p>";
    return;
  }
  try { await carregar(); }
  catch (e) {
    $("#resumoInd").innerHTML = `<p class='lead'><b>Não foi possível carregar os indicadores:</b> ${esc(e.message)}</p>`;
    return;
  }
  const sel = $("#pilarInd");
  sel.innerHTML = '<option value="">todos os pilares</option>' +
    [...new Set(S.indicadores.map(i => i.pilar).filter(Boolean))]
      .map(p => `<option value="${esc(p)}">${esc(PILARES_2026[p] || p)}</option>`).join("");
  resumo(); render();
  ["buscaInd", "pilarInd", "govInd", "sitInd"].forEach(id =>
    $("#" + id).addEventListener("input", render));
})();
