/* global chrome, IESS_EXT_CONFIG */
(function initContentBridge() {
  'use strict';

  const CFG = IESS_EXT_CONFIG;
  const CURRENT_ORIGIN = window.location.origin;
  const ALLOWED_HERE = CFG.isAllowedOrigin(
    CURRENT_ORIGIN,
    window.location.href,
    window.location.ancestorOrigins
  );

  // Si esta página/iframe no está autorizada, no escuchamos ni respondemos nada.
  if (!ALLOWED_HERE) return;

  let port = null;
  let keepAliveTimer = null;
  let sessionActive = false;

  function postToPage(payload) {
    // Nunca usamos '*' como targetOrigin: siempre respondemos solo al origen validado.
    window.postMessage(
      {
        source: CFG.EXT_SOURCE_TAG,
        ...payload
      },
      CURRENT_ORIGIN
    );
  }

  function stopKeepAlive() {
    if (keepAliveTimer !== null) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
  }

  function startKeepAlive() {
    stopKeepAlive();
    // Mantiene vivo el service worker MV3 únicamente en RAM mientras dura la consulta
    // (sin guardar cédulas ni PDF en chrome.storage).
    keepAliveTimer = setInterval(() => {
      if (!sessionActive || !port) {
        stopKeepAlive();
        return;
      }
      try {
        port.postMessage({ type: 'KEEP_ALIVE' });
      } catch (_) {
        stopKeepAlive();
        port = null;
      }
    }, 20000);
  }

  function ensurePort() {
    if (port) return port;
    port = chrome.runtime.connect({ name: CFG.PORT_NAME });

    port.onMessage.addListener((msg) => {
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'SESSION_STARTED') {
        sessionActive = true;
        startKeepAlive();
        postToPage({
          type: 'IESS_CERT_STATUS',
          ok: true,
          status: 'VENTANA_ABIERTA',
          message: 'Portal del IESS abierto. Completa ALTCHA y presiona Aceptar.'
        });
        return;
      }

      if (msg.type === 'PORTAL_FORM_FILLED') {
        postToPage({
          type: 'IESS_CERT_STATUS',
          ok: true,
          status: 'FORMULARIO_LLENO',
          message: 'Listo: datos completos. Haz clic en Aceptar en la ventana del IESS.'
        });
        return;
      }

      if (msg.type === 'IESS_CERT_PDF') {
        sessionActive = false;
        stopKeepAlive();
        postToPage({
          type: 'IESS_CERT_PDF',
          ok: true,
          filename: msg.filename,
          mimeType: msg.mimeType || 'application/pdf',
          pdfBase64: msg.pdfBase64,
          fecha: msg.fecha
        });
        return;
      }

      if (msg.type === 'IESS_CERT_ERROR') {
        if (msg.terminal) {
          sessionActive = false;
          stopKeepAlive();
        }
        postToPage({
          type: 'IESS_CERT_ERROR',
          ok: false,
          code: msg.code || 'ERROR_DESCONOCIDO',
          message: msg.message || 'Ocurrió un error al obtener la calificación del IESS.'
        });
      }
    });

    port.onDisconnect.addListener(() => {
      port = null;
      stopKeepAlive();
      sessionActive = false;
    });

    return port;
  }

  window.addEventListener('message', (event) => {
    // Validación estricta de ventana emisora y origen
    if (event.source !== window) return;
    if (!CFG.isAllowedOrigin(event.origin, window.location.href, window.location.ancestorOrigins)) {
      return;
    }

    const data = event.data;
    if (!data || typeof data !== 'object' || data.source !== CFG.PAGE_SOURCE_TAG) {
      return;
    }

    if (data.type === 'IESS_CERT_PING') {
      postToPage({
        type: 'IESS_CERT_PONG',
        ok: true,
        autoDetectionConfigured: true
      });
      return;
    }

    if (data.type === 'IESS_CERT_START') {
      const cedula = CFG.validateCedula(data.cedula);
      if (!cedula) {
        postToPage({
          type: 'IESS_CERT_ERROR',
          ok: false,
          code: 'CEDULA_INVALIDA',
          message: 'La cédula debe tener exactamente 10 dígitos numéricos.'
        });
        return;
      }

      const contingencia = CFG.validateContingencia(data.contingencia);
      if (!contingencia) {
        postToPage({
          type: 'IESS_CERT_ERROR',
          ok: false,
          code: 'CONTINGENCIA_INVALIDA',
          message: 'Contingencia no válida. Usa 14 (Enfermedad), 15 (Emergencia) o 2 (Maternidad).'
        });
        return;
      }

      try {
        const activePort = ensurePort();
        activePort.postMessage({
          type: 'START_CERTIFICADO',
          cedula,
          contingencia
        });
      } catch (_) {
        postToPage({
          type: 'IESS_CERT_ERROR',
          ok: false,
          code: 'EXTENSION_DESCONECTADA',
          message: 'No se pudo conectar con la extensión. Recarga la página e inténtalo de nuevo.'
        });
      }
      return;
    }

    if (data.type === 'IESS_CERT_CANCEL') {
      if (port) {
        try {
          port.postMessage({ type: 'CANCEL_SESSION' });
        } catch (_) {
          // Sin registro de datos personales
        }
      }
    }
  });

  // Aviso inicial de presencia de la extensión para que la página pueda detectarla
  postToPage({
    type: 'IESS_CERT_READY',
    ok: true,
    autoDetectionConfigured: true
  });
})();
