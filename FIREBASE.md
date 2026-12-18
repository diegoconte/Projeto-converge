# Firebase — Projeto Converge

Estado em 2026-12-18: base completa no Firestore e código lendo só do Firebase
(lote 016). Importação conferida: compromissos 129, indicadores 99, PPA 23,
secretarias 17, config 3 documentos, itens 153 (150 reais com ODS + 3 de
demonstração, a excluir depois da apresentação).

## Coleções

- Bloqueio (18/12/2026): a página pública é só `entrada.html` (institucional,
  sem dado pontual). Todo o restante exige login com perfil. Leitura de
  `compromissos`, `indicadores`, `ppa`, `secretarias`, `config/*` (exceto
  `config/entrada`), `itens` e `ref_*` só para quem tem acesso; escrita só de
  quem pode gerir (e-mail da lista ou perfil admin).
- `itens` — metas/ações/subações; `itens_privado` — prioridade, responsável,
  evidência e histórico. Admin e visualizador leem tudo; secretaria, o seu.
- `usuarios/{email}` — perfil `admin` (edita tudo), `secretaria` (edita o seu)
  ou `visualizador` (prefeito: vê tudo, sem editar/excluir/incluir); campos
  minúsculos. Conta nova só no Authentication; perfil ajusta no admin/Cadastros.
- `metas` — lançamento de metas, só admin.

## Regras

Arquivo completo em `firestore.rules`, colado no console
(Firestore Database → Regras). A configuração web em `firebase-config.js` é
identificador público; a segurança está nas regras. A chave de serviço nunca
entra no repositório nem no Drive.

## Importação e manutenção

`admin.html` (só admin) importa o que falta a partir de `data/*.json` e
`importacao/semente.js`, sem apagar nem sobrescrever. Depois da importação
conferida, esses arquivos saem do repositório. Observação: o Firestore não
aceita array dentro de array; `config/projeto` guarda o conteúdo como
`conteudo_json` (texto) e o `app.js` reconstrói ao ler.
