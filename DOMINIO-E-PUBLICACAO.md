# Domínio e publicação — Projeto Converge

Preparado em 17/12/2026, a partir da pergunta do Diego sobre não aparecer
`.vercel.app` no endereço futuro.

## Recomendação, em uma frase

Para projeto oficial do município, **não usar domínio gratuito de terceiro**.
O caminho certo e gratuito é um subdomínio oficial da prefeitura,
`converge.horizontina.rs.gov.br`, apontado por CNAME para a hospedagem.
Enquanto isso não sai, `projeto-converge.vercel.app` (ou nome equivalente
disponível) é mais limpo e confiável que qualquer subdomínio gratuito.

## Por que domínio gratuito não serve aqui

Domínio gratuito hoje é quase sempre **subdomínio de outra pessoa** — você
tem uso, não propriedade, e ele pode ser revogado ou o serviço pode acabar
(foi o que aconteceu com os `.tk`/`.ml` da Freenom).

- `nome.duckdns.org` / No-IP: feitos para servidor caseiro com IP dinâmico;
  endereço soa amador e não é pensado para apontar CNAME de hospedagem.
- `nome.is-a.dev`: gratuito via pull request no GitHub, mas só para projeto
  de desenvolvimento/portfólio, com revisão de voluntários.
- `nome.eu.org`: gratuito desde 1996 e permite delegar DNS, mas aprovação
  manual pode levar semanas a meses.
- Ofertas de `.com` grátis: normalmente primeiro ano com renovação cara ou
  golpe. Evitar.

Para secretários, prefeito e eventual divulgação, endereço estranho custa
mais credibilidade do que o `.vercel.app` provisório.

## Opções reais, em ordem

1. **Subdomínio oficial (grátis, recomendado)**
   `converge.horizontina.rs.gov.br` — a TI da prefeitura cria um registro
   CNAME apontando para o destino que a Vercel indicar no projeto
   (Settings → Domains). Custo zero, HTTPS automático na Vercel, endereço
   institucional. Alternativas de nome: `metas.`, `governanca.`,
   `converge.` é o mais curto e é o nome do projeto.

2. **Provisório limpo (grátis, imediato)**
   Publicar na Vercel com nome de projeto bem escolhido, ex.
   `projeto-converge.vercel.app` ou `converge-horizontina.vercel.app`
   (disponibilidade só se confirma na criação do projeto). Serve para
   trabalhar e mostrar internamente; trocar depois pelo subdomínio oficial
   não quebra nada, o `.vercel.app` continua existindo como reserva.

3. **Domínio próprio (pago, só se quiserem marca separada)**
   `.com.br` direto no Registro.br: R$ 40/ano (tabela vigente, conferido
   dez/2026). Registrar no CNPJ da prefeitura ou da escola de gestão, nunca
   no CPF de servidor, para não virar problema de titularidade depois.
   Conectar na Vercel é grátis em qualquer plano: Settings → Domains →
   adicionar domínio → criar os registros DNS que a tela mostrar
   (CNAME do subdomínio; o valor é específico do projeto, copiar da tela,
   não de tutorial).

## Atenção: plano gratuito da Vercel

O Hobby (grátis) da Vercel é para uso pessoal não comercial. Um painel
oficial do município, divulgado como ferramenta da prefeitura, pode não se
enquadrar. Antes de divulgar publicamente, decidir com a Raquel/TI:
hospedar em infraestrutura da prefeitura, GitHub Pages da conta
institucional, ou plano pago. Para desenvolvimento e uso interno da dupla,
o provisório gratuito atende; a decisão é sobre a publicação oficial.

## Texto pronto para pedir à TI

> Assunto: Criação de subdomínio para o Projeto Converge
>
> Olá, pessoal. Estamos desenvolvendo o Projeto Converge (matriz Plano de
> Governo × IGMA × PPA, coordenação do Comitê Gestor de Governança e
> Inovação) e precisamos de um endereço oficial para o painel.
>
> Vocês conseguem criar o subdomínio `converge.horizontina.rs.gov.br`
> apontando, via registro CNAME, para o destino que informaremos assim que
> o projeto estiver publicado na hospedagem? É só um registro DNS, sem
> custo e sem mexer no site principal. O certificado HTTPS é emitido
> automaticamente pela hospedagem.
>
> Se preferirem outro nome ou hospedar em servidor da prefeitura, a gente
> se adapta — o projeto é um site estático (HTML/CSS/JS + JSON), sem banco
> de dados, fácil de hospedar em qualquer lugar.
>
> Obrigado,
> Diego Conte

## Passo a passo quando forem publicar

1. Criar o GitHub com o e-mail institucional da escola de gestão (plano do
   Diego) e subir o projeto — fonte única para Diego, Raquel, Muse e Claude.
2. Importar o repositório na Vercel (ou hospedagem decidida) e conferir o
   endereço provisório `.vercel.app`.
3. Em Settings → Domains, adicionar `converge.horizontina.rs.gov.br` e
   copiar o CNAME exato que a tela mostrar.
4. Enviar esse CNAME à TI com o texto acima; após propagação, a Vercel
   valida e emite o HTTPS sozinha.
5. Divulgar só o endereço oficial; manter o `.vercel.app` como reserva
   interna.
