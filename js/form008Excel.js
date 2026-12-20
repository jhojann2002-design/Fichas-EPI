// js/form008Excel.js
// Generación local de Formulario 008 (Emergencia MSP SNS-MSP/HCU-form.008/2021) en formato Excel (.xlsx) usando ./008.xlsx

import { obtenerBytesPlantilla } from './epiUtils.js';
import {
  leerEntriesZip,
  construirZipDesdeEntries,
  crearContextoXmlExcel
} from './epiExcel.js';
import {
  compactarPupilas,
  parseTratamientoLineas,
  resolverDx008PorTipo,
  resolverCompChecksConImagen
} from './sppat.js';

const up = (v) => String(v === undefined || v === null ? '' : v).trim().toUpperCase();

function clasificarTelefonos008(d) {
  const fijoExplicit = String(d.telefonoFijo || '').trim();
  const celExplicit = String(d.telefonoCelular || '').trim();
  if (fijoExplicit || celExplicit) {
    return { telFijo: fijoExplicit, telCelular: celExplicit };
  }
  const tel = String(d.telefono || '').trim();
  if (!tel) return { telFijo: '', telCelular: '' };
  const dig = tel.replace(/\D/g, '');
  const esFijo = /^0[2-7]\d{7}$/.test(dig) || dig.length === 7;
  return esFijo ? { telFijo: tel, telCelular: '' } : { telFijo: '', telCelular: tel };
}

export function dividirDireccion008(dirRaw) {
  const txt = up(dirRaw).replace(/\s+/g, ' ').trim();
  if (!txt) return { principal: '', secundaria: '', referencia: '' };

  let resto = txt;
  let referencia = '';

  const mRef = resto.match(/(?:^|[.,;\s])\s*((?:REF(?:ERENCIA)?\.?\s*[:\-]?\s*|(?:DIAGONAL|FRENTE|ATR[ÁA]S|DETR[ÁA]S|JUNTO|AL\s+LADO|CERCA|A\s+LA\s+ALTURA|CASA|EDIFICIO|SECTOR|BARRIO)\b)[\s\S]*)$/);
  if (mRef) {
    const idx = resto.lastIndexOf(mRef[1]);
    if (idx > 0) {
      referencia = mRef[1].replace(/^REF(?:ERENCIA)?\.?\s*[:\-]?\s*/i, '').trim();
      resto = resto.slice(0, idx).replace(/[.,;\-\s]+$/, '').trim();
    }
  } else {
    const dotIdx = resto.indexOf('. ');
    if (dotIdx > 6 && dotIdx < resto.length - 3) {
      referencia = resto.slice(dotIdx + 2).trim();
      resto = resto.slice(0, dotIdx).trim();
    }
  }

  let principal = resto;
  let secundaria = '';

  const splitSep = resto.match(/^(.+?)\s+(?:Y|E)\s+(.+)$/) || resto.match(/^(.+?)\s*[\/;]\s*(.+)$/);
  if (splitSep) {
    principal = splitSep[1].trim();
    secundaria = splitSep[2].trim();
  } else {
    const parts = resto.split(/\s*,\s*/).filter(Boolean);
    if (parts.length >= 2) {
      principal = parts[0];
      if (!referencia && parts.length >= 3) {
        secundaria = parts[1];
        referencia = parts.slice(2).join(', ');
      } else {
        secundaria = parts.slice(1).join(', ');
      }
    }
  }

  return { principal, secundaria, referencia };
}

function ajustarAltoFila(doc, rowNum, ht) {
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rows = doc.getElementsByTagNameNS(NS, 'row');
  for (let i = 0; i < rows.length; i++) {
    if (parseInt(rows[i].getAttribute('r'), 10) === rowNum) {
      rows[i].setAttribute('ht', String(ht));
      rows[i].setAttribute('customHeight', '1');
      return;
    }
  }
}

