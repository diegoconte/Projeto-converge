// Cor padrão de cada eixo em TODO o site (Diego 18/12/2026): admin,
// cards, navegação por eixo e gráficos usam esta mesma paleta.
// Identidade Converge: índigo, verde, ouro e ardósia — sem rosa/laranja/roxo.
(function () {
  var CORES = {
    E1: "#262262", // índigo — Gestão Eficiente, Transparente e Inovadora
    E2: "#1f6b3a", // verde — Educação que Transforma
    E3: "#0d5876", // azul-petróleo — Saúde e Bem-Estar para Todos
    E4: "#455a64", // ardósia — Cidade Sustentável, Conectada e Segura
    E5: "#b8860b", // ouro-escuro — Desenvolvimento Econômico, Inovação e Inclusão
    SEM: "#607d8b" // sem eixo definido
  };
  window.CORES_EIXO = CORES;
  window.corEixo = function (id) { return CORES[id] || CORES.SEM; };
  // Estilo inline pronto: style="--eixo:#..." para o CSS pintar borda/barra/selo.
  window.estiloEixo = function (id) { return "--eixo:" + window.corEixo(id); };
})();
