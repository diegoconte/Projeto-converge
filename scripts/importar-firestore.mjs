// Importação inicial data/*.json -> Firestore (projeto-converge).
//
// Segurança: usa Admin SDK com credencial de serviço LOCAL, fora do repo.
// Nunca commite o arquivo de chave. Sem --confirmar, só simula (dry-run).
//
// Uso:
//   npm install
//   GOOGLE_APPLICATION_CREDENTIALS=/caminho/fora-do-repo/chave.json \
//     node scripts/importar-firestore.mjs            # simulação
//   GOOGLE_APPLICATION_CREDENTIALS=/caminho/fora-do-repo/chave.json \
//     node scripts/importar-firestore.mjs --confirmar
//   GOOGLE_APPLICATION_CREDENTIALS=... node scripts/importar-firestore.mjs --verificar
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const confirmar = process.argv.includes("--confirmar");
const verificar = process.argv.includes("--verificar");

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error("Defina GOOGLE_APPLICATION_CREDENTIALS apontando para a chave de serviço fora do repositório.");
  process.exit(2);
}

const { default: admin } = await import("firebase-admin");
admin.initializeApp({ projectId: "projeto-converge" });
const db = admin.firestore();

const ler = async nome => JSON.parse(await readFile(join(raiz, "data", `${nome}.json`), "utf8"));
const [projeto, compromissos, indicadores, ppa, secretarias] = await Promise.all(
  ["projeto", "compromissos", "indicadores", "ppa", "secretarias"].map(ler));

const esperado = { compromissos: 129, indicadores: 99, ppa: 23, secretarias: 12 };
for (const [nome, itens] of Object.entries({ compromissos, indicadores, ppa, secretarias })) {
  if (itens.length !== esperado[nome]) {
    console.error(`${nome}: ${itens.length} registros, esperado ${esperado[nome]}. Abortando.`);
    process.exit(1);
  }
}

const idSeguro = v => String(v).replaceAll("/", "-");
const colecoes = [
  ["compromissos", compromissos, c => idSeguro(c.codigo)],
  ["indicadores", indicadores, i => idSeguro(i.codigo)],
  ["ppa", ppa, p => idSeguro(p.funcao_codigo)],
  ["secretarias", secretarias, s => idSeguro(s.id)],
];

if (verificar) {
  for (const [nome] of colecoes) {
    const snap = await db.collection(nome).count().get();
    console.log(`${nome}: ${snap.data().count} (esperado ${esperado[nome]})`);
  }
  const doc = await db.doc("config/projeto").get();
  console.log(`config/projeto: ${doc.exists ? "presente" : "AUSENTE"}`);
  process.exit(0);
}

const total = 1 + colecoes.reduce((s, [, itens]) => s + itens.length, 0);
console.log(`${confirmar ? "Importando" : "Simulação (dry-run)"}: ${total} documentos ` +
  `(config/projeto + ${colecoes.map(([n, i]) => `${n}=${i.length}`).join(", ")}).`);
if (!confirmar) {
  console.log("Nada foi escrito. Rode com --confirmar para importar.");
  process.exit(0);
}

// IDs determinísticos + ordem: rodar de novo sobrescreve igual (idempotente).
let lote = db.batch(), pendentes = 0;
const gravar = async (ref, dados) => {
  lote.set(ref, dados);
  if (++pendentes === 400) { await lote.commit(); lote = db.batch(); pendentes = 0; }
};
await gravar(db.doc("config/projeto"), projeto);
for (const [nome, itens, idDe] of colecoes) {
  for (const [ordem, item] of itens.entries()) {
    await gravar(db.collection(nome).doc(idDe(item)), { ...item, ordem });
  }
}
if (pendentes) await lote.commit();
console.log("Importação concluída. Verifique com --verificar e abra o site: o rodapé deve mostrar Firestore.");
