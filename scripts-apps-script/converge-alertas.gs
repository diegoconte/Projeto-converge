/**
 * Converge — alertas por e-mail (Google Apps Script, conta do Diego)
 * Avisa diegoconte@horizontina.rs.gov.br a cada solicitação de acesso nova
 * e a cada modificação/exclusão/adição detectada nas coleções vigiadas.
 *
 * Instalação (uma vez):
 * 1. script.google.com → Novo projeto → colar este código.
 * 2. Configurações do projeto → Propriedades do script:
 *    CONVERGE_EMAIL = e-mail admin do Converge
 *    CONVERGE_SENHA = senha desse usuário (fica só nas propriedades)
 * 3. Executar a função instalar() uma vez e autorizar.
 *    Ela cria o gatilho de tempo (a cada 10 minutos).
 */
const PROJETO = 'projeto-converge';
const DESTINO = 'diegoconte@horizontina.rs.gov.br,raquelcallegaro@horizontina.rs.gov.br';
const COLECOES = ['solicitacoes_acesso', 'itens', 'usuarios'];
// Chave web pública do Firebase (identificador, não é segredo).
const API_KEY = 'AIzaSyBiWOXmmetV6XL961qadKq6IG4E2aRB3Vs';

function instalar() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('verificar').timeBased().everyMinutes(10).create();
  verificar(); // primeira rodada grava o estado, sem enxurrada de e-mails antigos
}

function token_() {
  const p = PropertiesService.getScriptProperties();
  const r = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + API_KEY,
    { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ email: p.getProperty('CONVERGE_EMAIL'),
        password: p.getProperty('CONVERGE_SENHA'), returnSecureToken: true }) });
  const d = JSON.parse(r.getContentText());
  if (!d.idToken) throw new Error('Login falhou: ' + r.getContentText());
  return d.idToken;
}

function lerColecao_(token, col) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + PROJETO +
    '/databases/(default)/documents/' + col + '?pageSize=300';
  const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token } });
  const d = JSON.parse(r.getContentText());
  const mapa = {};
  (d.documents || []).forEach(doc => {
    mapa[doc.name.split('/').pop()] = JSON.stringify(doc.fields || {});
  });
  return mapa;
}

function verificar() {
  const props = PropertiesService.getScriptProperties();
  const token = token_();
  const avisos = [];
  COLECOES.forEach(col => {
    const atual = lerColecao_(token, col);
    const anterior = JSON.parse(props.getProperty('estado_' + col) || 'null');
    if (anterior) {
      Object.keys(atual).forEach(id => {
        if (!(id in anterior)) avisos.push('ADIÇÃO em ' + col + ': ' + id);
        else if (atual[id] !== anterior[id]) avisos.push('MODIFICAÇÃO em ' + col + ': ' + id);
      });
      Object.keys(anterior).forEach(id => {
        if (!(id in atual)) avisos.push('EXCLUSÃO em ' + col + ': ' + id);
      });
    }
    props.setProperty('estado_' + col, JSON.stringify(atual));
  });
  if (avisos.length) {
    MailApp.sendEmail(DESTINO,
      '[Converge] ' + avisos.length + ' alteração(ões) detectada(s)',
      avisos.join('\n') + '\n\nAdmin: https://diegoconte.github.io/Projeto-converge/admin.html');
  }
}
