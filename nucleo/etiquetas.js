/* Etiquetas de Google (GA4 + Ads) y Clarity — capa del navegador.
   Lee los IDs de window.MARCA.medicion; si están vacíos no carga nada.
   - Clic a WhatsApp (.wpp-cta / [data-wa]) → conversión "WhatsApp" de Ads.
   - Clic a llamar (.call-cta)               → conversión "Llamada" de Ads.
   Cada conversión va con el MISMO id de evento que track.js le mandó al CRM
   (window.MEDICION.lastEventId) como transaction_id: Google deduplica y el CRM
   puede auditar lo que Ads reporta.
   Fuera del dominio real (vista previa de Vercel, local, navegador de prueba)
   NO se carga nada: track.js ya marcó MEDICION.off y aquí se respeta, para que
   las pruebas no ensucien las conversiones de las campañas.
   Tope de 20 conversiones por tipo y por visita (igual que el sitio anterior).
   Va con defer DESPUÉS de track.js. */
(function () {
  var M = window.MARCA || {};
  var med = M.medicion || {};
  var me0 = window.MEDICION || {};
  // Fuera del dominio real (local, vista previa) no se carga nada.
  // En el dominio real el tag de Google SIEMPRE se carga, incluso si track.js
  // detectó un navegador automatizado: Google verifica la cobertura de la
  // etiqueta con su propio robot (headless), y si no la ve marca las páginas de
  // destino como "sin etiquetar" y la calidad del tag como "Urgente" (pasó el
  // 12-oct-2026). Lo que sí se bloquea en navegadores de prueba es el envío de
  // CONVERSIONES, para no ensuciar las campañas.
  var esPrueba = !!me0.off && /navegador de prueba/.test(me0.motivo || '');
  if (me0.off && !esPrueba) {
    try { console.info('[medición] etiquetas apagadas:', me0.motivo || 'no es producción'); } catch (e) {}
    return;
  }
  if (esPrueba) { try { console.info('[medición] navegador de prueba: tag cargado, conversiones apagadas'); } catch (e) {} }
  var ga4 = med.ga4 || '';
  var ads = med.googleAds || '';
  // Cada etiqueta puede ser un texto o una lista de textos: con lista se manda
  // una conversión por cada una (sirve para probar una acción nueva de Ads
  // sin dejar de alimentar la vieja). Texto vacío = no se manda nada.
  function etiquetas(v) {
    if (!v) return [];
    var lista = Array.isArray(v) ? v : [v];
    return lista.filter(function (x) { return typeof x === 'string' && x; });
  }
  var labelsWa = etiquetas(med.conversionLabel);
  var labelsTel = etiquetas(med.conversionLabelLlamada);
  var TOPE = 20;

  function cuenta(tipo) {
    var k = 'aj_conv_' + tipo, n = 0;
    try { n = parseInt(sessionStorage.getItem(k) || '0', 10) + 1; sessionStorage.setItem(k, String(n)); } catch (e) { n = 1; }
    return n;
  }

  if (ga4 || ads) {
    var s = document.createElement('script');
    s.async = true;
    // El cargador va SIEMPRE con el ID de Ads: el de Analytics (G-B1CWLHM572)
    // responde 404 en googletagmanager.com/gtag/js (12-oct-2026) y con él el tag
    // no cargaba para nadie desde el 30-sep. El tag de Ads es un tag combinado
    // que ya lleva Analytics como destino, así que GA4 sigue recibiendo datos.
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + (ads || ga4);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    if (ga4) gtag('config', ga4);
    if (ads) gtag('config', ads);

    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var wa = t.closest('.wpp-cta, [data-wa]');
      var call = !wa && t.closest('.call-cta');
      if (!wa && !call) return;
      var el = wa || call;
      var tipo = wa ? 'whatsapp' : 'llamada';
      if (esPrueba) return; // navegador de prueba: el tag carga, pero no se reportan conversiones
      if (cuenta(tipo) > TOPE) return;
      var ctx = el.getAttribute('data-ctx') || 'general';
      var me = window.MEDICION || {};
      var v = typeof me.lastValue === 'number' ? me.lastValue : undefined;
      if (ga4) gtag('event', 'generate_lead', { method: tipo, page_section: ctx, value: v, currency: 'COP' });
      var labels = wa ? labelsWa : labelsTel;
      if (ads) {
        labels.forEach(function (label) {
          gtag('event', 'conversion', {
            send_to: ads + '/' + label,
            transaction_id: me.lastEventId || undefined,
            value: v, currency: 'COP'
          });
        });
      }
    }, false); // burbuja: corre después de track.js (captura), que ya puso lastEventId
  }

  if (med.clarity) {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', med.clarity);
  }
})();
