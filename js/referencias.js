// Listas de referência (selecionáveis) — Projeto Converge.
// Fonte oficial: Firestore config/listas (semeado pelo botão no admin.html) e
// coleções ref_unidades_medida / ref_indicadores_kpi / ref_grupos.
// Se a base ainda não foi semeada, usa a lista padrão embutida, sem quebrar.
export const LISTAS_PADRAO = {
  unidades_medida: ["%", "nota", "R$", "pessoas", "km", "m²", "unidades", "dias", "índice", "horas", "toneladas", "famílias", "vagas", "atendimentos"],
  fontes: ["IGMA", "IBGE", "INEP/IDEB", "DATASUS", "TCE-RS", "PPA", "Secretaria responsável", "IPM/Atende.Net", "FNDE", "MDS/CadÚnico"],
  periodicidades: ["mensal", "bimestral", "trimestral", "quadrimestral", "semestral", "anual", "bienal", "única (entrega)"],
  status: [["nao_iniciado", "Não feito"], ["concluido", "Feito"], ["suspenso", "Suspenso"]],
  grupos: ["gestao", "cggi", "secretarios", "pontos-focais"],
  secretarios: [],
  pessoas: [], // catálogo único sincronizado por e-mail (config/listas.pessoas)
  setores: [], // preenchido no Firebase (config/listas.secretarios) ou derivado de usuarios
  indicadores_kpi: ["IDEB — anos iniciais", "IDEB — anos finais", "Taxa de aprovação", "Cobertura vacinal (%)",
    "Tempo médio de espera (dias)", "RCL per capita (R$)", "Despesa com pessoal / RCL (%)",
    "Vias pavimentadas (km)", "Famílias atendidas", "Atendimentos realizados"],
};
export async function carregarListas(fs, db) {
  const listas = structuredClone(LISTAS_PADRAO);
  try {
    const d = await fs.getDoc(fs.doc(db, "config", "listas"));
    if (d.exists()) for (const [k, v] of Object.entries(d.data()))
      if (Array.isArray(v) && v.length) listas[k] = v;
  } catch (e) { /* sem base semeada: fica a lista padrão */ }
  // KPI pode ser objeto {nome, unidade, fonte, periodicidade} (cadastro no admin):
  // selects/datalist usam o nome; o detalhe fica em indicadores_kpi_detalhe.
  listas.indicadores_kpi_detalhe = (listas.indicadores_kpi || []).map(k =>
    (k && typeof k === "object") ? k : { nome: String(k) });
  listas.indicadores_kpi = listas.indicadores_kpi_detalhe.map(k => k.nome).filter(Boolean);
  // Catálogo único de pessoas: quando existe, responsável/secretário leem dele.
  listas.pessoas_detalhe = (listas.pessoas || []).map(x =>
    (x && typeof x === "object") ? { ...x, email: String(x.email || "").trim().toLowerCase() } : { nome: String(x), email: "" })
    .filter(x => x.email || x.nome);
  listas.pessoas = listas.pessoas_detalhe.map(x => x.nome || x.email).filter(Boolean);
  if (listas.pessoas_detalhe.length)
    listas.secretarios = [...new Set(listas.pessoas_detalhe.map(x => x.nome || x.email).filter(Boolean))];
  listas.secretarios_detalhe = (listas.secretarios || []).map(x =>
    (x && typeof x === "object") ? x : { nome: String(x), email: "", telefone: "", secretaria: "", funcao: "" });
  for (const k of ["secretarios", "setores", "grupos", "fontes", "periodicidades", "unidades_medida"])
    listas[k] = (listas[k] || []).map(v => (v && typeof v === "object") ? (v.nome ?? "") : String(v)).filter(Boolean);
  return listas;
}
// <select> com opção "outro (digitar)": devolve HTML; ler com valorSelecionavel().
export const OUTRO = "__outro__";
export function selectHTML(opcoes, atual, attrs = "") {
  const vals = opcoes.map(o => Array.isArray(o) ? o : [o, o]);
  const conhecido = vals.some(([v]) => v === atual);
  return `<select ${attrs}>${vals.map(([v, n]) =>
    `<option value="${String(v).replaceAll('"', "&quot;")}"${v === atual ? " selected" : ""}>${String(n).replaceAll("<", "&lt;")}</option>`).join("")}
    <option value="${OUTRO}"${atual && !conhecido ? " selected" : ""}>outro (digitar)…</option></select>
    <input data-outro placeholder="digitar" value="${atual && !conhecido ? String(atual).replaceAll('"', "&quot;") : ""}" ${atual && !conhecido ? "" : "hidden"}>`;
}
export function ligarOutro(raiz) {
  raiz.querySelectorAll("select").forEach(sel => {
    const inp = sel.parentElement?.querySelector("[data-outro]");
    if (!inp) return;
    sel.addEventListener("change", () => { inp.hidden = sel.value !== OUTRO; if (!inp.hidden) inp.focus(); });
  });
}
export function valorSelecionavel(raiz) {
  const sel = raiz.querySelector("select"); if (!sel) return null;
  if (sel.value === OUTRO) return raiz.querySelector("[data-outro]")?.value.trim() || null;
  return sel.value || null;
}

