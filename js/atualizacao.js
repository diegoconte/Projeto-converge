// Módulo Atualização (Diego 21/12/2026): ao entrar, aparece tudo que o
// usuário pode editar — admin tudo, secretaria só a sua, visualizador
// nada — organizado eixo → meta → ação → subação. Dentro da ação/subação
// há lugar especial só para o andamento (feito/não feito, evidência e
// data), sem abrir a edição inteira. Referência da entrega, ODS e KPI
// padrão por seleção acompanham cada item; a legenda da numeração vem de
// js/padronizacao.js e a sinalização de campos de js/campos.js.
import { exigirLogin, sair, firebase } from "./acesso.js";
import { avisar } from "./alerta.js";
import { carregarListas, LISTAS_PADRAO } from "./referencias.js";

const P = window.ConvergePadrao;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const HOJE = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)(new Date());
const fmtData = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "sem prazo";
const fmtValor = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const normTxt = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const NIVEL = { meta: "Meta", acao: "Ação", subacao: "Subação" };
const STATUS = { nao_iniciado: "Não feito", concluido: "Feito", suspenso: "Suspenso", atrasado: "Prazo vencido", parcial: "Parcial" };

const S = { itens: [], priv: {}, eixos: [], ods: [], sec: {}, listas: LISTAS_PADRAO,
  user: null, perfil: null, papel: null, fb: null, mensagens: {}, soOSeu: true };
// Restrição entre secretarias (Diego 23/12/2026): ligada, secretaria nem
// carrega item de outra secretaria (contexto de mãe alheia some também).
const restrita = () => P.restrita(S.papel, S.soOSeu);
const uKey = u => P.codigoSecretaria(u).split(":")[0];
const uNome = u => u ? P.rotuloSecretaria(u) : "Sem secretaria";
const isAdmin = () => S.papel === "admin";
// Secretaria edita o seu, comparando códigos canônicos: perfil gravado com
// slug/nome (secretaria-de-educacao, Educação) casa com SME/SED dos itens, e
// item sem secretaria própria herda a da ação/meta-mãe. Outra secretaria
// continua fora (regras do Firestore conferem do mesmo jeito).
const podeEditar = i => isAdmin() || (S.papel === "secretaria" && S.perfil
  && P.ehDaSecretaria(S.perfil.secretaria, i, S.itens));
const filhasDe = i => S.itens.filter(x => i.nivel === "meta"
  ? (x.meta_pai === i.id && x.nivel !== "subacao") : x.acao_pai === i.id);
const feito = i => i.status === "concluido";
function pctOf(i, prof = 0) {
  const f = prof < 4 ? filhasDe(i) : [];
  return f.length ? Math.round(f.reduce((a, x) => a + pctOf(x, prof + 1), 0) / f.length)
    : (feito(i) ? 100 : 0);
}
const statusEfetivo = i => {
  const p = pctOf(i);
  if (p === 100) return "concluido";
  if (p > 0) return "parcial";
  if (i.status === "suspenso") return "suspenso";
  return (i.prazo && String(i.prazo).slice(0, 10) < HOJE) ? "atrasado" : "nao_iniciado";
};
const andamentoTxt = i => {
  const f = filhasDe(i), p = pctOf(i);
  return f.length
    ? `${p}% concluído · ${f.filter(x => pctOf(x) === 100).length} de ${f.length} ${i.nivel === "meta" ? "ações" : "subações"} totalmente feitas`
    : feito(i) ? "Feito (100%)" : i.status === "suspenso" ? "Suspenso (0%)" : "Não feito (0%)";
};
let _codigos = null;
const codigos = () => {
  if (_codigos && _codigos.n === S.itens.length) return _codigos.mapa;
  const porId = Object.fromEntries(S.itens.map(i => [i.id, i]));
  const mapa = P.mapaCodigos(S.itens, [...new Map(S.itens.filter(i => i.nivel !== "meta"
    && !(i.meta_pai && porId[i.meta_pai]?.nivel === "meta")
    && (i.nivel !== "subacao" || !porId[i.acao_pai]))
    .map(i => { const g = P.grupoDe(i); return [g.id, g]; })).values()]);
  _codigos = { n: S.itens.length, mapa };
  return mapa;
};
const codDe = i => codigos()[i.id] || i.codigo_padrao || i.id;
const odsChips = i => P.odsEfetivas(i, S.itens).map(n =>
  `<span class="ods-chip ods-${n}" title="ODS ${n} · ${esc(P.ODS_NOME[n] || "")}">ODS ${n}</span>`).join("");
