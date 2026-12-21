// Lançamento de metas — Projeto Converge.
//
// Segurança em duas camadas:
// 1. esta tela só libera o formulário para usuário logado com custom claim
//    admin == true (checagem de conveniência, para não deixar lançar à toa);
// 2. quem decide de verdade são as regras do Firestore (firestore.rules):
//    coleção `metas` só aceita leitura/escrita de admin. Sem claim, a
//    gravação é recusada pelo servidor, mesmo chamando a API direto.
import { irParaEntrada, sair, ADMIN_EMAILS } from "./js/acesso.js";
import { avisar } from "./js/alerta.js";
import { carregarListas, selectHTML, ligarOutro, valorSelecionavel, gerarObjetivoPublico } from "./js/referencias.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, signOut, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, getDocs, serverTimestamp, doc, getDoc, writeBatch,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
const P = window.ConvergePadrao;
const app = initializeApp(window.CONVERGE_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

let usuarioAdmin = null, maesLancamento = [];
// Mãe conforme o nível: ação só de meta, subação só de ação (senão nasce órfã
// na árvore: meta_pai apontando para ação / acao_pai apontando para meta).
function desenharMaes() {
  const nivel = $("#meta-nivel").value;
  $("#rotulo-pai").hidden = nivel === "meta";
  const quer = nivel === "acao" ? "meta" : "acao";
  $("#meta-pai").innerHTML = `<option value="">Sem mãe (avulsa no eixo)</option>` +
    maesLancamento.filter(i => (i.nivel || "acao") === quer)
      .map(i => { const cod = P.mapaCodigos(maesLancamento, [])[i.id] || i.codigo_padrao || i.id;
        return `<option value="${i.id}" data-nivel="${i.nivel || "acao"}" data-eixo="${i.eixo || ""}" data-meta-pai="${i.meta_pai || ""}">${i.nivel === "meta" ? "Meta" : "Ação"} ${cod} — ${String(P.tituloClaro(i)).slice(0, 70).replaceAll('"', "&quot;")}</option>`; }).join("");
}

function mostrarAcesso(texto) {
  $("#estado-acesso").textContent = texto;
}

function liberarFormulario(liberado) {
  $("#salvar-meta").disabled = !liberado;
  document.querySelectorAll("#form-meta input, #form-meta select, #form-meta textarea")
    .forEach(campo => { campo.disabled = !liberado; });
}

// Compromissos e secretarias vêm só do Firestore (leitura pública). Sem JSON
// de reserva: se o banco estiver vazio, a tela avisa e não lança nada.
async function carregarOpcoes() {
  const ler = async nome => {
    const snap = await getDocs(collection(db, nome));
    if (snap.empty) throw new Error(`a coleção "${nome}" está vazia no Firebase — faça a importação em admin.html`);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) ||
        String(a.codigo ?? a.id).localeCompare(String(b.codigo ?? b.id), "pt-BR", { numeric: true }));
  };
  const [compromissosBrutos, secretariasBrutas] = await Promise.all([ler("compromissos"), ler("secretarias")]);
  // Ignora documento parcial ou do modelo antigo (sem código/nome), para a lista não mostrar "undefined".
  const compromissos = compromissosBrutos.filter(c => c.codigo && c.titulo);
  const secretarias = secretariasBrutas.filter(s => (s.codigo || s.id) && s.nome && s.tipo)
    .map(s => ({ ...s, codigo: P.codigoSecretaria(s.codigo || s.id || s.nome),
      nome: P.nomeSecretaria(s.codigo || s.id || s.nome) }))
    .sort((a, b) => (P.NUMERO_SECRETARIA[a.codigo.split(":")[0]] || "99")
      .localeCompare(P.NUMERO_SECRETARIA[b.codigo.split(":")[0]] || "99")
      || a.codigo.localeCompare(b.codigo));
  if (!compromissos.length || !secretarias.length) throw new Error("compromissos ou secretarias incompletos no Firebase — confira em admin.html");

  $("#meta-compromisso").innerHTML =
    `<option value="">Selecione o compromisso…</option>` +
    compromissos.map(c =>
      `<option value="${c.codigo}" data-titulo="${(c.titulo ?? "").replaceAll('"', "&quot;")}">` +
      `${c.codigo} — ${c.titulo ?? ""}</option>`).join("");
  // Selecionáveis: listas de referência (config/listas ou padrão embutido), eixos, mães.
  const listas = await carregarListas({ getDoc, doc }, db);
  // KPI padrão: só seleção entre cadastrados em Cadastros; variáveis automáticas.
  const kpisCad = (listas.indicadores_kpi_detalhe || []).filter(k => k.nome);
  window.__kpisCadastrados = kpisCad;
  $("#meta-kpi-nome").innerHTML = `<option value="">— sem KPI —</option>` + kpisCad.map(k =>
    `<option value="${k.nome.replaceAll('"', "&quot;")}">${k.nome}</option>`).join("");
  $("#meta-kpi-nome").addEventListener("change", ev => {
    const c = kpisCad.find(k => k.nome === ev.target.value);
    $("#meta-kpi-vars").textContent = c
      ? ([c.unidade, c.fonte, c.periodicidade, c.variaveis].filter(Boolean).join(" · ")
        || "sem unidade/fonte/periodicidade no cadastro")
      : "unidade, fonte, periodicidade e variáveis vêm do cadastro";
  });
  $("#meta-ods-lista").innerHTML = Object.entries(P.ODS_NOME).map(([n, nome]) =>
    `<label><input type="checkbox" data-meta-ods="${n}"> ODS ${n} · ${nome}</label>`).join(" ");
  $("#meta-compromisso").addEventListener("change", ev => {
    const padrao = P.odsPadrao({ compromisso: ev.target.value });
    document.querySelectorAll("[data-meta-ods]").forEach(c => { c.checked = padrao.includes(+c.dataset.metaOds); });
  });
  ligarOutro($("#form-meta"));
  $("#dl-secretarios").innerHTML = (listas.secretarios || []).map(n => `<option value="${String(n).replaceAll('"', "&quot;")}">`).join("");
  $("#meta-grupos-lista").innerHTML = (listas.grupos || []).map(g =>
    `<label><input type="checkbox" data-grupo="${g}"> ${g}</label>`).join(" ");
  try {
    const cfg = await getDoc(doc(db, "config", "acompanhamento"));
    const eixos = cfg.exists() ? (cfg.data().eixos || []) : [];
    $("#meta-eixo").innerHTML = `<option value="">Herdar do compromisso</option>` +
      eixos.map(e => `<option value="${e.id}">${e.id} · ${e.nome}</option>`).join("");
    const snap = await getDocs(collection(db, "itens"));
    maesLancamento = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(i => i.titulo && i.nivel !== "subacao" && !i.teste)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
    desenharMaes();
  } catch (e) { console.info("Eixos/mães indisponíveis:", e.message); }
  $("#meta-nivel").addEventListener("change", desenharMaes);
  desenharMaes(); // nível inicial é ação: seletor de mãe já visível
  $("#meta-secretaria").innerHTML =
    `<option value="">Selecione a secretaria…</option>` +
    secretarias
      .map(s => `<option value="${s.codigo}">${P.rotuloSecretaria(s.codigo)}</option>`).join("");
}

