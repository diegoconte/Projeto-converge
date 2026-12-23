// Projeto Converge – gestão restrita (a visão pública está compilada em index.html#tmetas;
// acompanhamento.html sem ?gestao=1 redireciona para lá). Plano de Governo: consumo interno.
// Dados: só Firestore — `itens`, `secretarias`, `compromissos` e `config/acompanhamento` (eixos e ODS). Sem arquivo de reserva.
// Dados restritos: Firestore coleção `itens_privado/{id}` (responsável, prioridade, evidência, histórico)
// e perfis em `usuarios/{email}` = { perfil: "admin" | "secretaria", secretaria: "SMS" }.
// Configuração do Firebase: js/firebase-config.js deve exportar `firebaseConfig` (o mesmo da lancamento.html).

import { exigirLogin, sair } from "./acesso.js";
import { avisar } from "./alerta.js";
import { carregarListas, selectHTML, ligarOutro, valorSelecionavel, LISTAS_PADRAO, objetivoPublicoDe, gerarObjetivoPublico, finalidadePremio } from "./referencias.js";
const P = window.ConvergePadrao;
const FBV = "https://www.gstatic.com/firebasejs/10.12.2/";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// Data LOCAL (Brasília), não UTC: com toISOString, depois das 21h o sistema já "vivia" no dia seguinte
// e marcava atraso um dia antes.
const HOJE = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)(new Date());

// Cores das unidades – ESPECIFICACAO-VISUAL-v2.md, seção 2
const COR = { GAB: ["#262262", "#fff"], SGG: ["#3d3aa0", "#fff"], SEPLAG: ["#0d4527", "#fff"], SMF: ["#37474f", "#fff"], SMA: ["#546e7a", "#fff"],
  SMDSH: ["#00695c", "#fff"], SMDR: ["#4e6b1a", "#fff"], SMDE: ["#0d5876", "#fff"], SMS: ["#1f6b3a", "#fff"], SME: ["#8a6500", "#fff"],
  SMECJL: ["#c9a227", "#1d1b3a"], SMILT: ["#1f3fbf", "#fff"] };
const STATUS = { nao_iniciado: "Não feito", em_andamento: "Não feito", concluido: "Feito", atrasado: "Atrasado", suspenso: "Suspenso" }; // binário; "em_andamento" é legado
const DEST = {
  acompanhamento: ["Acompanhamento (cobrável)", "#1f6b3a", "Entrega, resultado ou estudo: vira item com prazo, responsável e evidência."],
  principio: ["Princípio do plano", "#262262", "Diretriz que orienta as ações. Não vira meta."],
  indicador_de_servico: ["Indicador de serviço", "#546e7a", "Rotina ou manutenção: acompanhada por indicador do serviço, não por entrega."],
  contrapartida: ["Contrapartida", "#b8860b", "Parceria ou incentivo: cobra-se a contrapartida e o repasse, não o resultado do parceiro."],
  decisao_cggi: ["Decisão do CGGI", "#37474f", "Meta/ação a revisar ou retirar, conforme decisão do Comitê."]
};

const S = { listas: LISTAS_PADRAO, itens: [], eixos: [], sec: {}, comp: [], priv: {}, user: null, perfil: null, fb: null, fonte: "", usuarios: [], soOSeu: true };
// Restrição entre secretarias (Diego 23/12/2026): ligada (padrão), secretaria
// vê/edita SÓ o seu em gestão, mapa, busca e Plano interno — grupo e
// corresponsável não abrem outra secretaria. Admin e visualizador veem tudo.
// Interruptor no Admin (config/acesso); desligado volta a visibilidade antiga.
const ctxAcesso = () => ({ papel: S.perfil?.perfil || null, secretaria: S.perfil?.secretaria || null,
  grupos: S.perfil?.grupos || [], soOSeu: S.soOSeu });
const restrita = () => P.restrita(S.perfil?.perfil, S.soOSeu);
const visOf = i => i.visibilidade || "publico";
const podeVer = i => P.podeVerItem(i, S.itens, ctxAcesso());
const visiveis = arr => P.filtrarVisiveis(arr, ctxAcesso());
const uKey = u => P.codigoSecretaria(u).split(":")[0];
const uNome = u => u ? P.rotuloSecretaria(u) : "Sem unidade";
const uCurto = u => P.rotuloSecretaria(u);
const chip = u => { const [c, t] = COR[uKey(u)] || ["#546e7a", "#fff"]; return `<span class="ch" style="--c:${c};--ct:${t}">${esc(uCurto(u))}</span>`; };
const stOf = i => i.status === "concluido" ? "concluido" : i.status === "suspenso" ? "suspenso"
  : (i.prazo && String(i.prazo).slice(0, 10) < HOJE) ? "atrasado" : "nao_iniciado"; // legado em_andamento/atrasado = não feito
// Selo oficial ODS (ONU, link público) + chip numerado colorido como reserva se a imagem falhar.
const ODS_IMG = n => `https://sdgs.un.org/sites/default/files/goals/E_SDG_Icons-${String(n).padStart(2, "0")}.jpg`;
const odsChips = v => (v || []).map(n => { const o = (S.ods || []).find(x => x.numero === n) || { nome: P.ODS_NOME[n] };
  return `<span class="ods-chip ods-${n}" title="ODS ${n}${o ? " · " + esc(o.nome) : ""}"><img class="ods-img" src="${ODS_IMG(n)}" alt="" loading="lazy" onerror="this.remove()">ODS ${n}</span>`; }).join("");
// Andamento (decisão do Diego, 18/12/2026): a folha é binária (feito/não
// feito, percentual gravado 0/100); quem tem filhas mostra percentual
// numérico calculado de baixo para cima, peso igual, nunca digitado nem
// gravado — 1 de 5 subações feitas = ação 20% concluída.
const feito = i => i.status === "concluido";
const NIVEL = { meta: "Meta", acao: "Ação", subacao: "Subação" };
const nivelNome = i => NIVEL[i.nivel] || "Ação";
// Filhas diretas: meta -> ações (meta_pai); ação -> subações (acao_pai).
const filhasDe = i => S.itens.filter(x => i.nivel === "meta" ? (x.meta_pai === i.id && x.nivel !== "subacao") : x.acao_pai === i.id);
const odsDe = i => P.odsEfetivas(i, S.itens);
let _codigos = null;
const codigos = () => { if (_codigos && _codigos.n === S.itens.length) return _codigos.mapa;
  const porId = Object.fromEntries(S.itens.map(i => [i.id, i]));
  const mapa = P.mapaCodigos(S.itens, [...new Map(S.itens.filter(i => i.nivel !== "meta"
    && !(i.meta_pai && porId[i.meta_pai]?.nivel === "meta")
    && (i.nivel !== "subacao" || !porId[i.acao_pai]))
    .map(i => { const g = P.grupoDe(i); return [g.id, g]; })).values()]);
  _codigos = { n: S.itens.length, mapa }; return mapa; };
const codDe = i => codigos()[i.id] || i.codigo_padrao || i.id;
const titDe = i => P.tituloClaro(i);
// Árvore de processo (Diego 21/12/2026): eixo → meta → ação → subação,
// recuo por nível, nada solto fora da meta (órfão sob enquadramento).
// Indicador/KPI é atributo da meta, não nível da árvore.
const indicadorDe = i => P.indicadorDe(i, S.itens, []);
const rotuloIndicador = ind => ind ? `Indicador/KPI da meta: ${ind.codigo} · ${ind.nome}` : "Indicador/KPI da meta: a definir";
function caminhoArvore(i) {
  const porId = Object.fromEntries(S.itens.map(x => [x.id, x]));
  const eixo = (S.eixos || []).find(e => e.id === i.eixo);
  const partes = [eixo ? `Eixo ${eixo.id.replace(/^E/, "")} · ${eixo.nome}` : (i.eixo ? `Eixo ${String(i.eixo).replace(/^E/, "")}` : "Sem eixo definido")];
  const meta = i.nivel === "meta" ? i : porId[i.meta_pai];
  const acao = i.nivel === "subacao" ? porId[i.acao_pai] : null;
  if (i.nivel !== "meta") {
    if (meta && meta.nivel === "meta") partes.push(`Meta ${codDe(meta)}`);
    else partes.push(`Meta ${codDe(P.grupoDe(acao || i))} (enquadramento)`);
  }
  if (i.nivel === "subacao") partes.push(acao && acao.nivel !== "meta" ? `Ação ${codDe(acao)}` : "Ação de enquadramento");
  partes.push(`${nivelNome(i)} ${codDe(i)}`);
  return partes.join(" → ");
}
const recuoNivel = i => i.nivel === "meta" ? 1 : i.nivel === "subacao" ? 3 : 2;
// Lista em árvore eixo → meta → ação → subação. Item filtrado continua sob
// sua meta (real ou de enquadramento); indicador aparece só como atributo.
function listaArvoreHTML(itens, restrito) {
  const visiveis = new Set(itens.map(i => i.id));
  const arvore = P.montarArvore(S.itens, [], i => visiveis.has(i.id));
  const nomeEixo = id => { const e = (S.eixos || []).find(x => x.id === id);
    return e ? `Eixo ${e.id.replace(/^E/, "")} · ${e.nome}` : (id === "SEM" ? "Sem eixo definido" : `Eixo ${String(id).replace(/^E/, "")}`); };
  const itemHTML = i => `<div class="arvore-item" style="margin-left:${recuoNivel(i) * 22}px">${card(i, restrito)}</div>`;
  const acaoHTML = no => (no.item ? itemHTML(no.item)
      : `<h5 class="arvore-nivel arvore-nivel-acao" style="margin-left:44px">Ação de enquadramento · ${esc(no.titulo)}</h5>`)
    + no.subacoes.map(itemHTML).join("");
  const metaHTML = no => `<section class="arvore-meta">
      ${no.item ? itemHTML(no.item)
        : `<h4 class="arvore-nivel arvore-nivel-meta" style="margin-left:22px">Meta ${esc(codDe(no))} (enquadramento) · ${esc(no.titulo)}</h4>`}
      <p class="small" style="margin-left:22px">${esc(rotuloIndicador(no.indicador))}</p>
      <div class="arvore-lista">${no.acoes.map(acaoHTML).join("")}</div></section>`;
  return arvore.eixos.map(e => `<section class="arvore-eixo">
      <h4 class="arvore-nivel arvore-nivel-eixo">${esc(nomeEixo(e.id))}</h4>
      ${e.metas.map(metaHTML).join("")}</section>`).join("");
}
const temFilhas = id => { const i = S.itens.find(x => x.id === id); return i ? filhasDe(i).length > 0 : false; };
// Andamento binário sobe: subação feito/não; ação = % das subações; meta = média das ações.
function pctOf(i, prof = 0) {
  const f = prof < 4 ? filhasDe(i) : [];
  return f.length ? Math.round(f.reduce((a, x) => a + pctOf(x, prof + 1), 0) / f.length) : (feito(i) ? 100 : 0);
}
// Unidades de contagem = folhas da hierarquia (subações, ações sem subações, metas sem ações):
// nada conta em dobro e nenhuma meta some do percentual.
// Folha = sem filhas na base carregada. Recorte por eixo/secretaria não
// transforma mãe em folha (senão ela conta num recorte e as filhas noutro).
const unidades = arr => arr.filter(i => !filhasDe(i).length);
const pctAcoes = arr => { const a = unidades(arr);
  return a.length ? Math.round(a.filter(feito).length / a.length * 100) : 0; };
const contFeitas = arr => { const a = unidades(arr); return `${a.filter(feito).length} de ${a.length}`; };
const seloPlano = i => i && i.origem === "plano_governo"
  ? `<span class="selo-plano" title="Meta pactuada no Plano de Governo">Pactuada no Plano de Governo</span>` : "";
const stChip = i => { const s = stOf(i); return `<span class="st st-${s}">${STATUS[s]}</span>`; };
// Selo de exibição: pai com filhas mostra o percentual, não o binário gravado.
const stChipExibicao = i => { const f = filhasDe(i); if (!f.length) return stChip(i);
  const p = pctOf(i);
  if (p === 100) return `<span class="st st-concluido">Feito (100%)</span>`;
  if (p > 0) return `<span class="st st-parcial">${p}% concluído</span>`;
  if (i.status === "suspenso") return `<span class="st st-suspenso">Suspenso (0%)</span>`;
  if (stOf(i) === "atrasado") return `<span class="st st-atrasado">Prazo vencido (0%)</span>`;
  return `<span class="st st-nao_iniciado">Não feito (0%)</span>`; };
