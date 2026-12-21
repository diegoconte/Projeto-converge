# Auditoria IGMA — base local × edição 2026 (21/12/2026)

Objetivo é sempre o interesse público. O Prêmio Band Cidades Excelentes /
IGMA é consequência e régua de medição, nunca o objetivo das metas.

## Linha de base verificada (edição 2026)

- 98 indicadores em 6 pilares: Governança, Eficiência Fiscal e
  Transparência; Educação; Saúde e Bem-Estar; Infraestrutura e
  Sustentabilidade; Segurança Pública (novidade); Desenvolvimento
  Socioeconômico. Dados públicos oficiais.
- Horizontina venceu o IGMA Geral na faixa até 30 mil habitantes,
  nota **69,67** — linha de base do painel `indicadores.html`.

## Divergência 99 × 98

Nossa base (`data/indicadores.json`, espelhada no Firestore) tem **99**
indicadores antigos. Não foi inventado nem apagado nenhum: falta conferir
na metodologia oficial 2026 qual indicador saiu/entrou/fundiu. O painel
mostra a divergência em tela até o CGGI fechar a conferência.

## Pilares e governabilidade da base atual

| Pilar (nome 2026) | Indicadores | Controla (Gerenciar) | Articula | Monitora | Com meta/ação ligada |
|---|---:|---:|---:|---:|---:|
| Governança, Eficiência Fiscal e Transparência | 20 | 8 | 10 | 2 | 18 |
| Educação | 20 | 6 | 7 | 7 | 12 |
| Saúde e Bem-Estar | 17 | 5 | 9 | 3 | 15 |
| Infraestrutura e Sustentabilidade | 18 | 4 | 7 | 7 | 12 |
| Segurança Pública | 13 | 2 | 2 | 9 | 5 |
| Desenvolvimento Socioeconômico | 11 | 0 | 1 | 10 | 9 |
| **Total** | **99** | **25** | **36** | **38** | **71** |

- Só 25 de 99 a prefeitura controla direto; 38 são monitorar (resultado
  estadual, censitário ou de mercado) — cobrar secretaria por eles sem
  essa distinção gera cobrança injusta.
- Segurança já existia na nossa base com 13 indicadores, 9 de monitorar:
  na edição 2026 vira pilar nomeado; conferir se a lista oficial bate.
- Socioeconômico não tem nenhum "gerenciar": é termômetro, não alavanca.

## Fonte, periodicidade e coleta

- Fonte oficial provável e periodicidade estão no campo `leitura` de cada
  indicador (Siconfi/STN, INEP, DATASUS/e-Gestor, SNIS/SINISA, IBGE,
  SIM/SINAN, CadÚnico, Novo Caged etc.) e aparecem no cartão do painel.
- Periodicidades: 59 anuais, 14 mensais, 4 bienais (IDEB), 7 decenais
  (Censo/Atlas), 9 irregulares, 2 quadrimestrais, 2 contínuas, 1 diária,
  1 a cada 4 anos. Indicador decenal não anda no ano — não prometer
  evolução anual nele.
- Fonte incerta a confirmar na metodologia: GOV-10, GOV-11, GOV-20,
  INF-12, INF-13, SOC-10.
- **Nenhum indicador tem valor atual, meta ou linha de base gravados.**
  Por isso o painel mostra "a coletar na fonte" em vermelho e o ranking
  "perto de chegar" nasce vazio, sem número inventado. Para ligar:
  gravar `valor_atual`, `ano_valor`, `meta`, `linha_base` e `tendencia`
  no documento do indicador no Firestore (coleta na fonte oficial).
- 28 indicadores sem meta/ação ligada na árvore eixo → meta → ação →
  subação: decisão do CGGI (assumir, articular ou só acompanhar),
  listáveis no filtro "sem meta/ação ligada" do painel.

## Ordem sugerida de coleta

1. Os 25 "gerenciar" com fonte mensal/anual (saúde, educação, fiscal).
2. Os que já têm meta/ação ligada e prazo no Plano de Governo.
3. Articular com fonte anual. Monitorar/decenal por último, só registro.
