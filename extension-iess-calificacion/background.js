/* global chrome, importScripts, IESS_EXT_CONFIG */
importScripts('config.js');

const CFG = IESS_EXT_CONFIG;

// Estado únicamente en memoria RAM mientras dura la consulta.
// Nunca se guarda cédula ni PDF en chrome.storage ni en disco.
let activeSession = null;

function clearLoadTimer(session) {
  if (session && session.loadTimer !== null) {
    clearTimeout(session.loadTimer);
    session.loadTimer = null;
  }
}

function notifyOrigin(session, payload) {
  if (!session || !session.port) return;
  try {
    session.port.postMessage(payload);
  } catch (_) {
    // El puerto pudo haberse cerrado si el usuario cerró su página.
  }
}

function resetSession(expectedSession) {
  if (!activeSession) return;
  if (expectedSession && activeSession !== expectedSession) return;
  clearLoadTimer(activeSession);
  activeSession = null;
}

const IESS_APP_URL_PREFIX = 'https://app.iess.gob.ec/gestion-calificacion-derecho-web/';

function isIessAppUrl(url) {
  return typeof url === 'string' && url.startsWith(IESS_APP_URL_PREFIX);
}

/**
 * Se ejecuta en el mundo MAIN del portal IESS (PrimeFaces 8.0).
 * Orden diseñado para evitar que los AJAX parciales de fecha/contingencia borren la cédula:
 *  1. Llena `formConsulta:fec_calendar` / `formConsulta:fec_calendar_input` con la fecha actual (DD/MM/YYYY).
 *  2. Selecciona la contingencia (por defecto 14 = Enfermedad) mediante `selectValue`
 *     en `formConsulta:contingencia_select` (con respaldo al `<select>` oculto).
 *  3. Llena `formConsulta:cedula_text` AL FINAL.
 *     - Si el `blur`/`change` de PrimeFaces borra la cédula (por ejemplo al no estar aún
 *       validada por el servidor), evita seguir parpadeando en bucle y la deja escrita
 *       solo con el evento `input`, avisando con un diagnóstico sin PII.
 * - NO interactúa con ALTCHA ni modifica/hace clic en `formConsulta:btnAceptar`.
 * - NO escribe datos personales en la consola.
 */