const andamentoTxt = i => { const f = filhasDe(i), p = pctOf(i);
  return f.length ? `${p}% concluído · ${f.filter(x => pctOf(x) === 100).length} de ${f.length} ${i.nivel === "meta" ? "ações" : "subações"} totalmente feitas`
    : feito(i) ? "Feito (100%)" : i.status === "suspenso" ? "Suspenso (0%)" : "Não feito (0%)"; };
const diasAtraso = i => Math.max(0, Math.round((new Date(HOJE) - new Date(i.prazo)) / 864e5));
const fmtData = d => d ? d.split("-").reverse().join("/") : "sem prazo";
// Referência da entrega visível no card, na lista e no modal (Diego
// 21/12/2026): o que foi comprado/entregue, quando, valor, empenho e
// notícia clicável. Vale para RETRO e qualquer item com esses campos.
const urlSegura = u => /^https?:\/\//i.test(String(u || "")) ? String(u) : "";
const fmtValorRef = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function referenciaEntregaHTML(i, detalhada = false) {
  if (!i) return "";
  const links = P.linksNoticiaAuditados(i, [...new Set([i.link_noticia, ...(Array.isArray(i.links_noticia) ? i.links_noticia : [])].map(urlSegura).filter(Boolean))]);
  const valor = i.valor_investido === null || i.valor_investido === undefined || i.valor_investido === "" || isNaN(+i.valor_investido) ? null : +i.valor_investido;
  const temReferencia = !!(i.data_conclusao || i.referencia_empenho || links.length || (valor !== null && valor > 0) || i.situacao_proposta || i.cruzamento);
  if (!temReferencia && !i.entregavel) return "";
  const entregue = i.entregavel || i.observacao || i.titulo;
  const linhas = [
    entregue ? `<span><b>O que foi comprado/entregue:</b> ${esc(entregue)}</span>` : "",
    `<span><b>Quando:</b> ${i.data_conclusao ? fmtData(String(i.data_conclusao).slice(0, 10)) : "data de conclusão não registrada"}</span>`,
    valor !== null && valor > 0 ? `<span><b>Valor investido:</b> ${fmtValorRef(valor)}</span>` : "",
    i.referencia_empenho ? `<span><b>Empenho:</b> ${esc(i.referencia_empenho)}</span>` : "",
    links.length ? `<span><b>Notícia:</b> <a href="${esc(links[0])}" target="_blank" rel="noopener">abrir notícia da entrega</a>${links.length > 1 ? ` <span class="small">(+${links.length - 1} relacionada(s) no detalhe)</span>` : ""}</span>` : "",
  ].filter(Boolean);
  const extras = detalhada ? [
    i.situacao_proposta ? `<span><b>Situação registrada:</b> ${esc(i.situacao_proposta)}</span>` : "",
    i.cruzamento ? `<span><b>Cruzamento:</b> ${esc(i.cruzamento)}</span>` : "",
    links.length > 1 ? `<span><b>Notícias relacionadas:</b> ${links.slice(1).map((u, n) => `<a href="${esc(u)}" target="_blank" rel="noopener">notícia ${n + 2}</a>`).join(" · ")}</span>` : "",
  ].filter(Boolean) : [];
  return `<div class="referencia-entrega${detalhada ? " referencia-detalhada" : ""}"><b class="referencia-titulo">Referência da entrega</b>${[...linhas, ...extras].join("")}</div>`;
}
const mesExecucao = i => feito(i) ? (mesDe(i.data_conclusao) || mesDe(i.atualizado_em)) : null;

// ---------- dados ----------

async function initFirebase() {
  try {
    const { firebaseConfig } = await import("./firebase-config.js");
    const [app, fs, auth] = await Promise.all([import(FBV + "firebase-app.js"), import(FBV + "firebase-firestore.js"), import(FBV + "firebase-auth.js")]);
    const a = app.initializeApp(firebaseConfig);
    S.fb = { fs, auth, db: fs.getFirestore(a), au: auth.getAuth(a) };
  } catch (e) { S.fb = null; console.info("Firebase indisponível; usando JSON local.", e.message); }
}

// Cache curto: 1 hora (?atualizar=1 força; logado sempre lê o atual).
// O cache guarda a base de apoio junto com os itens e tem versão: cache de outra versão é descartado.
// Se o Firebase falhar, usa o último cache válido (de qualquer dia), avisando a data.
const CACHE_ACOMP = "converge-acomp-v5"; // v5: restrição entre secretarias; v4 tinha a base inteira
try { localStorage.removeItem("converge-acomp-v4"); } catch (e) {}
const CACHE_MS = 60 * 60 * 1000; // 1 hora
const itemValido = i => i && typeof i.id === "string" && typeof i.titulo === "string" && i.titulo && typeof i.origem === "string";
function lerCacheAcomp() { try { const c = JSON.parse(localStorage.getItem(CACHE_ACOMP) || "null");
  // Cache só vale para o mesmo escopo (papel+secretaria+restrição) que gravou.
  return c && c.versao === 5 && Array.isArray(c.itens) && c.base
    && c.escopo === `${S.perfil?.perfil}|${S.perfil?.secretaria || ""}|${S.soOSeu}` ? c : null; } catch (e) { return null; } }
function salvarCacheAcomp() { try { localStorage.setItem(CACHE_ACOMP, JSON.stringify({ versao: 5, dia: HOJE, salvoEm: Date.now(),
  escopo: `${S.perfil?.perfil}|${S.perfil?.secretaria || ""}|${S.soOSeu}`,
  itens: S.itens, base: { sec: S.sec, comp: S.comp, eixos: S.eixos, ods: S.ods } })); } catch (e) {} }
function usarCache(c, motivo) { S.salvoEm = c.salvoEm || null; S.itens = visiveis(c.itens); Object.assign(S.sec, c.base.sec);
  S.comp = restrita() ? c.base.comp.filter(x => P.ehDaSecretariaRegistro(S.perfil.secretaria, x)) : c.base.comp;
  S.eixos = c.base.eixos; S.ods = c.base.ods; S.fonte = motivo; }
try { ["converge_itens", "converge_itens_v2"].forEach(k => localStorage.removeItem(k)); } catch (e) {} // caches antigos

async function carregarItens() {
  const { fs, db } = S.fb;
  let snap;
  if (restrita()) {
    // Só o seu: coleção inteira/"publico"/grupos trariam outra secretaria
    // (e são negados pelas regras novas).
    const meus = await P.lerItensDaSecretaria(fs, db, S.perfil.secretaria);
    snap = { empty: !meus.length, docs: meus.map(i => ({ id: i.id, data: () => i })) };
  } else try { snap = await fs.getDocs(fs.collection(db, "itens")); }
  catch (e) {
    // Regras de visibilidade: quem não é admin lê públicos + os dos seus grupos.
    const partes = [await fs.getDocs(fs.query(fs.collection(db, "itens"), fs.where("visibilidade", "==", "publico")))];
    if (S.perfil?.perfil === "secretaria" && S.perfil.secretaria) {
      const valores = [...new Set([S.perfil.secretaria,
        P.codigoSecretaria(S.perfil.secretaria), P.nomeSecretaria(S.perfil.secretaria)].filter(Boolean))];
      for (const campo of ["secretaria", "secretaria_codigo"])
        for (const v of valores) try {
          partes.push(await fs.getDocs(fs.query(fs.collection(db, "itens"), fs.where(campo, "==", v))));
        } catch (e2) { console.info("Itens da secretaria indisponíveis:", e2.message); }
    }
    const grupos = ((S.perfil || {}).grupos || []).slice(0, 10);
    // Consulta de grupos negada não pode derrubar a carga inteira.
    if (grupos.length) try {
      partes.push(await fs.getDocs(fs.query(fs.collection(db, "itens"), fs.where("grupos", "array-contains-any", grupos))));
    } catch (e2) { console.info("Itens de grupos indisponíveis:", e2.message); }
    const vistos = new Map(); partes.forEach(p => p.docs.forEach(d => vistos.set(d.id, d)));
    snap = { empty: !vistos.size, docs: [...vistos.values()] };
  }
  if (snap.empty) throw new Error("a coleção de metas e ações está vazia");
  const todos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const validos = todos.filter(itemValido);
  S.itens = visiveis(validos); // defesa: mesmo se a consulta trouxer demais
  S.parciais = todos.length - validos.length; // parcial de verdade, sem contar o que a restrição escondeu
  if (S.parciais) console.warn(`${S.parciais} documento(s) parcial(is) em itens foram ignorados:`, todos.filter(i => !itemValido(i)).map(i => i.id));
  S.fonte = "Firebase";
}

// Base de apoio (secretarias, compromissos classificados, eixos, ODS) — também só no Firebase.
async function carregarBase() {
  const { fs, db } = S.fb;
  S.soOSeu = await P.lerConfigAcesso(fs, db); // interruptor antes de qualquer dado
  const lerComp = async () => restrita()
    ? { empty: false, docs: (await P.lerDaSecretaria(fs, db, "compromissos", S.perfil.secretaria, ["secretaria"]))
        .map(i => ({ id: i.id, data: () => i })) }
    : fs.getDocs(fs.collection(db, "compromissos"));
  const [sec, comp, cfg] = await Promise.all([fs.getDocs(fs.collection(db, "secretarias")), lerComp(), fs.getDoc(fs.doc(db, "config", "acompanhamento"))]);
  if (sec.empty || (!restrita() && comp.empty) || !cfg.exists()) throw new Error("a base (secretarias, compromissos ou config/acompanhamento) ainda não foi importada");
  sec.docs.forEach(d => { const x = d.data();
    const cod = P.codigoSecretaria(x.codigo || d.id || x.nome);
    if (cod) S.sec[cod] = { id: cod, codigo: cod, ...x, nome: P.nomeSecretaria(cod) }; });
  S.comp = comp.docs.map(d => d.data()).filter(c => c && c.codigo).map(c => ({ ...c, secretaria: c.secretaria_codigo ?? c.secretaria }))
    .filter(c => !restrita() || P.ehDaSecretariaRegistro(S.perfil.secretaria, c))
    .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), "pt-BR", { numeric: true }));
  const cf = cfg.data() || {};
  S.eixos = Array.isArray(cf.eixos) ? cf.eixos : []; S.ods = Array.isArray(cf.ods) ? cf.ods : [];
  S.listas = await carregarListas(fs, db);
}

// Carga completa: cache do dia → Firebase → último cache válido.
async function carregarTudo(forcarFirebase) {
  await P.carregarAuditoriaNoticias(); // notícia RETRO fora da auditoria não exibe
  const forcar = forcarFirebase || new URLSearchParams(location.search).has("atualizar");
  const cache = lerCacheAcomp();
  if (!forcar && cache && cache.salvoEm && Date.now() - cache.salvoEm < CACHE_MS) { usarCache(cache, "Firebase (cache de até 1h)"); return; }
  try {
    await Promise.race([(async () => { await carregarBase(); await carregarItens(); })(),
      new Promise((_, r) => setTimeout(() => r(new Error("o Firebase demorou para responder")), 10000))]);
    S.salvoEm = Date.now(); if (!S.user) salvarCacheAcomp();
  } catch (e) {
    if (cache) { usarCache(cache, `cópia salva em ${fmtData(cache.dia)} (o Firebase não respondeu agora)`); return; }
    throw e;
  }
}
function mostrarErro(e) {
  $("#erroMsg").textContent = e.message || String(e);
  $("#erroCodigo").textContent = e.code || "sem-codigo";
  const d = $("#dlgErro"); if (!d.open) d.showModal();
}
function falhaBase(e) { mostrarErro(e);
  document.getElementById("avisoBase")?.remove();
  document.querySelector("main").insertAdjacentHTML("afterbegin", `<p id="avisoBase" class="aviso" style="margin-top:18px"><b>Não foi possível ler a base no Firebase:</b> ${esc(e.message)}. Se ainda não foi importada, um administrador deve usar <a href="admin.html">admin.html</a>; se for conexão, recarregue em instantes.</p>`);
}

