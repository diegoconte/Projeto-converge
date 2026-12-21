/**
 * Converge — alertas por e-mail orientados a evento (Google Apps Script)
 * O site chama este Web App logo depois de cada gravação no Firebase
 * (solicitação de acesso, meta/ação criada/editada/excluída, usuário novo).
 * Sem vigia e sem leituras no Firestore: só roda quando há gravação.
 *
 * Implantação (uma vez):
 * 1. script.google.com → projeto do Converge → colar este código.
 * 2. Implantar → Nova implantação → tipo "App da Web".
 *    Executar como: Eu. Quem tem acesso: Qualquer pessoa.
 * 3. Copiar a URL do app da Web e colar em js/alerta.js (ALERTA_URL),
 *    ou gravar em config/entrada no Firestore, campo alerta_url.
 * Ao alterar o código, implantar nova versão para valer.
 */
const DESTINO = 'diegoconte@horizontina.rs.gov.br,raquelcallegaro@horizontina.rs.gov.br';

// O Web App é público (o site chama sem login): sem trava, qualquer pessoa
// com a URL dispara e-mail para Diego/Raquel até estourar a cota do Gmail.
// Trava: só tipos conhecidos do sistema + teto por hora (global e por e-mail).
const TIPOS_ACEITOS = [
  'Solicitação de acesso', 'Solicitação de acesso aprovada',
  'Solicitação de acesso recusada', 'Usuário criado/atualizado',
  'Acesso revogado', 'Acesso excluído', 'Meta/ação atualizada',
  'Ação criada', 'Subação criada', 'Meta/ação lançada'
];
function dentroDoTeto(chave, teto) {
  const cache = CacheService.getScriptCache();
  const hora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMMddHH');
  const k = chave + ':' + hora;
  const n = Number(cache.get(k) || 0);
  if (n >= teto) return false;
  cache.put(k, String(n + 1), 3600);
  return true;
}

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const tipo = String(d.tipo || 'alteração').slice(0, 80);
    if (TIPOS_ACEITOS.indexOf(tipo) === -1)
      return ContentService.createTextOutput('ignorado');
    if (!dentroDoTeto('global', 60) ||
        !dentroDoTeto('email:' + String(d.email || '').toLowerCase().slice(0, 80), 10))
      return ContentService.createTextOutput('limite');
    const detalhe = String(d.detalhe || '').slice(0, 1000);
    const quem = [d.nome, d.email].filter(Boolean).join(' · ');
    MailApp.sendEmail(DESTINO, '[Converge] ' + tipo,
      tipo + (detalhe ? '\n\n' + detalhe : '') +
      (quem ? '\n\nQuem: ' + quem : '') +
      '\n\nAdmin: https://diegoconte.github.io/Projeto-converge/admin.html');
    return ContentService.createTextOutput('ok');
  } catch (err) {
    return ContentService.createTextOutput('erro: ' + err.message);
  }
}

function doGet() { return ContentService.createTextOutput('Converge alertas: ativo'); }
