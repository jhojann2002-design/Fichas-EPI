/* global IESS_EXT_CONFIG */
(function initResultDetector(globalObj) {
  'use strict';

  const SELECTORS = IESS_EXT_CONFIG.SELECTORS;

  function isElementVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  /**
   * Comprueba si sigue visible el formulario inicial con el campo de cédula vacío.
   */
  function esFormularioVacioVisible() {
    const input = document.getElementById(SELECTORS.CEDULA_INPUT_ID);
    if (!input || !isElementVisible(input)) return false;
    return String(input.value || '').trim().length === 0;
  }

  /**
   * Detecta mensajes de error/advertencia en PrimeFaces sin exponer datos personales.
   * Basado en el contenedor real `formConsulta:generalMessages_container` (ui-growl)
   * y mensajes estándar inline de PrimeFaces dentro de `#formConsulta`.
   *
   * @returns {string | null} Mensaje genérico si hay error visible en el portal.
   */
  function detectarErrorPortal() {
    const growl = document.getElementById(SELECTORS.GROWL_CONTAINER_ID);
    if (growl) {
      const items = growl.querySelectorAll('.ui-growl-item-container');
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (!isElementVisible(item)) continue;
        if (
          item.querySelector('.ui-growl-image-error, .ui-growl-image-fatal, .ui-growl-image-warn')
        ) {
          return 'El portal del IESS mostró un mensaje de error o advertencia. Revisa la ventana antes de generar el PDF.';
        }
      }
    }

    const form = document.getElementById(SELECTORS.FORM_ID);
    if (form) {
      const inlineErrors = form.querySelectorAll(
        '.ui-messages-error, .ui-messages-fatal, .ui-message-error'
      );
      for (let i = 0; i < inlineErrors.length; i += 1) {
        const el = inlineErrors[i];
        if (isElementVisible(el) && String(el.textContent || '').trim().length > 0) {
          return 'El portal del IESS mostró un mensaje de error en el formulario. Revisa la ventana.';
        }
      }
    }

    return null;
  }

  /**
   * Detecta la pantalla de resultado real del portal IESS (tanto CON como SIN cobertura).
   * Verificado contra las capturas reales del portal:
   *  - Contenedor explícito: `#formConsulta:otpInformacionCalificacion`
   *  - Encabezado de estado: "CON COBERTURA IESS" o "SIN COBERTURA IESS"
   *  - Campos de solo lectura (`input[readonly]`) con datos cargados
   *  - El input inicial `formConsulta:cedula_text` ya no está visible
   *
   * No depende de IDs autogenerados `j_idt*`.
   *
   * @returns {boolean}
   */
  function detectarResultadoListo() {
    if (detectarErrorPortal()) return false;

    const inputCedula = document.getElementById(SELECTORS.CEDULA_INPUT_ID);
    if (inputCedula && isElementVisible(inputCedula)) return false;

    const panel = document.getElementById(SELECTORS.RESULT_PANEL_ID);
    if (!panel || !isElementVisible(panel)) return false;

    const text = String(panel.textContent || '').toUpperCase();
    const tieneEstadoCobertura =
      text.includes('CON COBERTURA IESS') || text.includes('SIN COBERTURA IESS');
    if (!tieneEstadoCobertura) return false;

    const readonlyInputs = panel.querySelectorAll('input[readonly]');
    let tieneDatos = false;
    for (let i = 0; i < readonlyInputs.length; i += 1) {
      if (String(readonlyInputs[i].value || '').trim().length > 0) {
        tieneDatos = true;
        break;
      }
    }
    return tieneDatos;
  }

  /**
   * Valida si es seguro generar el PDF ahora mismo.
   */
  function validarEstadoParaPdf() {
    const errorMsg = detectarErrorPortal();
    if (errorMsg) {
      return { ok: false, code: 'ERROR_EN_PORTAL', message: errorMsg };
    }
    if (esFormularioVacioVisible()) {
      return {
        ok: false,
        code: 'FORMULARIO_VACIO',
        message: 'El formulario sigue visible y vacío. Consulta primero antes de guardar el PDF.'
      };
    }
    return { ok: true };
  }

  globalObj.IESS_RESULT_DETECTOR = Object.freeze({
    isAutoDetectionConfigured: true,
    esFormularioVacioVisible,
    detectarErrorPortal,
    detectarResultadoListo,
    validarEstadoParaPdf
  });
})(window);
