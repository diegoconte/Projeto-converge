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
  secretarios: [], // preenchido no Firebase (config/listas.secretarios) ou derivado de usuarios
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