function estamparHoja1Form008(doc, d, setCellValue) {
  const horaFmt = (d.horaAtencion || '').slice(0, 5);
  const segRaw = up(d.seguroSalud || '');
  const instRaw = up(d.institucionCorta || d.institucion || '');
  const esIessG = segRaw.includes('GENERAL') || segRaw === 'IESS-G' || segRaw === 'IESS' || (!segRaw && instRaw.includes('IESS'));
  const esIessC = segRaw.includes('CAMPESINO') || segRaw === 'IESS-C';
  const esIsspol = segRaw.includes('ISSPOL');
  const esIssfa = segRaw.includes('ISSFA');
  const esPriv = segRaw.includes('PRIV');
  const esNing = segRaw.includes('NING') || (!esIessG && !esIessC && !esIsspol && !esIssfa && !esPriv);

  // Limpiar marcas residuales de la plantilla base
  ['A13', 'C13', 'E13', 'G13', 'I13', 'K13', 'M13'].forEach(ref => setCellValue(doc, ref, ''));

  // A. Datos del Establecimiento y Archivo
  setCellValue(doc, 'A3', up(d.institucionCorta || 'IESS'));
  setCellValue(doc, 'P3', up(d.unicodigo));
  setCellValue(doc, 'V3', up(d.establecimiento));
  setCellValue(doc, 'AK3', up(d.historiaClinica || d.cedula));
  setCellValue(doc, 'BC3', up(d.cedula || d.historiaClinica));

  // B. Registro de Admisión (Admisionista = médico, HC en establecimiento siempre SI en Form. 008)
  setCellValue(doc, 'A7', up(d.fechaAtencion));
  setCellValue(doc, 'AD7', up(d.admisionista || d.medicoNombre));
  setCellValue(doc, 'BF7', 'X');
  setCellValue(doc, 'BK7', '');

  setCellValue(doc, 'A10', up(d.primerApellido));
  setCellValue(doc, 'P10', up(d.segundoApellido));
  setCellValue(doc, 'AD10', up(d.primerNombre));
  setCellValue(doc, 'AP10', up(d.segundoNombre));
  const tipoDoc = up(d.tipoDoc || 'CC/CI');
  setCellValue(doc, 'BB10', (tipoDoc === 'CC/CI' || tipoDoc === 'CI' || tipoDoc === 'CEDULA') ? 'X' : '');
  setCellValue(doc, 'BE10', (tipoDoc === 'PAS' || tipoDoc === 'PASAPORTE') ? 'X' : '');
  setCellValue(doc, 'BH10', tipoDoc === 'CARNE' ? 'X' : '');
  setCellValue(doc, 'BK10', (tipoDoc === 'SD' || tipoDoc === 'S/D') ? 'X' : '');

  const ec = up(d.estadoCivil || '');
  setCellValue(doc, 'A13', ec.includes('SOL') ? 'X' : '');
  setCellValue(doc, 'C13', ec.includes('CAS') ? 'X' : '');
  setCellValue(doc, 'E13', ec.includes('DIV') ? 'X' : '');
  setCellValue(doc, 'G13', ec.includes('VIU') ? 'X' : '');
  setCellValue(doc, 'I13', (ec.includes('UN') && !ec.includes('U-H')) ? 'X' : '');
  setCellValue(doc, 'K13', ec.includes('U-H') ? 'X' : '');

  setCellValue(doc, 'O13', up(d.sexo ? d.sexo.slice(0, 1) : ''));
  const { telFijo, telCelular } = clasificarTelefonos008(d);
  setCellValue(doc, 'T13', telFijo);
  setCellValue(doc, 'AF13', telCelular);
  setCellValue(doc, 'AU13', d.fechaNacimiento || '');

  const gp = up(d.grupoPrioritario || '');
  setCellValue(doc, 'BH14', gp === 'SI' ? 'X' : '');
  setCellValue(doc, 'BL14', gp === 'NO' ? 'X' : '');
  setCellValue(doc, 'BA15', gp === 'SI' ? up(d.especGrupoPrioritario) : '');

  setCellValue(doc, 'A16', up(d.lugarNacimiento || ''));
  setCellValue(doc, 'R16', up(d.nacionalidad));
  setCellValue(doc, 'AH16', up(d.edad));
  const condEdad = up(d.edad) ? up(d.condicionEdad || '') : '';
  setCellValue(doc, 'AM16', condEdad === 'H' ? 'X' : '');
  setCellValue(doc, 'AO16', condEdad === 'D' ? 'X' : '');
  setCellValue(doc, 'AQ16', condEdad === 'M' ? 'X' : '');
  setCellValue(doc, 'AS16', condEdad === 'A' ? 'X' : '');

  setCellValue(doc, 'A18', up(d.etnia));
  setCellValue(doc, 'AX18', up(d.nivelEducacion));

  setCellValue(doc, 'A21', up(d.estadoNivelEducacion));
  setCellValue(doc, 'P21', up(d.tipoEmpresaTrabajo));
  setCellValue(doc, 'AE21', up(d.ocupacion));
  setCellValue(doc, 'AV21', esIessG ? 'X' : '');
  setCellValue(doc, 'AY21', esIessC ? 'X' : '');
  setCellValue(doc, 'BB21', esIsspol ? 'X' : '');
  setCellValue(doc, 'BE21', esIssfa ? 'X' : '');
  setCellValue(doc, 'BH21', esPriv ? 'X' : '');
  setCellValue(doc, 'BK21', esNing ? 'X' : '');

  setCellValue(doc, 'G23', up(d.provincia));
  setCellValue(doc, 'W23', up(d.canton));
  setCellValue(doc, 'AI23', up(d.parroquia));
  setCellValue(doc, 'AT23', up(d.barrio));
  const tieneDirSeparada = Boolean(d.callePrincipal || d.calleSecundaria || d.referenciaDireccion);
  const dirDiv = tieneDirSeparada ? { principal: '', secundaria: '', referencia: '' } : dividirDireccion008(d.direccion);
  const callePrin = up(d.callePrincipal || dirDiv.principal);
  const calleSec = up(d.calleSecundaria || dirDiv.secundaria);
  const dirRef = up(d.referenciaDireccion || dirDiv.referencia);
  setCellValue(doc, 'G25', callePrin);
  setCellValue(doc, 'Z25', calleSec);
  setCellValue(doc, 'AS25', dirRef);
  const maxDirLen = Math.max(callePrin.length, calleSec.length, dirRef.length);
  if (maxDirLen > 32) ajustarAltoFila(doc, 25, maxDirLen > 56 ? 34 : 28);

  setCellValue(doc, 'A27', up(d.acomNombre));
  setCellValue(doc, 'V27', up(d.acomNombre ? (d.acomParentesco || 'FAMILIAR') : ''));
  setCellValue(doc, 'AE27', up(d.acomNombre ? (d.acomDireccion || '') : ''));
  setCellValue(doc, 'BB27', d.acomNombre ? (d.acomTelefono || '') : '');

  const modoLlegada = up(d.modoLlegada || '');
  setCellValue(doc, 'G29', modoLlegada === 'AMBULATORIO' ? 'X' : '');
  setCellValue(doc, 'O29', modoLlegada === 'AMBULANCIA' ? 'X' : '');
  setCellValue(doc, 'V29', modoLlegada === 'OTRO' ? 'X' : '');
  const fuente = up(d.fuenteInfoManual || (d.esRepresentante ? (d.acomParentesco || 'FAMILIAR') : (d.nombreCompleto ? 'PACIENTE' : '')));
  const entrega = up(d.entregaPersona || '');
  const telEntrega = d.entregaTelefono || '';
  setCellValue(doc, 'X29', fuente);
  setCellValue(doc, 'AK29', entrega);
  setCellValue(doc, 'BC29', telEntrega);

  // C. Inicio de Atención
  setCellValue(doc, 'H32', d.fechaAtencion || '');
  setCellValue(doc, 'W32', horaFmt);
  const condLleg = up(d.condicionLlegada || '');
  setCellValue(doc, 'AR32', condLleg === 'ESTABLE' ? 'X' : '');
  setCellValue(doc, 'BA32', condLleg === 'INESTABLE' ? 'X' : '');
  setCellValue(doc, 'BL32', condLleg === 'FALLECIDO' ? 'X' : '');
  setCellValue(doc, 'H33', up(d.motivoAtencion));

  // D. Accidente, Violencia, Intoxicación
  if (d.aplicaPuntoD !== false) {
    const fechaAcc = d.fechaAccidente || '';
    const horaAccFmt = (d.horaAccidente || '').slice(0, 5);
    setCellValue(doc, 'A37', fechaAcc);
    setCellValue(doc, 'H37', horaAccFmt);
    setCellValue(doc, 'O37', up(d.lugarAccidente));
    setCellValue(doc, 'AE37', up(d.direccionAccidente));

    const custUp = up(d.custodiaPolicial);
    const custSi = custUp === 'SI';
    setCellValue(doc, 'BH37', custSi ? 'X' : '');
    setCellValue(doc, 'BL37', custUp === 'NO' ? 'X' : '');

    const evtSet = new Set(
      (Array.isArray(d.eventosPuntoD) && d.eventosPuntoD.length > 0
        ? d.eventosPuntoD
        : (d.esAccidenteTransito !== false ? ['ACCIDENTE_TRANSITO'] : [])
      ).map(up)
    );
    const mapEvtCeldas = {
      ACCIDENTE_TRANSITO: 'G38', CAIDA: 'O38', QUEMADURA: 'W38', MORDEDURA: 'AE38',
      AHOGAMIENTO: 'AM38', CUERPO_EXTRANO: 'AU38', APLASTAMIENTO: 'BD38', OTRO_ACCIDENTE: 'BL38',
      VIOLENCIA_ARMA_FUEGO: 'G39', VIOLENCIA_ARMA_PUNZANTE: 'O39', VIOLENCIA_RINA: 'W39',
      VIOLENCIA_FAMILIAR: 'AE39', VIOLENCIA_FISICA: 'AM39', VIOLENCIA_PSICOLOGICA: 'AU39', VIOLENCIA_SEXUAL: 'BD39',
      INTOXICACION_ALCOHOLICA: 'G41', INTOXICACION_ALIMENTARIA: 'O41', INTOXICACION_DROGAS: 'W41', INHALACION_GASES: 'AE41',
      OTRA_INTOXICACION: 'AM41', PICADURA: 'AU41', ENVENENAMIENTO: 'BD41', ANAFILAXIA: 'BL41'
    };
    Object.entries(mapEvtCeldas).forEach(([k, ref]) => {
      setCellValue(doc, ref, evtSet.has(k) ? 'X' : '');
    });

    const notifSi = d.notifPolicia === true || up(d.notifPolicia) === 'SI' || (d.notifPolicia === undefined && (Boolean(d.esAccidenteTransito) || custSi));
    const notifNo = d.notifPolicia === false || up(d.notifPolicia) === 'NO';
    setCellValue(doc, 'BH40', notifSi ? 'X' : '');
    setCellValue(doc, 'BL40', (!notifSi && notifNo) ? 'X' : '');

    const obsD = up(d.obsPuntoD !== undefined ? d.obsPuntoD : d.relatoAccidente);
    setCellValue(doc, 'A43', obsD);
    setCellValue(doc, 'BL47', d.alientoAlcoholico ? 'X' : '');
  }

  // E. Antecedentes Patológicos Personales y Familiares
  const appSel = Array.isArray(d.appSeleccionados) ? d.appSeleccionados.map(Number) : [];
  const antTxt = up(d.antecedentesDetalle);
  const tieneAntText = Boolean(antTxt && !['NO APLICA', 'NINGUNO', 'NIEGA'].includes(antTxt));
  const tieneApp = appSel.length > 0 || tieneAntText;
  const appNoAplicaExplicito = d.appNoAplica === true || ['NO APLICA', 'NINGUNO', 'NIEGA'].includes(antTxt);
  setCellValue(doc, 'BL49', (!tieneApp && appNoAplicaExplicito) ? 'X' : '');
  const mapAppCeldas = {
    1: 'J50', 2: 'J51', 3: 'V50', 4: 'V51', 5: 'AJ50',
    6: 'AJ51', 7: 'AY50', 8: 'AY51', 9: 'BL50', 10: 'BL51'
  };
  Object.entries(mapAppCeldas).forEach(([num, ref]) => {
    setCellValue(doc, ref, appSel.includes(Number(num)) ? 'X' : '');
  });
  setCellValue(doc, 'A52', tieneAntText ? antTxt : '');

  // F. Enfermedad o Problema Actual
  const enfTxt = up(d.enfermedadActual || d.relatoAccidente);
  setCellValue(doc, 'A58', enfTxt);
}

