/* global chrome, IESS_RESULT_DETECTOR */
(function initIessContentScript() {
  'use strict';

  const DETECTOR = IESS_RESULT_DETECTOR;

  const HOST_ID = 'iess-ext-calificacion-host';
  const PRINT_STYLE_ID = 'iess-ext-print-clean-style';
  const PRINT_CLASS = 'iess-ext-print-clean';
  const BTN_ACEPTAR_ID = 'formConsulta:btnAceptar';

  function applyCleanPrintMode() {
    let styleEl = document.getElementById(PRINT_STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = PRINT_STYLE_ID;
      styleEl.textContent = `
        html.${PRINT_CLASS},
        html.${PRINT_CLASS} body,
        html.${PRINT_CLASS} body.login-body,
        html.${PRINT_CLASS} #formConsulta,
        html.${PRINT_CLASS} #formConsulta .ui-panelgrid,
        html.${PRINT_CLASS} #formConsulta .ui-panelgrid-content,
        html.${PRINT_CLASS} #formConsulta .ui-grid-row {
          background: #ffffff !important;
          background-color: #ffffff !important;
          background-image: none !important;
          margin: 0 !important;
          padding: 0 !important;
          height: auto !important;
          min-height: 0 !important;
        }
        html.${PRINT_CLASS} body {
          width: 740px !important;
          max-width: 740px !important;
        }
        html.${PRINT_CLASS} #formConsulta > .ui-panelgrid > .ui-panelgrid-content > .ui-grid-row > .ui-grid-col-2 {
          display: none !important;
        }
        html.${PRINT_CLASS} #formConsulta > .ui-panelgrid > .ui-panelgrid-content > .ui-grid-row > .ui-grid-col-8 {
          width: 100% !important;
          float: none !important;
          padding: 0 !important;
        }
        html.${PRINT_CLASS} #formConsulta .ui-panel {
          box-shadow: none !important;
          border: 1px solid #d1d5db !important;
          min-height: 0 !important;
          margin: 0 !important;
        }
        html.${PRINT_CLASS} #formConsulta .ui-panel-content {
          padding: 12px 16px !important;
        }
        html.${PRINT_CLASS} #formConsulta .ui-panelgrid-cell {
          padding: 4px 6px !important;
        }
        html.${PRINT_CLASS} #formConsulta textarea {
          overflow: visible !important;
          resize: none !important;
        }
        html.${PRINT_CLASS} #formConsulta\\:generalMessages_container,
        html.${PRINT_CLASS} #ui-datepicker-div,
        html.${PRINT_CLASS} #textarea_simulator,
        html.${PRINT_CLASS} .ui-selectonemenu-panel,
        html.${PRINT_CLASS} .altcha-overlay-backdrop {
          display: none !important;
        }
        @page {
          size: A4 portrait;
          margin: 0.28in;
        }
        @media print {
          html, body, body.login-body {
            background: #ffffff !important;
            background-color: #ffffff !important;
            background-image: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #${HOST_ID} {
            display: none !important;
          }
        }
      `;
      (document.head || document.documentElement).appendChild(styleEl);
    }

    document.documentElement.classList.add(PRINT_CLASS);

    // Expande cualquier textarea (ej. Observación / acreditadores largos) para que no se recorte
    const textareas = document.querySelectorAll('#formConsulta textarea');
    for (let i = 0; i < textareas.length; i += 1) {
      const ta = textareas[i];
      ta.style.height = 'auto';
      if (ta.scrollHeight > 0) {
        ta.style.height = `${ta.scrollHeight + 6}px`;
      }
    }
  }

  function removeCleanPrintMode() {
    document.documentElement.classList.remove(PRINT_CLASS);
    const styleEl = document.getElementById(PRINT_STYLE_ID);
    if (styleEl) styleEl.remove();
  }

  function computeSinglePageA4Scale() {
    const form = document.getElementById('formConsulta') || document.body;
    const rect = form.getBoundingClientRect();
    const contentW = Math.max(rect.width || 0, form.scrollWidth || 0, 1);
    const contentH = Math.max(rect.height || 0, form.scrollHeight || 0, 1);

    // Área imprimible A4 con márgenes de 0.28 in a 96 dpi (con colchón de seguridad)
    const printableW = 735;
    const printableH = 1025;
    const scaleW = printableW / contentW;
    const scaleH = printableH / contentH;
    const raw = Math.min(1, scaleW, scaleH);
    // Redondeamos hacia abajo a 2 decimales para evitar que 1 px cree una 2da página
    return Math.max(0.1, Math.min(1, Math.floor(raw * 100) / 100));
  }

  let uiHost = null;
  let statusEl = null;
  let guideEl = null;
  let guideActive = false;
  let guideListenersBound = false;
  let busy = false;
  let autoTriggered = false;
  let observer = null;

  function setUiStatus(text, isError) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = isError ? 'status status-error' : 'status status-ok';
    statusEl.style.display = text ? 'block' : 'none';
  }

  function positionAceptarGuide() {
    if (!guideEl) return;
    if (!guideActive) {
      guideEl.style.display = 'none';
      return;
    }
    const btn = document.getElementById(BTN_ACEPTAR_ID);
    if (!btn) {
      guideEl.style.display = 'none';
      return;
    }
    const rect = btn.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      guideEl.style.display = 'none';
      return;
    }

    guideEl.style.display = 'flex';
    const guideWidth = guideEl.offsetWidth || 190;
    const guideHeight = guideEl.offsetHeight || 40;
    const gap = 12;

    // Preferimos mostrarla a la izquierda del botón Aceptar con flecha hacia la derecha (→).
    // Si no cabe a la izquierda, la ponemos a la derecha (←) o arriba (↓).
    let dir = 'right';
    let left = rect.left - guideWidth - gap;
    let top = rect.top + (rect.height - guideHeight) / 2;

    if (left < 10) {
      const rightSpace = window.innerWidth - rect.right - gap;
      if (rightSpace >= guideWidth + 10) {
        dir = 'left';
        left = rect.right + gap;
      } else {
        dir = 'down';
        left = Math.max(10, Math.min(window.innerWidth - guideWidth - 10, rect.left + (rect.width - guideWidth) / 2));
        top = Math.max(10, rect.top - guideHeight - gap);
      }
    }

    guideEl.dataset.dir = dir;
    guideEl.style.left = `${Math.round(left)}px`;
    guideEl.style.top = `${Math.round(top)}px`;

    const arrowRight = guideEl.querySelector('.arrow-right');
    const arrowLeft = guideEl.querySelector('.arrow-left');
    const arrowDown = guideEl.querySelector('.arrow-down');
    if (arrowRight) arrowRight.style.display = dir === 'right' ? 'inline-block' : 'none';
    if (arrowLeft) arrowLeft.style.display = dir === 'left' ? 'inline-block' : 'none';
    if (arrowDown) arrowDown.style.display = dir === 'down' ? 'inline-block' : 'none';
  }

  function setAceptarGuide(active) {
    guideActive = Boolean(active);
    if (!guideEl) return;
    positionAceptarGuide();
    if (guideActive && !guideListenersBound) {
      guideListenersBound = true;
      window.addEventListener('scroll', positionAceptarGuide, true);
      window.addEventListener('resize', positionAceptarGuide);
    }
  }

  function mountFloatingUi(initialNote) {
    if (document.getElementById(HOST_ID)) {
      uiHost = document.getElementById(HOST_ID);
      if (initialNote) setUiStatus(initialNote, false);
      return;
    }

    uiHost = document.createElement('div');
    uiHost.id = HOST_ID;
    const shadow = uiHost.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      @media print {
        :host { display: none !important; }
      }
      .panel {
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 2147483647;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        max-width: 300px;
        pointer-events: none;
      }
      .status {
        display: none;
        background: #ffffff;
        border-radius: 12px;
        padding: 9px 12px;
        font-size: 12.5px;
        line-height: 1.38;
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
        text-align: left;
      }
      .status-ok {
        color: #0f172a;
        border: 1.5px solid #22c55e;
        background: #f0fdf4;
      }
      .status-error {
        color: #991b1b;
        border: 1.5px solid #f87171;
        background: #fef2f2;
      }

      /* Guía visual flotante hacia el botón Aceptar (no bloquea clics) */
      .aceptar-guide {
        position: fixed;
        z-index: 2147483646;
        display: none;
        align-items: center;
        gap: 7px;
        pointer-events: none;
        background: #16a34a;
        color: #ffffff;
        font-size: 13px;
        font-weight: 700;
        padding: 8px 14px;
        border-radius: 999px;
        box-shadow: 0 8px 22px rgba(22, 163, 74, 0.38);
        white-space: nowrap;
        animation: bounceX 0.95s ease-in-out infinite;
      }
      .aceptar-guide[data-dir="left"] {
        animation: bounceXLeft 0.95s ease-in-out infinite;
      }
      .aceptar-guide[data-dir="down"] {
        animation: bounceY 0.95s ease-in-out infinite;
      }
      .arrow {
        font-size: 16px;
        line-height: 1;
        display: none;
      }
      @keyframes bounceX {
        0%, 100% { transform: translateX(0); }
        50% { transform: translateX(6px); }
      }
      @keyframes bounceXLeft {
        0%, 100% { transform: translateX(0); }
        50% { transform: translateX(-6px); }
      }
      @keyframes bounceY {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(5px); }
      }
    `;

    guideEl = document.createElement('div');
    guideEl.className = 'aceptar-guide';
    guideEl.innerHTML =
      '<span class="arrow arrow-left">←</span>' +
      '<span>Haz clic en Aceptar</span>' +
      '<span class="arrow arrow-right">→</span>' +
      '<span class="arrow arrow-down">↓</span>';

    const panel = document.createElement('div');
    panel.className = 'panel';

    statusEl = document.createElement('div');
    statusEl.className = 'status status-ok';

    panel.appendChild(statusEl);
    shadow.appendChild(style);
    shadow.appendChild(guideEl);
    shadow.appendChild(panel);
    document.documentElement.appendChild(uiHost);

    if (initialNote) {
      setUiStatus(initialNote, false);
    }
  }

  function requestPdfGeneration(trigger) {
    if (busy) return;

    const check = DETECTOR.validarEstadoParaPdf();
    if (!check.ok) {
      setUiStatus(check.message, true);
      chrome.runtime.sendMessage({
        type: 'IESS_STATE_ERROR',
        code: check.code,
        message: check.message
      });
      return;
    }

    setAceptarGuide(false);
    busy = true;
    setUiStatus('Generando PDF A4…', false);

    chrome.runtime.sendMessage({ type: 'GENERATE_PDF', trigger }, (resp) => {
      if (chrome.runtime.lastError || !resp || !resp.ok) {
        if (uiHost) uiHost.style.display = '';
        busy = false;
        const msg = resp && resp.message
          ? resp.message
          : 'No se pudo generar el PDF. Inténtalo de nuevo.';
        setUiStatus(msg, true);
      }
    });
  }

  function waitForResultImages(timeoutMs) {
    const panel = document.getElementById('formConsulta:otpInformacionCalificacion');
    if (!panel) return Promise.resolve();
    const imgs = Array.from(panel.querySelectorAll('img'));
    const pending = imgs.filter((img) => !img.complete);
    if (pending.length === 0) return Promise.resolve();

    return new Promise((resolve) => {
      let remaining = pending.length;
      const done = () => {
        remaining -= 1;
        if (remaining <= 0) {
          clearTimeout(timer);
          resolve();
        }
      };
      const timer = setTimeout(resolve, timeoutMs);
      pending.forEach((img) => {
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    });
  }

  function setupAutoObserverIfReady() {
    if (!DETECTOR.isAutoDetectionConfigured) return;
    if (observer) return;

    let scheduled = false;
    const evaluate = () => {
      if (guideActive) positionAceptarGuide();
      if (autoTriggered || busy || scheduled) return;
      if (DETECTOR.detectarErrorPortal()) return;
      if (DETECTOR.detectarResultadoListo()) {
        setAceptarGuide(false);
        scheduled = true;
        // Breve espera para que termine de pintarse el ícono (ok/admiración) y el layout.
        setTimeout(() => {
          waitForResultImages(2000).then(() => {
            if (autoTriggered || busy) return;
            if (DETECTOR.detectarErrorPortal() || !DETECTOR.detectarResultadoListo()) {
              scheduled = false;
              return;
            }
            autoTriggered = true;
            requestPdfGeneration('auto');
          });
        }, 450);
      }
    };

    observer = new MutationObserver(evaluate);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'value']
    });
    evaluate();
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;

    if (msg.type === 'HIDE_FLOATING_UI') {
      setAceptarGuide(false);
      if (uiHost) uiHost.style.display = 'none';
      applyCleanPrintMode();
      // Esperamos dos frames para garantizar que el fondo blanco, el ancho y los textareas se pinten
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const scale = computeSinglePageA4Scale();
          sendResponse({ ok: true, scale });
        });
      });
      return true;
    }

    if (msg.type === 'SHOW_FLOATING_UI') {
      removeCleanPrintMode();
      if (uiHost) uiHost.style.display = '';
      busy = false;
      if (msg.message) setUiStatus(msg.message, Boolean(msg.isError));
      if (typeof msg.showAceptarGuide === 'boolean') {
        setAceptarGuide(msg.showAceptarGuide);
      }
      sendResponse({ ok: true });
      return false;
    }

    return false;
  });

  // Solo mostramos avisos y la flecha en la ventana emergente abierta por esta extensión
  chrome.runtime.sendMessage({ type: 'IESS_CHECK_SESSION' }, (resp) => {
    if (chrome.runtime.lastError || !resp || !resp.active) return;

    const note = resp.fillWarning
      ? resp.fillWarning
      : (resp.showAceptarGuide
        ? 'Listo: datos completos. Haz clic en Aceptar y completa la verificación.'
        : 'Preparando datos del formulario…');

    mountFloatingUi(note);
    if (resp.fillWarning) setUiStatus(resp.fillWarning, true);
    if (resp.showAceptarGuide) setAceptarGuide(true);
    setupAutoObserverIfReady();
  });
})();