const urlSegura = u => /^https?:\/\//i.test(String(u || "")) ? String(u) : "";
function referenciaHTML(i) {
  const links = P.linksNoticiaAuditados(i,
    [...new Set([i.link_noticia, ...(Array.isArray(i.links_noticia) ? i.links_noticia : [])]
      .map(urlSegura).filter(Boolean))]);
  const valor = i.valor_investido === null || i.valor_investido === undefined
    || i.valor_investido === "" || isNaN(+i.valor_investido) ? null : +i.valor_investido;
  if (!(i.data_conclusao || i.referencia_empenho || links.length || (valor !== null && valor > 0) || i.entregavel))
    return "";
  const linhas = [
    `<span><b>O que foi comprado/entregue:</b> ${esc(i.entregavel || i.observacao || P.tituloClaro(i))}</span>`,
    `<span><b>Quando:</b> ${i.data_conclusao ? fmtData(i.data_conclusao) : "data de conclusão não registrada"}</span>`,
    valor !== null && valor > 0 ? `<span><b>Valor investido:</b> ${fmtValor(valor)}</span>` : "",
    i.referencia_empenho ? `<span><b>Empenho:</b> ${esc(i.referencia_empenho)}</span>` : "",
    links.length ? `<span><b>Notícia:</b> <a href="${esc(links[0])}" target="_blank" rel="noopener">abrir notícia da entrega</a></span>` : "",
  ].filter(Boolean);
  return `<div class="referencia-entrega"><b class="referencia-titulo">Referência da entrega</b>${linhas.join("")}</div>`;
}
function kpiHTML(i) {
  const kpis = i.kpis || [];
  if (!kpis.length)
    return `<div class="atualizacao-kpi"><b>KPI:</b> a definir — selecione entre os cadastrados em Admin → Cadastros, na edição completa.</div>`;
  const cadastrados = (S.listas.indicadores_kpi_detalhe || S.listas.indicadores_kpi || [])
    .map(k => (k && typeof k === "object") ? k : { nome: String(k) });
  return kpis.map(k => {
    const cad = cadastrados.find(x => x.nome === k.nome);
    const vars = cad || k;
    const resumo = [vars.unidade, vars.fonte, vars.periodicidade, vars.variaveis].filter(Boolean).join(" · ");
    const valores = [["linha de base", k.linha_base], ["meta", k.meta], ["valor atual", k.valor_atual]]
      .map(([r, v]) => `${r}: ${v === null || v === undefined || v === "" ? "a definir" : esc(v)}`).join(" · ");
    return `<div class="atualizacao-kpi"><b>KPI:</b> ${esc(k.nome || "a definir")}` +
      `${cad ? "" : ' <span class="tag demo">fora do cadastro</span>'}` +
      `${resumo ? `<br><span class="small">${esc(resumo)}</span>` : ""}<br><span class="small">${valores}</span></div>`;
  }).join("");
}