function estamparHoja2Form008(doc, d, setCellValue) {
  const horaFmt = (d.horaAtencion || '').slice(0, 5);

  // Limpiar marcas residuales de la plantilla base
  setCellValue(doc, 'BC34', '');
  setCellValue(doc, 'BG47', '');

  // G. Constantes Vitales y Antropometría
  const sinSignos = d.sinConstantesVitales === true || up(d.condicionLlegada) === 'FALLECIDO';
  setCellValue(doc, 'L2', sinSignos ? 'X' : '');
  setCellValue(doc, 'W2', up(d.presionArterial));
  setCellValue(doc, 'AO2', up(d.pulso));
  setCellValue(doc, 'BG2', up(d.frecuenciaResp));

  setCellValue(doc, 'K3', up(d.pulsioximetria));
  setCellValue(doc, 'W3', up(d.perimetroCefalico));
  setCellValue(doc, 'AJ3', up(d.peso));
  setCellValue(doc, 'AR3', up(d.talla));
  setCellValue(doc, 'BG3', up(d.glicemia));

  const tieneGlasgowComp = Boolean(d.glasgowO || d.glasgowV || d.glasgowM);
  if (tieneGlasgowComp) {
    setCellValue(doc, 'L4', up(d.glasgowO));
    setCellValue(doc, 'V4', up(d.glasgowV));
    setCellValue(doc, 'AF4', up(d.glasgowM));
  } else {
    const gTot = parseInt(d.glasgow, 10);
    if (gTot === 15) {
      setCellValue(doc, 'L4', '4');
      setCellValue(doc, 'V4', '5');
      setCellValue(doc, 'AF4', '6');
    } else if (gTot === 3) {
      setCellValue(doc, 'L4', '1');
      setCellValue(doc, 'V4', '1');
      setCellValue(doc, 'AF4', '1');
    } else {
      setCellValue(doc, 'L4', '');
      setCellValue(doc, 'V4', '');
      setCellValue(doc, 'AF4', '');
    }
  }
  const pupDerVal = up(d.pupilaDer || compactarPupilas(d.pupilas));
  const pupIzqVal = up(d.pupilaIzq || compactarPupilas(d.pupilas));
  setCellValue(doc, 'AQ4', pupDerVal);
  setCellValue(doc, 'AY4', pupIzqVal);
  setCellValue(doc, 'BG4', up(d.llenadoCapilar));

  // H. Examen Físico
  const efSel = new Set(Array.isArray(d.efSeleccionados) ? d.efSeleccionados.map(Number) : []);
  const mapEfCeldas = {
    1: 'K7', 2: 'K8', 3: 'K9', 4: 'W7', 5: 'W8', 6: 'W9',
    7: 'AJ7', 8: 'AJ8', 9: 'AJ9', 10: 'AW7', 11: 'AW8', 12: 'AW9',
    13: 'BL7', 14: 'BL8', 15: 'BL9'
  };
  Object.entries(mapEfCeldas).forEach(([num, ref]) => {
    setCellValue(doc, ref, efSel.has(Number(num)) ? 'X' : '');
  });

  // I. Examen Físico de Trauma / Crítico (H + I)
  const traumaTxt = [up(d.examenFisicoDetalle), up(d.examenTraumaDetalle)].filter(Boolean).join('\n');
  setCellValue(doc, 'A17', traumaTxt);

  // J. Embarazo - Parto
  if (d.aplicaEmbarazo && d.emb) {
    const e = d.emb;
    setCellValue(doc, 'BL24', '');
    setCellValue(doc, 'F25', up(e.gestas));
    setCellValue(doc, 'O25', up(e.partos));
    setCellValue(doc, 'W25', up(e.abortos));
    setCellValue(doc, 'AF25', up(e.cesareas));
    setCellValue(doc, 'AO25', up(e.fum));
    setCellValue(doc, 'AY25', up(e.semanas));
    setCellValue(doc, 'BJ25', e.movFetal ? 'SI' : '');

    setCellValue(doc, 'J26', up(e.fcf));
    setCellValue(doc, 'W26', e.rupturaMembranas ? 'SI' : '');
    setCellValue(doc, 'AF26', up(e.tiempoRuptura));
    setCellValue(doc, 'AO26', up(e.afu));
    setCellValue(doc, 'AZ26', up(e.presentacion));

    setCellValue(doc, 'J27', up(e.dilatacion));
    setCellValue(doc, 'W27', up(e.borramiento));
    setCellValue(doc, 'AF27', up(e.plano));
    setCellValue(doc, 'AO27', up(e.pelvisViable));
    setCellValue(doc, 'AX27', e.sangrado ? 'SI' : '');
    setCellValue(doc, 'BJ27', e.contracciones ? 'SI' : '');
    setCellValue(doc, 'J28', up(e.scoreMama));
  } else {
    const esMasculino = up(d.sexo).startsWith('M') || up(d.sexo).startsWith('H');
    setCellValue(doc, 'BL24', (esMasculino || d.embNoAplica === true) ? 'X' : '');
  }

  // K. Exámenes Complementarios
  const { estImg, compSet, hayComp } = resolverCompChecksConImagen(d);
  const mapCompCeldas = {
    1: 'G34', 2: 'G35', 3: 'O34', 4: 'O35', 5: 'W34', 6: 'W35', 7: 'AE34', 8: 'AE35',
    9: 'AL34', 10: 'AL35', 11: 'AT34', 12: 'AT35', 13: 'BC34', 14: 'BC35', 15: 'BL34', 16: 'BL35'
  };
  if (d.compNoAplica === true) {
    setCellValue(doc, 'BL33', 'X');
    Object.values(mapCompCeldas).forEach(ref => setCellValue(doc, ref, ''));
    setCellValue(doc, 'A36', '');
  } else if (!hayComp) {
    setCellValue(doc, 'BL33', '');
    Object.values(mapCompCeldas).forEach(ref => setCellValue(doc, ref, ''));
    setCellValue(doc, 'A36', '');
  } else {
    setCellValue(doc, 'BL33', '');
    Object.entries(mapCompCeldas).forEach(([num, ref]) => {
      setCellValue(doc, ref, compSet.has(Number(num)) ? 'X' : '');
    });
    const detalleTxt = [
      d.compDetalleExtra ? `LAB/OTROS: ${up(d.compDetalleExtra)}` : '',
      estImg ? (d.compDetalleExtra ? `IMAGEN: ${estImg}` : `SOLICITUD: ${estImg}`) : ''
    ].filter(Boolean).join(' | ');
    setCellValue(doc, 'A36', detalleTxt);
    if (detalleTxt.length > 95) {
      const lineas = Math.ceil(detalleTxt.length / 95);
      ajustarAltoFila(doc, 36, Math.min(72, 16 + lineas * 10));
    }
  }

  // L & M. Diagnósticos Presuntivos y Definitivos (hasta 3 de cada tipo)
  const { presuntivos, definitivos } = resolverDx008PorTipo(d);
  for (let i = 0; i < 3; i++) {
    const r = 41 + i;
    const pre = presuntivos[i] || {};
    const def = definitivos[i] || {};
    setCellValue(doc, `B${r}`, up(pre.desc));
    setCellValue(doc, `AC${r}`, up(pre.cie));
    setCellValue(doc, `AI${r}`, up(def.desc));
    setCellValue(doc, `BJ${r}`, up(def.cie));
  }

  // N. Plan de Tratamiento (7 filas)
  const ttItems = (Array.isArray(d.tratamientoItems) && d.tratamientoItems.some(it => it?.med || it?.via || it?.dosis || it?.pos || it?.dias))
    ? d.tratamientoItems.slice(0, 7)
    : parseTratamientoLineas(d.tratamiento);
  for (let i = 0; i < 7; i++) {
    const r = 47 + i;
    const it = ttItems[i] || {};
    setCellValue(doc, `B${r}`, up(it.med));
    setCellValue(doc, `AH${r}`, up(it.via));
    setCellValue(doc, `AO${r}`, up(it.dosis));
    setCellValue(doc, `AV${r}`, up(it.pos));
    setCellValue(doc, `BG${r}`, up(it.dias));
  }

  // O. Condición al Egreso de Emergencia
  const egrVitalRaw = up(d.egresoVital || '');
  const egrEstadoRaw = up(d.egresoEstado || '');
  const esFallecido = egrVitalRaw === 'FALLECIDO' || egrEstadoRaw === 'FALLECIDO';
  const egrDest = up(d.egresoDestino || '');
  setCellValue(doc, 'I56', (!esFallecido && egrVitalRaw === 'VIVO') ? 'X' : '');
  setCellValue(doc, 'R56', (!esFallecido && egrEstadoRaw === 'ESTABLE') ? 'X' : '');
  setCellValue(doc, 'AA56', (!esFallecido && egrEstadoRaw === 'INESTABLE') ? 'X' : '');
  setCellValue(doc, 'AJ56', esFallecido ? 'X' : '');

  setCellValue(doc, 'AR56', (egrDest === 'ALTA' || egrDest === 'ALTA DEFINITIVA') ? 'X' : '');
  setCellValue(doc, 'AZ56', (egrDest === 'CONSULTA' || egrDest === 'CONSULTA EXTERNA') ? 'X' : '');
  setCellValue(doc, 'BK56', egrDest === 'OBSERVACION' ? 'X' : '');

  setCellValue(doc, 'I57', egrDest === 'HOSPITALIZACION' ? 'X' : '');
  setCellValue(doc, 'R57', egrDest === 'REFERENCIA' ? 'X' : '');
  setCellValue(doc, 'AA57', (egrDest === 'REFERENCIA_INV' || egrDest === 'REFERENCIA INVERSA') ? 'X' : '');
  setCellValue(doc, 'AJ57', egrDest === 'DERIVACION' ? 'X' : '');

  setCellValue(doc, 'AU57', up(d.egresoEstablecimiento));
  setCellValue(doc, 'J58', up(d.egresoObs));
  setCellValue(doc, 'BI59', up(d.diasReposo));
  if (d.diasReposo) ajustarAltoFila(doc, 59, 14);

  // P. Profesional Responsable
  setCellValue(doc, 'A63', d.fechaAtencion || '');
  setCellValue(doc, 'I63', horaFmt);
  setCellValue(doc, 'O63', up(d.primerNombreMed));
  setCellValue(doc, 'AH63', up(d.primerApellidoMed));
  setCellValue(doc, 'AY63', up(d.segundoApellidoMed));
  setCellValue(doc, 'A65', up(d.medicoCedula));
}

