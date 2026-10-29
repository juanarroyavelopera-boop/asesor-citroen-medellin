/* La conversión de Google Ads se cuenta cuando WhatsApp DE VERDAD se abre,
   no cuando se toca el botón. Núcleo de la plantilla, igual para todas las
   marcas; la cuenta y la etiqueta las trae window.MARCA (marca.js).

   POR QUÉ
   En computador el botón de WhatsApp no abre ningún chat: wa-qr.js cancela la
   navegación y muestra un QR para escanear con el teléfono. En Suzuki la
   conversión se disparaba en el clic, y entre el 24-ago y el 7-sep-2026:

       móvil:       32 clics al botón  ->  32 aperturas de WhatsApp  (100%)
       escritorio:   8 clics al botón  ->   0 aperturas de WhatsApp  (0%)

   Esas 8 de escritorio se reportaban como conversiones sin ser leads, y la
   puja automática aprendió a comprar más tráfico de computador porque creía
   que convertía.

   CÓMO
   En móvil el clic abre la app y la conversión sale al toque. En computador
   queda GUARDADA y solo sale si la persona toca "Prefiero abrir WhatsApp Web"
   en el modal, la única vía real de chat desde un computador. Si el QR no
   llega a interceptar (qr-lib.js no cargó), el enlace navega normal a wa.me y
   ahí sí se cuenta de una.

   Escucha cualquier enlace a WhatsApp (botones verdes, colores, filas de
   versiones, el pie), en fase BURBUJA: track.js (captura) ya dejó en
   lastEventId el id del clic, que va como transaction_id para que Google no
   cuente dos veces la misma conversión.

   La condición de móvil es la MISMA de wa-qr.js y track.js. Si se cambia en
   uno, se cambia en los tres. */
(function () {
  var M = window.MARCA || {};
  var med = M.medicion || {};
  // Sin cuenta o sin etiqueta no hay a dónde mandar la conversión. GA4 solo no
  // basta: la conversión de Ads necesita las dos.
  var SEND_TO = med.googleAds && med.conversionLabel ? med.googleAds + '/' + med.conversionLabel : '';

  var esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    !window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Se evalúa en el momento del clic, no al cargar, porque qr-lib.js entra con defer.
  function elQRvaAinterceptar() {
    return !esMovil && typeof window.qrcode === 'function';
  }

  var guardada = null;

  function mandar(payload) {
    if (!SEND_TO || typeof gtag !== 'function' || !payload) return;
    gtag('event', 'conversion', payload);
  }

  window.ASM_WA = {
    esMovil: esMovil,
    /* Devuelve true si la conversión se mandó ya, false si quedó en espera. */
    conv: function (payload) {
      if (!elQRvaAinterceptar()) { mandar(payload); return true; }
      guardada = payload;
      return false;
    }
  };

  // Única vía real de chat desde computador: "Prefiero abrir WhatsApp Web".
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#waqr-alt') && guardada) {
      mandar(guardada);
      guardada = null;
    }
  }, true);

  var SELECTOR = '.wpp-cta, [data-wa], .wa-extra, a[href*="wa.me/"], a[href*="api.whatsapp.com"]';
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest || t.closest('#waqr-alt')) return;
    var a = t.closest(SELECTOR);
    if (!a) return;
    var T = window.MEDICION || {};
    var ctx = a.getAttribute('data-ctx') || (T.ctxExtra ? T.ctxExtra(a) : 'enlace_whatsapp');
    window.ASM_WA.conv({
      send_to: SEND_TO,
      transaction_id: T.lastEventId || undefined,
      value: typeof T.lastValue === 'number' && T.lastValue > 0 ? T.lastValue : 30000,
      currency: 'COP',
      event_category: 'WhatsApp',
      event_label: ctx
    });
  }, false);
})();