// ---------- Objetivo de interesse público (decisão Diego 18/12/2026) ----------
// Nenhuma meta/ação/subação tem como objetivo garantir prêmio ou índice de prêmio.
// O objetivo é sempre o interesse público; o IGMA/prêmio entra só como metodologia
// de medição (KPI) e como origem do acompanhamento, nunca como finalidade.
// A frase é genérica, derivada do título/entregável, sem inventar fato novo.
// app.js (script clássico, sem import) mantém cópia idêntica destas funções.
const normObj = v => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const finalidadePremio = t => /premio|\bband\b|\bigma\b/.test(normObj(t));
const TEMAS_OBJETIVO = [
  [/transparen|gasto|despesa|receita|orcament|fiscal|prestacao de contas|portal da transparencia/, "Garantir que a população tenha ciência das despesas e das receitas do município e possa exercer controle público sobre o uso dos recursos."],
  [/gestao|atendimento|servico publico|digital|processo|servidor/, "Melhorar a qualidade e a eficiência do serviço público prestado à população."],
  [/educac|ideb|aluno|professor|ensino|creche|merenda|escola municipal|escolas/, "Melhorar a aprendizagem e as condições de ensino das crianças e dos jovens de Horizontina."],
  [/saude|vacina|hospital|atendimento medico|doenca|mortalidade/, "Proteger e melhorar a saúde da população, com atendimento público acessível e de qualidade."],
  [/saneamento|agua|esgoto|residuo|lixo/, "Garantir saneamento e água de qualidade para a população, protegendo a saúde e o meio ambiente."],
  [/seguranca|violencia|crime|defesa civil/, "Proteger a população e reduzir os riscos e a violência no município."],
  [/assistencia social|vulnerav|pobreza|idoso|crianca e adolescente|protecao social/, "Proteger as famílias em situação de vulnerabilidade e garantir acesso aos direitos sociais."],
  [/mulher|genero/, "Garantir direitos, proteção e oportunidades para as mulheres de Horizontina."],
  [/habitac|moradia/, "Garantir moradia digna para as famílias de Horizontina."],
  [/\bcultura\b|esporte|lazer|juventude/, "Ampliar o acesso da população à cultura, ao esporte e ao lazer."],
  [/paviment|estrada|via|ponte|infraestrutura|obra|iluminac/, "Melhorar a infraestrutura pública e a mobilidade da população com segurança."],
  [/transito|mobilidade|transporte/, "Garantir deslocamento seguro e acessível para a população."],
  [/meio ambiente|ambiental|arboriz|\brio\b|clima/, "Proteger o meio ambiente e a qualidade de vida da população."],
  [/agricultura|rural|produtor|agro/, "Fortalecer a produção rural e a renda das famílias do campo."],
  [/emprego|economia|empresa|empreendedor|renda|turismo/, "Gerar emprego, renda e oportunidades para a população de Horizontina."],
];
export function gerarObjetivoPublico(i = {}) {
  const base = [i.titulo, i.entregavel].filter(Boolean).join(" ");
  const t = normObj(base);
  for (const [re, frase] of TEMAS_OBJETIVO) if (re.test(t)) return frase;
  const titulo = String(i.titulo || "").trim().replace(/\.$/, "");
  if (!titulo || finalidadePremio(titulo))
    return "Melhorar o serviço público prestado à população de Horizontina nesta área.";
  return `Promover, no interesse público, ${titulo.charAt(0).toLowerCase()}${titulo.slice(1)}.`;
}
// Objetivo exibido: o gravado, se existir e não for finalidade de prêmio; senão, o gerado.
export const objetivoPublicoDe = i =>
  (i && typeof i.objetivo_publico === "string" && i.objetivo_publico.trim() && !finalidadePremio(i.objetivo_publico))
    ? i.objetivo_publico.trim() : gerarObjetivoPublico(i || {});

// ---------- Catálogo único de pessoas (sincronização sem redundância) ----------
// Chave única: e-mail em minúsculo. Pelo HTML não é possível listar usuários do
// Authentication (o Firebase não expõe isso no cliente); a sincronização junta o
// que já está no Firestore: usuarios/, secretários e responsáveis citados.
// Conflito: campo preenchido vence vazio; perfil de usuarios/ vence os demais.
export const emailChave = v => String(v ?? "").trim().toLowerCase();
const preenchido = v => v !== null && v !== undefined && String(v).trim() !== "";
export function mesclarPessoas(fontes = []) {
  const mapa = new Map(); let mescladas = 0, semEmail = 0;
  // Ordem de prioridade crescente: usuarios/ por último (perfil dele vence).
  const ordem = { solicitacao: 0, responsavel: 1, secretario: 2, catalogo: 3, usuario: 4 };
  const lista = [...fontes].sort((a, b) => (ordem[a.origem] || 0) - (ordem[b.origem] || 0));
  for (const f of lista) {
    const email = emailChave(f.email);
    if (!email || !email.includes("@")) { semEmail++; continue; }
    const atual = mapa.get(email);
    if (atual) mescladas++;
    const p = atual || { nome: "", email, telefone: "", funcao: "", secretaria: "", responsavel_chefia: "", perfil: "", grupos: [], origens: [] };
    for (const campo of ["nome", "telefone", "funcao", "secretaria", "responsavel_chefia"])
      if (!preenchido(p[campo]) && preenchido(f[campo])) p[campo] = String(f[campo]).trim();
    if (preenchido(f.perfil) && (f.origem === "usuario" || !preenchido(p.perfil))) p.perfil = f.perfil;
    p.grupos = [...new Set([...(p.grupos || []), ...(f.grupos || [])])];
    if (f.origem && !p.origens.includes(f.origem)) p.origens.push(f.origem);
    mapa.set(email, p);
  }
  const pessoas = [...mapa.values()]
    .map(p => ({ ...p, secretaria: p.secretaria || null, perfil: p.perfil || null,
      // Solicitação sem conta/perfil ainda = aguardando acesso; com perfil = ativo.
      status: p.perfil ? "ativo" : "aguardando acesso",
      origem: p.origens.join("+") }))
    .sort((a, b) => (a.nome || a.email).localeCompare(b.nome || b.email, "pt-BR"));
  return { pessoas, mescladas, semEmail,
    emailsSemNome: pessoas.filter(p => !p.nome).map(p => p.email) };
}
