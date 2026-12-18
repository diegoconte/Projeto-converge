// Marca um usuário do Firebase Auth como administrador (custom claim
// admin == true), liberando a tela lancamento.html e a escrita no Firestore.
//
// Segurança: Admin SDK com credencial de serviço LOCAL, fora do repo.
// A pessoa precisa já ter entrado uma vez no site (conta criada no Auth).
//
// Uso:
//   GOOGLE_APPLICATION_CREDENTIALS=/caminho/fora-do-repo/chave.json \
//     node scripts/definir-admin.mjs email@horizontina.rs.gov.br
//   ... --remover   (tira a permissão)
import { readFile } from "node:fs/promises";

const email = process.argv[2];
const remover = process.argv.includes("--remover");
if (!email || !email.includes("@")) {
  console.error("Uso: node scripts/definir-admin.mjs <email> [--remover]");
  process.exit(2);
}
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error("Defina GOOGLE_APPLICATION_CREDENTIALS apontando para a chave de serviço fora do repositório.");
  process.exit(2);
}
// A chave nunca pode estar dentro do repo.
const chave = JSON.parse(await readFile(process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8"));
if (chave.project_id !== "projeto-converge") {
  console.error(`Chave do projeto ${chave.project_id}, esperado projeto-converge. Abortando.`);
  process.exit(1);
}

const { default: admin } = await import("firebase-admin");
admin.initializeApp({ projectId: "projeto-converge" });
const usuario = await admin.auth().getUserByEmail(email);
await admin.auth().setCustomUserClaims(usuario.uid, remover ? {} : { admin: true });
console.log(remover
  ? `Permissão admin removida de ${email}.`
  : `${email} agora é administrador. A pessoa deve sair e entrar de novo no site para o token atualizar.`);
