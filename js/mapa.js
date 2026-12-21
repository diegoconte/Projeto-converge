// Mapa do Projeto Converge (Diego 18/12/2026): Leaflet + OpenStreetMap,
// gratuito e sem chave. Carrega só quando um mapa é aberto, para não pesar
// login/navegação. Coordenada mora no item: lat/lng (números ou null).
(function () {
  var CENTRO = [-27.1015, -53.4002]; // Horizontina/RS
  var promessa = null;

  function carregarLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (promessa) return promessa;
    promessa = new Promise(function (resolve, reject) {
      var css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      // Sem o CSS o mapa abre quebrado: trata como falha e a tela mostra o
      // aviso com a alternativa de digitar/colar a coordenada.
      css.onerror = function () { promessa = null; reject(new Error("mapa não carregou (sem internet?)")); };
      document.head.appendChild(css);
      var js = document.createElement("script");
      js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      js.onload = function () { resolve(window.L); };
      js.onerror = function () { promessa = null; reject(new Error("mapa não carregou (sem internet?)")); };
      document.head.appendChild(js);
    });
    return promessa;
  }

  function coordValida(lat, lng) {
    return typeof lat === "number" && typeof lng === "number" &&
      isFinite(lat) && isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  }
  function coordDoItem(i) {
    var lat = i && i.lat !== null && i.lat !== undefined && i.lat !== "" ? Number(i.lat) : NaN;
    var lng = i && i.lng !== null && i.lng !== undefined && i.lng !== "" ? Number(i.lng) : NaN;
    return coordValida(lat, lng) ? [lat, lng] : null;
  }
  // Aceita "lat, lng" colado do Google Maps/OSM e também vírgula decimal
  // brasileira ("-27,101500, -53,400200" ou "-27,101500; -53,400200").
  function lerCoordenada(texto) {
    var t = String(texto || "").trim();
    var m = t.match(/^(-?\d+)[.,](\d+)\s*[,;]\s*(-?\d+)[.,](\d+)$/);
    if (m) {
      var q = [Number(m[1] + "." + m[2]), Number(m[3] + "." + m[4])];
      return coordValida(q[0], q[1]) ? q : null;
    }
    var p = t.split(/[,;\s]+/).filter(Boolean).map(Number);
    return p.length === 2 && coordValida(p[0], p[1]) ? p : null;
  }

  function base(el, centro, zoom) {
    el.innerHTML = "";
    var mapa = window.L.map(el, { scrollWheelZoom: false }).setView(centro || CENTRO, zoom || 13);
    var camada = window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(mapa);
    // Leaflet carregou mas os tiles não (rede/OSM): avisa em vez de mapa vazio.
    camada.on("tileerror", function () {
      if (el.querySelector(".mapa-sem-tiles")) return;
      var aviso = document.createElement("div");
      aviso.className = "mapa-sem-tiles";
      aviso.textContent = "Mapa sem imagem agora (tiles do OpenStreetMap não carregaram). Os pinos e a coordenada digitada continuam valendo.";
      aviso.style.cssText = "position:absolute;left:8px;right:8px;bottom:8px;z-index:1000;background:#fff8db;border:1px solid #d9a400;border-radius:8px;padding:6px 10px;font-size:13px";
      el.appendChild(aviso);
    });
    setTimeout(function () { mapa.invalidateSize(); }, 60);
    return mapa;
  }

  function pino(cor) {
    return window.L.divIcon({
      className: "mapa-pino-wrap",
      html: '<span class="mapa-pino" style="background:' + cor + '"></span>',
      iconSize: [22, 22], iconAnchor: [11, 20], popupAnchor: [0, -18]
    });
  }

  // itens: [{id,titulo,eixo,lat,lng,resumo}] — clique abre popup com botão
  // data-det (a gestão já trata esse clique e abre a ficha).
  function montarMapa(el, itens, opcoes) {
    opcoes = opcoes || {};
    return carregarLeaflet().then(function () {
      if (el._mapaConverge) { el._mapaConverge.remove(); el._mapaConverge = null; }
      var mapa = base(el, CENTRO, 13);
      el._mapaConverge = mapa;
      var pontos = [];
      (itens || []).forEach(function (i) {
        var c = coordDoItem(i); if (!c) return;
        pontos.push(c);
        var cor = window.corEixo ? window.corEixo(i.eixo) : "#262262";
        var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (x) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]; }); };
        window.L.marker(c, { icon: pino(cor), title: i.titulo || i.id })
          .addTo(mapa)
          .bindPopup('<div class="mapa-popup"><b>' + esc(i.id) + "</b> · " + esc(i.eixo || "sem eixo") +
            "<br>" + esc(i.titulo || "") +
            (i.resumo ? "<br><small>" + esc(i.resumo) + "</small>" : "") +
            '<br><button type="button" class="btn ghost" data-det="' + esc(i.id) + '">Abrir ficha</button></div>');
      });
      if (pontos.length === 1) mapa.setView(pontos[0], 15);
      else if (pontos.length > 1) mapa.fitBounds(pontos, { padding: [28, 28], maxZoom: 15 });
      return mapa;
    });
  }

  // Seletor pequeno para edição: clicar marca/move o pino e chama onChange.
  function montarSeletor(el, inicial, onChange) {
    return carregarLeaflet().then(function () {
      if (el._mapaConverge) { el._mapaConverge.remove(); el._mapaConverge = null; }
      var centro = coordValida(inicial && inicial[0], inicial && inicial[1]) ? inicial : CENTRO;
      var mapa = base(el, centro, inicial ? 15 : 13);
      el._mapaConverge = mapa;
      var marcador = null;
      function marcar(c, avisar) {
        if (!marcador) marcador = window.L.marker(c, { icon: pino("#262262"), draggable: true }).addTo(mapa);
        else marcador.setLatLng(c);
        marcador.off("dragend").on("dragend", function () {
          var p = marcador.getLatLng(); onChange([+p.lat.toFixed(6), +p.lng.toFixed(6)]);
        });
        if (avisar) onChange([+c[0].toFixed(6), +c[1].toFixed(6)]);
      }
      if (inicial) marcar(inicial, false);
      mapa.on("click", function (e) { marcar([e.latlng.lat, e.latlng.lng], true); });
      return mapa;
    });
  }

  window.ConvergeMapa = {
    CENTRO: CENTRO, carregarLeaflet: carregarLeaflet, coordValida: coordValida,
    coordDoItem: coordDoItem, lerCoordenada: lerCoordenada,
    montarMapa: montarMapa, montarSeletor: montarSeletor
  };
})();
