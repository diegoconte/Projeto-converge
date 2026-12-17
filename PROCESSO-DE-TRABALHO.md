# Projeto Converge — processo de trabalho Diego + Raquel

Documento de trabalho interno, dezembro de 2026. Não publicar sem revisão.
Base: artifact "Projeto Converge – IGMA, Plano de Governo e PPA de Horizontina"
(129 compromissos, 99 indicadores IGMA, 12 unidades, PPA 2026–2029 Lei nº
4.338/2025, CGGI Decreto nº 7.116/2026) e estrutura local em
`~/workspace/projeto-converge/` (8 abas, dados em JSON, tabelas completas
ainda não importadas).

## 1. O problema que este processo resolve

Horizontina ganhou prêmio nacional (Band Cidades Excelentes / IGMA) em parte
por sorte: os indicadores estavam bons sem ninguém controlar a engrenagem que
os produz. Sorte não se repete sob encomenda. O Converge existe para trocar
sorte por controle: cada compromisso do Plano de Governo com responsável,
cobertura no PPA e indicador; cada indicador do IGMA com dono, fonte,
periodicidade e meta.

Segundo problema, dito por Diego: os secretários que vão executar têm
dificuldade de gestão dos próprios serviços. Logo o processo **não pode
pressupor** que cada secretaria se organize sozinha. Diego e Raquel atuam
como "professores": traduzem a meta em tarefa pequena e datada, cobram no
prazo, registram evidência, expõem atraso cedo e escalam com fato, não com
impressão. Quem executa é a secretaria; quem controla o sistema é a dupla.

Regra de ouro: **ninguém é cobrado por "melhorar o indicador" no abstrato.
Cada cobrança é uma entrega concreta, com data, dono nominal e evidência
definida antes.**

## 2. Governança — quem faz o quê

| Papel | Quem | Responsabilidade |
|---|---|---|
| Coordenação do sistema | Diego + Raquel (CGGI) | Matriz, metodologia, cobrança, consolidação trimestral, relatório ao prefeito |
| Dono da meta | Secretário(a) | Resultado; não delega a responsabilidade, só a execução |
| Ponto focal | 1 servidor nomeado por secretaria | Responde às cobranças, junta evidência, avisa atraso antes do prazo |
| Validação | Diego ou Raquel (nunca quem executou) | Confere evidência contra o critério combinado; aceita ou devolve |
| Instância de escalação | Prefeito / CGGI | Destrava recurso, conflito entre secretarias e atraso reincidente |

Princípios:

1. **Um dono por compromisso e por indicador.** Co-responsabilidade vira
   ninguém responsável. Apoio se registra como "envolvidos", dono é um só.
2. **Ponto focal nomeado por escrito** (nome, e-mail, telefone) em até
   5 dias úteis do início. Sem ponto focal, a cobrança vai ao secretário.
3. **Tudo registrado no repositório** (GitHub institucional): meta, prazo,
   status, evidência (link), validação. Conversa de corredor e WhatsApp não
   são registro; se foi combinado ali, alguém transcreve no mesmo dia.
4. **Diego e Raquel dividem as secretarias** (6 e 6, por exemplo) para
   cobrança e validação, mas a consolidação é conjunta e o critério é um só.
   Muse apoia Diego; Claude apoia Raquel; a fonte da verdade é o repo, não
   a conversa com nenhuma IA.
5. **IA orienta, humano assina.** Nenhum status muda para "cumprido" sem
   validação humana da evidência.

## 3. Da matriz à meta cobrável (a tradução que a dupla faz)

A matriz (129 × 99 × PPA) é diagnóstico. Para virar gestão, cada compromisso
priorizado ganha uma **ficha de meta** com estes campos mínimos:

- Código (PG-xxx) e título curto;
- Secretaria dona + secretário + ponto focal;
- Indicador(es) IGMA ligados e tipo de vínculo (direto/indireto/sem);
- Linha de base: valor atual do indicador, fonte e data da medição;
- Meta do ano e meta do trimestre (número, não adjetivo);
- Entregas do trimestre: 1 a 3 marcos, cada um com data e evidência esperada;
- Cobertura no PPA: programa/ação e valor; se não há, registrar a lacuna
  como decisão pendente (remanejar, incluir na LDO/LOA, ou assumir não fazer);
- Risco principal e o que destrava.

Critério de qualidade da entrega trimestral: **verificável por terceiro em
5 minutos**. "Realizar reuniões" não é entrega; "ata da reunião de 12/03 com
lista de presença e 3 encaminhamentos, link no Drive" é.

### Priorização — não cobrar 129 coisas ao mesmo tempo

Cobrar tudo é cobrar nada. Ordem sugerida, usando os achados da matriz:

1. **25 indicadores de governabilidade alta** — onde a prefeitura realmente
   move o ponteiro. Esses ganham ficha, meta e cobrança trimestral primeiro.