onAuthStateChanged(auth, async usuario => {
  usuarioAdmin = null;
  $("#sair").hidden = !usuario;
  if (!usuario) { try{localStorage.removeItem("converge-sessao")}catch(e){} liberarFormulario(false); irParaEntrada("lancamento.html"); return; }
  document.documentElement.classList.remove("aguardando-acesso");
  // Admin = custom claim (modelo antigo) OU perfil "admin" em usuarios/{email}
  // (mesmo perfil do acompanhamento). As regras do Firestore aceitam os dois.
  const token = await usuario.getIdTokenResult(true);
  let perfilAdmin = false;
  try {
    const p = await getDoc(doc(db, "usuarios", usuario.email.toLowerCase()));
    perfilAdmin = ADMIN_EMAILS.includes(usuario.email.toLowerCase())
      || (p.exists() && p.data().perfil === "admin" && (!p.data().status || p.data().status === "ativo"));
    var perfilAtual = p.exists() ? p.data().perfil : null;
  } catch (e) { console.info("Sem leitura do perfil:", e.message); }
  if (token.claims.admin === true || perfilAdmin) {
    usuarioAdmin = usuario;
    liberarFormulario(true);
    mostrarAcesso(`Logado como ${usuario.email} (administrador). Formulário liberado.`); carregarOpcoesUmaVez();
  } else {
    liberarFormulario(false);
    mostrarAcesso(perfilAtual === "visualizador"
      ? `Logado como ${usuario.email} (visualizador): você pode ver tudo no sistema, sem editar, excluir ou incluir. Lançar meta é só para administradores.`
      : `Logado como ${usuario.email}, mas sem permissão de administrador. Lançar meta é só para administradores.`);
  }
});


