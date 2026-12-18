# Projeto Converge – Horizontina (clone local editável)

Clone de trabalho do artifact do Claude
<https://claude.ai/artifact/GWJLUpGUaSgz5DuafQ6mKB#tgov>, recriado como site
estático para alimentar junto no VS Code, sem depender do Claude Pro da colega.

## Como abrir

Na pasta do projeto, rode um servidor local (o navegador bloqueia `fetch` de
JSON em `file://`):

```bash
python3 -m http.server 8000
# abra http://localhost:8000/#tgov
```

No VS Code, a extensão Live Server faz o mesmo. As 8 abas têm âncora própria:
`#tproj #tgov #tmet #tsec #tpg #tig #tppa #tcro`.

## Estrutura — dados separados do código

| Arquivo | Conteúdo |
|---|---|
| `index.html`, `styles.css`, `app.js` | Interface: 8 abas, busca, filtros combináveis, contador, seletor de secretaria |
| `data/projeto.json` | Título, métricas (129/99/12, 63%, 48%), achados, produtos, governança, metodologia, implantação |
| `data/compromissos.json` | 129 compromissos do Plano de Governo |
| `data/indicadores.json` | 99 indicadores do IGMA |
| `data/ppa.json` | 23 cartões do PPA 2026–2029 por função (programa/ação: a vincular) |
| `data/secretarias.json` | 12 unidades (11 secretarias + Gabinete) |
| `scripts/validar.py` | Confere contagens 129/99/12/23, códigos duplicados e campos mínimos |
| `firebase-config.js`, `firestore.rules`, `firebase.json`, `.firebaserc`, `FIREBASE.md` | Firebase `projeto-converge`: leitura do Firestore com fallback para os JSON, regras e plano de migração |
| `lancamento.html`, `lancamento.js` | Tela de lançamento de novas metas (login + admin): compromisso, meta, responsável, prazo e evidência → coleção `metas` no Firestore |
| `scripts/importar-firestore.mjs`, `scripts/definir-admin.mjs` | Carga inicial dos JSON no Firestore e marcação de administradores (chave de serviço local, fora do repo) |

## Estado da importação (importante)

Importado do artifact em 2026-12-17, sem inventar dados:

- ✅ **129 compromissos** em `compromissos.json` (códigos 1.1–12.11, 12 áreas).
  Conferência: 81 com indicador IGMA citado e 48 só com `IGMA+`, batendo com
  as métricas 81/129 (63%) do artifact; a contagem por função PPA bate com os
  cartões do PPA (soma 129).
- ✅ **12 unidades** em `secretarias.json` com os nomes exatos extraídos
  (Gabinete do Prefeito, Secretaria-Geral de Governo e 10 secretarias) e
  `id` em slug.
- ✅ **23 cartões PPA por função** em `ppa.json`. É o formato real da aba PPA
  do artifact: função, unidades citadas, nº de compromissos e nº de
  indicadores do IGMA — **sem programa, ação ou valores exibidos**, todos com
  `programa_e_acao_do_ppa: "a vincular"`. Nenhum valor foi inventado.
- ✅ **99 indicadores** em `indicadores.json` (extração separada, concluída
  em paralelo a esta importação).
- ⏳ Textos longos de governança/metodologia/implantação em `projeto.json`:
  seguem resumidos, a completar a partir do artifact.

Derivações aplicadas na importação (documentadas, não são dado novo):

- `area`: número + nome exato da área do filtro do artifact
  (`"1 · Gestão Pública"` … `"12 · Políticas Públicas para Mulheres"`).
- `vinculo`: derivado dos indicadores citados — só `IGMA+` vira
  `"sem vínculo direto / IGMA+"`; qualquer indicador IGMA citado vira
  `"direto"`. Não há distinção direto/indireto na extração.
- `secretaria` guarda o líder como extraído (incl. subunidades do Gabinete,
  ex. `Gabinete · CGGI`); `secretaria_id` aponta para a unidade de
  `secretarias.json` (subunidades do Gabinete → `gabinete-do-prefeito`).
- `corresponsaveis`: `"–"` na extração vira lista vazia.
- `ppa` em cada compromisso repete `funcao_ppa` (cobertura só por função,
  programa/ação a vincular).

`python3 scripts/validar.py` fecha 129/99/12/23 sem pendências.

## Formato dos dados