async function carregarPrivado() {
  S.priv = {};
  if (!S.fb || !S.user) return;
  const { fs, db } = S.fb;
  try {
    const snap = await fs.getDocs(fs.collection(db, "itens_privado"));
    snap.docs.forEach(d => S.priv[d.id] = d.data());
    return;
  } catch (e) { /* secretaria: a lista inteira é negada pelas regras */ }
  // Secretaria lê o privado só dos itens dela (regras): busca documento a
  // documento. Sem isso, evidência/responsável dela vinham vazios e salvar
  // uma edição apagava a evidência gravada.
  const meus = S.itens.filter(i => podeEditar(i));
  await Promise.all(meus.map(async i => {
    try {
      const d = await fs.getDoc(fs.doc(db, "itens_privado", i.id));
      if (d.exists()) S.priv[i.id] = d.data();
    } catch (e) {}
  }));
}

// ---------- visão pública ----------
function kpis(el, arr) {
  $(el).innerHTML = arr.map(([v, l, c]) => `<div class="${c || ""}"><b>${v}</b><span>${l}</span></div>`).join("");
}
function renderPub() {
  if (!document.querySelector("#pubKpi")) return; // visão pública mora em index.html#tmetas
  const I = visiveis(S.itens).filter(i => !i.teste || S.user); // demonstração só logado; privado/grupos conforme perfil
  const U = unidades(I), conc = U.filter(feito).length, atrasadas = U.filter(i => stOf(i) === "atrasado").length;
  const med = pctAcoes(I);
  kpis("#pubKpi", [[I.length, "metas e ações acompanhadas"], [I.filter(i => i.origem === "plano_governo").length, "do Plano de Governo"], [I.filter(i => i.origem === "premio_igma").length, "metodologia IGMA (indicadores)"], [`${conc}/${U.length}`, "entregas concluídas (folhas: subações, ações e metas sem filhas)", "k-ok"], [med + "%", "andamento (entregas concluídas ÷ total)"], [I.filter(i => !i.prazo).length, "sem prazo definido"]]);
  $("#pubEixos").innerHTML = S.eixos.map(e => { const x = I.filter(i => i.eixo === e.id); const p = pctAcoes(x);
    return `<div><span><b style="text-align:left;color:${corEixo(e.id)}">${e.id}</b> · ${esc(e.nome)}</span><div class="bar barra-eixo" style="${estiloEixo(e.id)}"><i style="width:${p}%"></i></div><b>${p}% · ${x.length}</b></div>`; }).join("");
  const us = [...new Set(I.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => (P.NUMERO_SECRETARIA[a] || "99").localeCompare(P.NUMERO_SECRETARIA[b] || "99"));
  $("#pubSec tbody").innerHTML = us.map(u => { const x = I.filter(i => uKey(i.secretaria) === u); const p = pctAcoes(x);
    return `<tr><td data-l="Unidade">${chip(u)}</td><td data-l="Metas e ações">${x.length}</td><td data-l="Concluídos">${contFeitas(x)}</td><td data-l="Andamento médio">${p}%</td></tr>`; }).join("");
  const cont = {}; I.forEach(i => odsDe(i).forEach(n => cont[n] = (cont[n] || 0) + 1));
  const maxO = Math.max(1, ...Object.values(cont));
  $("#pubOds").innerHTML = (S.ods || []).filter(o => cont[o.numero]).map(o => `<div><span>${odsChips([o.numero])} ${esc(o.nome)}</span><div class="bar"><i style="width:${cont[o.numero] / maxO * 100}%"></i></div><b>${cont[o.numero]}</b></div>`).join("")
    + `<p class="small">Toda meta, ação e subação tem ODS selecionada; faltando no item, herda da meta ou da área/eixo. Uma meta ou ação pode ter mais de uma ODS.</p>`;
  renderLista();
}
function card(i, restrito) {
  const [c] = COR[uKey(i.secretaria)] || ["#546e7a"];
  const pv = S.priv[i.id] || {};
  return `<div class="card clicavel" style="--c:${c}" data-det="${esc(i.id)}" role="button" tabindex="0" title="Abrir detalhe">
    <div style="display:flex;gap:10px;align-items:baseline">${restrito && pv.prioridade ? `<span class="pri">#${pv.prioridade}</span>` : ""}<span class="id" title="id no banco: ${esc(i.id)}">${esc(codDe(i))}</span>${stChipExibicao(i)}${i.teste ? '<span class="tag demo">demonstração</span>' : ""}</div>
    <div class="t">${esc(titDe(i))}</div>
    <div class="meta">${chip(i.secretaria)}${(i.corresponsaveis || []).map(chip).join("")}${seloPlano(i)}${i.origem === "premio_igma" ? '<span class="tag">Metodologia IGMA</span>' : ""}<span class="tag">${nivelNome(i)}</span>${i.nivel === "subacao" && i.acao_pai ? `<span class="tag">de ${esc(codigos()[i.acao_pai] || i.acao_pai)}</span>` : ""}<span class="tag tag-eixo" style="${estiloEixo(i.eixo)}">${esc(i.eixo || "sem eixo")}</span></div>
    <div class="meta">${odsChips(odsDe(i))}</div>
    <div class="meta"><span>${esc(caminhoArvore(i))}</span></div>
    <div class="meta"><span>Prazo: ${fmtData(i.prazo)}</span>${(i.indicadores || []).length ? `<span>IGMA: ${i.indicadores.map(esc).join(", ")}</span>` : ""}</div>
    ${referenciaEntregaHTML(i)}
    <div class="pbar"><i style="width:${pctOf(i)}%"></i></div><div class="meta"><span>${andamentoTxt(i)}</span>${restrito ? `<span>Responsável: ${esc(pv.responsavel_nome || "a definir")}</span><span>Evidência: ${pv.evidencia ? "sim" : "não"}</span>` : `<span>Com evidência: ${i.tem_evidencia ? "sim" : "não"}</span>`}</div>
    ${restrito && podeEditar(i) ? `<button class="btn ghost" data-ed="${esc(i.id)}">Atualizar</button>` : ""}
  </div>`;
}

// Busca textual abrangente: sem acento, vários termos (todos precisam bater).
const normTxt = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function bateBusca(i, q) {
  const termos = normTxt(q).split(/\s+/).filter(Boolean); if (!termos.length) return true;
  const pv = S.priv[i.id] || {};
  const alvo = normTxt([i.id, codDe(i), i.titulo, titDe(i), i.entregavel, objetivoPublicoDe(i), i.compromisso, i.eixo,
    i.secretaria, uNome(uKey(i.secretaria)), (i.corresponsaveis || []).join(" "),
    i.secretario_responsavel, i.origem, i.referencia_empenho, i.data_conclusao, i.observacao, nivelNome(i),
    (i.indicadores || []).join(" "), odsDe(i).map(n => "ods " + n).join(" "),
    pv.responsavel_nome, STATUS[stOf(i)]].join(" "));
  return termos.every(t => alvo.includes(t));
}
function renderLista() {
  if (!document.querySelector("#pubLista")) return;
  const f = { e: $("#fEixo").value, s: $("#fSec").value, o: $("#fOrig").value, st: $("#fSt").value, ods: +$("#fOds").value || 0 };
  const r = visiveis(S.itens).filter(i => bateBusca(i, $("#fBusca").value) && (!i.teste || S.user) && (!f.e || i.eixo === f.e) && (!f.s || uKey(i.secretaria) === f.s) && (!f.o || i.origem === f.o) && (!f.st || stOf(i) === f.st) && (!f.ods || odsDe(i).includes(f.ods)));
  $("#pubCount").textContent = `${r.length} metas, ações e subações`;
  $("#pubLista").innerHTML = listaArvoreHTML(r, !!S.user) || '<p class="small">Nenhuma meta, ação ou subação com esses filtros.</p>';
}

// ---------- plano de governo ----------
function renderPlano() {
  const C = S.comp; if (!C.length) return;
  const cob = C.filter(c => c.cobravel).length;
  kpis("#planoKpi", [[C.length, "compromissos no Plano de Governo"], [cob, "viram item de acompanhamento", "k-ok"], [C.length - cob, "têm outro destino"]]);
  $("#planoDest").innerHTML = Object.entries(DEST).map(([k, [n, c, d]]) => { const x = C.filter(c => c.destino === k);
    return `<details style="--c:${c}"${k === "acompanhamento" ? "" : ""}><summary><b>${x.length}</b>${esc(n)}</summary><p>${esc(d)}</p><ul>${x.map(c => `<li><b>${esc(c.codigo)}</b> ${esc(c.titulo)} ${chip(c.secretaria)}</li>`).join("")}</ul></details>`; }).join("");
}

// ---------- visão restrita ----------
const isAdmin = () => S.perfil && S.perfil.perfil === "admin";
// Secretaria edita o seu, em código canônico dos dois lados (perfil com
// slug/nome casa com SME/SED dos itens; item sem secretaria herda da mãe).
const podeEditar = i => isAdmin() || (S.perfil && S.perfil.perfil === "secretaria"
  && P.ehDaSecretaria(S.perfil.secretaria, i, S.itens));

// ---------- Gráficos de linha (Diego 18/12/2026): SVG próprio, sem biblioteca.
// Meta × executado acumulado por mês, só com dado real: entregas-folha
// (unidades de contagem) com prazo, sem itens de demonstração. Executado =
// concluídas pela data de atualização registrada; concluída sem data não
// entra na linha (contada no subtítulo). Sem série temporal suficiente,
// cai para o acumulado por eixo, com rótulo honesto.
const MES_NOME = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const mesDe = d => /^\d{4}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 7) : null;
const rotuloMes = m => MES_NOME[Number(m.slice(5, 7)) - 1] + "/" + m.slice(2, 4);
function mesesEntre(a, b) {
  const out = []; let [y, m] = a.split("-").map(Number); const [yf, mf] = b.split("-").map(Number);
  while ((y < yf || (y === yf && m <= mf)) && out.length < 60) {
    out.push(`${y}-${String(m).padStart(2, "0")}`); if (++m > 12) { m = 1; y++; }
  }
  return out;
}
function graficoLinha(titulo, sub, rotulos, series) {
  const W = 720, H = 250, L = 46, R = 18, T = 16, B = 32;
  const n = rotulos.length;
  const ymax = Math.max(1, ...series.flatMap(s => s.pontos));
  const x = i => L + (n === 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1));
  const y = v => T + (1 - v / ymax) * (H - T - B);
  const grade = [0, .25, .5, .75, 1].map(f => {
    const v = Math.round(ymax * f);
    return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e1f2" stroke-width="1"/>` +
      `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#5a5874">${v}</text>`;
  }).join("");
  const passoRot = Math.max(1, Math.ceil((n - 1) / 5));
  const idxRot = [...new Set([...Array(n).keys()].filter(i => i % passoRot === 0 || i === n - 1))];
  const rotX = idxRot.map(i =>
    `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="#5a5874">${esc(rotulos[i])}</text>`).join("");
  const linhas = series.map(s => {
    const pts = s.pontos.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const area = s.area ? `<polygon points="${x(0).toFixed(1)},${y(0)} ${pts} ${x(n - 1).toFixed(1)},${y(0)}" fill="${s.cor}" opacity="0.12"/>` : "";
    const pontos = n <= 36 ? s.pontos.map((v, i) =>
      `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.2" fill="#fff" stroke="${s.cor}" stroke-width="2"><title>${esc(rotulos[i])}: ${v}</title></circle>`).join("") : "";
    return area + `<polyline points="${pts}" fill="none" stroke="${s.cor}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"${s.tracejado ? ' stroke-dasharray="7 5"' : ""}/>` + pontos +
      `<text x="${x(n - 1) - 4}" y="${y(s.pontos[n - 1]) - 9}" text-anchor="end" font-size="14" font-weight="700" fill="${s.cor}">${s.pontos[n - 1]}</text>`;
  }).join("");
  const legenda = series.map(s =>
    `<span><i class="grafico-traco ${s.classe || ""}" style="border-top-color:${s.cor}"></i>${esc(s.nome)}</span>`).join("");
  return `<div class="grafico-cartao"><h3>${esc(titulo)}</h3><p class="grafico-sub">${sub}</p>` +
    `<svg class="grafico-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">${grade}${linhas}${rotX}</svg>` +
    `<div class="grafico-legenda">${legenda}</div></div>`;
}
function acumuladoPor(folhas, grupos) {
  // grupos: [{rotulo, teste(item)}] na ordem de leitura; devolve total e concluídas acumulados.
  let tot = 0, ok = 0; const pTot = [], pOk = [];
  grupos.forEach(g => {
    const x = folhas.filter(g.teste); tot += x.length; ok += x.filter(feito).length;
    pTot.push(tot); pOk.push(ok);
  });
  return { pTot, pOk };
}
function renderGraficos(I) {
  const el = $("#resGraficos"); if (!el) return;
  const folhas = unidades(I.filter(i => !i.teste));
  if (!folhas.length) { el.innerHTML = ""; return; }
  const comPrazo = folhas.filter(i => mesDe(i.prazo));
  const concluidas = folhas.filter(feito);
  const comDataExecucao = concluidas.filter(i => mesExecucao(i));
  const semData = concluidas.filter(i => !mesExecucao(i)).length;
  const mesesP = comPrazo.map(i => mesDe(i.prazo)).sort();
  const mesesE = comDataExecucao.map(mesExecucao).sort();
  // Controle desde a primeira ação datada: conclusão histórica de 2025
  // abre o eixo em 2025, mesmo que os prazos futuros sejam de 2027.
  const mesesDatados = [...mesesP, ...mesesE].sort();
  let meses = mesesDatados.length ? mesesEntre(mesesDatados[0], mesesDatados[mesesDatados.length - 1]) : [];
  if (meses.length === 1) meses = mesesEntre(somaMes(meses[0], -1), somaMes(meses[0], 1));
  let cartao1;
  if (meses.length >= 2) {
    const meta = meses.map(m => comPrazo.filter(i => mesDe(i.prazo) <= m).length);
    const exec = meses.map(m => comDataExecucao.filter(i => mesExecucao(i) <= m).length);
    cartao1 = graficoLinha("Meta × executado",
      `Entregas acumuladas por mês desde ${rotuloMes(meses[0])}, primeira ação datada (sem demonstração). ` +
      `Meta = ${comPrazo.length} entregas com prazo vencendo até o mês; executado = ${comDataExecucao.length} concluídas até o mês, pela data de conclusão registrada (sem ela, pela última atualização), inclusive concluídas sem prazo` +
      (semData ? ` (${semData} concluída(s) sem data fora da linha)` : "") + ".",
      meses.map(rotuloMes),
      [{ nome: "Meta (prazo acumulado)", cor: "#262262", tracejado: true, classe: "meta", pontos: meta },
       { nome: "Executado (concluídas)", cor: "#1f6b3a", area: true, classe: "executado", pontos: exec }]);
  } else {
    const grupos = S.eixos.map(e => ({ rotulo: e.id, teste: i => i.eixo === e.id }));
    if (folhas.some(i => !S.eixos.some(e => e.id === i.eixo)))
      grupos.push({ rotulo: "Sem eixo", teste: i => !S.eixos.some(e => e.id === i.eixo) });
    const { pTot, pOk } = acumuladoPor(folhas, grupos);
    cartao1 = graficoLinha("Entregas por eixo (acumulado)",
      "Ainda não há prazos suficientes para a linha meta × executado no tempo; " +
      "esta é a leitura de volume: total e concluídas acumulados eixo a eixo, sem demonstração.",
      grupos.map(g => g.rotulo),
      [{ nome: "Total acumulado", cor: "#262262", tracejado: true, classe: "meta", pontos: pTot },
       { nome: "Concluídas acumuladas", cor: "#1f6b3a", area: true, classe: "executado", pontos: pOk }]);
  }
  // Uma linha por eixo, cada uma na cor padrão do eixo (js/eixos.js):
  // concluídas acumuladas por mês; sem mês de conclusão, acumulado na
  // ordem dos eixos como leitura de volume.
  const eixosGraf = [...S.eixos.map(e => e.id),
    ...(folhas.some(i => !S.eixos.some(e => e.id === i.eixo)) ? ["SEM"] : [])];
  const meses2 = meses; // mesmo período do meta × executado: desde a primeira ação
  let cartao2;
  if (meses2.length >= 2) {
    cartao2 = graficoLinha("Concluídas por eixo (acumulado)",
      `Entregas-folha concluídas acumuladas por mês desde ${rotuloMes(meses2[0])}, uma linha por eixo na cor padrão do eixo. Sem demonstração; data de conclusão manda, concluída sem data fora da linha.`,
      meses2.map(rotuloMes),
      eixosGraf.map(id => ({ nome: id === "SEM" ? "Sem eixo" : id, cor: corEixo(id),
        pontos: meses2.map(m => folhas.filter(i => (i.eixo || "SEM") === id && mesExecucao(i) && mesExecucao(i) <= m).length) })));
  } else {
    const gruposEixo = eixosGraf.map(id => ({ rotulo: id === "SEM" ? "Sem eixo" : id,
      teste: i => (i.eixo || "SEM") === id }));
    const ac = acumuladoPor(folhas, gruposEixo);
    cartao2 = graficoLinha("Concluídas por eixo (acumulado)",
      "Entregas-folha concluídas acumuladas na ordem dos eixos, contra o total acumulado. Sem demonstração.",
      gruposEixo.map(g => g.rotulo),
      [{ nome: "Total acumulado", cor: "#c9a227", tracejado: true, classe: "meta ouro", pontos: ac.pTot },
       { nome: "Concluídas acumuladas", cor: "#262262", area: true, pontos: ac.pOk }]);
  }
  el.innerHTML = cartao1 + cartao2;
}


