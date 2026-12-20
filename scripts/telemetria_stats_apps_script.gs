/**
 * Google Apps Script — Telemetría y Estadísticas Globales (Fichas EPI / TB / SPPAT / Epicrisis)
 *
 * INSTRUCCIONES PARA ACTUALIZAR TU APPS SCRIPT EXISTENTE:
 * 1. Abre tu proyecto de Apps Script vinculado al Google Sheet de estadísticas.
 * 2. Asegúrate de que el Sheet tenga una hoja llamada "Registros" (o cambia NOMBRE_HOJA abajo).
 * 3. Integra las funciones doPost y doGet (especialmente ?action=stats) para devolver:
 *    - totalGlobal
 *    - porModo: { epi, tb, sppat, epicrisis }
 *    - porInstitucion: { IESS, MSP, ... }
 *    - porEstablecimiento: { "HOSPITAL...": total }
 *    - porEstablecimientoDetalle: { "HOSPITAL...": { total, epi, tb, sppat, epicrisis, institucion } }
 * 4. Implementa (Deploy -> New deployment / Manage deployments) como Web App con acceso "Anyone".
 */

const NOMBRE_HOJA = 'Registros';

function obtenerOCrearHoja() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(NOMBRE_HOJA) || ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      'Fecha',
      'TipoDocumento',
      'Subtipo',
      'Formato',
      'Institucion',
      'Establecimiento',
      'Cedula',
      'Paciente',
      'Diagnostico_CIE10',
      'Medico'
    ]);
  }
  return sheet;
}

function normalizarInstitucionScript(raw) {
  const val = String(raw || '').trim().toUpperCase();
  if (!val) return 'IESS';
  if (val.indexOf('IESS') !== -1) return 'IESS';
  if (val.indexOf('MSP') !== -1 || val.indexOf('MINISTERIO') !== -1) return 'MSP';
  if (val.indexOf('ISSFA') !== -1) return 'ISSFA';
  if (val.indexOf('ISSPOL') !== -1) return 'ISSPOL';
  if (val.indexOf('PRIV') !== -1 || val.indexOf('OTR') !== -1) return 'PRIVADO / OTROS';
  return val;
}

function normalizarModoScript(tipoDoc, subtipo) {
  const st = String(subtipo || '').trim().toLowerCase();
  const td = String(tipoDoc || '').trim().toLowerCase();
  if (st === 'tb' || td === 'tb') return 'tb';
  if (td === 'sppat' || td.indexOf('sppat') !== -1) return 'sppat';
  if (td === 'f008' || td.indexOf('008') !== -1) return 'f008';
  if (td === 'epicrisis' || td.indexOf('epicrisis') !== -1) return 'epicrisis';
  return 'epi';
}

function sanitizarCeldaFormula(v) {
  const s = String(v === undefined || v === null ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) return "'" + s;
  return s;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let hasLock = false;
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(raw);
    lock.waitLock(10000);
    hasLock = true;
    const sheet = obtenerOCrearHoja();

    const paciente = [
      data.primer_apellido || '',
      data.segundo_apellido || '',
      data.primer_nombre || ''
    ].join(' ').trim();

    const tipo = normalizarModoScript(data.tipoDocumento, data.subtipo);
    const inst = normalizarInstitucionScript(data.institucion || 'IESS');
    const est = String(data.establecimiento || 'HOSPITAL GENERAL PORTOVIEJO').trim().toUpperCase();

    sheet.appendRow([
      new Date(),
      sanitizarCeldaFormula(data.tipoDocumento || tipo),
      sanitizarCeldaFormula(data.subtipo || tipo),
      sanitizarCeldaFormula(String(data.formato || 'pdf').toUpperCase()),
      sanitizarCeldaFormula(inst),
      sanitizarCeldaFormula(est),
      "'" + String(data.cedula || '').trim(),
      sanitizarCeldaFormula(paciente),
      sanitizarCeldaFormula(String(data.diagnostico_cie10 || '')),
      sanitizarCeldaFormula(String(data.medico_tratante || ''))
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    if (hasLock) {
      try { lock.releaseLock(); } catch (_) {}
    }
  }
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : '';
  if (action !== 'stats') {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, service: 'fichas-epi-telemetria' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const sheet = obtenerOCrearHoja();
  const values = sheet.getDataRange().getValues();
  if (!values || values.length <= 1) {
    return ContentService.createTextOutput(JSON.stringify({
      totalGlobal: 0,
      porModo: { epi: 0, tb: 0, sppat: 0, f008: 0, epicrisis: 0 },
      porInstitucion: {},
      porEstablecimiento: {},
      porEstablecimientoDetalle: {}
    })).setMimeType(ContentService.MimeType.JSON);
  }

  const headers = values[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
  function findCol(names, fallbackIdx) {
    for (var i = 0; i < names.length; i++) {
      var idx = headers.indexOf(names[i]);
      if (idx !== -1) return idx;
    }
    return fallbackIdx;
  }

  var idxTipo = findCol(['tipodocumento', 'tipo', 'modo'], 1);
  var idxSubtipo = findCol(['subtipo'], 2);
  var idxInst = findCol(['institucion'], 4);
  var idxEst = findCol(['establecimiento', 'hospital', 'unidad'], 5);

  var totalGlobal = 0;
  var porModo = { epi: 0, tb: 0, sppat: 0, f008: 0, epicrisis: 0 };
  var porInstitucion = {};
  var porEstablecimiento = {};
  var porEstablecimientoDetalle = {};

  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (!row || row.join('').trim() === '') continue;
    totalGlobal++;

    var modo = normalizarModoScript(row[idxTipo], row[idxSubtipo]);
    var inst = normalizarInstitucionScript(row[idxInst] || 'IESS');
    var est = String(row[idxEst] || 'NO ESPECIFICADO').trim().toUpperCase() || 'NO ESPECIFICADO';

    porModo[modo] = (porModo[modo] || 0) + 1;
    porInstitucion[inst] = (porInstitucion[inst] || 0) + 1;
    porEstablecimiento[est] = (porEstablecimiento[est] || 0) + 1;

    if (!porEstablecimientoDetalle[est]) {
      porEstablecimientoDetalle[est] = { total: 0, epi: 0, tb: 0, sppat: 0, f008: 0, epicrisis: 0, institucion: inst };
    }
    porEstablecimientoDetalle[est].total++;
    porEstablecimientoDetalle[est][modo] = (porEstablecimientoDetalle[est][modo] || 0) + 1;
  }

  return ContentService.createTextOutput(JSON.stringify({
    totalGlobal: totalGlobal,
    porModo: porModo,
    porInstitucion: porInstitucion,
    porEstablecimiento: porEstablecimiento,
    porEstablecimientoDetalle: porEstablecimientoDetalle
  })).setMimeType(ContentService.MimeType.JSON);
}