// ---------- dados ----------
async function carregar() {
  const { fsM: fs, db } = S.fb;
  S.soOSeu = await P.lerConfigAcesso(fs, db); // interruptor antes de qualquer dado
  await P.carregarAuditoriaNoticias(); // notícia RETRO fora da auditoria não exibe
  const [secSnap, cfgSnap] = await Promise.all([
    fs.getDocs(fs.collection(db, "secretarias")),
    fs.getDoc(fs.doc(db, "config", "acompanhamento")),
  ]);
  secSnap.docs.forEach(d => { const x = d.data();
    const cod = P.codigoSecretaria(x.codigo || d.id || x.nome);
    if (cod) S.sec[cod] = { id: cod, codigo: cod, ...x, nome: P.nomeSecretaria(cod) }; });
  const cf = cfgSnap.exists() ? cfgSnap.data() : {};
  S.eixos = Array.isArray(cf.eixos) ? cf.eixos : [];
  S.ods = Array.isArray(cf.ods) ? cf.ods : [];
  S.listas = await carregarListas(fs, db);
  let snap;
  if (restrita()) {
    const meus = await P.lerItensDaSecretaria(fs, db, S.perfil.secretaria);
    snap = { docs: meus.map(i => ({ id: i.id, data: () => i })) };
  } else try { snap = await fs.getDocs(fs.collection(db, "itens")); }
  catch (e) {
    // Regras de visibilidade: quem não é admin lê públicos + os dos seus grupos.
    const partes = [await fs.getDocs(fs.query(fs.collection(db, "itens"),
      fs.where("visibilidade", "==", "publico")))];
    // Item antigo sem campo visibilidade some da consulta acima; os da
    // própria secretaria entram por consulta direta (código, slug/nome
    // gravado no perfil e secretaria_codigo), sem abrir outra secretaria.
    if (S.papel === "secretaria" && S.perfil?.secretaria) {
      const valores = P.valoresSecretaria(S.perfil.secretaria);
      for (const campo of ["secretaria", "secretaria_codigo"])
        for (const v of valores) try {
          partes.push(await fs.getDocs(fs.query(fs.collection(db, "itens"),
            fs.where(campo, "==", v))));
        } catch (e2) { console.info("Itens da secretaria indisponíveis:", e2.message); }
    }
    const grupos = ((S.perfil || {}).grupos || []).slice(0, 10);
    if (grupos.length) try {
      partes.push(await fs.getDocs(fs.query(fs.collection(db, "itens"),
        fs.where("grupos", "array-contains-any", grupos))));
    } catch (e2) { console.info("Itens de grupos indisponíveis:", e2.message); }
    const vistos = new Map();
    partes.forEach(p => p.docs.forEach(d => vistos.set(d.id, d)));
    snap = { docs: [...vistos.values()] };
  }
  S.itens = P.filtrarVisiveis(snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(i => typeof i.titulo === "string" && i.titulo),
    { papel: S.papel, secretaria: S.perfil?.secretaria, grupos: S.perfil?.grupos || [], soOSeu: S.soOSeu });
  // Evidência privada só de quem pode editar (admin: coleção; secretaria: os seus).
  S.priv = {};
  if (isAdmin()) {
    try {
      const privSnap = await fs.getDocs(fs.collection(db, "itens_privado"));
      privSnap.docs.forEach(d => S.priv[d.id] = d.data());
    } catch (e) { console.info("Privado indisponível:", e.message); }
  } else if (S.papel === "secretaria") {
    await Promise.all(S.itens.filter(podeEditar).map(async i => {
      try {
        const d = await fs.getDoc(fs.doc(db, "itens_privado", i.id));
        if (d.exists()) S.priv[i.id] = d.data();
      } catch (e) { /* sem privado ainda: formulário nasce vazio */ }
    }));
  }
}

// ---------- andamento facilitado ----------
function andamentoRapidoHTML(i) {
  const f = filhasDe(i);
  if (f.length)
    return `<div class="andamento-rapido"><h4>Andamento</h4>
      <p>Calculado das ${i.nivel === "meta" ? "ações" : "subações"} abaixo (${andamentoTxt(i)}).
      Para atualizar, mexa no andamento de cada ${i.nivel === "meta" ? "ação" : "subação"} — a folha é feita ou não feita.</p></div>`;
  const pv = S.priv[i.id] || {};
  const status = ["concluido", "suspenso"].includes(i.status) ? i.status : "nao_iniciado";
  const msg = S.mensagens[i.id];
  return `<form class="andamento-rapido" data-andamento-form="${esc(i.id)}">
    <h4>Atualizar só o andamento</h4>
    <p>Sem abrir a edição inteira: situação, evidência e data de conclusão.</p>
    <div class="andamento-campos">
      <label>Situação
        <select data-andamento-status required>
          <option value="nao_iniciado"${status === "nao_iniciado" ? " selected" : ""}>Não feito</option>
          <option value="concluido"${status === "concluido" ? " selected" : ""}>Feito</option>
          <option value="suspenso"${status === "suspenso" ? " selected" : ""}>Suspenso</option>
        </select></label>
      <label>Data de conclusão
        <input type="date" data-andamento-data value="${esc(String(i.data_conclusao || "").slice(0, 10))}"
          ${status === "concluido" ? "required" : ""}></label>
      <label class="larga">Evidência (link ou descrição do documento)
        <input type="text" data-andamento-evidencia value="${esc(pv.evidencia || "")}"
          placeholder="obrigatória para marcar Feito" ${status === "concluido" ? "required" : ""}></label>
      <label class="larga">Nota desta atualização
        <input type="text" data-andamento-nota placeholder="opcional — fica no histórico"></label>
    </div>
    <div class="andamento-acoes">
      <button class="btn" type="submit">Salvar andamento</button>
      <a class="btn ghost" href="acompanhamento.html?gestao=1&amp;editar=${encodeURIComponent(i.id)}#vRes">Editar completo</a>
      <span class="andamento-msg ${msg ? msg.classe : ""}" data-andamento-msg role="status">${msg ? esc(msg.texto) : ""}</span>
    </div>
  </form>`;
}
async function salvarAndamento(form) {
  const i = S.itens.find(x => x.id === form.dataset.andamentoForm);
  if (!i || !podeEditar(i)) return;
  const msgEl = form.querySelector("[data-andamento-msg]");
  const status = form.querySelector("[data-andamento-status]").value;
  const evidencia = form.querySelector("[data-andamento-evidencia]").value.trim();
  const data = form.querySelector("[data-andamento-data]").value;
  const nota = form.querySelector("[data-andamento-nota]").value.trim();
  const falhar = texto => {
    S.mensagens[i.id] = { classe: "erro", texto };
    if (msgEl) { msgEl.className = "andamento-msg erro"; msgEl.textContent = texto; }
    window.ConvergeCampos?.pintarRaiz(form);
  };
  if (status === "concluido" && !evidencia)
    return falhar("Para marcar Feito, registre a evidência (campo vermelho).");
  if (status === "concluido" && !data)
    return falhar("Para marcar Feito, informe a data de conclusão (campo vermelho).");
  const { fsM: fs, db } = S.fb;
  const agora = new Date().toISOString();
  const pub = { status, percentual: status === "concluido" ? 100 : 0,
    tem_evidencia: !!evidencia, data_conclusao: status === "concluido" ? data : null,
    atualizado_em: agora };
  try {
    // Lote único: item + evidência privada + histórico, ou nada grava.
    const lote = fs.writeBatch(db);
    lote.set(fs.doc(db, "itens", i.id), pub, { merge: true });
    lote.set(fs.doc(db, "itens_privado", i.id), { evidencia: evidencia || null }, { merge: true });
    lote.set(fs.doc(fs.collection(db, "itens_privado", i.id, "historico")),
      { data: fs.serverTimestamp(), quem: S.user.email,
        mudanca: { ...pub, via: "modulo_atualizacao" }, nota: nota || null });
    await lote.commit();
    avisar("Andamento atualizado", `${codDe(i)} — ${P.tituloClaro(i)} (${STATUS[status]})`,
      { email: S.user.email });
    Object.assign(i, pub);
    S.priv[i.id] = { ...(S.priv[i.id] || {}), evidencia: evidencia || null };
    try { localStorage.removeItem("converge-acomp-v4"); } catch (e) {}
    S.mensagens[i.id] = { classe: "ok", texto: "Andamento salvo." };
    render();
  } catch (e) {
    falhar("Não foi possível salvar: " + e.message);
  }
}