async function fillIessFormMainWorld(cedula, contingencia, selectors, waitTimeoutMs) {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const targetCedula = String(cedula);
  const targetCont = String(contingencia);
  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dd = String(todayLocal.getDate()).padStart(2, '0');
  const mm = String(todayLocal.getMonth() + 1).padStart(2, '0');
  const yyyy = String(todayLocal.getFullYear());
  const todayDisplay = `${dd}/${mm}/${yyyy}`;

  function setNativeInputValue(inputEl, val) {
    const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    if (desc && typeof desc.set === 'function') {
      desc.set.call(inputEl, val);
    } else {
      inputEl.value = val;
    }
  }

  function isAjaxBusy() {
    const pf = window.PrimeFaces;
    if (!pf || !pf.ajax || !pf.ajax.Queue) return false;
    if (typeof pf.ajax.Queue.isEmpty === 'function') {
      try {
        return !pf.ajax.Queue.isEmpty();
      } catch (_) {
        return false;
      }
    }
    if (Array.isArray(pf.ajax.Queue.requests)) {
      return pf.ajax.Queue.requests.length > 0;
    }
    return false;
  }

  async function waitForAjaxIdle(maxMs) {
    const end = Date.now() + maxMs;
    while (Date.now() < end && isAjaxBusy()) {
      await sleep(100);
    }
  }

  function findWidget(widgetId) {
    const pf = window.PrimeFaces;
    if (!pf) return null;

    if (typeof pf.getWidgetById === 'function') {
      try {
        const w = pf.getWidgetById(widgetId);
        if (w) return w;
      } catch (_) {
        // Continúa con los respaldos
      }
    }

    if (pf.widgets) {
      if (pf.widgets[widgetId]) return pf.widgets[widgetId];
      const guessedVar = `widget_${widgetId.replace(/:/g, '_')}`;
      if (pf.widgets[guessedVar]) return pf.widgets[guessedVar];

      const list = Object.values(pf.widgets);
      for (let i = 0; i < list.length; i += 1) {
        const w = list[i];
        if (w && w.id === widgetId) return w;
      }
    }

    return null;
  }

  function getCedulaInput() {
    return document.getElementById(selectors.CEDULA_INPUT_ID);
  }

  function getFechaInput() {
    return document.getElementById(selectors.FECHA_INPUT_ID);
  }

  function getContingenciaHiddenSelect() {
    return document.getElementById(`${selectors.CONTINGENCIA_WIDGET_ID}_input`);
  }

  function applyCedula(inputEl, withChangeAndBlur) {
    if (withChangeAndBlur) {
      inputEl.focus();
      setNativeInputValue(inputEl, targetCedula);
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
      inputEl.blur();
      return;
    }
    // Al reponer el valor tras el AJAX, NO enfocamos el input para que el primer
    // clic en "Aceptar" no dispare otro blur/change que cancele el envío.
    setNativeInputValue(inputEl, targetCedula);
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function applyFecha() {
    const calWidget = findWidget(selectors.FECHA_WIDGET_ID);
    const fecInp = getFechaInput();
    if (!fecInp) return false;

    let applied = false;
    if (calWidget && typeof calWidget.setDate === 'function') {
      try {
        calWidget.setDate(todayLocal);
        applied = true;
      } catch (_) {
        // Usa respaldo abajo
      }
    }

    if (!applied && window.jQuery && typeof window.jQuery === 'function') {
      try {
        const jq = window.jQuery(fecInp);
        if (typeof jq.datepicker === 'function') {
          jq.datepicker('setDate', todayLocal);
          applied = true;
        }
      } catch (_) {
        // Usa respaldo abajo
      }
    }

    const currentVal = String(fecInp.value || '').trim();
    if (!currentVal) {
      setNativeInputValue(fecInp, todayDisplay);
      fecInp.dispatchEvent(new Event('input', { bubbles: true }));
      fecInp.dispatchEvent(new Event('change', { bubbles: true }));
      applied = true;
    } else if (applied) {
      fecInp.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Asegura que el popup del calendario no quede abierto encima del formulario
    if (document.activeElement === fecInp) {
      fecInp.blur();
    }
    const pickerDiv = document.getElementById('ui-datepicker-div');
    if (pickerDiv && pickerDiv.style.display && pickerDiv.style.display !== 'none') {
      if (window.jQuery) {
        try { window.jQuery(fecInp).datepicker('hide'); } catch (_) {}
      }
    }
    return applied && String(getFechaInput()?.value || '').trim().length > 0;
  }

  function applyContingenciaFallback() {
    const hiddenSel = getContingenciaHiddenSelect();
    if (!hiddenSel) return false;
    hiddenSel.value = targetCont;
    hiddenSel.dispatchEvent(new Event('change', { bubbles: true }));

    // Actualiza la etiqueta visible de PrimeFaces para que coincida con el valor
    const selectedOpt = hiddenSel.options ? hiddenSel.options[hiddenSel.selectedIndex] : null;
    const labelText = selectedOpt ? selectedOpt.textContent : '';
    const labelEl = document.getElementById(`${selectors.CONTINGENCIA_WIDGET_ID}_label`);
    if (labelEl && labelText) {
      labelEl.textContent = labelText;
    }
    const items = document.querySelectorAll(`#${CSS.escape(`${selectors.CONTINGENCIA_WIDGET_ID}_items`)} li`);
    for (let i = 0; i < items.length; i += 1) {
      const li = items[i];
      const match = li.getAttribute('data-label') === labelText;
      li.classList.toggle('ui-state-highlight', match);
      li.setAttribute('aria-selected', match ? 'true' : 'false');
    }
    return String(hiddenSel.value || '') === targetCont;
  }

  function applyContingencia() {
    const widget = findWidget(selectors.CONTINGENCIA_WIDGET_ID);
    const hiddenSel = getContingenciaHiddenSelect();

    if (widget && typeof widget.selectValue === 'function') {
      try {
        if (!hiddenSel || String(hiddenSel.value || '') !== targetCont) {
          widget.selectValue(targetCont);
        }
        return true;
      } catch (_) {
        // Continúa con respaldo
      }
    }
    return applyContingenciaFallback();
  }

  try {
    // 1. Esperar a que exista el campo de cédula (sin bloquear 12s por los demás widgets)
    const cedulaDeadline = Date.now() + Math.min(waitTimeoutMs, 10000);
    while (Date.now() < cedulaDeadline) {
      if (getCedulaInput()) break;
      await sleep(150);
    }

    if (!getCedulaInput()) {
      return {
        ok: false,
        cedulaOk: false,
        fechaOk: false,
        contingenciaOk: false,
        pfLoaded: Boolean(window.PrimeFaces),
        foundCedulaInput: false,
        foundFechaInput: Boolean(getFechaInput()),
        foundFechaWidget: Boolean(findWidget(selectors.FECHA_WIDGET_ID)),
        foundContWidget: Boolean(findWidget(selectors.CONTINGENCIA_WIDGET_ID)),
        foundContSelect: Boolean(getContingenciaHiddenSelect()),
        reason: 'INPUT_NO_ENCONTRADO'
      };
    }

    // Breve espera para que PrimeFaces termine su inicialización inicial
    await sleep(250);
    await waitForAjaxIdle(3000);

    // 2. Llenar FECHA primero (DD/MM/YYYY) para que cualquier AJAX posterior no borre la cédula
    const fechaDeadline = Date.now() + 3000;
    while (Date.now() < fechaDeadline) {
      if (getFechaInput() && (findWidget(selectors.FECHA_WIDGET_ID) || document.readyState === 'complete')) {
        break;
      }
      await sleep(150);
    }
    applyFecha();
    await sleep(200);
    await waitForAjaxIdle(3000);

    // 3. Seleccionar CONTINGENCIA segundo (ej. 14 = Enfermedad) con selectValue en el mundo MAIN
    const contDeadline = Date.now() + 4000;
    while (Date.now() < contDeadline) {
      const w = findWidget(selectors.CONTINGENCIA_WIDGET_ID);
      if (w && typeof w.selectValue === 'function') break;
      if (document.readyState === 'complete' && getContingenciaHiddenSelect() && !window.PrimeFaces) break;
      await sleep(150);
    }
    applyContingencia();
    await sleep(250);
    await waitForAjaxIdle(4000);

    // 4. Llenar CÉDULA AL FINAL (ya con fecha y contingencia cargadas)
    let cedulaResetByBlur = false;
    const inp1 = getCedulaInput();
    if (inp1) {
      applyCedula(inp1, true);
      await sleep(250);
      await waitForAjaxIdle(4000);

      const afterBlur = getCedulaInput();
      if (afterBlur && String(afterBlur.value || '').trim() !== targetCedula) {
        // El blur/change del servidor borró el campo: lo reponemos UNA sola vez sin blur
        // para que no desaparezca ni parpadee varias veces.
        cedulaResetByBlur = true;
        applyCedula(afterBlur, false);
        await sleep(300);
        await waitForAjaxIdle(2000);
      }
    }

    // 5. Revisión final de fecha y contingencia por si el AJAX de cédula las tocó (solo lectura si ya están)
    const chkFec = getFechaInput();
    if (chkFec && String(chkFec.value || '').trim().length === 0) {
      applyFecha();
      await sleep(150);
      await waitForAjaxIdle(2500);
    }
    const chkCont = getContingenciaHiddenSelect();
    if (chkCont && String(chkCont.value || '') !== targetCont) {
      applyContingencia();
      await sleep(150);
      await waitForAjaxIdle(2500);
    }

    const finalCed = getCedulaInput();
    const finalFec = getFechaInput();
    const finalCont = getContingenciaHiddenSelect();
    const btnAceptar = document.getElementById(selectors.BTN_ACEPTAR_ID);
    const cedulaOk = Boolean(finalCed && String(finalCed.value || '').trim() === targetCedula);
    const fechaOk = Boolean(finalFec && String(finalFec.value || '').trim().length > 0);
    const contingenciaOk = Boolean(finalCont && String(finalCont.value || '') === targetCont);
    const btnEnabled = Boolean(btnAceptar && !btnAceptar.disabled);

    // Si los 3 campos quedaron llenos (aunque blur haya requerido reponer la cédula sin blur),
    // consideramos el llenado exitoso porque el portal ya recibió los datos y habilitó Aceptar.
    const allFilled = cedulaOk && fechaOk && contingenciaOk;
    let reason = null;
    if (!cedulaOk) reason = 'CEDULA_NO_PERSISTIO';
    else if (!fechaOk) reason = 'FECHA_NO_LLENADA';
    else if (!contingenciaOk) reason = 'CONTINGENCIA_NO_SELECCIONADA';

    return {
      ok: allFilled,
      cedulaOk,
      fechaOk,
      contingenciaOk,
      cedulaResetByBlur,
      btnEnabled,
      pfLoaded: Boolean(window.PrimeFaces),
      foundCedulaInput: Boolean(finalCed),
      foundFechaInput: Boolean(finalFec),
      foundFechaWidget: Boolean(findWidget(selectors.FECHA_WIDGET_ID)),
      foundContWidget: Boolean(findWidget(selectors.CONTINGENCIA_WIDGET_ID)),
      foundContSelect: Boolean(finalCont),
      reason
    };
  } catch (err) {
    const errName = err && err.name ? String(err.name) : 'Error';
    const errMsg = err && err.message ? String(err.message).replace(/\d{6,}/g, '[NUM]').slice(0, 80) : '';
    return {
      ok: false,
      cedulaOk: false,
      fechaOk: false,
      contingenciaOk: false,
      pfLoaded: Boolean(window.PrimeFaces),
      reason: errMsg ? `EXCEPCION_MAIN:${errName} (${errMsg})` : `EXCEPCION_MAIN:${errName}`
    };
  }
}

function sendTabMessageSafe(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (resp) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }
      resolve(resp || null);
    });
  });
}

