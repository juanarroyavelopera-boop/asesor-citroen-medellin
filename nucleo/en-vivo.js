/* En la página ahora — NÚCLEO compartido (lee window.MARCA de marca.js).
   Copia del de Asesor Suzuki (Juan, 13-dic) para que las páginas queden iguales.
   Mientras la pestaña está a la vista, cada 10 s le avisa al CRM «sigo aquí»
   (qué página, qué visita). Si el asesor le dejó un mensaje desde el CRM, sale
   una tarjeta con el mensaje y el botón «Responder por WhatsApp».
   Usa el mismo id anónimo de nucleo/track.js (cookie <prefijo>_vid / visita
   <prefijo>_sid): no guarda nada personal. Si algo falla, la página sigue igual. */
(function () {
  var M = window.MARCA || {};
  if (!M.businessId || !M.crm) return;
  // Solo en el sitio de verdad, igual que nucleo/track.js.
  var dom = String(M.dominio || '').replace(/\./g, '\\.');
  if (!dom || !new RegExp('(^|\\.)' + dom + '$').test(location.hostname)) return;
  var ENDPOINT = M.crm + '/api/public/en-vivo';
  var BUSINESS_ID = M.businessId;
  var WA = 'https://wa.me/' + M.whatsapp;
  var P = (M.prefijoCookie || M.sigla || 'sitio').toLowerCase();
  var ASESOR = M.asesor || M.nombrePublico || M.marca || 'Tu asesor';
  var NOMBRE = M.nombrePublico || M.marca || '';
  var CADA_MS = 10000;

  function cookie(n) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function sesion() {
    try { return sessionStorage.getItem(P + '_sid'); } catch (_) { return null; }
  }

  function llamar(datos, alResponder) {
    try {
      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(datos),
        keepalive: true
      }).then(function (r) { return r.json(); })
        .then(function (d) { if (alResponder) alResponder(d); })
        .catch(function () {});
    } catch (_) {}
  }

  var css = '' +
    '#asm-vivo{position:fixed;right:16px;bottom:88px;z-index:99999;width:300px;max-width:calc(100vw - 32px);' +
    'background:#fff;color:#111;border-radius:16px;box-shadow:0 12px 32px rgba(0,0,0,.25);padding:14px 14px 12px;' +
    'font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;animation:asmVivoIn .35s ease-out}' +
    '#asm-vivo .asm-h{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-weight:700}' +
    '#asm-vivo .asm-p{width:30px;height:30px;border-radius:50%;background:#10b981;color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0}' +
    '#asm-vivo .asm-x{position:absolute;top:6px;right:10px;border:0;background:none;color:#9ca3af;font-size:18px;cursor:pointer;line-height:1}' +
    '#asm-vivo .asm-wa{display:block;margin-top:10px;background:#22c55e;color:#fff;text-align:center;font-weight:700;border-radius:10px;padding:9px;text-decoration:none}' +
    '@keyframes asmVivoIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}' +
    '@media (prefers-reduced-motion: reduce){#asm-vivo{animation:none}}';

  function mostrar(m, vid) {
    if (!m || !m.texto || document.getElementById('asm-vivo')) return;
    if (!document.getElementById('asm-vivo-css')) {
      var st = document.createElement('style'); st.id = 'asm-vivo-css'; st.textContent = css;
      document.head.appendChild(st);
    }
    var caja = document.createElement('div');
    caja.id = 'asm-vivo';
    caja.setAttribute('role', 'dialog');
    caja.setAttribute('aria-label', 'Mensaje de ' + ASESOR);
    var texto = document.createElement('div'); texto.textContent = m.texto; // texto plano: nada de HTML ajeno
    var cerrar = document.createElement('button'); cerrar.className = 'asm-x'; cerrar.setAttribute('aria-label', 'Cerrar'); cerrar.textContent = '\u00d7';
    var cab = document.createElement('div'); cab.className = 'asm-h';
    var ini = document.createElement('span'); ini.className = 'asm-p'; ini.textContent = (M.sigla || 'AS').slice(0, 2);
    var nom = document.createElement('span'); nom.textContent = ASESOR + (NOMBRE && ASESOR !== NOMBRE ? ' \u00b7 ' + NOMBRE : '');
    cab.appendChild(ini); cab.appendChild(nom);
    var wa = document.createElement('a'); wa.className = 'asm-wa'; wa.target = '_blank'; wa.rel = 'noopener';
    wa.href = WA + '?text=' + encodeURIComponent('Hola, vi su mensaje en la p\u00e1gina de ' + NOMBRE + ' \ud83d\udc4b');
    wa.textContent = 'Responder por WhatsApp';
    caja.appendChild(cerrar); caja.appendChild(cab); caja.appendChild(texto); caja.appendChild(wa);
    document.body.appendChild(caja);
    cerrar.addEventListener('click', function () {
      caja.remove();
      llamar({ b: BUSINESS_ID, v: vid, m: m.id, accion: 'cerrado' });
    });
    wa.addEventListener('click', function () {
      llamar({ b: BUSINESS_ID, v: vid, m: m.id, accion: 'clic' });
    });
  }

  function latido() {
    if (document.visibilityState !== 'visible') return;
    var vid = cookie(P + '_vid');
    if (!vid) return; // track.js todavía no plantó la cookie: el próximo latido
    llamar({ b: BUSINESS_ID, v: vid, s: sesion(), p: location.pathname, t: (document.title || '').slice(0, 200) }, function (d) {
      if (d && d.mensaje) mostrar(d.mensaje, vid);
    });
  }

  setTimeout(latido, 3000);
  setInterval(latido, CADA_MS);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') latido(); });
})();