$("#sair").addEventListener("click", () => sair()); // limpa marca e caches

// Lançamento grava direto no ACOMPANHAMENTO (coleções itens + itens_privado), no mesmo
// modelo dos 150 itens. Antes gravava em `metas`, que nenhuma tela lia (lote 023).
$("#form-meta").addEventListener("submit", async evento => {
  evento.preventDefault();
  const estado = $("#estado-salvar");
  if (!usuarioAdmin) { estado.textContent = "Bloqueado: é preciso estar logado como administrador."; return; }
  const compromisso = $("#meta-compromisso"), secretaria = $("#meta-secretaria");
  const codigo = compromisso.value, feito = $("#meta-status").value === "concluida";
  const evidencia = $("#meta-evidencia").value.trim();
  if (feito && !evidencia) { estado.textContent = "Para lançar como concluída, informe a evidência."; return; }
  if (!codigo || !secretaria.value || !$("#meta-descricao").value.trim()) {
    estado.textContent = "Informe compromisso, secretaria e título."; return; }
  const nivel = $("#meta-nivel").value, paiSel = $("#meta-pai").selectedOptions[0];
  const paiId = nivel === "meta" ? "" : $("#meta-pai").value;
  if (paiId && paiSel?.dataset.nivel !== (nivel === "acao" ? "meta" : "acao")) {
    estado.textContent = nivel === "acao" ? "A mãe de uma ação tem de ser uma meta." : "A mãe de uma subação tem de ser uma ação.";
    return; }
  const grupos = $("#meta-visibilidade").value === "grupos"
    ? [...new Set([...document.querySelectorAll("[data-grupo]:checked")].map(x => x.dataset.grupo)
        .concat($("#meta-grupos").value.split(",").map(x => x.trim()).filter(Boolean)))] : [];
  if ($("#meta-visibilidade").value === "grupos" && !grupos.length) {
    estado.textContent = "Visibilidade por grupos exige ao menos um grupo."; return; }
  $("#salvar-meta").disabled = true;
  estado.textContent = "Salvando no acompanhamento…";
  try {
    // Herda eixo, indicadores e ODS do compromisso (e do item PG-<código>, quando existir).
    const [c, pg] = await Promise.all([getDoc(doc(db, "compromissos", codigo)), getDoc(doc(db, "itens", "PG-" + codigo))]);
    const cd = c.exists() ? c.data() : {}, pgd = pg.exists() ? pg.data() : {};
    const id = "LM-" + Date.now().toString(36).toUpperCase();
    const agora = new Date().toISOString();
    const item = {
      origem: "lancamento", compromisso: codigo, titulo: $("#meta-descricao").value.trim(),
      secretaria: P.codigoSecretaria(secretaria.value), corresponsaveis: [],
      nivel,
      meta_pai: nivel === "acao" && paiId ? paiId : nivel === "subacao" && paiId ? (paiSel.dataset.metaPai || null) : null,
      acao_pai: nivel === "subacao" && paiId ? paiId : null,
      eixo: $("#meta-eixo").value || paiSel?.dataset.eixo || pgd.eixo || null, indicadores: (cd.indicadores || []).map(x => String(x).split(" ")[0]),
      ods: [...document.querySelectorAll("[data-meta-ods]:checked")].map(x => +x.dataset.metaOds), ods_status: "selecionada", prazo: $("#meta-prazo").value || null,
      // Evidência esperada (não feita) não é evidência registrada.
      status: feito ? "concluido" : "nao_iniciado", percentual: feito ? 100 : 0, tem_evidencia: feito && !!evidencia,
      teste: false, observacao: [$("#meta-observacoes").value.trim(),
        !feito && evidencia ? "Evidência esperada: " + evidencia : ""].filter(Boolean).join(" ") || null, atualizado_em: agora, criado_em: agora,
      valor_disponibilizado: $("#meta-valor").value === "" ? null : +$("#meta-valor").value,
      secretario_responsavel: $("#meta-secretario").value.trim() || null,
      visibilidade: $("#meta-visibilidade").value,
      grupos,
      kpis: (() => { const c = (window.__kpisCadastrados || [])
          .find(k => k.nome === $("#meta-kpi-nome").value);
        return c ? [{ nome: c.nome, unidade: c.unidade || null, fonte: c.fonte || null,
          periodicidade: c.periodicidade || null, variaveis: c.variaveis || null,
          linha_base: $("#meta-kpi-base").value === "" ? null : +$("#meta-kpi-base").value,
          meta: $("#meta-kpi-meta").value === "" ? null : +$("#meta-kpi-meta").value,
          valor_atual: null }] : []; })(),
    };
    if (!item.ods.length) item.ods = P.odsValidas(cd.ods).length ? P.odsValidas(cd.ods)
      : P.odsValidas(pgd.ods).length ? P.odsValidas(pgd.ods) : P.odsPadrao(item);
    // Padrão obrigatório de meta nova (Diego 21/12/2026).
    if (nivel === "meta") {
      const erros = P.validarMetaNova(item, maesLancamento);
      if (erros.length) { estado.textContent = "Meta nova fora do padrão: " + erros.join("; ") + "."; return; }
    }
    item.codigo_padrao = nivel === "meta" ? P.proximoCodigoMeta(item.eixo, maesLancamento)
      : (P.mapaCodigos([...maesLancamento, { id, ...item }], [])[id] || null);
    item.objetivo_publico = gerarObjetivoPublico(item); // finalidade pública, nunca o prêmio
    const lote = writeBatch(db);
    lote.set(doc(db, "itens", id), item);
    lote.set(doc(db, "itens_privado", id), { responsavel_nome: $("#meta-responsavel").value.trim() || null, responsavel_email: null, prioridade: null, evidencia: feito ? evidencia : null, responsaveis: [] });
    lote.set(doc(collection(db, "itens_privado", id, "historico")), { data: serverTimestamp(), quem: usuarioAdmin.email, mudanca: { criado: true, status: item.status }, nota: "lançado por lancamento.html" });
    await lote.commit();
    avisar("Meta/ação lançada", `${id} ligado ao compromisso ${codigo}`, { email: usuarioAdmin.email });
    estado.textContent = `Lançado no acompanhamento como ${item.codigo_padrao || id}, ligado ao compromisso ${codigo}.`;
    evento.target.reset(); desenharMaes();
  } catch (e) {
    estado.textContent = e.code === "permission-denied"
      ? "O Firestore recusou a gravação (sem permissão). Confira o perfil admin em usuarios/{e-mail} e as regras publicadas."
      : `Não consegui salvar: ${e.message}`;
  } finally {
    $("#salvar-meta").disabled = !usuarioAdmin;
  }
});

liberarFormulario(false);
let opcoesCarregadas = false;
function carregarOpcoesUmaVez() {
  if (opcoesCarregadas) return; opcoesCarregadas = true;
  carregarOpcoes().catch(e => {
    $("#estado-salvar").textContent = `Não consegui carregar compromissos/secretarias: ${e.message}`;
  });
}