async function fillFormOnSession(session) {
  if (!session || session.formFilled || session.formFilling || session.closed) return;
  session.formFilling = true;

  sendTabMessageSafe(session.tabId, {
    type: 'SHOW_FLOATING_UI',
    message: 'Llenando cédula, fecha y contingencia…',
    isError: false
  });

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: session.tabId },
      world: 'MAIN',
      func: fillIessFormMainWorld,
      args: [
        session.cedula,
        session.contingencia,
        CFG.SELECTORS,
        CFG.FORM_WAIT_TIMEOUT_MS
      ]
    });

    if (activeSession !== session || session.closed) return;

    const outcome = results && results[0] ? results[0].result : null;
    if (outcome && outcome.ok) {
      session.formFilled = true;
      session.fillWarning = null;
      session.showAceptarGuide = true;
      notifyOrigin(session, { type: 'PORTAL_FORM_FILLED' });
      sendTabMessageSafe(session.tabId, {
        type: 'SHOW_FLOATING_UI',
        message: 'Listo: datos completos. Haz clic en Aceptar y completa la verificación.',
        isError: false,
        showAceptarGuide: true
      });
      return;
    }

    // Marcamos como intentado para no reescribir en bucle mientras el usuario escribe manualmente
    session.formFilled = true;

    const reason = outcome && outcome.reason ? outcome.reason : 'SIN_RESULTADO';
    const flags = outcome
      ? ` [PF:${outcome.pfLoaded ? 1 : 0} C:${outcome.cedulaOk ? 1 : 0} F:${outcome.fechaOk ? 1 : 0} T:${outcome.contingenciaOk ? 1 : 0} BTN:${outcome.btnEnabled ? 1 : 0}]`
      : '';
    let warning = `No se pudieron completar todos los campos (${reason})${flags}. Verifica cédula, fecha y contingencia.`;
    if (reason === 'INPUT_NO_ENCONTRADO') {
      warning = `No se encontró el formulario esperado (${reason})${flags}. Verifica si el sitio cambió o muestra un aviso.`;
    } else if (reason === 'FECHA_NO_LLENADA') {
      warning = `Se llenaron cédula y contingencia, pero no la fecha (${reason})${flags}.`;
    } else if (reason === 'CONTINGENCIA_NO_SELECCIONADA') {
      warning = `Se llenó la cédula, pero no se pudo seleccionar la contingencia (${reason})${flags}.`;
    } else if (reason === 'CEDULA_BORRADA_POR_BLUR') {
      warning = `El portal borró la cédula al validar; se dejó escrita sin salir del campo (${reason})${flags}. Verifica que sea correcta antes de pulsar Aceptar.`;
    } else if (reason === 'CEDULA_NO_PERSISTIO') {
      warning = `El portal reinició el campo de cédula (${reason})${flags}. Verifícalo antes de continuar.`;
    }

    session.fillWarning = warning;
    sendTabMessageSafe(session.tabId, {
      type: 'SHOW_FLOATING_UI',
      message: warning,
      isError: true
    });
    notifyOrigin(session, {
      type: 'IESS_CERT_ERROR',
      code: 'ERROR_LLENADO',
      message: warning,
      terminal: false
    });
  } catch (err) {
    if (activeSession !== session || session.closed) return;
    // No marcamos formFilled=true para permitir reintentar si el primer evento vino de una URL intermedia
    session.portalFailed = true;
    const rawMsg = err && err.message ? String(err.message) : 'Error desconocido';
    const safeDetail = rawMsg.replace(/\d{6,}/g, '[NUM]').slice(0, 120);
    const msg = `No se pudo inyectar el llenado del formulario (${safeDetail}).`;
    session.fillWarning = msg;
    sendTabMessageSafe(session.tabId, {
      type: 'SHOW_FLOATING_UI',
      message: msg,
      isError: true
    });
    notifyOrigin(session, {
      type: 'IESS_CERT_ERROR',
      code: 'PORTAL_NO_CARGO',
      message: msg,
      terminal: false
    });
  } finally {
    session.formFilling = false;
  }
}

