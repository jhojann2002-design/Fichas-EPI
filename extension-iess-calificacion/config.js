/* global self, window, location */
(function initIessExtConfig(globalObj) {
  'use strict';

  const CONFIG = Object.freeze({
    // Reemplaza por el origen exacto de tu página (sin ruta ni barra final).
    // Ejemplos:
    //   'https://tu-usuario.github.io'
    //   'https://mi-clinica.ec'
    //   'http://localhost:8080'
    ALLOWED_ORIGINS: Object.freeze([
      'http://127.0.0.1:8765',
      'https://jhojann2002-design.github.io'
    ]),

    // Restricción adicional por ruta para dominios compartidos (github.io)
    ALLOWED_URL_PREFIXES: Object.freeze([
      'http://127.0.0.1:8765/',
      'https://jhojann2002-design.github.io/Fichas-EPI/'
    ]),

    // SOLO si tu página corre dentro de Google Apps Script:
    // 1. Cambia ENABLE_GOOGLE_APPS_SCRIPT a true.
    // 2. En manifest.json, agrega los matches indicados en README.md y pon "all_frames": true.
    ENABLE_GOOGLE_APPS_SCRIPT: false,
    GAS_TOP_ORIGIN: 'https://script.google.com',

    // Portal oficial del IESS
    IESS_PORTAL_URL:
      'https://app.iess.gob.ec/gestion-calificacion-derecho-web/public/formulariosContacto.jsf',

    // Selectores e IDs confirmados de PrimeFaces (formulario y pantalla de resultado)
    SELECTORS: Object.freeze({
      CEDULA_INPUT_ID: 'formConsulta:cedula_text',
      FECHA_WIDGET_ID: 'formConsulta:fec_calendar',
      FECHA_INPUT_ID: 'formConsulta:fec_calendar_input',
      CONTINGENCIA_WIDGET_ID: 'formConsulta:contingencia_select',
      BTN_ACEPTAR_ID: 'formConsulta:btnAceptar',
      RESULT_PANEL_ID: 'formConsulta:otpInformacionCalificacion',
      GROWL_CONTAINER_ID: 'formConsulta:generalMessages_container',
      FORM_ID: 'formConsulta'
    }),

    // Valores permitidos para el widget de contingencia
    CONTINGENCIAS: Object.freeze({
      ENFERMEDAD: '14',
      EMERGENCIA: '15',
      MATERNIDAD: '2'
    }),
    VALID_CONTINGENCIAS: Object.freeze(['14', '15', '2']),
    DEFAULT_CONTINGENCIA: '14',

    // Dimensiones de la ventana emergente
    POPUP_WIDTH: 820,
    POPUP_HEIGHT: 820,

    // Tiempo máximo de espera de carga inicial del portal (ms)
    PORTAL_LOAD_TIMEOUT_MS: 25000,

    // Tiempo máximo de espera para que PrimeFaces monte los campos (ms)
    FORM_WAIT_TIMEOUT_MS: 12000,

    // Identificador del protocolo entre tu página y la extensión
    PAGE_SOURCE_TAG: 'IESS_CERT_PAGE',
    EXT_SOURCE_TAG: 'IESS_CERT_EXT',
    PORT_NAME: 'iess-cert-bridge'
  });

  function isGasIframeOrigin(origin) {
    return /^https:\/\/(?:[a-z0-9-]+-)?script\.googleusercontent\.com$/i.test(origin);
  }

  function isAllowedOrigin(origin, currentHref, ancestorOrigins) {
    if (!origin || typeof origin !== 'string') return false;

    if (CONFIG.ALLOWED_ORIGINS.includes(origin)) {
      if (CONFIG.ALLOWED_URL_PREFIXES.length === 0) return true;
      if (!currentHref) return false;
      return CONFIG.ALLOWED_URL_PREFIXES.some((prefix) => currentHref.startsWith(prefix));
    }

    if (CONFIG.ENABLE_GOOGLE_APPS_SCRIPT) {
      if (origin === CONFIG.GAS_TOP_ORIGIN) return true;
      if (isGasIframeOrigin(origin)) {
        // Verifica que el iframe provenga de Google Apps Script
        if (ancestorOrigins && ancestorOrigins.length > 0) {
          for (let i = 0; i < ancestorOrigins.length; i += 1) {
            if (ancestorOrigins[i] === CONFIG.GAS_TOP_ORIGIN) return true;
          }
          return false;
        }
        return false;
      }
    }

    return false;
  }

  function validateCedula(raw) {
    const cleaned = String(raw ?? '').trim();
    return /^\d{10}$/.test(cleaned) ? cleaned : null;
  }

  function validateContingencia(raw) {
    const cleaned = String(raw ?? '').trim();
    if (!cleaned) return CONFIG.DEFAULT_CONTINGENCIA;
    return CONFIG.VALID_CONTINGENCIAS.includes(cleaned) ? cleaned : null;
  }

  function formatLocalDate(dateObj) {
    const d = dateObj || new Date();
    const yyyy = String(d.getFullYear());
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  globalObj.IESS_EXT_CONFIG = Object.freeze({
    ...CONFIG,
    isAllowedOrigin,
    validateCedula,
    validateContingencia,
    formatLocalDate
  });
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : window));
