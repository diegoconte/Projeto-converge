// Importa data/itens.json para o Firestore (coleções `itens` e `itens_privado`).
// Uso, no PC do Diego, dentro do repositório:
//   npm i firebase-admin
//   set GOOGLE_APPLICATION_CREDENTIALS=C:\caminho\fora-do-repo\chave-servico.json   (Windows)
//   node scripts/importar-itens.mjs            -> importa os itens reais
//   node scripts/importar-itens.mjs --demo     -> importa também os 3 itens de demonstração (teste: true)
//   node scripts/importar-itens.mjs --limpar-demo -> apaga os itens de demonstração
//   node scripts/importar-itens.mjs --admin email1@... email2@...  -> cria perfis admin
// A chave de serviço NUNCA entra no repositório, no drive nem no chat.
import { readFileSync } from "node:fs";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const args = process.argv.slice(2);
const ler = p => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));

async function gravar(itens) {
  for (let k = 0; k < itens.length; k += 400) {
    const lote = db.batch();
    for (const it of itens.slice(k, k + 400)) {
      const { id, ...pub } = it;
      // Reimportar não apaga o que já foi trabalhado no sistema: visibilidade
      // definida pelo admin, evidência, responsável e prioridade são lidos
      // antes e preservados; só documento novo nasce com os padrões.
      const [atual, privAtual] = await Promise.all([
        db.collection("itens").doc(id).get(), db.collection("itens_privado").doc(id).get()]);
      const a = atual.exists ? atual.data() : {};
      lote.set(db.collection("itens").doc(id), { ...pub,
        visibilidade: a.visibilidade || pub.visibilidade || "publico",
        grupos: a.grupos || pub.grupos || [],
        status: a.status || pub.status, percentual: a.percentual ?? pub.percentual,
        tem_evidencia: a.tem_evidencia ?? false,
        atualizado_em: a.atualizado_em || new Date().toISOString() }, { merge: true });
      if (!privAtual.exists)
        lote.set(db.collection("itens_privado").doc(id), { prioridade: null, responsavel_nome: null, responsavel_email: null, evidencia: null, responsaveis: [] }, { merge: true });
    }
    await lote.commit();
  }
  console.log(`${itens.length} itens gravados.`);
}

if (args[0] === "--admin") {
  for (const e of args.slice(1)) await db.collection("usuarios").doc(e.toLowerCase()).set({ perfil: "admin", secretaria: null });
  console.log("Perfis admin criados:", args.slice(1).join(", "));
} else if (args[0] === "--secretaria") {
  // node scripts/importar-itens.mjs --secretaria email@... SSA
  await db.collection("usuarios").doc(args[1].toLowerCase()).set({ perfil: "secretaria", secretaria: args[2] });
  console.log(`Perfil secretaria ${args[2]} criado para ${args[1]}.`);
} else if (args[0] === "--limpar-demo") {
  const s = await db.collection("itens").where("teste", "==", true).get();
  for (const d of s.docs) { await d.ref.delete(); await db.collection("itens_privado").doc(d.id).delete(); }
  console.log(`${s.size} itens de demonstração apagados.`);
} else {
  const { itens } = ler("data/itens.json");
  await gravar(itens);
  if (args.includes("--demo")) await gravar(ler("data/itens-demo.json"));
}