async function startSession(port, rawCedula, rawContingencia) {
  const cedula = CFG.validateCedula(rawCedula);
  if (!cedula) {
    port.postMessage({
      type: 'IESS_CERT_ERROR',
      code: 'CEDULA_INVALIDA',
      message: 'La cédula debe tener exactamente 10 dígitos numéricos.',
      terminal: true
    });
    return;
  }

  const contingencia = CFG.validateContingencia(rawContingencia);
  if (!contingencia) {
    port.postMessage({
      type: 'IESS_CERT_ERROR',
      code: 'CONTINGENCIA_INVALIDA',
      message: 'Contingencia no válida. Usa 14 (Enfermedad), 15 (Emergencia) o 2 (Maternidad).',
      terminal: true
    });
    return;
  }

  if (activeSession && !activeSession.closed) {
    try {
      await chrome.windows.update(activeSession.windowId, { focused: true });
    } catch (_) {
      // Si la ventana ya no existía, continuamos abriendo una nueva.
      resetSession(activeSession);
    }
    if (activeSession && !activeSession.closed) {
      port.postMessage({
        type: 'IESS_CERT_ERROR',
        code: 'SESION_EN_CURSO',
        message: 'Ya hay una ventana del portal IESS abierta. Termínala o ciérrala antes de iniciar otra.',
        terminal: false
      });
      return;
    }
  }

  let createdWindow;
  try {
    createdWindow = await chrome.windows.create({
      url: CFG.IESS_PORTAL_URL,
      type: 'popup',
      width: CFG.POPUP_WIDTH,
      height: CFG.POPUP_HEIGHT,
      focused: true
    });
  } catch (_) {
    port.postMessage({
      type: 'IESS_CERT_ERROR',
      code: 'PORTAL_NO_CARGO',
      message: 'No se pudo abrir la ventana del portal del IESS.',
      terminal: true
    });
    return;
  }

  const popupTab = createdWindow.tabs && createdWindow.tabs[0];
  if (!popupTab || typeof popupTab.id !== 'number') {
    port.postMessage({
      type: 'IESS_CERT_ERROR',
      code: 'PORTAL_NO_CARGO',
      message: 'La ventana del portal del IESS no creó una pestaña válida.',
      terminal: true
    });
    try {
      await chrome.windows.remove(createdWindow.id);
    } catch (_) {
      // Ignorar
    }
    return;
  }

  const session = {
    port,
    windowId: createdWindow.id,
    tabId: popupTab.id,
    cedula,
    contingencia,
    formFilled: false,
    formFilling: false,
    showAceptarGuide: false,
    portalLoaded: false,
    portalFailed: false,
    completed: false,
    generatingPdf: false,
    closed: false,
    fillWarning: null,
    loadTimer: null
  };

  activeSession = session;

  session.loadTimer = setTimeout(() => {
    if (activeSession !== session || session.portalLoaded || session.closed) return;
    session.portalFailed = true;
    notifyOrigin(session, {
      type: 'IESS_CERT_ERROR',
      code: 'PORTAL_NO_CARGO',
      message: 'El portal del IESS tardó demasiado en cargar. Revisa tu conexión o si el sitio está disponible.',
      terminal: false
    });
  }, CFG.PORTAL_LOAD_TIMEOUT_MS);

  notifyOrigin(session, { type: 'SESSION_STARTED' });
}

