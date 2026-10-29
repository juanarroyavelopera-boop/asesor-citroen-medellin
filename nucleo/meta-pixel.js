/* Meta Pixel — núcleo de la plantilla, igual para todas las marcas.
   El conjunto de datos (pixel) lo trae window.MARCA (marca.js): cada marca
   mide contra el suyo. Sin pixel en la ficha, este archivo no hace nada.
   Capa de navegador del par Pixel + CAPI (Conversions API / "API de conversiones",
   la copia servidor del mismo evento, que sale desde /api/track del CRM).

   CLAVE — deduplicación: cada evento se manda con el MISMO event_id que ya generó
   track.js (window.MEDICION.lastEventId) y que el servidor reenvía por CAPI.
   Meta ve los dos, reconoce el id repetido y cuenta UNO solo. Sin esto cada lead
   contaría doble y las campañas optimizarían con números inflados.

   ORDEN IMPORTA: este archivo va SIEMPRE después de track.js en el <head>.
   Ambos con defer ⇒ se ejecutan en orden de aparición, así que cuando este corre
   track.js ya puso lastEventId y lastValue. Igual para los clics: los dos
   escuchan en fase captura sobre document y disparan en orden de registro.

   No toca gtag ni Clarity: es una capa aparte que solo lee lo que track.js expone. */
(function () {
  var M = window.MARCA || {};
  var PIXEL_ID = (M.medicion && M.medicion.metaPixel) || '';
  if (!PIXEL_ID) return;

  /* Código base oficial de Meta (sin el fbq('track','PageView') del final:
     el PageView lo disparamos abajo con eventID para que deduplique). */
  /* eslint-disable */
  !function(f,b,e,v,n,t,s)
  {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)}(window, document,'script',
  'https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */

  fbq('init', PIXEL_ID);

  function track(metodo, eventName, customData, eventId) {
    try {
      var id = eventId || (window.MEDICION || {}).lastEventId;
      fbq(metodo, eventName, customData || {}, id ? { eventID: id } : undefined);
    } catch (_) {}
  }
  // 'track' = eventos estándar de Meta (PageView, Lead…) — son los que las
  // campañas pueden usar para optimizar. 'trackCustom' = eventos inventados
  // por nosotros, solo sirven para mirar y para armar públicos.
  var estandar = function (n, d, id) { track('track', n, d, id); };
  var propio = function (n, d, id) { track('trackCustom', n, d, id); };

  // PageView: track.js ya mandó su page_view al cargar ⇒ lastEventId es el suyo.
  estandar('PageView');

  // ViewContent en las fichas de carro: sin esto Meta no sabe qué modelo miró
  // cada persona y no se pueden armar públicos por modelo. La ficha se reconoce
  // por la ruta que trae marca.js. Id propio (vc-…) para no chocar con el del
  // PageView.
  var ruta = location.pathname.replace(/\.html$/, '');
  var modelo = (M.modelos || []).filter(function (m) {
    return m.pagina && m.pagina.replace(/\.html$/, '') === ruta;
  })[0];
  if (modelo) {
    var pv = (window.MEDICION || {}).lastEventId;
    estandar('ViewContent', {
      content_type: 'vehicle',
      content_name: (M.marca ? M.marca + ' ' : '') + modelo.nombre,
      content_category: 'carro',
      content_ids: [modelo.linea]
    }, pv ? 'vc-' + pv : undefined);
  }

  function datos(ctx, tipo) {
    var d = { content_name: ctx || 'general', content_category: tipo, currency: 'COP' };
    var v = (window.MEDICION || {}).lastValue;
    if (typeof v === 'number' && v > 0) d.value = v; // mismo peso COP que le mandamos a Google
    return d;
  }

  /* QUÉ ES UN LEAD (y por qué no es "tocar el botón")
     Lead = WhatsApp de verdad se abre (o se toca "Llamar" en el celular):
       - móvil: el toque abre la app ⇒ Lead.
       - computador: el toque solo abre el modal QR ⇒ NO es Lead (va como
         WhatsAppClick). Es Lead si toca "Prefiero WhatsApp Web" o si escanea
         el QR (eso lo cuenta el CRM por CAPI desde ir.html).
     El id del Lead lo pone track.js en MEDICION.leadEventId: es el MISMO
     evento que el CRM manda por CAPI como Lead, así Meta cuenta uno solo.
     OJO: el CRM tiene que tener la sigla de la marca en
     SITIOS_LEAD_POR_APERTURA (crm-plataforma/lib/meta-capi.ts), o el servidor
     cuenta el toque como Lead y el pixel la apertura: dos Leads por persona. */
  var esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function lead(d, esBotonWa) {
    var T = window.MEDICION || {};
    var id = T.leadEventId;
    // Si track.js no está midiendo, no hay id del CRM para deduplicar: el pixel
    // decide solo con la misma regla y manda el Lead sin id.
    if (!T.send) {
      if (esBotonWa && !esMovil && window.ASM_QR_ACTIVO) return false;
      id = null;
    } else if (!id) return false;
    estandar('Lead', d, id || undefined);
    return true;
  }

  var WA_EXTRA = '[data-wa], .wa-extra, a[href*="wa.me/"], a[href*="api.whatsapp.com"]'; // mismo que track.js

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    // "Prefiero abrir WhatsApp Web" del modal QR: apertura real en computador.
    var alt = t.closest('#waqr-alt');
    if (alt) { lead(datos('waqr_web_fallback', 'whatsapp')); return; }

    var wa = t.closest('.wpp-cta') || t.closest(WA_EXTRA);
    if (wa) {
      var T0 = window.MEDICION || {};
      var ctx0 = wa.getAttribute('data-ctx') || (T0.ctxExtra ? T0.ctxExtra(wa) : 'enlace_whatsapp');
      var d = datos(ctx0, 'whatsapp');
      // Sin apertura (modal QR en computador): evento propio con el id del clic,
      // el mismo que el servidor manda como WhatsAppClick.
      if (!lead(d, true)) propio('WhatsAppClick', d);
      return;
    }

    var call = t.closest('.call-cta');
    if (call) { if (esMovil) lead(datos(call.getAttribute('data-ctx'), 'llamada')); return; }
  }, true);

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f && f.classList && f.classList.contains('boletin-form')) {
      estandar('Lead', datos('boletin', 'formulario'));
    }
  }, true);
})();