// ---------- aviso de pendências (Diego 21/12/2026) ----------
// No topo: "Você tem X campos obrigatórios não preenchidos e Y
// atualizações periódicas pendentes", contado só sobre o que o usuário
// pode editar (admin: tudo, com total por secretaria; secretaria: só a
// sua; visualizador: sem aviso). Campo obrigatório vazio = prazo,
// responsável, KPI, evidência de feito e ODS. Não há ciclo de
// atualização cadastrado, então atualização pendente NÃO inventa prazo:
// é prazo vencido sem concluir e feito sem evidência registrada.
let mostrarTodasPendencias = false;
function pendenciasDoItem(i) {
  const pv = S.priv[i.id] || {};
  const campos = [];
  if (!i.prazo) campos.push("prazo");
  if (!(pv.responsavel_nome || pv.responsavel_email || (pv.responsaveis || []).length
      || i.responsavel_nome || i.responsavel_email)) campos.push("responsável");
  if (!(i.kpis || []).some(k => k && (k.nome || k.indicador))) campos.push("KPI");
  const feitoSemEvidencia = i.status === "concluido" && !i.tem_evidencia && !pv.evidencia;
  if (feitoSemEvidencia) campos.push("evidência do feito");
  if (!P.odsEfetivas(i, S.itens).length) campos.push("ODS");
  const atualizacoes = [];
  if (statusEfetivo(i) === "atrasado")
    atualizacoes.push(`prazo vencido em ${fmtData(i.prazo)}`);
  if (feitoSemEvidencia) atualizacoes.push("feito sem evidência");
  return { item: i, campos, atualizacoes };
}
function renderAvisoPendencias(editaveis) {
  const el = $("#avisoPendencias");
  if (!el) return;
  const base = editaveis.filter(i => !i.teste);
  if (!base.length || S.papel === "visualizador") { el.hidden = true; el.innerHTML = ""; return; }
  const lista = base.map(pendenciasDoItem)
    .filter(x => x.campos.length || x.atualizacoes.length)
    .sort((a, b) => b.atualizacoes.length - a.atualizacoes.length
      || b.campos.length - a.campos.length
      || String(a.item.prazo || "9999").localeCompare(String(b.item.prazo || "9999"))
      || codDe(a.item).localeCompare(codDe(b.item), "pt-BR"));
  const totalCampos = lista.reduce((a, x) => a + x.campos.length, 0);
  const totalAtualizacoes = lista.reduce((a, x) => a + x.atualizacoes.length, 0);
  el.hidden = false;
  el.classList.toggle("sem-pendencias", !lista.length);
  if (!lista.length) {
    el.innerHTML = `<h2>Tudo preenchido</h2>
      <p>Você não tem campos obrigatórios vazios nem atualizações pendentes
      ${S.papel === "secretaria" ? `na <b>${esc(uNome(S.perfil.secretaria))}</b>` : "em nenhuma secretaria"}.</p>`;
    return;
  }
  const plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;
  // Admin: total por secretaria (clique filtra a árvore na secretaria).
  let porSecretaria = "";
  if (isAdmin()) {
    const mapa = new Map();
    lista.forEach(x => {
      const cod = P.secretariaDoItem(x.item, S.itens) || x.item.secretaria || "";
      const chave = cod ? uKey(cod) : "SEM";
      const atual = mapa.get(chave) || { campos: 0, atualizacoes: 0, itens: 0 };
      atual.campos += x.campos.length;
      atual.atualizacoes += x.atualizacoes.length;
      atual.itens += 1;
      mapa.set(chave, atual);
    });
    porSecretaria = `<div class="aviso-por-secretaria" aria-label="Pendências por secretaria">${
      [...mapa.entries()].sort((a, b) => b[1].atualizacoes - a[1].atualizacoes
        || b[1].campos - a[1].campos || a[0].localeCompare(b[0]))
        .map(([cod, t]) => `<button type="button" class="aviso-sec" data-pendencia-secretaria="${esc(cod === "SEM" ? "" : cod)}"
          title="Filtrar a árvore nesta secretaria"><b>${esc(cod === "SEM" ? "Sem secretaria" : uNome(cod))}</b>
          <span>${plural(t.campos, "campo", "campos")} · ${plural(t.atualizacoes, "atualização", "atualizações")} · ${plural(t.itens, "item", "itens")}</span></button>`)
        .join("")}</div>`;
  }
  const visiveis = mostrarTodasPendencias ? lista : lista.slice(0, 10);
  el.innerHTML = `<h2>Você tem ${plural(totalCampos, "campo obrigatório não preenchido", "campos obrigatórios não preenchidos")}
      e ${plural(totalAtualizacoes, "atualização periódica pendente", "atualizações periódicas pendentes")}</h2>
    <p>${S.papel === "secretaria"
      ? `Contando só o que compete à <b>${esc(uNome(S.perfil.secretaria))}</b>. `
      : "Contando todas as secretarias. "}
      Campo obrigatório: prazo, responsável, KPI, evidência de feito e ODS.
      Atualização pendente: prazo vencido sem concluir e feito sem evidência.
      Clique num item para abrir direto na árvore.</p>
    ${porSecretaria}
    <div class="aviso-lista">${visiveis.map(x => `<button type="button" class="aviso-item"
        data-pendencia-item="${esc(x.item.id)}" style="${estiloEixo(x.item.eixo)}">
        <span class="aviso-item-topo"><b>${esc(codDe(x.item))}</b>
          <span class="tag tag-nivel">${NIVEL[x.item.nivel] || "Ação"}</span>
          ${isAdmin() ? `<span>${esc(uNome(P.secretariaDoItem(x.item, S.itens) || x.item.secretaria))}</span>` : ""}</span>
        <span class="aviso-item-titulo">${esc(P.tituloClaro(x.item))}</span>
        <span class="aviso-item-motivos">${[
          ...x.atualizacoes.map(m => `<span class="aviso-motivo atualizacao">${esc(m)}</span>`),
          ...x.campos.map(c => `<span class="aviso-motivo campo">sem ${esc(c)}</span>`),
        ].join("")}</span>
      </button>`).join("")}</div>
    ${lista.length > 10 ? `<button type="button" class="btn ghost aviso-mais" data-pendencias-mais>
      ${mostrarTodasPendencias ? "Mostrar só os 10 primeiros" : `Mostrar todos os ${lista.length} itens pendentes`}</button>` : ""}`;
}
// Clique na lista: limpa filtros, abre eixo/meta da árvore e destaca o item.
function abrirItemDaPendencia(id) {
  ["buscaAtualizacao", "eixoAtualizacao", "statusAtualizacao"]
    .forEach(campo => { $("#" + campo).value = ""; });
  $("#pendentesAtualizacao").checked = false;
  render();
  const alvo = document.querySelector(`[data-item-id="${CSS.escape(id)}"]`);
  if (!alvo) return;
  let no = alvo;
  while (no) {
    if (no.tagName === "DETAILS") {
      no.open = true;
      if (no.dataset.sanfona) sanfonasAbertas.add(no.dataset.sanfona);
    }
    no = no.parentElement;
  }
  alvo.classList.add("atualizacao-destaque");
  alvo.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => alvo.classList.remove("atualizacao-destaque"), 3500);
  alvo.querySelector("[data-andamento-status], a, button")?.focus({ preventScroll: true });
}