```jsonc
// data/compromissos.json — um objeto por compromisso (129)
[{"codigo": "1.1", "titulo": "...", "area": "1 · Gestão Pública",
  "secretaria": "Gabinete · Controle Interno",
  "secretaria_id": "gabinete-do-prefeito",
  "corresponsaveis": ["Administração"], "funcao_ppa": ["04 Administração"],
  "indicadores": ["GOV-11 Índice de Transparência"],
  "vinculo": "direto | sem vínculo direto / IGMA+", "ppa": ["04 Administração"]}]

// data/secretarias.json — 12 unidades, id em slug
[{"id": "secretaria-de-saude", "nome": "Secretaria de Saúde", "observacoes": ""}]

// data/ppa.json — 23 cartões por função, sem valores (a vincular)
[{"funcao_codigo": "10", "funcao": "SAÚDE", "unidades": ["Saúde"],
  "compromissos": 11, "indicadores_do_igma": 19,
  "programa_e_acao_do_ppa": "a vincular"}]

// data/indicadores.json — 99 indicadores
[{"codigo": "IGMA-001", "nome": "...", "pilar": "...",
  "governabilidade": "alta | média | baixa", "secretaria": "...",
  "secretaria_id": "secretaria-de-saude", "compromissos": ["1.1"], "leitura": "..."}]
```

Vínculo com a aba "Por secretaria": `secretaria_id` igual ao `id` em
`secretarias.json`; corresponsáveis e unidades dos cartões PPA usam os nomes
curtos extraídos (ex. `Saúde`, `Gabinete · CGGI`) e a tela casa com a unidade.

## Publicar

Site estático, sem build: qualquer hospedagem de arquivos serve.

- **Vercel/Netlify**: importar a pasta (ou o repositório Git) como projeto
  estático, sem comando de build, diretório raiz = esta pasta.
- **GitHub Pages**: subir para um repositório e ativar Pages na branch.
- **Interno na prefeitura**: copiar a pasta para o servidor web interno.

Para trabalhar a dois: versionar no Git (GitHub da prefeitura,
`diegoconte`) — cada um edita os JSON, o outro puxa. Conflito em JSON se
resolve bem se cada um ficar com arquivos/secretarias diferentes por vez.

## Próximos passos sugeridos

1. ~~Conferir cruzamentos compromisso ↔ indicador~~ — feito em 2026-12-17:
   zero divergência nos dois sentidos (81 direto / 48 IGMA+; 48/99 indicadores citados).
2. Vincular programa/ação/valores do PPA aos 23 cartões por função.
3. Completar governança/metodologia/implantação em `projeto.json` (textos longos).
4. Firebase conectado em 2026-12-17 (app Web `projeto-converge`): o site já
   tenta ler o Firestore e cai para os JSON se o banco estiver vazio,
   incompleto ou inacessível. Nenhum dado escrito ainda; escrita só depois
   do Auth com admin. Ver `FIREBASE.md` para regras e ordem da migração.

## Identidade visual (18/12/2026)

Design refeito espelhando a página de referência do Claude (Raquel):
cabeçalho branco fixo com marca condensada “Prefeitura de Horizontina |
Projeto Converge”, abas em texto com sublinhado na cor de cada aba, hero
fotográfico com véu azul-marinho, título condensado branco (Oswald),
chamada amarela (#f5c518), fundo lavanda claro (#ecebf4), cartões brancos
de raio amplo, heros internos sólidos na cor de cada aba e diagrama do
guarda-chuva desenhado em SVG. Sem emoji e sem gradiente decorativo.

A foto aérea de Horizontina do hero é carregada de URL externa no
`styles.css` (a integração de publicação não sobe arquivo binário);
há cópia local em `assets/horizontina-aerea.jpg` — ao publicar pelo
Git/VS Code, subir a foto junto e trocar a URL do CSS pelo caminho local.

Conteúdo completado em 18/12/2026 a partir do artifact original (objetivos,
produtos, governança, metodologia, fases, observações do PPA, fontes) e do
Plano de Governo no Drive de trabalho (apresentação e introdução das áreas).
Tabelas no celular viram cartões; guarda-chuva redesenhado com gomos curvos.

`PLANO-DE-GOVERNO.md`: Plano de Governo 2025–2028 completo, com erros de OCR
corrigidos e cada um dos 129 itens classificado (ação, meta, estudo, diretriz,
rotina, parceria, revisar). Base para aplicar a classificação na matriz.