/**
 * Procesa la plantilla oficial 008.xlsx localmente inyectando los datos de las secciones A–P.
 */
export async function procesarForm008ExcelLocalmente(d) {
  const arrayBuffer = await obtenerBytesPlantilla('./008.xlsx', 'form_008_xlsx');
  const entries = await leerEntriesZip(arrayBuffer);
  const { setCellValue, parseSheetXml, serializarHojaSegura } = crearContextoXmlExcel();

  const s1Obj = await parseSheetXml(entries, 'xl/worksheets/sheet1.xml');
  if (s1Obj) {
    estamparHoja1Form008(s1Obj.doc, d || {}, setCellValue);
    s1Obj.entry.rawBytes = serializarHojaSegura(s1Obj.doc, s1Obj.rawStr);
  }

  const s2Obj = await parseSheetXml(entries, 'xl/worksheets/sheet2.xml');
  if (s2Obj) {
    estamparHoja2Form008(s2Obj.doc, d || {}, setCellValue);
    s2Obj.entry.rawBytes = serializarHojaSegura(s2Obj.doc, s2Obj.rawStr);
  }

  return await construirZipDesdeEntries(entries);
}

/**
 * Genera el Blob y nombre de archivo sugerido para el Excel del Formulario 008.
 */
export async function generarExcelSolo008Blob(d) {
  const blob = await procesarForm008ExcelLocalmente(d);
  const ced = (d?.cedula || 'SIN_CI').trim();
  const ape = up(d?.primerApellido || 'PACIENTE').replace(/\s+/g, '_');
  return {
    blob,
    fileName: `FORM_008_${ape}_${ced}.xlsx`
  };
}
