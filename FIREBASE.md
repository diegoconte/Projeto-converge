# Firebase — Projeto Converge

Estado em 2026-12-17: app Web conectado no código, leitura do Firestore
preparada com fallback para `data/*.json`. **Nenhum dado foi escrito no
Firestore ainda** e nenhuma regra foi publicada automaticamente.

## Como a leitura funciona

1. `firebase-config.js` guarda a configuração pública do app Web. Ela
   identifica o projeto; não é chave de serviço nem senha. Segurança vem das
   regras do Firestore e do Auth.
2. `app.js` tenta ler, com timeout de 4 segundos:
   - coleções `compromissos`, `indicadores`, `ppa`, `secretarias`
     (um documento por registro, mesmos campos dos JSON, mais `ordem`
     opcional para preservar a ordenação);
   - documento `config/projeto` (mesmo conteúdo de `data/projeto.json`).
3. Só usa o Firestore se vier completo e coerente com as métricas
   (129 compromissos, 99 indicadores, 12 unidades, PPA não vazio).
   Qualquer erro, coleção vazia, contagem divergente ou timeout cai para os
   JSON locais, sem quebrar a tela. O rodapé mostra a fonte usada.

Enquanto o banco estiver vazio ou as regras não permitirem leitura, o site
segue funcionando pelos JSON — que continuam sendo a fonte da verdade até a
migração ser validada.

## Regras sugeridas (`firestore.rules`)

- Leitura pública só das 4 coleções de consulta e de `config/projeto`
  (dado de metas do município, pensado para leitura ampla).
- Escrita somente com Firebase Auth + custom claim `admin == true`
  (Diego e Raquel, na largada). Sem Auth, ninguém escreve pelo cliente.
- Todo o resto negado.

Para publicar as regras (decisão manual, com a conta dona do projeto):

```bash
firebase login
firebase deploy --only firestore:rules --project projeto-converge
```

Antes disso, criar o banco Firestore no console (modo produção, região
`southamerica-east1` se disponível na criação).

## Passo a passo mínimo para os dados entrarem (Diego, no console)

Verificação em 2026-12-17: leitura pública retornou permissão negada —
banco ainda não criado, API não ativada ou regras fechadas. Por segurança,
nenhuma escrita sem autenticação foi tentada e a escrita pública **não**
deve ser aberta.

1. **Criar o Firestore**: console do Firebase → projeto `projeto-converge`
   → Firestore Database → Criar banco de dados → **modo de produção** →
   região `southamerica-east1` (São Paulo), se aparecer.
2. **Publicar as regras**: Firestore → Regras → colar o conteúdo de
   `firestore.rules` → Publicar. (Ou `firebase deploy --only firestore:rules`.)
3. **Auth**: Authentication → Começar → ativar Google (institucional) ou
   e-mail/senha. Depois marcamos Diego e Raquel com custom claim `admin`.
4. **Chave de serviço para a carga** (só para importar, fora do repo):
   Configurações do projeto → Contas de serviço → Gerar nova chave privada.
   Guardar fora da pasta do projeto e nunca commitar (`.gitignore` já barra
   padrões comuns, mas o cuidado é manual).
5. **Importar** na pasta do projeto:

   ```bash
   npm install
   GOOGLE_APPLICATION_CREDENTIALS=/caminho/fora-do-repo/chave.json npm run importar:simular
   GOOGLE_APPLICATION_CREDENTIALS=/caminho/fora-do-repo/chave.json npm run importar
   GOOGLE_APPLICATION_CREDENTIALS=/caminho/fora-do-repo/chave.json npm run importar:verificar
   ```

   O script (`scripts/importar-firestore.mjs`) confere 129/99/12/23 antes,
   usa IDs determinísticos e `ordem`, e pode rodar de novo sem duplicar.
6. **Conferir**: abrir o site — rodapé deve mostrar
   "Fonte dos dados: Firestore (projeto-converge)". Se mostrar JSON, o
   banco está vazio/incompleto ou as regras de leitura não foram publicadas.
7. Só depois de conferir, decidir aposentar os JSON ou mantê-los como
   backup versionado. Reforços: restringir a chave de API aos domínios do
   site e avaliar App Check antes de divulgar como painel oficial.