2. **Compromissos com vínculo direto** a esses indicadores.
3. **51 indicadores sem compromisso citado** (99 − 48): decidir um a um —
   criar compromisso/meta própria, ou registrar conscientemente "monitorar
   sem meta" com justificativa. O que não pode é continuar invisível.
4. **48 compromissos sem indicador** (129 − 81): ou ganham indicador
   municipal próprio (o "IGMA+ Horizontina" previsto nos produtos), ou são
   acompanhados só por entrega (marco cumprido sim/não).
5. **Esporte e Lazer sem indicador IGMA**: criar 2–4 indicadores municipais
   simples (ex.: praticantes em programas, eventos realizados, ocupação de
   espaços) para a área não ficar fora do sistema.

Meta realista do primeiro trimestre: fichas completas dos itens de
governabilidade alta e entregas datadas. O resto entra em ondas.

## 4. Rotina trimestral (o ciclo que substitui a sorte)

| Quando | O quê | Quem |
|---|---|---|
| Semana 1 do trimestre | Dupla publica as entregas do trimestre por secretaria (fichas atualizadas) e comunica por escrito a secretário + ponto focal | Diego/Raquel |
| Mensal (dia fixo) | Check curto: ponto focal responde status de cada marco — feito / em andamento / atrasado + evidência ou novo prazo justificado. Sem reunião se estiver tudo verde | Pontos focais |
| 15 dias antes do fim | Alerta amarelo automático da dupla para marcos sem evidência; cobrança direta | Diego/Raquel |
| Fim do trimestre | Validação das evidências, semáforo por secretaria, atualização dos indicadores com fonte e data | Diego/Raquel |
| Início do trimestre seguinte | Relatório de 1 página ao prefeito/CGGI: cumprido, atrasado, travado e decisão necessária; reunião só para os travados | CGGI |

Semáforo por marco, sem meio-termo criativo:

- **Verde**: entregue e evidência validada.
- **Amarelo**: em andamento com prazo futuro ou atraso justificado com novo
  prazo aprovado pela dupla.
- **Vermelho**: prazo vencido sem evidência, ou sem resposta à cobrança.
- **Cinza**: bloqueado por decisão/recurso externo — exige escalação, não
  cobrança repetida a quem não pode resolver.

### Cobrança — escada, sempre por escrito e registrada

1. Lembrete ao ponto focal (antes do prazo): "marco X vence dia D, evidência
   esperada é Y".
2. Cobrança ao ponto focal com cópia ao secretário (prazo vencido).
3. Registro como vermelho no painel e no relatório trimestral nominal por
   secretaria — exposição factual, sem adjetivo.
4. Escalação ao prefeito/CGGI com o histórico: o que foi pedido, quando,
   o que foi respondido, o que falta decidir.

A escada funciona porque é previsível: todo mundo sabe que o vermelho
aparece no relatório. Não é punição pessoal; é o sistema mostrando onde
está travado.

Modelo curto de cobrança (adaptar, manter os 4 elementos: marco, prazo,
evidência, consequência):

> Secretaria X — marco [código]: [entrega] vence em [data]. Evidência
> combinada: [documento/link]. Se houver impedimento, responda até [data]
> com o motivo e novo prazo proposto; sem resposta, o marco entra como
> atrasado no relatório trimestral do CGGI.

## 5. Evidência — padrão mínimo

- Link ou documento, nunca só relato ("fizemos" não é evidência).
- Data dentro do período cobrado; documento antigo reciclado é devolvido.
- Quem valida não é quem executou; validação registrada com nome e data.
- Indicador atualizado sempre com **fonte + data de referência + quem
  coletou**. Número sem fonte não entra no painel — é assim que se evita
  "melhorar" indicador mudando a régua.
- Mudança de metodologia de um indicador só com registro do motivo e
  recálculo da linha de base; senão a série histórica vira ficção.

## 6. Controlar o IGMA sem depender de sorte

1. **Ficha por indicador** (produto já previsto): definição, fórmula, fonte
   oficial, periodicidade de coleta, dono, linha de base, meta, histórico.
   Sem ficha, ninguém sabe se o número que caiu é piora real ou atraso de
   dado da fonte.
2. **Coleta na fonte, não no prêmio**: acompanhar os dados primários
   (sistemas municipais, estaduais, federais) na periodicidade deles, não
   esperar a divulgação anual do IGMA para descobrir o problema.
3. **Separar governabilidade**: alta = meta e cobrança; média = meta com
   parceiro identificado; baixa = monitorar e registrar contexto (não
   cobrar secretário por variável que ele não controla — isso destrói a
   credibilidade do sistema inteiro).
4. **Antecipar a foto**: uma vez por ano, simular o IGMA com os dados mais
   recentes antes da divulgação oficial; surpresa no prêmio é falha de
   monitoramento, não azar.
5. **Não otimizar só para o prêmio**: indicador que sobe sem serviço
   melhorar é risco reputacional. A dupla registra quando a melhora é
   metodológica e quando é real.

## 7. Ferramenta e fluxo Diego + Raquel (+ IAs)