// ---------- árvore eixo → meta → ação → subação ----------
// Cada nível é um bloco próprio: eixo e meta são sanfonas (details),
// ação e subação são cartões recuados dentro da mãe, todos com borda e
// cor do eixo. Estado aberto/fechado sobrevive ao render (ex.: salvar
// andamento não fecha a sanfona que o usuário estava usando).
const sanfonasAbertas = new Set();
const buscando = () => !!normTxt($("#buscaAtualizacao").value).trim();
const aberta = chave => buscando() || sanfonasAbertas.has(chave);
function cabecalhoHTML(i, contexto = false) {
  const pv = S.priv[i.id] || {};
  return `<div class="atualizacao-topo">
      <span class="atualizacao-codigo">${esc(codDe(i))}</span>
      <span class="tag tag-nivel">${NIVEL[i.nivel] || "Ação"}</span>
      <span class="st st-${statusEfetivo(i)}">${statusEfetivo(i) === "parcial"
        ? pctOf(i) + "% concluído" : STATUS[statusEfetivo(i)]}</span>
      ${contexto ? '<span class="tag">contexto — edição é das filhas abaixo</span>' : ""}
      ${i.teste ? '<span class="tag demo">demonstração</span>' : ""}
    </div>
    <div class="atualizacao-titulo">${esc(P.tituloClaro(i))}</div>
    <div class="atualizacao-meta-linha">
      <span>${esc(uNome(P.secretariaDoItem(i, S.itens) || i.secretaria))}</span><span>Prazo: ${fmtData(i.prazo)}</span>
      <span>${andamentoTxt(i)}</span>
      ${pv.responsavel_nome ? `<span>Responsável: ${esc(pv.responsavel_nome)}</span>` : ""}
      ${odsChips(i)}
    </div>
    <div class="pbar"><i style="width:${pctOf(i)}%"></i></div>`;
}
function corpoHTML(i, contexto = false) {
  return `${referenciaHTML(i)}${kpiHTML(i)}
    ${podeEditar(i) && !contexto ? andamentoRapidoHTML(i) : ""}`;
}
function cardHTML(i, contexto = false) {
  return `<article class="atualizacao-card nivel-${i.nivel || "acao"}${contexto ? " contexto" : ""}" data-item-id="${esc(i.id)}" tabindex="-1" style="${estiloEixo(i.eixo)}">
    ${cabecalhoHTML(i, contexto)}${corpoHTML(i, contexto)}
  </article>`;
}
function visiveisNaArvore(editaveis) {
  const q = normTxt($("#buscaAtualizacao").value);
  const eixo = $("#eixoAtualizacao").value;
  const status = $("#statusAtualizacao").value;
  const pendentes = $("#pendentesAtualizacao").checked;
  const bate = i => (!eixo || i.eixo === eixo)
    && (!status || statusEfetivo(i) === status)
    && (!pendentes || pctOf(i) < 100)
    && (!q || q.split(/\s+/).filter(Boolean).every(t =>
      normTxt([i.id, codDe(i), P.tituloClaro(i), i.secretaria, P.secretariaDoItem(i, S.itens), uNome(P.secretariaDoItem(i, S.itens)),
        i.eixo, i.referencia_empenho].join(" ")).includes(t)));
  const vis = new Set();
  const comDescendentes = i => { vis.add(i.id); filhasDe(i).forEach(comDescendentes); };
  editaveis.filter(bate).forEach(comDescendentes);
  return vis;
}
function render() {
  const editaveis = S.itens.filter(podeEditar);
  renderAvisoPendencias(editaveis);
  const vis = visiveisNaArvore(editaveis);
  $("#contagemAtualizacao").textContent = editaveis.length
    ? `${vis.size} de ${editaveis.length} itens que você pode editar`
    : "";
  if (!editaveis.length) {
    $("#arvoreAtualizacao").innerHTML = `<div class="atualizacao-vazio">
      <h2>Nada para atualizar aqui</h2>
      <p>${S.papel === "visualizador"
        ? "Seu perfil é de visualização: você abre e vê tudo, sem editar. A consulta fica na gestão e na página principal."
        : "Nenhuma meta, ação ou subação da sua secretaria está cadastrada ainda. Fale com o CGGI para cadastrar ou corrigir a secretaria do seu perfil."}</p>
      <p><a class="btn ghost" href="acompanhamento.html?gestao=1#vRes">Abrir a gestão</a>
      <a class="btn ghost" href="index.html#tmetas">Página principal</a></p></div>`;
    return;
  }
  if (!vis.size) {
    $("#arvoreAtualizacao").innerHTML =
      '<div class="atualizacao-vazio"><h2>Nada com esses filtros</h2><p>Limpe a busca ou troque eixo/situação para ver o que você pode editar.</p></div>';
    return;
  }
  const arvore = P.montarArvore(S.itens, [], i => vis.has(i.id));
  const nomeEixo = id => {
    const e = S.eixos.find(x => x.id === id);
    return e ? `Eixo ${String(e.id).replace(/^E/, "")} · ${e.nome}`
      : id === "SEM" ? "Sem eixo definido" : `Eixo ${String(id).replace(/^E/, "")}`;
  };
  const plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;
  const subHTML = s => cardHTML(s);
  const acaoHTML = no => `<div class="atualizacao-acao" style="${estiloEixo(no.item?.eixo || no.eixo)}">
      ${no.item ? cardHTML(no.item, !podeEditar(no.item))
        : `<article class="atualizacao-card nivel-acao contexto"><div class="atualizacao-topo">
             <span class="tag tag-nivel">Ação de enquadramento</span></div>
           <div class="atualizacao-titulo">${esc(no.titulo)}</div>
           <div class="atualizacao-meta-linha"><span>Reúne subações ainda sem ação-mãe própria; a edição é das subações abaixo.</span></div></article>`}
      ${no.subacoes.length ? `<div class="atualizacao-subacoes">
        <p class="atualizacao-nivel-rotulo">Subações${no.item ? " de " + esc(codDe(no.item)) : ""} · ${plural(no.subacoes.length, "subação", "subações")}</p>
        ${no.subacoes.map(subHTML).join("")}</div>` : ""}
    </div>`;
  const metaHTML = no => {
    const chave = "meta:" + (no.item?.id || no.id);
    const cab = no.item ? cabecalhoHTML(no.item, !podeEditar(no.item))
      : `<div class="atualizacao-topo">
           <span class="atualizacao-codigo">${esc(codigos()[no.id] || "")}</span>
           <span class="tag tag-nivel">Meta de enquadramento</span>${odsChips({ ods: no.ods })}</div>
         <div class="atualizacao-titulo">${esc(no.titulo)}</div>
         <div class="atualizacao-meta-linha"><span>Reúne ações ainda sem meta-mãe própria; a edição é das ações abaixo.</span></div>`;
    return `<details class="atualizacao-meta" data-sanfona="${esc(chave)}"${no.item ? ` data-item-id="${esc(no.item.id)}"` : ""} style="${estiloEixo(no.eixo)}"${aberta(chave) ? " open" : ""}>
      <summary class="atualizacao-meta-cab">${cab}
        <span class="atualizacao-contagem-nivel">${plural(no.acoes.length, "ação", "ações")}</span>
        <span class="atualizacao-seta" aria-hidden="true"></span></summary>
      <div class="atualizacao-meta-corpo">
        ${no.item ? corpoHTML(no.item, !podeEditar(no.item)) : ""}
        <p class="atualizacao-indicador">Indicador/KPI da meta: ${no.indicador
          ? `${esc(no.indicador.codigo)} · ${esc(no.indicador.nome)}` : "a definir"}</p>
        ${no.acoes.length ? `<p class="atualizacao-nivel-rotulo">Ações desta meta</p>
        <div class="atualizacao-acoes">${no.acoes.map(acaoHTML).join("")}</div>` : ""}
      </div>
    </details>`;
  };
  $("#arvoreAtualizacao").innerHTML = arvore.eixos.map(e => {
    const chave = "eixo:" + e.id;
    const nAcoes = e.metas.reduce((a, m) => a + m.acoes.length, 0);
    const nSubs = e.metas.reduce((a, m) => a + m.acoes.reduce((b, x) => b + x.subacoes.length, 0), 0);
    return `<details class="atualizacao-eixo" data-sanfona="${esc(chave)}" style="${estiloEixo(e.id)}"${aberta(chave) ? " open" : ""}>
       <summary class="atualizacao-eixo-cab">
         <span class="tag tag-eixo" style="${estiloEixo(e.id)}">${esc(e.id)}</span>
         <span class="atualizacao-eixo-titulo">${esc(nomeEixo(e.id))}</span>
         <span class="atualizacao-contagem-nivel">${plural(e.metas.length, "meta", "metas")} · ${plural(nAcoes, "ação", "ações")}${nSubs ? " · " + plural(nSubs, "subação", "subações") : ""}</span>
         <span class="atualizacao-seta" aria-hidden="true"></span>
       </summary>
       <div class="atualizacao-eixo-corpo">${e.metas.map(metaHTML).join("")}</div>
     </details>`;
  }).join("");
  window.ConvergeCampos?.pintarTudo();
}