async function generatePdfAndFinish(session) {
  if (!session || session.generatingPdf || session.completed || session.closed) {
    return { ok: false, message: 'No hay una sesión activa para generar el PDF.' };
  }

  if (!session.port) {
    return {
      ok: false,
      message: 'La pestaña de origen se cerró o recargó. No se cerró esta ventana para no perder la consulta.'
    };
  }

  session.generatingPdf = true;
  const tabId = session.tabId;
  const debuggee = { tabId };
  let attached = false;

  try {
    // Oculta la UI flotante, limpia el fondo gris, expande el certificado y calcula
    // la escala exacta para que SIEMPRE entre completo en 1 sola hoja A4.
    const printPrep = await sendTabMessageSafe(tabId, { type: 'HIDE_FLOATING_UI' });
    const rawScale = printPrep && typeof printPrep.scale === 'number' ? printPrep.scale : 1;
    const scale = Math.max(0.1, Math.min(1, rawScale));

    await chrome.debugger.attach(debuggee, '1.3');
    attached = true;

    const pdfResult = await chrome.debugger.sendCommand(debuggee, 'Page.printToPDF', {
      printBackground: true,
      paperWidth: 8.27,   // A4: 210 mm
      paperHeight: 11.69, // A4: 297 mm
      marginTop: 0.28,
      marginBottom: 0.28,
      marginLeft: 0.28,
      marginRight: 0.28,
      scale,
      pageRanges: '1',
      preferCSSPageSize: false
    });

    if (!pdfResult || !pdfResult.data) {
      throw new Error('EMPTY_PDF_DATA');
    }

    const fecha = CFG.formatLocalDate(new Date());
    const filename = `calificacion_${session.cedula}_${fecha}.pdf`;

    session.completed = true;
    notifyOrigin(session, {
      type: 'IESS_CERT_PDF',
      filename,
      mimeType: 'application/pdf',
      pdfBase64: pdfResult.data,
      fecha
    });

    // Primero limpiamos la referencia de sesión en memoria para no disparar VENTANA_CERRADA
    const winIdToClose = session.windowId;
    session.closed = true;
    resetSession(session);

    try {
      await chrome.windows.remove(winIdToClose);
    } catch (_) {
      // Si el usuario la cerró justo al terminar, no hay error que reportar.
    }

    return { ok: true };
  } catch (_) {
    session.generatingPdf = false;
    const message = 'No se pudo generar el PDF (verifica que DevTools no esté abierto en esta ventana).';
    sendTabMessageSafe(tabId, { type: 'SHOW_FLOATING_UI', message, isError: true });
    notifyOrigin(session, {
      type: 'IESS_CERT_ERROR',
      code: 'ERROR_PDF',
      message,
      terminal: false
    });
    return { ok: false, message };
  } finally {
    if (attached) {
      try {
        await chrome.debugger.detach(debuggee);
      } catch (_) {
        // Ignorar si la pestaña ya se cerró
      }
    }
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== CFG.PORT_NAME) return;

  port.onMessage.addListener((msg) => {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'KEEP_ALIVE') {
      return;
    }

    if (msg.type === 'START_CERTIFICADO') {
      startSession(port, msg.cedula, msg.contingencia);
      return;
    }

    if (msg.type === 'CANCEL_SESSION') {
      if (activeSession && activeSession.port === port) {
        const winId = activeSession.windowId;
        activeSession.completed = true;
        activeSession.closed = true;
        resetSession(activeSession);
        chrome.windows.remove(winId).catch(() => {});
      }
    }
  });

  port.onDisconnect.addListener(() => {
    if (activeSession && activeSession.port === port) {
      // Quitamos la referencia al puerto; si el usuario cierra la pestaña origen,
      // dejamos la memoria limpia y no enviamos más mensajes.
      activeSession.port = null;
    }
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!activeSession || activeSession.closed || tabId !== activeSession.tabId) return;

  if (changeInfo.status !== 'complete') return;

  const url = String(tab && tab.url ? tab.url : '');
  if (url.startsWith('chrome-error://')) {
    clearLoadTimer(activeSession);
    activeSession.portalFailed = true;
    notifyOrigin(activeSession, {
      type: 'IESS_CERT_ERROR',
      code: 'PORTAL_NO_CARGO',
      message: 'El portal del IESS no cargó correctamente (error de red o servidor).',
      terminal: false
    });
    return;
  }

  // Ignora cargas intermedias (ej. about:blank) hasta que realmente cargue la URL del IESS
  if (!isIessAppUrl(url)) return;

  activeSession.portalLoaded = true;
  clearLoadTimer(activeSession);

  if (!activeSession.formFilled && !activeSession.formFilling) {
    fillFormOnSession(activeSession);
  }
});