Decisão já tomada: sair do artifact (Claude Pro só da Raquel, limite de
edição conjunta) para repositório GitHub com e-mail institucional da escola
de gestão, público, com acesso de Diego, Raquel, Claude e Muse, deploy na
Vercel e clone no VS Code.

Fluxo recomendado:

- **Repo é a fonte da verdade**: código + `data/*.json` + fichas + registros
  de acompanhamento. Conversa com IA não guarda estado.
- **Um arquivo de acompanhamento por trimestre** (ex.:
  `data/acompanhamento-2026-T2.json`) com marco, dono, prazo, status,
  evidência, validador. Painel lê daí; relatório trimestral sai daí.
- **Commits pequenos e nomeados** ("saude: marco PG-042 entregue, evidência
  validada"), cada um editando secretarias diferentes por vez para evitar
  conflito — regra já anotada no README local.
- **Validação automática** antes de publicar: contagens 129/99/12, códigos
  únicos, todo marco com dono e prazo, nenhum verde sem evidência.
- **Secretários não editam o repo** nesta fase: eles respondem à cobrança e
  mandam evidência; a dupla registra. Dar edição a 12 secretarias com
  dificuldade de gestão, sem backend/permissão, vira bagunça e risco.
  Se um dia virar sistema vivo, aí sim backend, login e trilha de auditoria.

## 8. Riscos e como o processo responde

| Risco | Resposta |
|---|---|
| Secretário não responde / ponto focal não existe | Escada de cobrança com prazo; vermelho nominal no relatório; escalação |
| Meta vaga ("melhorar a saúde") | Ficha exige número, data e evidência; dupla devolve ficha sem isso |
| Indicador melhora no papel | Fonte+data obrigatórias; validação por quem não executou; registro de mudança metodológica |
| Cobrar o que a secretaria não controla | Governabilidade baixa = monitorar, não cobrar |
| PPA sem cobertura para o compromisso | Lacuna vira decisão registrada (remanejar/incluir/não fazer), não promessa |
| Dupla virar gargalo de tudo | Ondas de priorização (25 alta primeiro); check mensal assíncrono; reunião só para travado |
| Troca de secretário/ponto focal | Ficha e histórico no repo; novo ocupante herda o registro, não a memória de alguém |
| IA inventar dado ao alimentar tabelas | Só importar exportação do artifact/fonte oficial; validador confere contagem; nada de preencher lacuna com chute |
| Exposição pública de atraso virar conflito político | Semáforo factual, critério igual para todos, relatório primeiro ao prefeito/CGGI |

## 9. Correções e melhorias possíveis já, sem os dados completos

Na estrutura local atual (`~/workspace/projeto-converge/`), sem inventar
nenhum dos 129/99:

1. **Completar `secretarias.json`** com os nomes reais das 12 unidades
   (hoje 8 estão "Unidade 0X — completar") e campos `secretario` e
   `ponto_focal` vazios, prontos para preencher.
2. **Criar o schema de acompanhamento** (`data/acompanhamento.json` vazio +
   formato documentado: marco, compromisso, secretaria_id, dono, prazo,
   status, evidencia_url, validado_por, validado_em) e a aba/painel de
   semáforo lendo dele — funciona vazio e acende quando alimentarem.
3. **Estender `scripts/validar.py`**: além de 129/99/12 e duplicados,
   conferir vínculo compromisso↔indicador nos dois sentidos, secretaria_id
   existente, marco verde sem evidência = erro, indicador sem fonte = aviso.
4. **Modelos prontos no repo**: ficha de meta, ficha de indicador, e-mail de
   cobrança e relatório trimestral de 1 página em `modelos/` — a dupla não
   redige do zero a cada ciclo.
5. **Completar `projeto.json`** (governança, metodologia, implantação) a
   partir das abas do artifact quando a exportação chegar; hoje há só
   observações de "completar".
6. **README do repo institucional** com regra de edição a dois, padrão de
   commit e aviso de que status "cumprido" exige evidência validada.

O que **não** dá para corrigir sem a exportação: as tabelas de compromissos,
indicadores e PPA (JSON vazios de propósito), os textos longos das abas e a
conferência dos cruzamentos. Qualquer preenchimento sem a fonte seria
invenção — o prompt para o Claude da Raquel publicar no GitHub já pede
contagens validadas antes do commit inicial.

## 10. Decisões que só Diego e Raquel tomam

1. Divisão das 12 secretarias entre os dois para cobrança/validação.
2. Data fixa do check mensal e do relatório trimestral.
3. Se o semáforo por secretaria será público no painel ou só interno ao
   CGGI/prefeito na primeira fase (recomendação: interno no 1º trimestre,
   público depois que o critério estiver testado).
4. Quem assina a escalação ao prefeito quando houver vermelho reincidente.
5. Confirmar os 25 de governabilidade alta como primeira onda — ou ajustar
   a onda por prioridade política do prefeito, registrando o critério.