// ---------- Gráfico por seleção (Diego 18/12/2026): ao abrir meta/ação/
// subação ou indicador IGMA, linha do total geral + prazo acumulado do
// item + executado do item, só com dado real (sem prazo, sem linha).
const somaMes = (m, d) => { const [y, mm] = m.split("-").map(Number);
  const t = y * 12 + (mm - 1) + d;
  return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
function subarvore(i, prof = 0) {
  return prof > 4 ? [i] : [i, ...filhasDe(i).flatMap(f => subarvore(f, prof + 1))];
}
const folhasDoItem = i => unidades(subarvore(i));
function graficoSelecao(folhasItem, prazoFallback, eixoId) {
  const folhas = folhasItem.filter(i => !i.teste);
  const total = unidades(visiveis(S.itens).filter(i => !i.teste));
  const feitas = folhas.filter(feito).length;
  const prazoDe = i => mesDe(i.prazo) || mesDe(prazoFallback);
  const comPrazo = folhas.filter(i => prazoDe(i));
  const concluidas = folhas.filter(feito);
  const comDataExecucao = concluidas.filter(i => mesExecucao(i));
  if (!folhas.length || (!comPrazo.length && !comDataExecucao.length)) {
    return `<div class="grafico-cartao"><h3>Prazo × executado</h3>` +
      `<p class="grafico-sub">Estado atual: ${feitas} de ${folhas.length} entrega(s)-folha feita(s). ` +
      `Sem prazo nem data de conclusão nas entregas, a linha temporal não é desenhada — data não se inventa. ` +
      `Defina o prazo ou a data de conclusão e o gráfico aparece.</p></div>`;
  }
  const semData = concluidas.filter(i => !mesExecucao(i)).length;
  const mesesItem = [...comPrazo.map(prazoDe), ...comDataExecucao.map(mesExecucao)].sort();
  let ini = mesesItem[0], fim = mesesItem[mesesItem.length - 1];
  if (ini === fim) { ini = somaMes(ini, -1); fim = somaMes(fim, 1); }
  const meses = mesesEntre(ini, fim);
  const acum = (arr, dataDe) => meses.map(m => arr.filter(i => dataDe(i) && dataDe(i) <= m).length);
  return graficoLinha("Prazo × executado",
    `Executado atual: ${feitas} de ${folhas.length} entrega(s)-folha feita(s) (${folhas.length ? Math.round(feitas / folhas.length * 100) : 0}%). Entregas-folha acumuladas por mês: ${comPrazo.length} de ${folhas.length} deste item com prazo` +
    (prazoFallback && folhas.some(i => !mesDe(i.prazo)) ? " (folha sem prazo usa o prazo do item selecionado)" : "") +
    `; total geral = ${total.length} entregas-folha do sistema. Executado = concluídas pela data de conclusão registrada (sem ela, pela última atualização)` +
    (semData ? ` (${semData} concluída(s) sem data fora da linha)` : "") + `. Período desde ${rotuloMes(ini)}, primeira ação datada deste item.`,
    meses.map(rotuloMes),
    [{ nome: "Total geral (prazo acumulado)", cor: "#c9a227", tracejado: true, classe: "meta ouro",
       pontos: acum(total, i => mesDe(i.prazo)) },
     { nome: "Prazo acumulado deste item", cor: "#262262", tracejado: true, classe: "meta",
       pontos: acum(comPrazo, prazoDe) },
     { nome: "Executado deste item", cor: corEixo(eixoId || (folhas[0] || {}).eixo), area: true, classe: "executado",
       pontos: acum(concluidas, mesExecucao) }]);
}
const codIndicador = c => String(c || "").split(" ")[0];
function abrirIndicador(cod) {
  const codigo = codIndicador(cod);
  const ligados = visiveis(S.itens).filter(i => !i.teste &&
    (i.indicadores || []).some(c => codIndicador(c) === codigo));
  const folhas = [...new Map(ligados.flatMap(i => folhasDoItem(i)).map(i => [i.id, i])).values()];
  detalhando = null;
  $("#detConteudo").innerHTML = `
    <div class="meta"><span class="tag">Indicador IGMA</span><span class="id">${esc(codigo)}</span></div>
    <h3>${esc(codigo)}</h3>
    <p class="small">Régua de medição (metodologia IGMA), não o objetivo. O gráfico soma as entregas-folha das metas e ações ligadas a este indicador.</p>
    ${graficoSelecao(folhas, null)}
    <h4>Metas e ações ligadas (${ligados.length})</h4>
    ${ligados.length ? `<ul>${ligados.map(f => `<li><a href="#" data-det-link="${esc(f.id)}"><b>${esc(codDe(f))}</b> ${esc(titDe(f))}</a> — ${andamentoTxt(f)}${referenciaEntregaHTML(f)}</li>`).join("")}</ul>`
      : "<p>Nenhuma meta ou ação ligada a este indicador no acompanhamento.</p>"}`;
  $("#detEditar").hidden = true; $("#detSub").hidden = true;
  if (!$("#dlgDetalhe").open) $("#dlgDetalhe").showModal();
}

// ---------- Painel visual + mapa (Diego 18/12/2026) ----------
// Primeira dobra para leitura rápida (prefeito visual): cartões grandes,
// linha maior, barras/rosca/ranking/semáforo e mapa. Só dado real:
// demonstração fora, zero honesto onde ainda não há lançamento.
function statusEfetivoBI(i) {
  const p = pctOf(i);
  if (p === 100) return "concluido";
  if (p > 0) return "parcial";
  return stOf(i);
}
function renderBI(I) {
  const el = $("#resBI"); if (!el) return;
  const reais = I.filter(i => !i.teste), folhas = unidades(reais);
  const concluidas = folhas.filter(feito).length;
  const parciais = reais.filter(i => { const p = pctOf(i); return p > 0 && p < 100; }).length;
  const atrasadas = folhas.filter(i => stOf(i) === "atrasado").length;
  const pctGeral = folhas.length ? Math.round(concluidas / folhas.length * 100) : 0;
  const kpi = (valor, rotulo, detalhe, cor) =>
    `<div class="bi-kpi" style="--cor:${cor}"><b>${valor}</b><span>${rotulo}</span><small>${detalhe}</small></div>`;
  const eixosBI = [...S.eixos.map(e => ({ id: e.id, nome: e.nome })),
    ...(reais.some(i => !S.eixos.some(e => e.id === i.eixo)) ? [{ id: "SEM", nome: "Sem eixo" }] : [])];
  const dadosEixo = eixosBI.map(e => {
    const x = reais.filter(i => (i.eixo || "SEM") === e.id), f = unidades(x);
    const ok = f.filter(feito).length, atr = f.filter(i => stOf(i) === "atrasado").length;
    return { ...e, total: f.length, ok, atr, pct: f.length ? Math.round(ok / f.length * 100) : 0 };
  });
  const barrasEixo = dadosEixo.map(e =>
    `<div class="bi-barra-linha"><span><b style="color:${corEixo(e.id)}">${esc(e.id)}</b> · ${esc(e.nome)}</span>
     <div class="bi-barra"><i style="width:${e.pct}%;--cor:${corEixo(e.id)}"></i></div>
     <b>${e.pct}% · ${e.ok}/${e.total}</b></div>`).join("") || '<p class="small">Sem eixos cadastrados.</p>';
  const porSec = [...new Set(reais.map(i => uKey(i.secretaria)))].filter(Boolean).map(u => {
    const x = reais.filter(i => uKey(i.secretaria) === u), f = unidades(x), ok = f.filter(feito).length;
    return { u, nome: uCurto(u), total: f.length, ok, pct: f.length ? Math.round(ok / f.length * 100) : 0,
      cor: (COR[u] || ["#546e7a"])[0] };
  }).filter(x => x.total).sort((a, b) => b.total - a.total);
  const totalSec = porSec.reduce((a, x) => a + x.total, 0);
  let acumulado = 0;
  const segmentos = porSec.map(x => {
    const fracao = totalSec ? x.total / totalSec : 0, ini = acumulado; acumulado += fracao;
    return `<circle cx="84" cy="84" r="62" fill="none" stroke="${x.cor}" stroke-width="30"
      stroke-dasharray="${(fracao * 389.6).toFixed(1)} 389.6" stroke-dashoffset="${(-ini * 389.6).toFixed(1)}"
      transform="rotate(-90 84 84)"><title>${esc(x.nome)}: ${x.total} entregas</title></circle>`;
  }).join("");
  const rosca = porSec.length
    ? `<div class="bi-rosca-flex"><svg class="bi-rosca-svg" viewBox="0 0 168 168" role="img" aria-label="Entregas por secretaria">
       <circle cx="84" cy="84" r="62" fill="none" stroke="#eceaf5" stroke-width="30"/>${segmentos}
       <text x="84" y="82" text-anchor="middle" font-family="Bebas Neue,Impact,sans-serif" font-size="38" fill="#262262">${totalSec}</text>
       <text x="84" y="104" text-anchor="middle" font-size="12" fill="#5a5874">entregas</text></svg>
       <div class="bi-legenda">${porSec.map(x => `<span><i style="--cor:${x.cor}"></i>${esc(x.nome)}<b>${x.total}</b></span>`).join("")}</div></div>`
    : '<p class="small">Nenhuma entrega cadastrada ainda.</p>';
  const ranking = [...porSec].sort((a, b) => b.pct - a.pct || b.ok - a.ok || a.nome.localeCompare(b.nome))
    .map((x, idx) => `<div class="bi-barra-linha"><span><b>${idx + 1}º</b> ${esc(x.nome)}</span>
      <div class="bi-barra"><i style="width:${x.pct}%;--cor:${x.cor}"></i></div><b>${x.pct}% · ${x.ok}/${x.total}</b></div>`).join("")
    || '<p class="small">Nenhuma secretaria com entregas ainda.</p>';
  const semaforo = dadosEixo.map(e => {
    const propAtr = e.total ? e.atr / e.total : 0;
    const luz = e.pct >= 70 && propAtr <= .2 ? ["verde", "No rumo"]
      : e.pct >= 30 && propAtr <= .2 ? ["ambar", "Atenção"] : ["vermelho", "Cobrar"];
    return `<div class="bi-semaforo-item" style="--eixo:${corEixo(e.id)}">
      <span class="bi-luz bi-luz-${luz[0]}" aria-hidden="true"></span><b>${esc(e.id)} · ${luz[1]}</b>
      <span class="pct">${e.pct}%</span><small>${esc(e.nome)}<br>${e.ok} de ${e.total} entregas feitas · ${e.atr} atrasada(s)</small></div>`;
  }).join("") || '<p class="small">Sem eixos cadastrados.</p>';
  const mapaAnterior = $("#mapaGestao"), assinaturaAnterior = el.dataset.mapaAssinatura || "";
  el.innerHTML = `
    <div class="bi-kpis">
      ${kpi(concluidas, "Entregas concluídas", `de ${folhas.length} entregas-folha acompanhadas`, "#1f6b3a")}
      ${kpi(parciais, "Em andamento / parciais", "metas e ações com percentual entre 1% e 99%", "#262262")}
      ${kpi(atrasadas, "Atrasadas", "entregas-folha com prazo vencido e não feitas", "#b42318")}
      ${kpi(pctGeral + "%", "Andamento geral", "concluídas ÷ total de entregas-folha, sem demonstração", "#b8860b")}
    </div>
    <div class="bi-cartao bi-linha" id="biLinha"><h3>Meta × executado</h3></div>
    <div class="bi-cartao bi-rosca"><h3>Entregas por secretaria</h3>
      <p class="bi-sub">Volume de entregas-folha sob responsabilidade de cada unidade.</p>${rosca}</div>
    <div class="bi-cartao bi-barras"><h3>Andamento por eixo</h3>
      <p class="bi-sub">Percentual de entregas-folha concluídas, na cor padrão de cada eixo.</p>${barrasEixo}</div>
    <div class="bi-cartao bi-ranking"><h3>Ranking por secretaria</h3>
      <p class="bi-sub">Ordenado pelo percentual concluído; empate pelo número de entregas feitas.</p>${ranking}</div>
    <div class="bi-cartao bi-semaforo"><h3>Semáforo por eixo</h3>
      <p class="bi-sub">Verde: 70% ou mais e até 20% atrasadas. Âmbar: 30% a 69%. Vermelho: abaixo de 30% ou mais de 20% atrasadas.</p>
      <div class="bi-semaforos">${semaforo}</div></div>
    <div class="bi-cartao bi-mapa"><h3>Mapa de Horizontina</h3>
      <p class="bi-sub">Pino na cor do eixo para cada meta, ação ou subação com coordenada marcada. Clique no pino para abrir a ficha.</p>
      <div class="mapa-filtros">
        <label>Eixo <select id="mapaEixo"><option value="">todos</option>
          ${eixosBI.map(e => `<option value="${esc(e.id)}">${esc(e.id)} · ${esc(e.nome)}</option>`).join("")}</select></label>
        <label>Situação <select id="mapaStatus"><option value="">todas</option>
          <option value="concluido">Feito</option><option value="parcial">Parcial</option>
          <option value="atrasado">Atrasado</option><option value="nao_iniciado">Não feito</option>
          <option value="suspenso">Suspenso</option></select></label>
      </div>
      <div id="mapaMsg"></div><div id="mapaGestao" class="mapa-caixa" aria-label="Mapa das ações em Horizontina"></div></div>`;
  const grafico = $("#resGraficos .grafico-cartao"), slot = $("#biLinha");
  if (grafico && slot) { slot.innerHTML = ""; slot.appendChild(grafico); }
  S.mapaFiltro = S.mapaFiltro || { eixo: "", status: "" };
  $("#mapaEixo").value = S.mapaFiltro.eixo; $("#mapaStatus").value = S.mapaFiltro.status;
  const trocarFiltro = () => { S.mapaFiltro = { eixo: $("#mapaEixo").value, status: $("#mapaStatus").value };
    el.dataset.mapaAssinatura = ""; renderMapaGestao(I); };
  $("#mapaEixo").onchange = trocarFiltro; $("#mapaStatus").onchange = trocarFiltro;
  if (mapaAnterior && assinaturaAnterior) {
    $("#mapaGestao").replaceWith(mapaAnterior); el.dataset.mapaAssinatura = assinaturaAnterior;
  }
  renderMapaGestao(I);
}
function renderMapaGestao(I) {
  const el = $("#resBI"), caixa = $("#mapaGestao"), msg = $("#mapaMsg");
  if (!el || !caixa || !msg) return;
  const f = S.mapaFiltro || { eixo: "", status: "" };
  const comCoord = I.filter(i => !i.teste && window.ConvergeMapa?.coordDoItem(i));
  const pinos = comCoord.filter(i => (!f.eixo || (i.eixo || "SEM") === f.eixo) &&
    (!f.status || statusEfetivoBI(i) === f.status));
  const assinatura = JSON.stringify([f, pinos.map(i => [i.id, i.titulo, i.lat, i.lng, i.eixo, i.prazo, i.secretaria, statusEfetivoBI(i), pctOf(i)])]);
  msg.innerHTML = comCoord.length
    ? `<p class="small">${pinos.length} pino(s) no filtro, de ${comCoord.length} item(ns) com coordenada.</p>`
    : `<p class="mapa-vazio"><b>Nenhuma ação marcada no mapa ainda.</b> Abra uma meta, ação ou subação em <b>Atualizar</b> e use <b>Marcar no mapa</b> — o pino nasce aqui, na cor do eixo.</p>`;
  if (el.dataset.mapaAssinatura === assinatura && caixa._mapaConverge) return;
  el.dataset.mapaAssinatura = assinatura;
  if (!window.ConvergeMapa) { msg.innerHTML += '<p class="erro">Mapa indisponível nesta página.</p>'; return; }
  window.ConvergeMapa.montarMapa(caixa, pinos.map(i => ({ ...i,
    resumo: `${nivelNome(i)} · ${andamentoTxt(i)} · ${uCurto(uKey(i.secretaria))}` +
      (i.data_conclusao ? ` · concluída em ${fmtData(String(i.data_conclusao).slice(0, 10))}` : ` · prazo ${fmtData(i.prazo)}`) +
      (i.valor_investido > 0 ? ` · ${fmtValorRef(i.valor_investido)}` : "") +
      (i.referencia_empenho ? ` · empenho ${i.referencia_empenho}` : "") })))
    .catch(e => { el.dataset.mapaAssinatura = ""; msg.innerHTML += `<p class="erro">${esc(e.message)}. Os demais gráficos continuam valendo.</p>`; });
}


function renderRes() {
  if (!S.user) return;
  const I = visiveis(S.itens).filter(i => !i.teste), atr = unidades(I).filter(i => stOf(i) === "atrasado"); // folha atrasada, sem demonstração; pai parcial aparece pelo percentual no card
  $("#resImp").innerHTML = painelImportacao();
  renderGraficos(I);
  renderBI(I);
  kpis("#resKpi", [[I.length, "metas, ações e subações"], [contFeitas(I), "entregas concluídas", "k-ok"], [I.filter(i => !i.prazo).length, "sem prazo"], [atr.length, "atrasados", "k-atr"], [I.filter(i => { const pv = S.priv[i.id] || {}; return !(pv.responsavel_nome || pv.responsavel_email || (pv.responsaveis || []).length); }).length, "sem responsável"], [I.filter(i => !(S.priv[i.id] || {}).prioridade).length, "sem prioridade"]]);
  // Qualidade do cadastro e ciclo de atualização, por secretaria (o que falta para cobrar com registro).
  const dias = d => d ? Math.max(0, Math.round((new Date(HOJE) - new Date(String(d).slice(0, 10))) / 864e5)) : null;
  const usC = [...new Set(I.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => (P.NUMERO_SECRETARIA[a] || "99").localeCompare(P.NUMERO_SECRETARIA[b] || "99"));
  $("#resCad").innerHTML = usC.map(u => { const x = I.filter(i => uKey(i.secretaria) === u && !i.teste);
    const ult = x.map(i => i.atualizado_em).filter(Boolean).sort().pop(); const d = dias(ult);
    const semR = x.filter(i => !(S.priv[i.id] || {}).responsavel_nome).length, semP = x.filter(i => !i.prazo).length, semPr = x.filter(i => !(S.priv[i.id] || {}).prioridade).length;
    return `<tr><td data-l="Unidade">${chip(u)}</td><td data-l="Metas e ações">${x.length}</td><td data-l="Sem responsável">${semR}</td><td data-l="Sem prazo">${semP}</td><td data-l="Sem prioridade">${semPr}</td><td data-l="Última atualização">${ult ? fmtData(String(ult).slice(0, 10)) : "—"}${d !== null && d > 30 ? ' <span class="tag demo">' + d + ' dias</span>' : ""}</td></tr>`; }).join("");
  const por = {}; atr.forEach(i => { const u = uKey(i.secretaria); por[u] = por[u] || { n: 0, d: 0 }; por[u].n++; por[u].d += diasAtraso(i); });
  const ord = Object.entries(por).sort((a, b) => b[1].d - a[1].d), max = Math.max(1, ...ord.map(x => x[1].d));
  $("#resAtrSec").className = "bars atr";
  $("#resAtrSec").innerHTML = ord.map(([u, v]) => `<div><span>${chip(u)}</span><div class="bar"><i style="width:${v.d / max * 100}%"></i></div><b>${v.n} · ${v.d} d</b></div>`).join("") || '<p class="small">Nenhuma ação ou meta atrasada.</p>';
  $("#resAtr tbody").innerHTML = atr.filter(i => bateBusca(i, $("#rBusca")?.value)).sort((a, b) => diasAtraso(b) - diasAtraso(a)).map(i => { const pv = S.priv[i.id] || {};
    return `<tr><td data-l="Ação / meta"><b>${esc(i.id)}</b> ${esc(i.titulo)}${i.teste ? ' <span class="tag demo">demonstração</span>' : ""}</td><td data-l="Secretaria">${chip(i.secretaria)}</td><td data-l="Responsável">${esc(pv.responsavel_nome || "a definir")}</td><td data-l="Prazo">${fmtData(i.prazo)}</td><td data-l="Dias de atraso"><b>${diasAtraso(i)}</b></td><td data-l="Atualizado">${fmtData((i.atualizado_em || "").slice(0, 10)) }</td></tr>`; }).join("") || '<tr><td colspan="6">Nenhuma ação ou meta atrasada.</td></tr>';
  const sel = $("#rSec");
  if (!sel.options.length) { const us = [...new Set(I.map(i => uKey(i.secretaria)))].filter(Boolean).sort((a, b) => (P.NUMERO_SECRETARIA[a] || "99").localeCompare(P.NUMERO_SECRETARIA[b] || "99"));
    sel.innerHTML = us.map(u => `<option value="${u}">${esc(uNome(u))}</option>`).join(""); sel.value = (S.perfil && uKey(S.perfil.secretaria)) || (us.includes("SMS") ? "SMS" : us[0]); sel.onchange = renderPri; }
  renderPri();
}
function renderPri() {
  const u = $("#rSec").value;
  const x = visiveis(S.itens).filter(i => uKey(i.secretaria) === u && bateBusca(i, $("#rBusca")?.value)).sort((a, b) => ((S.priv[a.id] || {}).prioridade || 999) - ((S.priv[b.id] || {}).prioridade || 999) || (a.nivel === "meta" ? -1 : 1));
  $("#resPri").innerHTML = listaArvoreHTML(x, true);
}


// Importação da base: página própria (admin.html), só para administradores.
function painelImportacao() {
  if (!isAdmin()) return "";
  return `<p class="aviso">Administração da base (importar o que falta, conferir contagens): <a href="admin.html">admin.html</a>.</p>`;
}


// ---------- detalhe (card é só link; informação completa mora aqui) ----------
const fmtValor = v => (v === null || v === undefined || v === "") ? "a vincular ao PPA"
  : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const ouDef = v => (v === null || v === undefined || v === "") ? "a definir" : esc(v);
function kpiHTML(k) {
  const num = x => (x === null || x === undefined || x === "" || isNaN(+x)) ? null : +x;
  const base = num(k.linha_base), meta = num(k.meta), atual = num(k.valor_atual);
  let barra = "";
  if (base !== null && meta !== null && atual !== null && meta !== base) {
    const p = Math.max(0, Math.min(100, Math.round((atual - base) / (meta - base) * 100)));
    barra = `<div class="pbar"><i style="width:${p}%"></i></div><div class="meta"><span>base ${base} → atual ${atual} → meta ${meta} ${esc(k.unidade || "")} (${p}% do caminho)</span></div>`;
  }
  return `<div class="kpi-det"><b>${ouDef(k.nome)}</b>
    <div class="meta"><span>Unidade: ${ouDef(k.unidade)}</span><span>Linha de base: ${base ?? "a definir"}</span><span>Meta: ${meta ?? "a definir"}</span><span>Valor atual: ${atual ?? "a definir"}</span><span>Fonte: ${ouDef(k.fonte)}</span><span>Periodicidade: ${ouDef(k.periodicidade)}</span></div>${barra}</div>`;
}
let detalhando = null;
async function abrirDetalhe(id) {
  const i = S.itens.find(x => x.id === id); if (!i || !podeVer(i)) return;
  detalhando = i;
  const pv = S.priv[i.id] || {}, restrito = !!S.user, p = pctOf(i);
  const filhas = filhasDe(i);
  const mae = i.nivel === "subacao" ? S.itens.find(x => x.id === i.acao_pai) : i.meta_pai ? S.itens.find(x => x.id === i.meta_pai) : null;
  const avo = mae && mae.nivel === "acao" && mae.meta_pai ? S.itens.find(x => x.id === mae.meta_pai) : null;
  const eixo = S.eixos.find(e => e.id === i.eixo);
  const trilha = [eixo ? `Eixo ${esc(eixo.id)} · ${esc(eixo.nome)}` : "Sem eixo",
    ...(avo ? [`Meta ${esc(codDe(avo))}`] : []), ...(mae ? [`${nivelNome(mae)} ${esc(codDe(mae))}`] : []),
    `${nivelNome(i)} ${esc(codDe(i))}`].join(" → ");
  const resp = [...(pv.responsaveis || []), pv.responsavel_nome].filter(Boolean);
  const prosp = (feito(i) || p === 100) ? "Concluída" : i.prazo
    ? (stOf(i) === "atrasado" ? `Prazo vencido há ${diasAtraso(i)} dia(s) — prospecção a redefinir com a secretaria` : `Conclusão prevista até ${fmtData(i.prazo)}`)
    : "a definir (sem prazo cadastrado)";
  $("#detConteudo").innerHTML = `
    <div class="meta"><span class="id" title="id no banco: ${esc(i.id)}">${esc(codDe(i))}</span>${stChipExibicao(i)}<span class="tag">${nivelNome(i)}</span>${i.nivel === "subacao" && i.acao_pai ? `<span class="tag">de ${esc(codigos()[i.acao_pai] || i.acao_pai)}</span>` : ""}<span class="tag tag-eixo" style="${estiloEixo(i.eixo)}">${esc(i.eixo || "sem eixo")}</span>${visOf(i) !== "publico" ? `<span class="tag demo">${visOf(i) === "privado" ? "privado" : "grupos: " + esc((i.grupos || []).join(", "))}</span>` : ""}</div>
    <h3>${esc(codDe(i))} · ${esc(titDe(i))}</h3>
    <div class="objetivo-publico"><span>Objetivo (interesse público)</span><p>${esc(objetivoPublicoDe(i))}</p></div>
    ${i.origem === "plano_governo" ? `<p class="small">${seloPlano(i)} Meta pactuada no Plano de Governo${i.compromisso ? ` (compromisso ${esc(i.compromisso)})` : ""} — compromisso assumido publicamente com a população.</p>` : ""}
    <p class="small trilha">${trilha}</p>
    ${i.entregavel ? `<p><b>Entregável:</b> ${esc(i.entregavel)}</p>` : ""}
    ${referenciaEntregaHTML(i, true)}
    <div class="pbar"><i style="width:${p}%"></i></div>
    <div class="meta"><span>Andamento: ${andamentoTxt(i)}${filhas.length ? " · percentual calculado de baixo para cima, peso igual; a folha continua feita ou não feita" : ""}</span></div>
    ${graficoSelecao(folhasDoItem(i), i.prazo, i.eixo)}
    <h4>KPIs</h4>${(i.kpis || []).length ? i.kpis.map(kpiHTML).join("") : "<p>KPI a definir</p>"}
    <div class="det-grid">
      <span><b>Início/registro:</b> ${ouDef(i.criado_em ? fmtData(String(i.criado_em).slice(0, 10)) : null)}</span>
      <span><b>Última atualização:</b> ${i.atualizado_em ? fmtData(String(i.atualizado_em).slice(0, 10)) : "a definir"}</span>
      <span><b>Prazo:</b> ${fmtData(i.prazo)}</span>
      <span><b>Prospecção de conclusão:</b> ${esc(prosp)}</span>
      <span><b>Valor disponibilizado:</b> ${fmtValor(i.valor_disponibilizado)}</span>
      <span><b>Setor responsável:</b> ${esc(uNome(uKey(i.secretaria)))}${(i.corresponsaveis || []).length ? " · corresponsáveis: " + i.corresponsaveis.map(u => esc(uCurto(u))).join(", ") : ""}</span>
      <span><b>Secretário responsável:</b> ${ouDef(i.secretario_responsavel)}</span>
      <span><b>Responsáveis:</b> ${resp.length ? resp.map(esc).join(", ") : "a definir"}</span>
      <span><b>Compromisso:</b> ${ouDef(i.compromisso)}</span>
      <span><b>Localização:</b> ${window.ConvergeMapa?.coordDoItem(i) ? esc(i.lat + ", " + i.lng) + (i.gps_padrao ? " (padrão da Prefeitura)" : "") : "sem coordenada marcada"}</span>
      <span><b>Indicadores IGMA:</b> ${(i.indicadores || []).length ? i.indicadores.map(c => `<button type="button" class="link-botao" data-indicador="${esc(c)}" title="Ver gráfico do indicador">${esc(c)}</button>`).join(", ") : "a definir"}</span>
    </div>
    ${filhas.length ? `<h4>${i.nivel === "meta" ? "Ações desta meta" : "Subações desta ação"}</h4><ul>${filhas.map(f => `<li><a href="#" data-det-link="${esc(f.id)}"><b>${esc(codDe(f))}</b> ${esc(titDe(f))}</a> — ${andamentoTxt(f)}${referenciaEntregaHTML(f)}</li>`).join("")}</ul>` : ""}
    <h4>ODS</h4><div class="meta">${odsChips(odsDe(i))}</div>
    ${restrito ? `<h4>Evidência</h4><p>${ouDef(pv.evidencia)}</p><h4>Histórico</h4><div id="detHist"><p class="small">carregando…</p></div>` : `<p class="meta"><span>Com evidência: ${i.tem_evidencia ? "sim" : "não"}</span></p>`}`;
  $("#detEditar").hidden = !(restrito && podeEditar(i));
  $("#detSub").hidden = !(restrito && podeEditar(i) && i.nivel !== "subacao");
  $("#detSub").textContent = i.nivel === "meta" ? "+ Ação" : "+ Subação";
  $("#dlgDetalhe").showModal();
  if (restrito && S.fb) {
    try {
      const snap = await S.fb.fs.getDocs(S.fb.fs.collection(S.fb.db, "itens_privado", i.id, "historico"));
      const evs = snap.docs.map(d => d.data()).sort((a, b) => String(b.data?.toDate?.() || b.data || "").localeCompare(String(a.data?.toDate?.() || a.data || "")));
      $("#detHist").innerHTML = evs.length ? `<ul>${evs.map(e => `<li>${esc(String(e.data?.toDate?.().toISOString?.() || e.data || "").slice(0, 10))} · ${esc(e.quem || "")}${e.nota ? " — " + esc(e.nota) : ""}</li>`).join("")}</ul>` : "<p class=small>Sem registros.</p>";
    } catch (e) { const h = $("#detHist"); if (h) h.innerHTML = "<p class=small>Histórico indisponível para o seu perfil.</p>"; }
  }
}

// ---------- edição ----------
let editando = null;
// KPI padrão (Diego 21/12/2026): KPI só nasce em Cadastros (admin); aqui é
// só seleção entre cadastrados, sem digitar nome novo. Unidade, fonte,
// periodicidade e variáveis vêm do cadastro; linha de base, meta e valor
// atual são por item.
const kpisCadastrados = () => ((S.listas || LISTAS_PADRAO).indicadores_kpi_detalhe
  || (S.listas || LISTAS_PADRAO).indicadores_kpi || [])
  .map(k => (k && typeof k === "object") ? k : { nome: String(k) }).filter(k => k.nome);
function kpiLinha(k = {}) {
  const d = document.createElement("div"); d.className = "kpi-linha";
  const cad = kpisCadastrados(), atual = k.nome || "";
  const conhecido = cad.some(x => x.nome === atual);
  const vars = cad.find(x => x.nome === atual) || k;
  const resumo = [vars.unidade, vars.fonte, vars.periodicidade, vars.variaveis].filter(Boolean).join(" · ");
  d.innerHTML = `<label>KPI (só cadastrados) <select data-kpi="nome">
      <option value="">— selecione —</option>${cad.map(x =>
        `<option value="${esc(x.nome)}"${x.nome === atual ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}${
      atual && !conhecido ? `<option value="${esc(atual)}" selected>${esc(atual)} (fora do cadastro)</option>` : ""}</select>
      <small data-kpi-vars>${esc(resumo || (cad.length ? "unidade/fonte/periodicidade/variáveis vêm do cadastro" : "nenhum KPI cadastrado — cadastre em Admin → Cadastros"))}</small></label>
    <label>Linha de base <input data-kpi="linha_base" type="number" step="any" value="${esc(k.linha_base ?? "")}"></label>
    <label>Meta <input data-kpi="meta" type="number" step="any" value="${esc(k.meta ?? "")}"></label>
    <label>Valor atual <input data-kpi="valor_atual" type="number" step="any" value="${esc(k.valor_atual ?? "")}"></label>
    <button type="button" class="btn ghost" data-kpi-del>Remover</button>`;
  d.querySelector('[data-kpi="nome"]').addEventListener("change", ev => {
    const c = kpisCadastrados().find(x => x.nome === ev.target.value);
    d.querySelector("[data-kpi-vars]").textContent = c
      ? ([c.unidade, c.fonte, c.periodicidade, c.variaveis].filter(Boolean).join(" · ")
        || "sem unidade/fonte/periodicidade no cadastro")
      : "unidade/fonte/periodicidade/variáveis vêm do cadastro";
  });
  d.querySelector("[data-kpi-del]").onclick = () => d.remove();
  return d;
}
function lerKpis() {
  return [...document.querySelectorAll("#eKpis .kpi-linha")].map(d => {
    const nome = d.querySelector('[data-kpi="nome"]').value;
    const cad = kpisCadastrados().find(x => x.nome === nome);
    if (!nome || !cad) return null; // fora do cadastro não grava: cadastrar antes
    const num = f => { const v = d.querySelector(`[data-kpi="${f}"]`).value.trim();
      return v === "" ? null : +v; };
    return { nome: cad.nome, unidade: cad.unidade || null, fonte: cad.fonte || null,
      periodicidade: cad.periodicidade || null, variaveis: cad.variaveis || null,
      linha_base: num("linha_base"), meta: num("meta"), valor_atual: num("valor_atual") };
  }).filter(Boolean);
}
async function carregarUsuarios() {
  if (S.usuarios.length || !S.fb || !isAdmin()) return; // lista de usuarios: só admin lê (regras)
  try { const snap = await S.fb.fs.getDocs(S.fb.fs.collection(S.fb.db, "usuarios"));
    S.usuarios = snap.docs.map(d => ({ email: d.id, ...d.data() })); } catch (e) { S.usuarios = []; }
}
function renderResp(pv) {
  const q = normTxt($("#eRespBusca").value), sel = new Set(pv.responsaveis || []);
  $("#eRespLista").innerHTML = S.usuarios
    .filter(u => !q || normTxt([u.nome, u.email, u.secretaria, (u.grupos || []).join(" ")].join(" ")).includes(q))
    .map(u => `<label class="resp-item"><input type="checkbox" data-resp="${esc(u.email)}" ${sel.has(u.email) ? "checked" : ""}> ${esc(u.nome || u.email)} <span class="small">${esc(u.email)}${u.secretaria ? " · " + esc(u.secretaria) : ""}</span></label>`).join("")
    || '<p class="small">Nenhum usuário cadastrado encontrado (cadastro completo de pessoas fica para depois; use o campo livre).</p>';
}
function abrirEdicao(id) {
  const i = S.itens.find(x => x.id === id), pv = S.priv[id] || {}; editando = i;
  $("#eTit").textContent = `${codDe(i)} · ${titDe(i)}`;
  // Binário: Não feito / Feito / Suspenso. "Em andamento" (modelo antigo) abre como Não feito.
  $("#eSt").innerHTML = [["nao_iniciado", "Não feito"], ["concluido", "Feito"], ["suspenso", "Suspenso"]].map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  $("#eSt").value = ["concluido", "suspenso"].includes(i.status) ? i.status : "nao_iniciado";
  // Meta com ações: o andamento vem das ações; o status da meta não é editado à mão.
  $("#eSt").disabled = temFilhas(i.id); // com filhas, andamento é o percentual calculado das filhas
  $("#ePz").value = i.prazo || ""; $("#ePr").value = pv.prioridade || "";
  $("#eObjetivo").value = objetivoPublicoDe(i);
  $("#eRn").value = pv.responsavel_nome || ""; $("#eRe").value = pv.responsavel_email || ""; $("#eEv").value = pv.evidencia || ""; $("#eNt").value = "";
  $("#eValor").value = i.valor_disponibilizado ?? ""; $("#eSecretario").value = i.secretario_responsavel || "";
  $("#eLat").value = i.lat ?? ""; $("#eLng").value = i.lng ?? "";
  $("#eCoordColada").value = window.ConvergeMapa?.coordDoItem(i) ? `${i.lat}, ${i.lng}` : "";
  $("#eMapa").hidden = true; $("#eMapa").innerHTML = ""; $("#eMapaMsg").textContent = "";
  $("#eVis").value = visOf(i);
  const L = S.listas || LISTAS_PADRAO;
  $("#eGruposLista").innerHTML = (L.grupos || []).map(g =>
    `<label class="resp-item"><input type="checkbox" data-grupo="${esc(g)}" ${(i.grupos || []).includes(g) ? "checked" : ""}> ${esc(g)}</label>`).join("");
  $("#eGruposOutro").value = (i.grupos || []).filter(g => !(L.grupos || []).includes(g)).join(", ");
  $("#eEixo").innerHTML = `<option value="">Sem eixo</option>` + S.eixos.map(e => `<option value="${esc(e.id)}">${esc(e.id)} · ${esc(e.nome)}</option>`).join("");
  $("#eEixo").value = i.eixo || "";
  $("#eSecretaria").innerHTML = Object.values(S.sec).sort((a, b) => a.nome.localeCompare(b.nome))
    .map(u => `<option value="${esc(u.codigo)}">${esc(u.nome)}</option>`).join("");
  $("#eSecretaria").value = i.secretaria || "";
  const odsCatalogo = (S.ods && S.ods.length) ? S.ods
    : Object.entries(P.ODS_NOME).map(([numero, nome]) => ({ numero: +numero, nome }));
  $("#eOdsLista").innerHTML = odsCatalogo.map(o =>
    `<label class="resp-item"><input type="checkbox" data-ods="${o.numero}" ${odsDe(i).includes(o.numero) ? "checked" : ""}> ODS ${o.numero} · ${esc(o.nome)}</label>`).join("");
  $("#dlSecretarios").innerHTML = [...new Set(S.usuarios.map(u => u.nome).filter(Boolean))]
    .map(n => `<option value="${esc(n)}">`).join("");
  $("#eKpis").innerHTML = ""; (i.kpis || []).forEach(k => $("#eKpis").appendChild(kpiLinha(k)));
  $("#eRespBusca").value = ""; carregarUsuarios().then(() => renderResp(pv));
  document.querySelectorAll("#dlgEdit .adm").forEach(e => e.hidden = !isAdmin()); $("#eErro").hidden = true;
  $("#dlgEdit").showModal();
}
async function salvarEdicao(ev) {
  ev.preventDefault();
  if (ev.submitter && ev.submitter.id !== "eOk") { $("#dlgEdit").close(); return; } const i = editando, { fs, db } = S.fb || {};
  if (!fs) { $("#eErro").textContent = "Sem conexão com o Firebase."; $("#eErro").hidden = false; return; }
  if (finalidadePremio($("#eObjetivo").value)) { $("#eErro").textContent = "O objetivo é o interesse público — nunca garantir prêmio ou índice. Reescreva a finalidade para a população."; $("#eErro").hidden = false; return; }
  const comFilhas = temFilhas(i.id);
  if (!comFilhas && $("#eSt").value === "concluido" && !$("#eEv").value.trim()) { $("#eErro").textContent = "Para marcar como Feito, registre a evidência (link ou descrição do documento)."; $("#eErro").hidden = false; return; }
  // Pai com filhas: status/percentual gravados ficam binários e válidos
  // (andamentoValido); o percentual exibido é calculado das filhas.
  const evidenciaTxt = $("#eEv").value.trim();
  const statusSalvar = comFilhas
    ? (i.status === "concluido" && evidenciaTxt ? "concluido" : i.status === "suspenso" ? "suspenso" : "nao_iniciado")
    : $("#eSt").value;
  const latTxt = $("#eLat").value.trim(), lngTxt = $("#eLng").value.trim();
  const lat = latTxt === "" ? null : Number(latTxt), lng = lngTxt === "" ? null : Number(lngTxt);
  if ((lat === null) !== (lng === null) || (lat !== null && !window.ConvergeMapa?.coordValida(lat, lng))) {
    $("#eErro").textContent = "Coordenada incompleta ou inválida: informe latitude e longitude válidas, ou limpe as duas.";
    $("#eErro").hidden = false; return; }
  const kpiFora = [...document.querySelectorAll('#eKpis [data-kpi="nome"]')]
    .some(sel => sel.value && !kpisCadastrados().some(x => x.nome === sel.value));
  if (kpiFora) { $("#eErro").textContent = "Há KPI fora do cadastro: cadastre em Admin → Cadastros, selecione um cadastrado ou remova a linha.";
    $("#eErro").hidden = false; return; }
  const odsSel = [...document.querySelectorAll("[data-ods]:checked")].map(x => +x.dataset.ods);
  if (!odsSel.length) { $("#eErro").textContent = "Selecione ao menos uma ODS — meta, ação e subação sempre têm ODS."; $("#eErro").hidden = false; return; }
  const agora = new Date().toISOString(), pc = statusSalvar === "concluido" ? 100 : 0;
  const pub = { status: statusSalvar, percentual: pc,
    tem_evidencia: !!evidenciaTxt, atualizado_em: agora,
    objetivo_publico: $("#eObjetivo").value.trim() || gerarObjetivoPublico(i),
    kpis: lerKpis(), valor_disponibilizado: $("#eValor").value === "" ? null : +$("#eValor").value,
    secretario_responsavel: $("#eSecretario").value.trim() || null, lat, lng,
    ods: odsSel, ods_status: "selecionada", codigo_padrao: codDe(i) };
  if (isAdmin()) { pub.prazo = $("#ePz").value || null; pub.visibilidade = $("#eVis").value;
    pub.eixo = $("#eEixo").value || null; pub.secretaria = $("#eSecretaria").value || i.secretaria;
    pub.grupos = $("#eVis").value === "grupos"
      ? [...document.querySelectorAll("[data-grupo]:checked")].map(x => x.dataset.grupo)
        .concat($("#eGruposOutro").value.split(",").map(x => x.trim()).filter(Boolean)) : []; }
  const priv = { evidencia: evidenciaTxt || null };
  // A lista de responsáveis cadastrados só carrega para admin; secretaria
  // salvando não pode zerar os responsáveis já gravados.
  if (isAdmin()) Object.assign(priv, {
    // Quem não está na lista renderizada (busca/falha de leitura) é preservado.
    responsaveis: [...document.querySelectorAll("[data-resp]:checked")].map(x => x.dataset.resp)
      .concat(((S.priv[i.id] || {}).responsaveis || [])
        .filter(e => ![...document.querySelectorAll("[data-resp]")].some(x => x.dataset.resp === e))),
    prioridade: +$("#ePr").value || null, responsavel_nome: $("#eRn").value.trim() || null, responsavel_email: $("#eRe").value.trim() || null });
  const hist = { data: agora, quem: S.user.email, mudanca: { ...pub, ...("prioridade" in priv ? { prioridade: priv.prioridade } : {}) }, nota: $("#eNt").value.trim() || null };
  try {
    // Lote único: item + privado + histórico gravam ou nada grava (sem
    // gravação parcial nem histórico duplicado ao tentar de novo).
    const lote = fs.writeBatch(db);
    lote.set(fs.doc(db, "itens", i.id), pub, { merge: true });
    lote.set(fs.doc(db, "itens_privado", i.id), priv, { merge: true });
    lote.set(fs.doc(fs.collection(db, "itens_privado", i.id, "historico")),
      { ...hist, data: fs.serverTimestamp(), quem: S.user.email });
    await lote.commit();
    avisar("Meta/ação atualizada", `${i.id} — ${i.titulo || ""} (${pub.status || ""})`, { email: S.user.email });
    Object.assign(i, pub); S.priv[i.id] = { ...(S.priv[i.id] || {}), ...priv };
    try { localStorage.removeItem(CACHE_ACOMP); } catch (e) {}
    $("#dlgEdit").close(); renderTudo();
  } catch (e) { $("#eErro").textContent = "Não foi possível salvar: " + e.message; $("#eErro").hidden = false; }
}

async function criarSubacao(ev) {
  ev.preventDefault();
  const pai = detalhando, { fs, db } = S.fb || {};
  if (!pai || !fs) return;
  const titulo = $("#subNome").value.trim();
  if (!titulo) { $("#subErro").textContent = "Informe o título."; $("#subErro").hidden = false; return; }
  if (!pai.secretaria) { $("#subErro").textContent = "A mãe está sem secretaria — corrija a mãe antes de criar a filha."; $("#subErro").hidden = false; return; }
  const nivel = pai.nivel === "meta" ? "acao" : "subacao";
  const id = (nivel === "acao" ? "AC-" : "SUB-") + Date.now().toString(36).toUpperCase();
  const agora = new Date().toISOString();
  const novo = { origem: pai.origem || "lancamento", compromisso: pai.compromisso || null, titulo,
    secretaria: pai.secretaria, corresponsaveis: pai.corresponsaveis || [], nivel,
    meta_pai: nivel === "acao" ? pai.id : (pai.meta_pai || null),
    acao_pai: nivel === "subacao" ? pai.id : null,
    eixo: pai.eixo || null, indicadores: pai.indicadores || [], ods: odsDe(pai), ods_status: "selecionada",
    prazo: $("#subPrazo").value || null, status: "nao_iniciado", percentual: 0, tem_evidencia: false,
    teste: false, kpis: [], valor_disponibilizado: null, secretario_responsavel: pai.secretario_responsavel || null,
    visibilidade: visOf(pai), grupos: pai.grupos || [], lat: null, lng: null, criado_em: agora, atualizado_em: agora };
  novo.objetivo_publico = gerarObjetivoPublico(novo);
  novo.codigo_padrao = P.mapaCodigos([...S.itens, { id, ...novo }], [])[id] || null;
  try {
    // Item primeiro, privado+histórico depois: as regras de itens_privado
    // leem itens/{id} já gravado (get() não enxerga o mesmo lote), senão a
    // secretaria recebia permission-denied ao criar ação/subação sua.
    await fs.setDoc(fs.doc(db, "itens", id), novo);
    const lote = fs.writeBatch(db);
    lote.set(fs.doc(db, "itens_privado", id), { responsavel_nome: $("#subResp").value.trim() || null, responsavel_email: null, prioridade: null, evidencia: null, responsaveis: [] });
    lote.set(fs.doc(fs.collection(db, "itens_privado", id, "historico")),
      { data: fs.serverTimestamp(), quem: S.user.email, mudanca: { criado: true, nivel, pai: pai.id }, nota: nivel === "acao" ? "ação criada a partir da meta" : "subação criada a partir da ação" });
    await lote.commit();
    avisar(nivel === "acao" ? "Ação criada" : "Subação criada", `${id} — ${titulo} (mãe ${pai.id})`, { email: S.user.email });
    S.itens.push({ id, ...novo }); S.priv[id] = { responsavel_nome: $("#subResp").value.trim() || null };
    try { localStorage.removeItem(CACHE_ACOMP); } catch (e) {}
    $("#dlgSub").close(); renderTudo(); abrirDetalhe(id);
  } catch (e) { $("#subErro").textContent = "Não foi possível criar: " + e.message; $("#subErro").hidden = false; }
}

// ---------- login ----------
// Bloqueio (18/12/2026): sem login prévio, volta para entrada.html; logado sem
// perfil, mostra "sem acesso" sem carregar dado. Visualizador vê tudo, não edita.
function aplicarSessao(sess) {
  S.user = sess.user; S.perfil = sess.perfil ? { ...sess.perfil, perfil: sess.papel } : { perfil: sess.papel };
  $("#btnLogin").hidden = true; $("#btnSair").hidden = false;
  $("#tabRes").hidden = false; $("#tabPlano").hidden = false;
  const aviso = $("#resLoginAviso"); if (aviso) aviso.hidden = true;
  $("#quem").textContent = `${sess.user.email} · ${{ admin: "gestão", visualizador: "visualização (somente leitura)", secretaria: uCurto(S.perfil.secretaria) + " — só o seu" }[sess.papel]}`;
}
function renderTudo() {
  const hora = S.salvoEm ? new Date(S.salvoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : null;
  $("#fonte").textContent = `Dados: ${S.fonte}${hora ? ` · dados de ${hora}` : ""}${S.parciais ? ` · ${S.parciais} registro(s) incompleto(s) ignorado(s)` : ""}${restrita() ? " · restrição ligada: só os itens da sua secretaria" : ""}`;
  for (const f of [renderPub, renderPlano, renderRes]) {
    try { f(); } catch (e) { console.error(e); falhaBase(new Error(`parte da página não pôde ser montada (${e.message}); recarregue com ?atualizar=1`)); }
  }
}
// Gestão por ampliação: página curta com cards; seção/tabela só após selecionar.
// Nível vai no hash (#vRes/cadastro) — Voltar do navegador volta um nível.
const NIVEL_GESTAO = { cadastro: "Cadastro e ciclo de atualização", atrasos: "Atrasos", prioridades: "Prioridades da secretaria" };
function nivelGestao(n) {
  document.querySelectorAll("[data-secao-gestao]").forEach(x => x.hidden = x.dataset.secaoGestao !== n);
  const nav = $("#resNav"); if (nav) nav.hidden = !!n;
  const mig = $("#resMig");
  if (mig) mig.innerHTML = n
    ? `<a href="#vRes">Gestão</a> <span aria-hidden="true">›</span> <span aria-current="page">${NIVEL_GESTAO[n] || n}</span>`
    : `<span aria-current="page">Gestão</span>`;
}
addEventListener("hashchange", () => {
  const m = location.hash.match(/^#vRes\/(\w+)$/);
  if (m && NIVEL_GESTAO[m[1]]) { mostrar("vRes"); nivelGestao(m[1]); }
  else if (location.hash === "#vRes") { mostrar("vRes"); nivelGestao(null); }
  else if (location.hash === "#vPlano") mostrar("vPlano");
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-nivel-gestao]"); if (!b) return;
  location.hash = "vRes/" + b.dataset.nivelGestao;
});
function mostrar(id) { document.querySelectorAll("button.tab").forEach(t => t.setAttribute("aria-selected", t.dataset.t === id)); document.querySelectorAll(".panel").forEach(p => p.classList.toggle("on", p.id === id)); try { if (!location.hash.startsWith("#" + id + "/")) history.replaceState(null, "", location.pathname + location.search + "#" + id); } catch (e) {} }

// ---------- início ----------
(async function () {
  document.querySelectorAll("button.tab").forEach(t => t.onclick = () => mostrar(t.dataset.t));
  await initFirebase();
  if (!S.fb) { falhaBase(new Error("o Firebase não carregou; sem login não há acesso")); return; }
  const sess = await exigirLogin();
  if (!sess) return; // redirecionando para entrada.html
  $("#btnSair").onclick = () => sair();
  $("#btnLogin").onclick = () => location.replace("entrada.html?voltar=" + encodeURIComponent("acompanhamento.html?gestao=1#vRes"));
  if (!sess.papel) {
    $("#btnLogin").hidden = true; $("#btnSair").hidden = false;
    $("#quem").textContent = sess.user.email + " · sem perfil";
    const aviso = $("#resLoginAviso");
    if (aviso) { aviso.hidden = false; aviso.innerHTML = `Sem acesso ao sistema: <b>${esc(sess.user.email)}</b> ainda não tem perfil liberado. Peça a liberação ao CGGI ou <a href="entrada.html">volte à página de entrada</a>.`; }
    return;
  }
  aplicarSessao(sess);
  // Se sair em outra aba, esta volta para a entrada.
  S.fb.auth.onAuthStateChanged(S.fb.au, u => { if (!u) location.replace("entrada.html"); });
  S.pronto = (async () => { await carregarTudo(true); await carregarPrivado(); })();
  try { await S.pronto; } catch (e) { falhaBase(e); return; }
  // (busca/filtros públicos ficam em index.html#tmetas; aqui só a gestão restrita)
  $("#rBusca").addEventListener("input", renderRes);
  document.addEventListener("click", e => { const b = e.target.closest("[data-ed]");
    if (b) { e.stopPropagation(); abrirEdicao(b.dataset.ed); return; }
    if (e.target.closest("a[href]")) return; // notícia da referência abre a notícia, não o detalhe
    const c = e.target.closest("[data-det]"); if (c) abrirDetalhe(c.dataset.det); });
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches?.("[data-det]")) abrirDetalhe(e.target.dataset.det); });
  $("#detFechar").onclick = () => $("#dlgDetalhe").close();
  // Fechar/cancelar NUNCA valida nem salva (bug: botão Cancelar submetia o form method=dialog
  // e o listener de salvar rodava, prendendo o diálogo aberto).
  $("#eCancel").onclick = () => $("#dlgEdit").close();
  $("#subCancel").onclick = () => $("#dlgSub").close();
  document.addEventListener("click", e => { const b = e.target.closest("[data-indicador]");
    if (b) abrirIndicador(b.dataset.indicador); });
  document.addEventListener("click", e => { const a = e.target.closest("[data-det-link]");
    if (a) { e.preventDefault(); $("#dlgDetalhe").close(); abrirDetalhe(a.dataset.detLink); } });
  $("#detSub").onclick = () => { if (!detalhando) return;
    $("#subTit").textContent = detalhando.nivel === "meta" ? "Nova ação" : "Nova subação";
    $("#subPai").textContent = `${nivelNome(detalhando)} ${detalhando.id} · ${detalhando.titulo}`;
    $("#subNome").value = ""; $("#subPrazo").value = ""; $("#subResp").value = ""; $("#subErro").hidden = true;
    $("#dlResponsaveis").innerHTML = [...new Set(S.usuarios.map(u => u.nome || u.email))].map(n => `<option value="${esc(n)}">`).join("");
    $("#dlgDetalhe").close(); $("#dlgSub").showModal(); };
  $("#fSub").addEventListener("submit", criarSubacao);
  $("#detEditar").onclick = () => { $("#dlgDetalhe").close(); if (detalhando) abrirEdicao(detalhando.id); };
  $("#eKpiAdd").onclick = () => $("#eKpis").appendChild(kpiLinha());
  const aplicarCoord = c => { $("#eLat").value = c ? c[0] : ""; $("#eLng").value = c ? c[1] : "";
    $("#eCoordColada").value = c ? c[0] + ", " + c[1] : "";
    $("#eMapaMsg").textContent = c ? "Localização marcada — salve para gravar." : ""; };
  $("#eCoordColada").addEventListener("change", () => {
    const c = window.ConvergeMapa?.lerCoordenada($("#eCoordColada").value);
    if ($("#eCoordColada").value.trim() && !c) { $("#eMapaMsg").textContent = "Coordenada colada inválida."; return; }
    aplicarCoord(c); });
  $("#eMapaLimpar").onclick = () => aplicarCoord(null);
  $("#eMapaBotao").onclick = async () => {
    const caixa = $("#eMapa"); caixa.hidden = false; $("#eMapaMsg").textContent = "Clique no mapa para marcar o local.";
    const atual = window.ConvergeMapa?.coordDoItem({ lat: $("#eLat").value, lng: $("#eLng").value });
    try { await window.ConvergeMapa.montarSeletor(caixa, atual, aplicarCoord); }
    catch (e) { $("#eMapaMsg").textContent = e.message + " — você ainda pode digitar latitude e longitude."; } };
  $("#eRespBusca").addEventListener("input", () => renderResp(S.priv[editando?.id] || {}));
  const atualizar = () => { try { localStorage.removeItem(CACHE_ACOMP); } catch (e) {}
    location.replace(location.pathname + "?atualizar=1" + location.hash); };
  $("#erroAtualizar").onclick = atualizar; // recarga só no modal de erro; sem botão "Atualizar" na tela (confunde com o módulo Atualização)
  $("#erroFechar").onclick = () => $("#dlgErro").close();
  $("#fEdit").addEventListener("submit", salvarEdicao);
  renderTudo();
  // "Editar completo" do módulo Atualização: ?editar=<id> abre a edição
  // inteira do item (só se o perfil pode editar esse item).
  const editarId = new URLSearchParams(location.search).get("editar");
  if (editarId) {
    const alvo = S.itens.find(x => x.id === editarId);
    if (alvo && podeEditar(alvo)) abrirEdicao(editarId);
  }
  const h = location.hash.slice(1);
  if (["vRes", "vPlano"].includes(h)) mostrar(h);
  const mg = location.hash.match(/^#vRes\/(\w+)$/);
  if (mg && NIVEL_GESTAO[mg[1]]) { mostrar("vRes"); nivelGestao(mg[1]); } else nivelGestao(null);

})();