// ---------- início ----------
(async function () {
  const sess = await exigirLogin();
  if (!sess) return; // redirecionando para entrada.html
  S.user = sess.user; S.perfil = sess.perfil; S.papel = sess.papel;
  $("#btnSair").hidden = false;
  $("#btnSair").onclick = () => sair();
  if (!sess.papel) {
    $("#quem").textContent = sess.user.email + " · sem perfil";
    $("#atualizacaoQuem").innerHTML = `Sem acesso ao sistema: <b>${esc(sess.user.email)}</b> ainda não tem perfil liberado. Peça a liberação ao CGGI ou <a href="entrada.html">volte à página de entrada</a>.`;
    return;
  }
  const rotuloPapel = { admin: "administração — você edita tudo",
    secretaria: "secretaria — você vê e edita só o que compete à sua secretaria",
    visualizador: "visualização — você vê tudo, sem editar" }[sess.papel];
  $("#quem").textContent = `${sess.user.email} · ${rotuloPapel}`;
  try {
    S.fb = await firebase();
    S.fb.authM.onAuthStateChanged(S.fb.au, u => { if (!u) location.replace("entrada.html"); });
    await carregar();
  } catch (e) {
    $("#atualizacaoQuem").innerHTML =
      `<b>Não foi possível carregar o que você pode editar:</b> ${esc(e.message)}. Recarregue em instantes.`;
    return;
  }
  const editaveis = S.itens.filter(podeEditar);
  $("#atualizacaoQuem").innerHTML = S.papel === "visualizador"
    ? "Seu perfil é de <b>visualização</b>: nada aqui é editável para você. A consulta fica na gestão e na página principal."
    : `Você pode editar <b>${editaveis.length}</b> meta(s), ação(ões) e subação(ões)` +
      `${S.papel === "secretaria" ? ` da <b>${esc(uNome(S.perfil.secretaria))}</b>` : " de todas as secretarias"}. ` +
      "O andamento de cada ação/subação se atualiza no lugar especial dentro dela.";
  $("#atualizacaoFiltros").hidden = !editaveis.length;
  const selEixo = $("#eixoAtualizacao");
  selEixo.innerHTML = '<option value="">todos</option>' + S.eixos.map(e =>
    `<option value="${esc(e.id)}">${esc(e.id)} · ${esc(e.nome)}</option>`).join("");
  ["buscaAtualizacao", "eixoAtualizacao", "statusAtualizacao", "pendentesAtualizacao"]
    .forEach(id => $("#" + id).addEventListener("input", render));
  document.addEventListener("click", e => {
    const item = e.target.closest("[data-pendencia-item]");
    if (item) { abrirItemDaPendencia(item.dataset.pendenciaItem); return; }
    const sec = e.target.closest("[data-pendencia-secretaria]");
    if (sec) { $("#buscaAtualizacao").value = sec.dataset.pendenciaSecretaria; render(); return; }
    if (e.target.closest("[data-pendencias-mais]")) {
      mostrarTodasPendencias = !mostrarTodasPendencias; render();
    }
  });
  document.addEventListener("submit", e => {
    const form = e.target.closest("[data-andamento-form]");
    if (!form) return;
    e.preventDefault();
    salvarAndamento(form);
  });
  // Evidência e data viram obrigatórias (vermelho) só ao marcar Feito.
  document.addEventListener("change", e => {
    const sel = e.target.closest("[data-andamento-status]");
    if (!sel) return;
    const form = sel.closest("form"), feitoAgora = sel.value === "concluido";
    const evidencia = form.querySelector("[data-andamento-evidencia]");
    const data = form.querySelector("[data-andamento-data]");
    evidencia.required = feitoAgora;
    data.required = feitoAgora;
    if (feitoAgora && !data.value) data.value = HOJE;
    window.ConvergeCampos?.pintarRaiz(form);
  });
  document.addEventListener("toggle", e => {
    const d = e.target.closest?.("[data-sanfona]");
    if (!d) return;
    if (d.open) sanfonasAbertas.add(d.dataset.sanfona);
    else sanfonasAbertas.delete(d.dataset.sanfona);
  }, true);
  render();
})();