chrome.windows.onRemoved.addListener((windowId) => {
  if (!activeSession || windowId !== activeSession.windowId) return;
  const session = activeSession;
  const wasCompleted = session.completed;
  session.closed = true;
  resetSession(session);

  if (!wasCompleted) {
    notifyOrigin(session, {
      type: 'IESS_CERT_ERROR',
      code: 'VENTANA_CERRADA',
      message: 'La ventana del portal IESS se cerró antes de generar el PDF.',
      terminal: true
    });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return false;

  const senderTabId = sender && sender.tab ? sender.tab.id : null;
  if (!activeSession || senderTabId !== activeSession.tabId) {
    if (msg.type === 'IESS_CHECK_SESSION') {
      sendResponse({ active: false });
      return false;
    }
    return false;
  }

  if (msg.type === 'IESS_CHECK_SESSION') {
    const senderUrl = String(sender && sender.tab && sender.tab.url ? sender.tab.url : '');
    if (isIessAppUrl(senderUrl)) {
      activeSession.portalLoaded = true;
      clearLoadTimer(activeSession);
      if (!activeSession.formFilled && !activeSession.formFilling) {
        fillFormOnSession(activeSession);
      }
    }
    sendResponse({
      active: true,
      fillWarning: activeSession.fillWarning,
      showAceptarGuide: Boolean(activeSession.showAceptarGuide)
    });
    return false;
  }

  if (msg.type === 'IESS_STATE_ERROR') {
    notifyOrigin(activeSession, {
      type: 'IESS_CERT_ERROR',
      code: msg.code || 'ERROR_EN_PORTAL',
      message: msg.message || 'No se puede generar el PDF en el estado actual.',
      terminal: false
    });
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'GENERATE_PDF') {
    generatePdfAndFinish(activeSession).then((res) => {
      sendResponse(res);
    });
    return true;
  }

  return false;
});
