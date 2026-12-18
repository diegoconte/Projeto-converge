# PPA 2026–2029 de Horizontina — documentos convertidos

Conversão integral, em Markdown, da Lei do PPA e de todos os anexos, para contexto da Muse, do Claude, de Diego e Raquel no Projeto Converge. Nenhum número foi resumido fora nem alterado; removidos apenas cabeçalho/rodapé repetidos de página. Em caso de dúvida, o PDF original manda.

## Arquivos

| Arquivo | O que é | Uso no Converge |
|---|---|---|
| [lei-4338-2025.md](lei-4338-2025.md) | Lei Ordinária nº 4.338/2025, texto integral | Base legal: definições de programa/ação, regras de alteração e acompanhamento do PPA |
| [anexo-i-informativos.md](anexo-i-informativos.md) | Tabelas 01–06: parâmetros (IPCA/folha), RCL, limites de pessoal LRF, teto do Legislativo, mínimos de Educação/FUNDEB e Saúde/ASPS | Restrições fiscais e pisos constitucionais ao avaliar metas; veio digitalizado, transcrito por leitura visual — conferir críticos no PDF |
| [anexo-ii-receitas-fonte.md](anexo-ii-receitas-fonte.md) | Receita por conta e fonte/vínculo, ano a ano (36 págs.) | De onde vem o dinheiro de cada programa: fonte/vínculo por ação |
| [anexo-iii-receitas-global.md](anexo-iii-receitas-global.md) | Receita por categoria econômica e conta, com totais (17 págs.) | Totais de receita do quadriênio e estrutura da arrecadação |
| [anexo-iv-despesa-metas-acoes.md](anexo-iv-despesa-metas-acoes.md) | Despesa por órgão/unidade/função/subfunção/programa/ação/vínculo (90 págs.) | Fonte dos valores por função/programa/ação; base do `importacao/ppa-programas.json` |
| [anexo-v-despesa-programa-acao.md](anexo-v-despesa-programa-acao.md) | Analítico por unidade/programa: objetivo, público-alvo, diretrizes, metas financeiras por exercício (135 págs.) | Objetivo e diretrizes de cada programa; metas físicas quando constam; vínculo programa ↔ secretaria |

## Como usar

- **Vincular programa/ação/valor:** Anexo IV (valores) + Anexo V (objetivo/diretrizes) por função de governo; o JSON estruturado está em `../../importacao/ppa-programas.json` e o resumo em `../../PPA-2026-2029.md`. Reconciliação: soma das ações = total programado de R$ 1.059.051.928,96, fecha no centavo.
- **Metas físicas:** Anexo V, por programa/ação e exercício (não estruturadas em JSON nesta rodada).
- **Fontes/vínculos:** Anexo II detalha a receita por fonte; o vínculo de cada ação aparece nos Anexos IV/V.
- **Limites:** Anexo I traz RCL, teto de pessoal (LRF), teto do Legislativo (art. 29-A) e mínimos de Educação (25%/FUNDEB 70%) e Saúde (15% ASPS) — restrições ao prometer meta nova.

## Limites da conversão

- Anexos II–V: texto extraído com `pdftotext -layout`, conteúdo em blocos pré-formatados por página para preservar o alinhamento das tabelas. Nomes podem vir truncados como no relatório original do sistema (IPM/Atende.Net, emitido em 28/05/2025).
- Anexo I: digitalizado sem camada de texto e sem OCR local; transcrito por leitura visual das 8 páginas. A Tabela 04 tem rótulos aparentemente deslocados dos valores na impressão — reproduzido como impresso, com nota no arquivo.
- Valores são estimativas do PPA (maio/2025), não execução. LOA de cada ano pode divergir.
