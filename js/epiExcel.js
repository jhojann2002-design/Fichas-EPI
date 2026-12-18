// js/epiExcel.js
// Generación local de Fichas EPI en formato Excel (.xlsx ECMA-376)

import {
  calcularSemanaEpidemiologica,
  splitDireccion,
  dividirTextoPorPalabras,
  obtenerBytesPlantilla,
  esFormatoRodriguezZambrano,
  prepararContextoEpiGeneral,
  envolverLineasEstricto,
  calcularEdadExacta
} from './epiUtils.js';

// ============================================================================
// GENERADOR LOCAL ULTRARRÁPIDO DE EXCEL (.XLSX) - FORMATO NUEVO (3 HOJAS)
// ============================================================================
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32Bytes(u8) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) {
    crc = CRC32_TABLE[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

async function inflateRawBytes(compBytes) {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(compBytes);
  writer.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}

async function deflateRawBytes(rawBytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    writer.write(rawBytes);
    writer.close();
    return new Uint8Array(await new Response(cs.readable).arrayBuffer());
  } catch (e) {
    return null;
  }
}

export async function leerEntriesZip(arrayBuffer) {
  const u8 = new Uint8Array(arrayBuffer);
  const dv = new DataView(arrayBuffer);
  let eocdOffset = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Archivo XLSX inválido (EOCD no encontrado).');

  const totalEntries = dv.getUint16(eocdOffset + 10, true);
  let cdOffset = dv.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');
  const entries = [];

  for (let i = 0; i < totalEntries; i++) {
    if (dv.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = dv.getUint16(cdOffset + 10, true);
    const crc = dv.getUint32(cdOffset + 16, true);
    const compSize = dv.getUint32(cdOffset + 20, true);
    const uncompSize = dv.getUint32(cdOffset + 24, true);
    const nameLen = dv.getUint16(cdOffset + 28, true);
    const extraLen = dv.getUint16(cdOffset + 30, true);
    const commentLen = dv.getUint16(cdOffset + 32, true);
    const localHeaderOffset = dv.getUint32(cdOffset + 42, true);
    const name = decoder.decode(u8.subarray(cdOffset + 46, cdOffset + 46 + nameLen));

    const lNameLen = dv.getUint16(localHeaderOffset + 26, true);
    const lExtraLen = dv.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const compData = u8.subarray(dataStart, dataStart + compSize);

    // Ignorar entradas de directorio vacías para cumplir estrictamente la norma OPC ECMA-376
    if (!name.endsWith('/')) {
      entries.push({ name, method, crc, compSize, uncompSize, compData });
    }
    cdOffset += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export async function construirZipDesdeEntries(entries) {
  const encoder = new TextEncoder();
  const fileEntries = entries.filter(entry => !entry.name.endsWith('/'));

  // Comprimir en paralelo todas las hojas/archivos modificados
  const prepared = await Promise.all(fileEntries.map(async (entry) => {
    const nameBytes = encoder.encode(entry.name);
    let method = entry.method;
    let compData = entry.compData;
    let uncompSize = entry.uncompSize;
    let crc = entry.crc;

    if (entry.rawBytes) {
      uncompSize = entry.rawBytes.length;
      crc = crc32Bytes(entry.rawBytes);
      const deflated = await deflateRawBytes(entry.rawBytes);
      if (deflated) {
        method = 8;
        compData = deflated;
      } else {
        method = 0;
        compData = entry.rawBytes;
      }
    }

    return { nameBytes, method, compData, uncompSize, crc };
  }));

  const localParts = [];
  const cdParts = [];
  let offset = 0;

  for (const item of prepared) {
    const { nameBytes, method, compData, uncompSize, crc } = item;
    const compSize = compData.length;
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(localHeader.buffer);
    ldv.setUint32(0, 0x04034b50, true);
    ldv.setUint16(4, 20, true);
    ldv.setUint16(6, 0, true);
    ldv.setUint16(8, method, true);
    ldv.setUint16(10, 0, true);
    ldv.setUint16(12, 0x21, true);
    ldv.setUint32(14, crc, true);
    ldv.setUint32(18, compSize, true);
    ldv.setUint32(22, uncompSize, true);
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(cdHeader.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(8, 0, true);
    cdv.setUint16(10, method, true);
    cdv.setUint16(12, 0, true);
    cdv.setUint16(14, 0x21, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, compSize, true);
    cdv.setUint32(24, uncompSize, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, offset, true);
    cdHeader.set(nameBytes, 46);

    localParts.push(localHeader, compData);
    cdParts.push(cdHeader);
    offset += localHeader.length + compSize;
  }

  let cdSize = 0;
  cdParts.forEach(p => { cdSize += p.length; });

  const eocd = new Uint8Array(22);
  const edv = new DataView(eocd.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(8, cdParts.length, true);
  edv.setUint16(10, cdParts.length, true);
  edv.setUint32(12, cdSize, true);
  edv.setUint32(16, offset, true);

  return new Blob([...localParts, ...cdParts, eocd], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}

export function crearContextoXmlExcel() {
  const decoder = new TextDecoder('utf-8');
  const encoder = new TextEncoder();
  const parser = new DOMParser();
  const serializer = new XMLSerializer();
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

  const colToNum = (col) => {
    let n = 0;
    for (let i = 0; i < col.length; i++) n = n * 26 + (col.charCodeAt(i) - 64);
    return n;
  };
  const splitRef = (ref) => {
    if (!ref) return ['', 0];
    const m = /^([A-Z]+)(\d+)$/.exec(ref);
    return m ? [m[1], parseInt(m[2], 10)] : ['', 0];
  };

  const docIndexCache = new WeakMap();

  const getDocIndex = (doc) => {
    let idx = docIndexCache.get(doc);
    if (idx) return idx;
    const sheetData = doc.getElementsByTagNameNS(NS, 'sheetData')[0];
    const rowMap = new Map();
    const cellMap = new Map();
    if (sheetData) {
      const rows = sheetData.getElementsByTagNameNS(NS, 'row');
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rn = parseInt(row.getAttribute('r'), 10);
        if (!isNaN(rn)) rowMap.set(rn, row);
        const cells = row.getElementsByTagNameNS(NS, 'c');
        for (let j = 0; j < cells.length; j++) {
          const rAttr = cells[j].getAttribute('r');
          if (rAttr) cellMap.set(rAttr, cells[j]);
        }
      }
    }
    idx = { sheetData, rowMap, cellMap };
    docIndexCache.set(doc, idx);
    return idx;
  };

  const getOrCreateCell = (doc, ref) => {
    const idx = getDocIndex(doc);
    const cachedCell = idx.cellMap.get(ref);
    if (cachedCell) return cachedCell;

    const [colStr, rnum] = splitRef(ref);
    const cnum = colToNum(colStr);
    const sheetData = idx.sheetData;

    let targetRow = idx.rowMap.get(rnum) || null;
    if (!targetRow) {
      const rows = sheetData.getElementsByTagNameNS(NS, 'row');
      for (let i = 0; i < rows.length; i++) {
        const rn = parseInt(rows[i].getAttribute('r'), 10);
        if (rn > rnum) {
          targetRow = doc.createElementNS(NS, 'row');
          targetRow.setAttribute('r', String(rnum));
          sheetData.insertBefore(targetRow, rows[i]);
          break;
        }
      }
      if (!targetRow) {
        targetRow = doc.createElementNS(NS, 'row');
        targetRow.setAttribute('r', String(rnum));
        sheetData.appendChild(targetRow);
      }
      idx.rowMap.set(rnum, targetRow);
    }

    const cells = targetRow.getElementsByTagNameNS(NS, 'c');
    for (let i = 0; i < cells.length; i++) {
      const rAttr = cells[i].getAttribute('r');
      if (!rAttr) continue;
      const [cCol] = splitRef(rAttr);
      const ccnum = colToNum(cCol);
      if (ccnum === cnum) {
        idx.cellMap.set(ref, cells[i]);
        return cells[i];
      }
      if (ccnum > cnum) {
        const nc = doc.createElementNS(NS, 'c');
        nc.setAttribute('r', ref);
        targetRow.insertBefore(nc, cells[i]);
        idx.cellMap.set(ref, nc);
        return nc;
      }
    }
    const nc = doc.createElementNS(NS, 'c');
    nc.setAttribute('r', ref);
    targetRow.appendChild(nc);
    idx.cellMap.set(ref, nc);
    return nc;
  };

  const setCellValue = (doc, ref, val, forceType = null) => {
    const c = getOrCreateCell(doc, ref);
    const fEl = c.getElementsByTagNameNS(NS, 'f')[0];
    const strVal = (val === undefined || val === null) ? '' : String(val);

    if (fEl) {
      let vEl = c.getElementsByTagNameNS(NS, 'v')[0];
      if (!vEl) {
        vEl = doc.createElementNS(NS, 'v');
        c.appendChild(vEl);
      }
      vEl.textContent = strVal;
      if (forceType === 'b') c.setAttribute('t', 'b');
      else if (forceType === 'n') c.removeAttribute('t');
      else c.setAttribute('t', 'str');
      return;
    }

    while (c.firstChild) c.removeChild(c.firstChild);
    if (strVal === '') {
      c.removeAttribute('t');
      return;
    }
    if (forceType === 'b') {
      c.setAttribute('t', 'b');
      const vEl = doc.createElementNS(NS, 'v');
      vEl.textContent = (val === true || val === 1 || val === '1') ? '1' : '0';
      c.appendChild(vEl);
    } else if (forceType === 'n' && !isNaN(Number(strVal))) {
      c.removeAttribute('t');
      const vEl = doc.createElementNS(NS, 'v');
      vEl.textContent = String(Number(strVal));
      c.appendChild(vEl);
    } else {
      c.setAttribute('t', 'inlineStr');
      const isEl = doc.createElementNS(NS, 'is');
      const tEl = doc.createElementNS(NS, 't');
      if (strVal.includes('\n') || strVal.startsWith(' ') || strVal.endsWith(' ')) {
        tEl.setAttribute('xml:space', 'preserve');
      }
      tEl.textContent = strVal;
      isEl.appendChild(tEl);
      c.appendChild(isEl);
    }
  };

  const parseSheetXml = async (entries, entryName) => {
    const entry = entries.find(e => e.name === entryName);
    if (!entry) return null;
    const raw = entry.method === 8 ? await inflateRawBytes(entry.compData) : entry.compData;
    const rawStr = decoder.decode(raw);
    const doc = parser.parseFromString(rawStr, 'application/xml');
    return { entry, doc, rawStr };
  };

  const serializarHojaSegura = (doc, rawXmlOriginal) => {
    let xmlOut = serializer.serializeToString(doc);
    const matchOrigOpen = rawXmlOriginal.match(/^[\s\S]*?<worksheet\b[^>]*>/);
    const matchNewOpen = xmlOut.match(/^[\s\S]*?<worksheet\b[^>]*>/);
    if (matchOrigOpen && matchNewOpen) {
      xmlOut = matchOrigOpen[0] + xmlOut.slice(matchNewOpen[0].length);
    } else if (!xmlOut.startsWith('<?xml')) {
      xmlOut = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + xmlOut;
    }
    const matchExtOrig = rawXmlOriginal.match(/<extLst>[\s\S]*?<\/extLst>/);
    const matchExtNew = xmlOut.match(/<extLst>[\s\S]*?<\/extLst>/);
    if (matchExtOrig && matchExtNew) {
      xmlOut = xmlOut.replace(/<extLst>[\s\S]*?<\/extLst>/, matchExtOrig[0]);
    }
    return encoder.encode(xmlOut);
  };

  return { setCellValue, parseSheetXml, serializarHojaSegura };
}

export async function procesarFichaEpiExcelLocalmente(datosObj) {
  if (esFormatoRodriguezZambrano(datosObj?.establecimiento)) {
    return await procesarFichaEpiExcelZambrano(datosObj);
  }
  return await procesarFichaEpiExcelGeneral(datosObj);
}

async function procesarFichaEpiExcelZambrano(datosObj) {
  const arrayBuffer = await obtenerBytesPlantilla('./plantilla_epi_nuevo.xlsx', 'epi_xlsx');
  const entries = await leerEntriesZip(arrayBuffer);
  const { setCellValue, parseSheetXml: parseSheetFromEntries, serializarHojaSegura } = crearContextoXmlExcel();

  const splitYMD = (dStr) => {
    if (!dStr) return ['', '', ''];
    const p = String(dStr).trim().split('-');
    if (p.length !== 3) return ['', '', ''];
    const dNum = parseInt(p[2], 10), mNum = parseInt(p[1], 10), aNum = parseInt(p[0], 10);
    if (isNaN(dNum) || isNaN(mNum) || isNaN(aNum)) return ['', '', ''];
    return [String(dNum), String(mNum), String(aNum)];
  };

  const splitDateDigits = (dStr) => {
    if (!dStr) return { d1: '', d2: '', m1: '', m2: '', ano: '', dia: '', mes: '' };
    const p = String(dStr).trim().split('-');
    if (p.length !== 3) return { d1: '', d2: '', m1: '', m2: '', ano: '', dia: '', mes: '' };
    const dNum = parseInt(p[2], 10);
    const mNum = parseInt(p[1], 10);
    const aNum = parseInt(p[0], 10);
    if (isNaN(dNum) || isNaN(mNum) || isNaN(aNum)) {
      return { d1: '', d2: '', m1: '', m2: '', ano: '', dia: '', mes: '' };
    }
    const diaStr = String(dNum).padStart(2, '0');
    const mesStr = String(mNum).padStart(2, '0');
    const anoStr = String(aNum);
    return {
      d1: diaStr[0],
      d2: diaStr[1],
      m1: mesStr[0],
      m2: mesStr[1],
      dia: String(dNum),
      mes: String(mNum),
      ano: anoStr
    };
  };

  const up = (v) => String(v || '').trim().toUpperCase();
  const ced = String(datosObj.cedula || '').trim();
  const hc = String(datosObj.historia_clinica || '').trim();
  const ape1 = up(datosObj.primer_apellido);
  const ape2 = up(datosObj.segundo_apellido);
  const nom1 = up(datosObj.primer_nombre);
  const nom2 = up(datosObj.segundo_nombre);

  const [fnDia, fnMes, fnAno] = splitYMD(datosObj.fecha_nacimiento);
  const [faDia, faMes, faAno] = splitYMD(datosObj.fecha_atencion);
  const [fsDia, fsMes, fsAno] = splitYMD(datosObj.fecha_inicio_sintomas);
  const [ffDia, ffMes, ffAno] = splitYMD(datosObj.fecha_fallecimiento);
  const [fmDia, fmMes, fmAno] = splitYMD(datosObj.fecha_muestra);

  const faDig = splitDateDigits(datosObj.fecha_atencion);
  const fsDig = splitDateDigits(datosObj.fecha_inicio_sintomas);
  const frDig = splitDateDigits(datosObj.fecha_sintoma_relevante);
  const fhDig = splitDateDigits(datosObj.fecha_hosp);
  const ffDig = splitDateDigits(datosObj.fecha_fallecimiento);
  const fvDig = splitDateDigits(datosObj.fecha_ultima_dosis);
  const fvdDig = splitDateDigits(datosObj.fecha_desde);
  const fvhDig = splitDateDigits(datosObj.fecha_hasta);
  const fcDig = splitDateDigits(datosObj.fecha_contacto);

  const { anos: edadAnos, meses: edadMeses, dias: edadDias } = calcularEdadExacta(datosObj.fecha_nacimiento, datosObj.fecha_atencion);

  const semanaEpi = calcularSemanaEpidemiologica(datosObj.fecha_inicio_sintomas || datosObj.fecha_atencion);
  const instUp = up(datosObj.institucion);
  const estabUp = up(datosObj.establecimiento);
  const provEstUp = up(datosObj.prov_establecimiento);
  const cantEstUp = up(datosObj.canton_establecimiento);
  const parrEstUp = up(datosObj.parroquia_establecimiento);
  const sexoUp = up(datosObj.sexo);
  const embUp = sexoUp === 'MASCULINO' ? 'NO' : up(datosObj.embarazada || 'NO');
  const semGest = (sexoUp !== 'MASCULINO' && embUp === 'SI') ? String(datosObj.semanas_gestacion || '').trim() : '';
  const lugarProbInfeccion = up(datosObj.lugar_viaje || datosObj.canton_residencia || datosObj.canton_establecimiento);
  const condEgUp = up(datosObj.condicion_egreso);
  const esFallecido = condEgUp === 'FALLECIDO' || condEgUp === 'MUERTO';

  const parseSheetXml = (entryName) => parseSheetFromEntries(entries, entryName);

  const s1Obj = await parseSheetXml('xl/worksheets/sheet1.xml'); // Epi individual
  const s2Obj = await parseSheetXml('xl/worksheets/sheet2.xml'); // Clinica Epidemiolo
  const s3Obj = await parseSheetXml('xl/worksheets/sheet3.xml'); // Hoja Posterior

  const todosContactos = [...(datosObj.contactos || []), ...(datosObj.contactos_12_14 || [])].slice(0, 18);
  let totalSintomaticos = 0;
  todosContactos.forEach(c => { if (up(c?.enfermo) === 'SI') totalSintomaticos++; });

  const expNinguno = Boolean(datosObj.exp_ninguno);
  const procAguaVal = datosObj.procedencia_agua === 'Otro' ? up(datosObj.procedencia_agua_otro) : up(datosObj.procedencia_agua);
  const tipoExpVal = datosObj.tipo_exposicion === 'Otras' ? up(datosObj.tipo_exposicion_otro) : up(datosObj.tipo_exposicion);
  const caracSignosTxt = up(datosObj.aplica_caracterizar_signos) === 'SI' ? up(datosObj.caracterizar_signos) : '';

  // -------------------------------------------------------------------------
  // 1. HOJA 1: Epi individual
  // -------------------------------------------------------------------------
  if (s1Obj) {
    const d1 = s1Obj.doc;
    setCellValue(d1, 'W9', semanaEpi);
    setCellValue(d1, 'C13', (instUp === 'MSP' || instUp.includes('SALUD PÚBLICA') || instUp.includes('SALUD PUBLICA')) ? 'X' : '');
    setCellValue(d1, 'D13', (instUp === 'IESS' || instUp.includes('SEGURIDAD SOCIAL')) ? 'X' : '');
    setCellValue(d1, 'E13', (instUp === 'FFAA' || instUp === 'ISSFA' || instUp.includes('FUERZAS ARMADAS')) ? 'X' : '');
    setCellValue(d1, 'F13', (instUp === 'POL' || instUp === 'ISSPOL' || instUp.includes('POLIC')) ? 'X' : '');
    setCellValue(d1, 'G13', (instUp.includes('JBG') || instUp.includes('BENEFICENCIA')) ? 'X' : '');
    setCellValue(d1, 'H13', (instUp === 'MEC' || instUp.includes('EDUCAC')) ? 'X' : '');
    setCellValue(d1, 'I13', instUp === 'DRS' ? 'X' : '');
    setCellValue(d1, 'J13', instUp.includes('PRIV') ? 'X' : '');
    setCellValue(d1, 'K13', (instUp === 'ONG' || instUp.includes('FUNDAC')) ? 'X' : '');

    setCellValue(d1, 'S12', estabUp);
    setCellValue(d1, 'E15', provEstUp);
    setCellValue(d1, 'K15', cantEstUp);
    setCellValue(d1, 'R15', parrEstUp);
    setCellValue(d1, 'F18', faDia);
    setCellValue(d1, 'H18', faMes);
    setCellValue(d1, 'J18', faAno);
    setCellValue(d1, 'R18', up(datosObj.medico_tratante));

    setCellValue(d1, 'C21', ape1);
    setCellValue(d1, 'F21', ape2);
    setCellValue(d1, 'I21', nom1);
    setCellValue(d1, 'K21', nom2);
    setCellValue(d1, 'Q21', ced);
    setCellValue(d1, 'I24', hc);
    setCellValue(d1, 'Q24', up(datosObj.nacionalidad));

    setCellValue(d1, 'D26', sexoUp === 'MASCULINO' ? 'X' : '');
    setCellValue(d1, 'F26', sexoUp === 'FEMENINO' ? 'X' : '');
    setCellValue(d1, 'M26', fnDia);
    setCellValue(d1, 'N26', fnMes);
    setCellValue(d1, 'O26', fnAno);
    setCellValue(d1, 'S26', edadAnos);
    setCellValue(d1, 'U26', edadMeses);
    setCellValue(d1, 'W26', edadDias);

    setCellValue(d1, 'F29', up(datosObj.prov_residencia));
    setCellValue(d1, 'K29', up(datosObj.canton_residencia));
    setCellValue(d1, 'O29', up(datosObj.parroquia_residencia));
    const dirCompletaS1 = [up(datosObj.direccion), up(datosObj.parroquia_residencia)].filter(Boolean).join(' - ');
    setCellValue(d1, 'F31', dirCompletaS1);
    setCellValue(d1, 'T32', datosObj.telefono || '');
    setCellValue(d1, 'F35', lugarProbInfeccion);

    setCellValue(d1, 'F39', fsDia);
    setCellValue(d1, 'H39', fsMes);
    setCellValue(d1, 'J39', fsAno);
    setCellValue(d1, 'Q40', up(datosObj.diagnostico_cie10));

    setCellValue(d1, 'G42', (sexoUp !== 'MASCULINO' && embUp === 'SI') ? 'X' : '');
    setCellValue(d1, 'I42', (sexoUp !== 'MASCULINO' && embUp === 'NO') ? 'X' : '');
    setCellValue(d1, 'R42', semGest);

    const muestraSi = up(datosObj.muestra) === 'SI';
    setCellValue(d1, 'G45', muestraSi ? 'X' : '');
    setCellValue(d1, 'I45', up(datosObj.muestra) === 'NO' ? 'X' : '');
    setCellValue(d1, 'O46', muestraSi ? up(datosObj.tipo_muestra) : '');
    setCellValue(d1, 'S46', muestraSi ? fmDia : '');
    setCellValue(d1, 'U46', muestraSi ? fmMes : '');
    setCellValue(d1, 'W46', muestraSi ? fmAno : '');
    // Punto 22: Nombre y ubicación del laboratorio va en la línea combinada B48:K48 (debajo de la etiqueta B47)
    setCellValue(d1, 'G47', '');
    setCellValue(d1, 'B48', muestraSi ? (estabUp || instUp) : '');
    setCellValue(d1, 'C52', muestraSi ? up(datosObj.tipo_muestra) : '');
    setCellValue(d1, 'I52', muestraSi ? fmDia : '');
    setCellValue(d1, 'J52', muestraSi ? fmMes : '');
    setCellValue(d1, 'K52', muestraSi ? fmAno : '');
    setCellValue(d1, 'M52', (muestraSi && up(datosObj.muestra_adecuada) === 'SI') ? 'X' : '');
    setCellValue(d1, 'N52', (muestraSi && up(datosObj.muestra_adecuada) === 'NO') ? 'X' : '');

    const resUp = up(datosObj.resultado);
    setCellValue(d1, 'F56', (muestraSi && resUp === 'POSITIVO') ? 'X' : '');
    setCellValue(d1, 'J56', (muestraSi && resUp === 'NEGATIVO') ? 'X' : '');
    setCellValue(d1, 'N56', (muestraSi && resUp === 'DUDOSO') ? 'X' : '');
    setCellValue(d1, 'T56', muestraSi ? up(datosObj.agente) : '');
    setCellValue(d1, 'T57', muestraSi ? up(datosObj.tecnica) : '');
    setCellValue(d1, 'D58', up(datosObj.obs_epidemiologicas));

    // Puntos 26 y 27 quedan vacíos para Epidemiología
    setCellValue(d1, 'G60', '');
    setCellValue(d1, 'F62', '');
    setCellValue(d1, 'H62', '');
    setCellValue(d1, 'J62', '');
    setCellValue(d1, 'R62', String(totalSintomaticos), 'n');

    const hospUp = up(datosObj.hospitalizado);
    const uciUp = up(datosObj.ingreso_uci);
    setCellValue(d1, 'I65', (hospUp === 'NO' && datosObj.fecha_atencion) ? 'X' : '');
    setCellValue(d1, 'I66', (hospUp === 'SI' && uciUp !== 'SI') ? 'X' : '');
    setCellValue(d1, 'I67', (hospUp === 'SI' && uciUp === 'SI') ? 'X' : '');

    setCellValue(d1, 'W65', condEgUp === 'VIVO' ? 'X' : '');
    setCellValue(d1, 'W66', condEgUp === 'CON DISCAPACIDAD' ? 'X' : '');
    setCellValue(d1, 'W67', esFallecido ? 'X' : '');
    setCellValue(d1, 'S69', esFallecido ? ffDia : '');
    setCellValue(d1, 'U69', esFallecido ? ffMes : '');
    setCellValue(d1, 'W69', esFallecido ? ffAno : '');

    const confUp = up(datosObj.confirmado_por);
    const esConfZ = resUp === 'POSITIVO' || confUp !== '';
    setCellValue(d1, 'J78', esConfZ ? 'X' : '');
    setCellValue(d1, 'O78', (!esConfZ && resUp === 'NEGATIVO') ? 'X' : '');
    setCellValue(d1, 'U78', (!esConfZ && (resUp === 'DUDOSO' || resUp === 'NO CONCLUYENTE')) ? 'X' : '');
    setCellValue(d1, 'H80', confUp.includes('LAB') ? 'X' : '');
    setCellValue(d1, 'H82', confUp.includes('CL') ? 'X' : '');
    setCellValue(d1, 'H84', confUp.includes('NEXO') ? 'X' : '');
    setCellValue(d1, 'R80', '');
    setCellValue(d1, 'P82', '');
    setCellValue(d1, 'Q82', '');
    setCellValue(d1, 'R82', '');
    setCellValue(d1, 'Q84', '');

    s1Obj.entry.rawBytes = serializarHojaSegura(d1, s1Obj.rawStr);
  }

  // -------------------------------------------------------------------------
  // 2. HOJA 2: Clinica Epidemiolo
  // -------------------------------------------------------------------------
  if (s2Obj) {
    const d2 = s2Obj.doc;
    setCellValue(d2, 'N5', up(datosObj.diagnostico_cie10));
    setCellValue(d2, 'H7', estabUp);
    setCellValue(d2, 'Y7', faDig.dia ? faDig.dia.padStart(2, '0') : '');
    setCellValue(d2, 'AA7', faDig.mes ? faDig.mes.padStart(2, '0') : '');
    setCellValue(d2, 'AC7', faDig.ano);
    setCellValue(d2, 'G9', provEstUp);
    setCellValue(d2, 'P9', cantEstUp);
    setCellValue(d2, 'X9', parrEstUp);

    setCellValue(d2, 'D12', ape1);
    setCellValue(d2, 'J12', ape2);
    setCellValue(d2, 'P12', nom1);
    setCellValue(d2, 'T12', nom2);
    setCellValue(d2, 'AC12', sexoUp === 'MASCULINO' ? 'X' : '');
    setCellValue(d2, 'AD12', sexoUp === 'FEMENINO' ? 'X' : '');

    // Punto 6: Edad en DÍAS (D15, E15) | MESES (F15, G15) | AÑOS (H15:I15)
    const edDiaPad = edadDias !== '' ? edadDias.padStart(2, '0') : '';
    const edMesPad = edadMeses !== '' ? edadMeses.padStart(2, '0') : '';
    setCellValue(d2, 'D15', edDiaPad);
    setCellValue(d2, 'F15', edMesPad);
    setCellValue(d2, 'H15', edadAnos);

    setCellValue(d2, 'P15', up(datosObj.estado_civil));
    setCellValue(d2, 'AA15', up(datosObj.escolaridad));
    setCellValue(d2, 'D18', up(datosObj.ocupacion));
    setCellValue(d2, 'Z18', datosObj.telefono || '');
    setCellValue(d2, 'G20', up(datosObj.prov_residencia));
    setCellValue(d2, 'P20', up(datosObj.canton_residencia));
    setCellValue(d2, 'X20', up(datosObj.parroquia_residencia));
    const dirPartsS2 = splitDireccion(datosObj.direccion, 55);
    setCellValue(d2, 'G23', up(dirPartsS2.l1));
    setCellValue(d2, 'G24', up(dirPartsS2.l2 || datosObj.parroquia_residencia));
    const repNomZambrano = up(datosObj.nombre_madre) || [up(datosObj.rep_primer_apellido), up(datosObj.rep_segundo_apellido), up(datosObj.rep_primer_nombre), up(datosObj.rep_segundo_nombre)].filter(Boolean).join(' ');
    setCellValue(d2, 'J26', repNomZambrano);

    setCellValue(d2, 'P28', datosObj.hora_inicio_sintomas || '');
    setCellValue(d2, 'R28', fsDig.dia ? fsDig.dia.padStart(2, '0') : '');
    setCellValue(d2, 'T28', fsDig.mes ? fsDig.mes.padStart(2, '0') : '');
    setCellValue(d2, 'V28', fsDig.ano);
    // H31 contiene la etiqueta impresa "relevante"; el valor va en la celda combinada J31:N31
    setCellValue(d2, 'J31', up(datosObj.cual_sintoma));
    setCellValue(d2, 'P31', datosObj.hora_sintoma_relevante || '');
    setCellValue(d2, 'R31', frDig.dia ? frDig.dia.padStart(2, '0') : '');
    setCellValue(d2, 'T31', frDig.mes ? frDig.mes.padStart(2, '0') : '');
    setCellValue(d2, 'V31', frDig.ano);
    setCellValue(d2, 'AB31', datosObj.num_dias_sintomas || '');

    const mapSintomasS2 = {
      J34: 'adenopatias', J35: 'alt_neuro_periferico', J36: 'alt_neuro_central', J37: 'anorexia',
      J38: 'apnea', J39: 'artralgia', J40: 'ascitis', J41: 'cefalea',
      Q34: 'cianosis', Q35: 'convulsiones', Q36: 'deshidratacion', Q37: 'diarrea',
      Q38: 'dif_respiratoria', Q39: 'dolor_abdominal', Q40: 'dolor_garganta', Q41: 'erupcion',
      X34: 'escalofrios', X35: 'espasmo', X36: 'estridor', X37: 'fiebre',
      X38: 'ictericia', X39: 'mialgias', X40: 'nauseas', X41: 'paralisis',
      AD34: 'prurito', AD35: 'rigidez', AD36: 'sangrados', AD37: 'tos',
      AD38: 'trismus', AD39: 'vision_borrosa'
    };
    Object.entries(mapSintomasS2).forEach(([cellRef, key]) => {
      setCellValue(d2, cellRef, datosObj[key] ? 'X' : '');
    });

    const otrosSigArr = [
      up(datosObj.otros_signos),
      datosObj.sudoracion ? 'SUDORACIÓN NOCTURNA' : '',
      datosObj.oncocercomas ? 'ONCOCERCOMAS' : ''
    ].filter(Boolean);
    setCellValue(d2, 'G42', otrosSigArr.join(', '));

    // Punto 14: Celda unificada C45:AD49 para Caracterizar signos/síntomas
    setCellValue(d2, 'C45', caracSignosTxt);

    const tratSi = up(datosObj.recibio_tratamiento) === 'SI';
    setCellValue(d2, 'H51', tratSi ? 'X' : '');
    setCellValue(d2, 'K51', up(datosObj.recibio_tratamiento) === 'NO' ? 'X' : '');
    setCellValue(d2, 'Q51', tratSi ? up(datosObj.especificar_tratamiento) : '');
    const evoUp = up(datosObj.evolucion);
    setCellValue(d2, 'K53', (evoUp === 'MEJORÓ' || evoUp === 'MEJORO') ? 'X' : '');
    setCellValue(d2, 'K54', evoUp === 'IGUALES CONDICIONES' ? 'X' : '');
    setCellValue(d2, 'K55', (evoUp === 'EMPEORÓ' || evoUp === 'EMPEORO') ? 'X' : '');
    const lugTUp = up(datosObj.lugar_tratamiento);
    setCellValue(d2, 'AD53', (tratSi && lugTUp === 'UNIDADES DE SALUD DEL MSP') ? 'X' : '');
    setCellValue(d2, 'T54', (tratSi && lugTUp === 'DOMICILIO') ? 'X' : '');
    setCellValue(d2, 'AD54', (tratSi && lugTUp.includes('SECTOR P')) ? 'X' : '');
    setCellValue(d2, 'T55', (tratSi && lugTUp === 'FARMACIA') ? 'X' : '');
    setCellValue(d2, 'AD55', (tratSi && lugTUp === 'UNIDADES DE SALUD PRIVADAS') ? 'X' : '');

    const hospSi = up(datosObj.hospitalizado) === 'SI';
    setCellValue(d2, 'F57', hospSi ? 'X' : '');
    setCellValue(d2, 'I57', up(datosObj.hospitalizado) === 'NO' ? 'X' : '');
    setCellValue(d2, 'Q57', hospSi && fhDig.dia ? fhDig.dia.padStart(2, '0') : '');
    setCellValue(d2, 'S57', hospSi && fhDig.mes ? fhDig.mes.padStart(2, '0') : '');
    setCellValue(d2, 'U57', hospSi ? fhDig.ano : '');
    setCellValue(d2, 'Y57', hospSi ? (up(datosObj.hc_hosp) || up(datosObj.historia_clinica)) : '');
    setCellValue(d2, 'AC57', hospSi ? up(datosObj.servicio_hosp) : '');
    setCellValue(d2, 'F60', hospSi ? up(datosObj.nombre_hospital) : '');
    setCellValue(d2, 'W60', (hospSi && up(datosObj.ingreso_uci) === 'SI') ? 'X' : '');
    setCellValue(d2, 'Z60', (hospSi && up(datosObj.ingreso_uci) === 'NO') ? 'X' : '');

    setCellValue(d2, 'H62', condEgUp === 'VIVO' ? 'X' : '');
    setCellValue(d2, 'L62', esFallecido ? 'X' : '');
    setCellValue(d2, 'X62', esFallecido && ffDig.dia ? ffDig.dia.padStart(2, '0') : '');
    setCellValue(d2, 'Z62', esFallecido && ffDig.mes ? ffDig.mes.padStart(2, '0') : '');
    setCellValue(d2, 'AB62', esFallecido ? ffDig.ano : '');

    const vacUp = up(datosObj.antecedente_vacunal);
    setCellValue(d2, 'H64', vacUp === 'SI' ? 'X' : '');
    setCellValue(d2, 'K64', vacUp === 'NO' ? 'X' : '');
    setCellValue(d2, 'P64', vacUp === 'DESCONOCE' ? 'X' : '');
    const mapVacS2 = {
      D66: 'bcg', G66: 'hb', J66: 'rota', N66: 'opv',
      Q66: 'penta', U66: 'influenza', AA66: 'neumococo_conj', AD66: 'sr',
      D68: 'fa', G68: 'dt', J68: 'dpt', N68: 'dt_adulto',
      Q68: 'srp', U68: 'varicela', AA68: 'neumococo_poli'
    };
    Object.entries(mapVacS2).forEach(([cRef, k]) => {
      setCellValue(d2, cRef, (vacUp === 'SI' && datosObj[k]) ? 'X' : '');
    });
    setCellValue(d2, 'AC68', (vacUp === 'SI' && datosObj.otras_vacunas) ? `OTRAS: ${up(datosObj.otras_vacunas)}` : '');
    setCellValue(d2, 'E70', (vacUp === 'SI' && fvDig.dia) ? fvDig.dia.padStart(2, '0') : '');
    setCellValue(d2, 'G70', (vacUp === 'SI' && fvDig.mes) ? fvDig.mes.padStart(2, '0') : '');
    setCellValue(d2, 'I70', vacUp === 'SI' ? fvDig.ano : '');

    // Punto 22: No. de dosis recibidas tiene 2 casillas de 1 dígito (Y70 y Z70)
    const numDosisStr = vacUp === 'SI' ? up(datosObj.num_dosis) : '';
    if (numDosisStr) {
      if (numDosisStr.length === 1) {
        setCellValue(d2, 'Y70', '0');
        setCellValue(d2, 'Z70', numDosisStr);
      } else {
        setCellValue(d2, 'Y70', numDosisStr[0]);
        setCellValue(d2, 'Z70', numDosisStr[1]);
      }
    } else {
      setCellValue(d2, 'Y70', '');
      setCellValue(d2, 'Z70', '');
    }

    const fInfoUp = vacUp === 'SI' ? up(datosObj.fuente_info) : '';
    setCellValue(d2, 'N72', fInfoUp.includes('TARJETA') ? 'X' : '');
    setCellValue(d2, 'S72', fInfoUp.includes('REGISTRO') ? 'X' : '');
    setCellValue(d2, 'Y72', fInfoUp === 'VERBAL' ? 'X' : '');

    setCellValue(d2, 'I74', (!expNinguno && (datosObj.exp_animal_vivo || datosObj.exp_animal_muerto)) ? 'X' : '');
    setCellValue(d2, 'P74', (!expNinguno && datosObj.exp_persona_sint) ? 'X' : '');
    setCellValue(d2, 'T74', (!expNinguno && datosObj.exp_alimentos) ? 'X' : '');
    setCellValue(d2, 'Y74', (!expNinguno && datosObj.exp_agua_suelo) ? 'X' : '');
    setCellValue(d2, 'AD74', (!expNinguno && datosObj.exp_basurales) ? 'X' : '');
    setCellValue(d2, 'I76', (!expNinguno && datosObj.exp_metanol) ? 'X' : '');
    setCellValue(d2, 'P76', (!expNinguno && datosObj.exp_metales_pesados) ? 'X' : '');
    setCellValue(d2, 'T76', (!expNinguno && datosObj.exp_solventes) ? 'X' : '');
    setCellValue(d2, 'Y76', (!expNinguno && datosObj.exp_plaguicidas) ? 'X' : '');
    setCellValue(d2, 'AD76', expNinguno ? 'X' : '');
    setCellValue(d2, 'AD78', !expNinguno ? up(datosObj.exp_otros) : '');

    setCellValue(d2, 'C79', !expNinguno ? up(datosObj.lugar_contacto) : '');
    setCellValue(d2, 'J79', !expNinguno ? up(datosObj.forma_contacto) : '');
    setCellValue(d2, 'S79', !expNinguno ? up(datosObj.origen_objeto) : '');
    setCellValue(d2, 'G82', !expNinguno && fcDig.dia ? fcDig.dia.padStart(2, '0') : '');
    setCellValue(d2, 'I82', !expNinguno && fcDig.mes ? fcDig.mes.padStart(2, '0') : '');
    setCellValue(d2, 'K82', !expNinguno ? fcDig.ano : '');
    setCellValue(d2, 'P82', !expNinguno ? (datosObj.hora_contacto || '') : '');

    s2Obj.entry.rawBytes = serializarHojaSegura(d2, s2Obj.rawStr);
  }

  // -------------------------------------------------------------------------
  // 3. HOJA 3: Hoja Posterior
  // -------------------------------------------------------------------------
  if (s3Obj) {
    const d3 = s3Obj.doc;
    const habAgua = !expNinguno && (datosObj.exp_agua_suelo || datosObj.exp_alimentos);
    const esProcStd = ['CASA', 'RESTAURANTE', 'CALLE', 'REUNIÓN SOCIAL', 'REUNION SOCIAL'].includes(procAguaVal);
    setCellValue(d3, 'D4', (habAgua && procAguaVal === 'CASA') ? 'X' : '');
    setCellValue(d3, 'I4', (habAgua && procAguaVal === 'RESTAURANTE') ? 'X' : '');
    setCellValue(d3, 'M4', (habAgua && procAguaVal === 'CALLE') ? 'X' : '');
    setCellValue(d3, 'R4', (habAgua && (procAguaVal === 'REUNIÓN SOCIAL' || procAguaVal === 'REUNION SOCIAL')) ? 'X' : '');
    setCellValue(d3, 'U4', (habAgua && procAguaVal && !esProcStd) ? procAguaVal : '');

    const esTipoStd = ['OCUPACIONAL', 'INTENCIONAL SUICIDA', 'REACCIÓN ADVERSA', 'REACCION ADVERSA', 'ACCIDENTAL', 'INTENCIONAL HOMICIDA', 'DESCONOCIDA'].includes(tipoExpVal);
    setCellValue(d3, 'I6', (!expNinguno && tipoExpVal === 'OCUPACIONAL') ? 'X' : '');
    setCellValue(d3, 'P6', (!expNinguno && tipoExpVal === 'INTENCIONAL SUICIDA') ? 'X' : '');
    setCellValue(d3, 'V6', (!expNinguno && (tipoExpVal === 'REACCIÓN ADVERSA' || tipoExpVal === 'REACCION ADVERSA')) ? 'X' : '');
    setCellValue(d3, 'I8', (!expNinguno && tipoExpVal === 'ACCIDENTAL') ? 'X' : '');
    setCellValue(d3, 'P8', (!expNinguno && tipoExpVal === 'INTENCIONAL HOMICIDA') ? 'X' : '');
    setCellValue(d3, 'V8', (!expNinguno && tipoExpVal === 'DESCONOCIDA') ? 'X' : '');
    if (!expNinguno && tipoExpVal && !esTipoStd) {
      const lineasTipoS3 = dividirTextoPorPalabras(tipoExpVal, 2, 20);
      setCellValue(d3, 'Z6', lineasTipoS3[0] || '');
      setCellValue(d3, 'X8', lineasTipoS3[1] || '');
    } else {
      setCellValue(d3, 'Z6', '');
      setCellValue(d3, 'X8', '');
    }

    setCellValue(d3, 'L10', up(datosObj.transfusion) === 'SI' ? 'X' : '');
    setCellValue(d3, 'O10', up(datosObj.transfusion) === 'NO' ? 'X' : '');
    setCellValue(d3, 'S10', (sexoUp !== 'MASCULINO' && embUp === 'SI') ? 'X' : '');
    setCellValue(d3, 'V10', (sexoUp !== 'MASCULINO' && embUp === 'NO') ? 'X' : '');
    setCellValue(d3, 'AD10', semGest);

    const viajeSi = up(datosObj.realizo_viaje) === 'SI';
    setCellValue(d3, 'J12', viajeSi ? 'X' : '');
    setCellValue(d3, 'L12', up(datosObj.realizo_viaje) === 'NO' ? 'X' : '');
    setCellValue(d3, 'O12', viajeSi ? up(datosObj.lugar_viaje) : '');
    setCellValue(d3, 'Y12', viajeSi && fvdDig.dia ? fvdDig.dia.padStart(2, '0') : '');
    setCellValue(d3, 'Z12', viajeSi && fvdDig.mes ? fvdDig.mes.padStart(2, '0') : '');
    setCellValue(d3, 'AC12', viajeSi ? fvdDig.ano : '');
    setCellValue(d3, 'Y13', viajeSi && fvhDig.dia ? fvhDig.dia.padStart(2, '0') : '');
    setCellValue(d3, 'Z13', viajeSi && fvhDig.mes ? fvhDig.mes.padStart(2, '0') : '');
    setCellValue(d3, 'AC13', viajeSi ? fvhDig.ano : '');

    // Punto 31: Celda unificada C16:AD21 para Caracterizar factores de riesgo
    const partesFactores = [
      (up(datosObj.comorbilidades) === 'SI' && up(datosObj.especificar_comor)) ? `COMORBILIDADES: ${up(datosObj.especificar_comor)}` : '',
      up(datosObj.carac_factores),
      up(datosObj.obs_epidemiologicas)
    ].filter(Boolean).join(' | ');
    setCellValue(d3, 'C16', partesFactores);

    for (let i = 0; i < 18; i++) {
      const r3 = 28 + i;
      const c = todosContactos[i] || {};
      const hasNom = Boolean(c.nombre && String(c.nombre).trim());
      const dirYTel = [up(c.direccion), up(c.lugar)].filter(Boolean).join(' - ');
      const enfermoSi = Boolean(hasNom && up(c.enfermo) === 'SI');
      setCellValue(d3, `C${r3}`, hasNom ? up(c.nombre) : '');
      setCellValue(d3, `I${r3}`, hasNom ? (c.edad || '') : '');
      setCellValue(d3, `J${r3}`, hasNom ? up(c.sexo) : '');
      setCellValue(d3, `L${r3}`, hasNom ? up(c.relacion) : '');
      setCellValue(d3, `P${r3}`, hasNom ? dirYTel : '');
      setCellValue(d3, `U${r3}`, enfermoSi ? 'X' : '');
      setCellValue(d3, `V${r3}`, (hasNom && !enfermoSi) ? 'X' : '');
      setCellValue(d3, `W${r3}`, enfermoSi ? (c.fecha || '') : '');
      setCellValue(d3, `Y${r3}`, enfermoSi ? up(c.obs) : '');
    }

    const muestraSi = up(datosObj.muestra) === 'SI';
    setCellValue(d3, 'J47', muestraSi ? 'X' : '');
    setCellValue(d3, 'L47', up(datosObj.muestra) === 'NO' ? 'X' : '');
    setCellValue(d3, 'U47', (muestraSi && up(datosObj.antes_tratamiento) === 'SI') ? 'X' : '');
    setCellValue(d3, 'W47', (muestraSi && up(datosObj.antes_tratamiento) === 'NO') ? 'X' : '');
    setCellValue(d3, 'F49', muestraSi ? up(datosObj.tipo_muestra) : '');
    const resLabTxt = muestraSi ? [up(datosObj.resultado), up(datosObj.agente), up(datosObj.tecnica)].filter(Boolean).join(' - ') : '';
    setCellValue(d3, 'G51', resLabTxt);

    setCellValue(d3, 'G53', '');
    const confUp = up(datosObj.confirmado_por);
    setCellValue(d3, 'W53', confUp.includes('LAB') ? 'X' : '');
    setCellValue(d3, 'Z53', confUp.includes('CL') ? 'X' : '');
    setCellValue(d3, 'AD53', confUp.includes('NEXO') ? 'X' : '');
    const broteUp = up(datosObj.tipo_caso_brote);
    setCellValue(d3, 'E55', broteUp.includes('AISLADO') ? 'X' : '');
    setCellValue(d3, 'N55', broteUp.includes('BROTE') ? 'X' : '');
    setCellValue(d3, 'H78', up(datosObj.medico_tratante));
    setCellValue(d3, 'D80', faDia);
    setCellValue(d3, 'F80', faMes);
    setCellValue(d3, 'H80', faAno);

    s3Obj.entry.rawBytes = serializarHojaSegura(d3, s3Obj.rawStr);
  }

  return await construirZipDesdeEntries(entries);
}

async function procesarFichaEpiExcelGeneral(datosObj) {
  const arrayBuffer = await obtenerBytesPlantilla('./plantilla_epi_general.xlsx', 'epi_general_xlsx');
  const entries = await leerEntriesZip(arrayBuffer);
  const { setCellValue, parseSheetXml, serializarHojaSegura } = crearContextoXmlExcel();

  const ctx = prepararContextoEpiGeneral(datosObj || {});
  const { up } = ctx;
  const colsCedula = ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'AA', 'AB'];

  const s1Obj = await parseSheetXml(entries, 'xl/worksheets/sheet1.xml'); // EPI_1_INDIVIDUAL
  const s2Obj = await parseSheetXml(entries, 'xl/worksheets/sheet2.xml'); // FICHA CLINICA EPI

  // -------------------------------------------------------------------------
  // 1. HOJA 1: EPI_1_INDIVIDUAL
  // -------------------------------------------------------------------------
  if (s1Obj) {
    const d1 = s1Obj.doc;
    setCellValue(d1, 'Z2', ctx.semanaEpi);

    setCellValue(d1, 'D6', (ctx.instUp === 'MSP' || ctx.instUp.includes('SALUD PUBLICA') || ctx.instUp.includes('SALUD PÚBLICA')) ? 'X' : '');
    setCellValue(d1, 'E6', (ctx.instUp === 'IESS' || ctx.instUp.includes('SEGURIDAD SOCIAL')) ? 'X' : '');
    setCellValue(d1, 'F6', (ctx.instUp === 'FFAA' || ctx.instUp === 'ISSFA' || ctx.instUp.includes('FUERZAS ARMADAS')) ? 'X' : '');
    setCellValue(d1, 'G6', (ctx.instUp === 'POL' || ctx.instUp === 'ISSPOL' || ctx.instUp.includes('POLIC')) ? 'X' : '');
    setCellValue(d1, 'H6', (ctx.instUp.includes('JBG') || ctx.instUp.includes('BENEFICENCIA')) ? 'X' : '');
    setCellValue(d1, 'I6', (ctx.instUp === 'MEC' || ctx.instUp.includes('EDUCAC')) ? 'X' : '');
    setCellValue(d1, 'J6', ctx.instUp === 'DRS' ? 'X' : '');
    setCellValue(d1, 'K6', ctx.instUp.includes('PRIV') ? 'X' : '');
    setCellValue(d1, 'L6', (ctx.instUp === 'ONG' || ctx.instUp.includes('FUNDAC')) ? 'X' : '');

    setCellValue(d1, 'V6', ctx.estabUp);
    setCellValue(d1, 'F8', ctx.zonaNum);
    setCellValue(d1, 'I8', ctx.provEstUp);
    setCellValue(d1, 'O8', ctx.cantEstUp);
    setCellValue(d1, 'S8', ctx.parrEstUp);
    setCellValue(d1, 'X8', ctx.distrito);

    // 4. Fecha de atención y 5. Fecha de notificación (misma fecha de atención)
    setCellValue(d1, 'G11', ctx.fa.diaPad);
    setCellValue(d1, 'I11', ctx.fa.mesPad);
    setCellValue(d1, 'K11', ctx.fa.ano);
    setCellValue(d1, 'U11', ctx.fa.diaPad);
    setCellValue(d1, 'W11', ctx.fa.mesPad);
    setCellValue(d1, 'Y11', ctx.fa.ano);

    setCellValue(d1, 'G13', ctx.medicoNombre);
    setCellValue(d1, 'S13', ctx.medicoCargo);

    // 8-9. Datos del paciente + cédula digito por digito
    setCellValue(d1, 'D16', ctx.ape1);
    setCellValue(d1, 'G16', ctx.ape2);
    setCellValue(d1, 'J16', ctx.nom1);
    setCellValue(d1, 'M16', ctx.nom2);
    colsCedula.forEach((col, idx) => {
      setCellValue(d1, `${col}16`, ctx.ced[idx] || '');
    });

    setCellValue(d1, 'H18', ctx.hc);
    setCellValue(d1, 'S18', up(datosObj.nacionalidad));

    setCellValue(d1, 'D20', ctx.sexoUp === 'MASCULINO' ? 'X' : '');
    setCellValue(d1, 'F20', ctx.sexoUp === 'FEMENINO' ? 'X' : '');
    setCellValue(d1, 'O20', ctx.fn.diaPad);
    setCellValue(d1, 'P20', ctx.fn.mesPad);
    setCellValue(d1, 'Q20', ctx.fn.ano);
    setCellValue(d1, 'W20', ctx.edadAnos);
    setCellValue(d1, 'Y20', ctx.edadMeses);
    setCellValue(d1, 'AA20', ctx.edadDias);

    setCellValue(d1, 'F22', up(datosObj.ocupacion));
    setCellValue(d1, 'T22', up(datosObj.etnia));

    // 17-18. Representante (nombre dividido en 4 casillas + cédula)
    setCellValue(d1, 'D24', ctx.repNomParts.ape1);
    setCellValue(d1, 'G24', ctx.repNomParts.ape2);
    setCellValue(d1, 'J24', ctx.repNomParts.nom1);
    setCellValue(d1, 'M24', ctx.repNomParts.nom2);
    colsCedula.forEach((col, idx) => {
      setCellValue(d1, `${col}24`, ctx.cedRep[idx] || '');
    });

    // 19-23. Residencia y lugar probable de infección
    setCellValue(d1, 'F27', ctx.paisRes);
    setCellValue(d1, 'K27', ctx.provRes);
    setCellValue(d1, 'Q27', ctx.cantRes);
    setCellValue(d1, 'U27', ctx.parrRes);
    setCellValue(d1, 'E29', ctx.dirCompletaRes);
    setCellValue(d1, 'X29', datosObj.telefono || '');

    setCellValue(d1, 'G31', ctx.paisProb);
    setCellValue(d1, 'K31', ctx.provProb);
    setCellValue(d1, 'Q31', ctx.cantProb);
    setCellValue(d1, 'U31', ctx.parrProb);
    setCellValue(d1, 'E33', ctx.dirProb);

    // 24-26. Viaje
    setCellValue(d1, 'F35', ctx.viajeSi ? 'X' : '');
    setCellValue(d1, 'H35', up(datosObj.realizo_viaje) === 'NO' ? 'X' : '');
    setCellValue(d1, 'N35', ctx.viajeSi ? ctx.lugarViajeUp : '');
    setCellValue(d1, 'W35', ctx.viajeSi ? ctx.fvd.diaPad : '');
    setCellValue(d1, 'Y35', ctx.viajeSi ? ctx.fvd.mesPad : '');
    setCellValue(d1, 'AA35', ctx.viajeSi ? ctx.fvd.ano : '');

    // 27-28. Inicio síntomas y Diagnóstico
    setCellValue(d1, 'G37', ctx.fs.diaPad);
    setCellValue(d1, 'I37', ctx.fs.mesPad);
    setCellValue(d1, 'K37', ctx.fs.ano);
    setCellValue(d1, 'Q38', up(datosObj.diagnostico_cie10));

    // 29-35. Vacunas, ESAVI y Embarazo
    const vacUp = up(datosObj.antecedente_vacunal);
    setCellValue(d1, 'G41', vacUp === 'SI' ? 'X' : '');
    setCellValue(d1, 'I41', vacUp === 'NO' ? 'X' : '');
    setCellValue(d1, 'M41', vacUp === 'DESCONOCE' ? 'X' : '');

    setCellValue(d1, 'R41', (ctx.esaviAplica && ctx.esaviGraveUp === 'SI') ? 'X' : '');
    setCellValue(d1, 'T41', (ctx.esaviAplica && ctx.esaviGraveUp === 'NO') ? 'X' : '');

    setCellValue(d1, 'E43', vacUp === 'SI' ? ctx.vacunasLista : '');
    setCellValue(d1, 'M43', vacUp === 'SI' ? up(datosObj.num_dosis) : '');
    setCellValue(d1, 'S43', vacUp === 'SI' ? ctx.fv.diaPad : '');
    setCellValue(d1, 'U43', vacUp === 'SI' ? ctx.fv.mesPad : '');
    setCellValue(d1, 'W43', vacUp === 'SI' ? ctx.fv.ano : '');

    setCellValue(d1, 'G45', (ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'SI') ? 'X' : '');
    setCellValue(d1, 'I45', (ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'NO') ? 'X' : '');
    setCellValue(d1, 'U45', ctx.semGest);

    // 36-38. Muestra laboratorio (preservar prefijo "1.-")
    const tipoMuestraUp = ctx.muestraSi ? up(datosObj.tipo_muestra) : '';
    setCellValue(d1, 'F48', ctx.muestraSi ? 'X' : '');
    setCellValue(d1, 'H48', up(datosObj.muestra) === 'NO' ? 'X' : '');
    setCellValue(d1, 'J49', tipoMuestraUp ? `1.- ${tipoMuestraUp}` : '');
    setCellValue(d1, 'Q49', ctx.muestraSi ? ctx.fm.diaPad : '');
    setCellValue(d1, 'S49', ctx.muestraSi ? ctx.fm.mesPad : '');
    setCellValue(d1, 'U49', ctx.muestraSi ? ctx.fm.ano : '');
    setCellValue(d1, 'W49', ctx.muestraSi ? ctx.fm.diaPad : '');
    setCellValue(d1, 'Y49', ctx.muestraSi ? ctx.fm.mesPad : '');
    setCellValue(d1, 'AA49', ctx.muestraSi ? ctx.fm.ano : '');
    setCellValue(d1, 'C51', ctx.muestraSi ? (ctx.estabUp || ctx.instUp) : '');
    setCellValue(d1, 'J53', ctx.muestraSi ? ctx.medicoNombre : '');
    setCellValue(d1, 'T53', '');

    // 39-42. Recepción y Resultado laboratorio (preservar prefijo "1.")
    setCellValue(d1, 'C57', tipoMuestraUp ? `1. ${tipoMuestraUp}` : '');
    setCellValue(d1, 'H57', ctx.muestraSi ? ctx.fm.diaPad : '');
    setCellValue(d1, 'J57', ctx.muestraSi ? ctx.fm.mesPad : '');
    setCellValue(d1, 'L57', ctx.muestraSi ? ctx.fm.ano : '');
    setCellValue(d1, 'N57', (ctx.muestraSi && up(datosObj.muestra_adecuada) === 'SI') ? 'X' : '');
    setCellValue(d1, 'O57', (ctx.muestraSi && up(datosObj.muestra_adecuada) === 'NO') ? 'X' : '');

    setCellValue(d1, 'F62', (ctx.muestraSi && ctx.resUp === 'POSITIVO') ? 'X' : '');
    setCellValue(d1, 'J62', (ctx.muestraSi && ctx.resUp === 'NEGATIVO') ? 'X' : '');
    setCellValue(d1, 'O62', (ctx.muestraSi && (ctx.resUp === 'DUDOSO' || ctx.resUp === 'INDETERMINADO')) ? 'X' : '');
    setCellValue(d1, 'H63', (ctx.muestraSi && ctx.resUp === 'NO PROCESADA') ? 'X' : '');
    setCellValue(d1, 'U62', ctx.muestraSi ? up(datosObj.agente) : '');
    setCellValue(d1, 'U63', ctx.muestraSi ? up(datosObj.tecnica) : '');
    setCellValue(d1, 'E64', up(datosObj.obs_epidemiologicas));

    // 43-45. Investigación (43 y 44 quedan vacíos para Epidemiología)
    setCellValue(d1, 'AB66', String(ctx.totalSintomaticos), 'n');

    // 46-48. Evolución y Condición final
    setCellValue(d1, 'J69', (ctx.hospUp === 'NO' && datosObj.fecha_atencion) ? 'X' : '');
    setCellValue(d1, 'J70', (ctx.hospUp === 'SI' && ctx.uciUp !== 'SI') ? 'X' : '');
    setCellValue(d1, 'J71', (ctx.hospUp === 'SI' && ctx.uciUp === 'SI') ? 'X' : '');

    setCellValue(d1, 'Z69', ctx.condEgUp === 'VIVO' ? 'X' : '');
    setCellValue(d1, 'Z70', ctx.condEgUp === 'CON DISCAPACIDAD' ? 'X' : '');
    setCellValue(d1, 'Z71', ctx.esFallecido ? 'X' : '');
    setCellValue(d1, 'L72', ctx.esFallecido ? ctx.ff.diaPad : '');
    setCellValue(d1, 'N72', ctx.esFallecido ? ctx.ff.mesPad : '');
    setCellValue(d1, 'P72', ctx.esFallecido ? ctx.ff.ano : '');

    // 49-55. Cierre del caso (50 y cierre final vacíos para Epidemiología)
    const esConfG1 = ctx.resUp === 'POSITIVO' || ctx.confUp !== '';
    setCellValue(d1, 'I74', esConfG1 ? 'X' : '');
    setCellValue(d1, 'L74', (!esConfG1 && ctx.resUp === 'NEGATIVO') ? 'X' : '');
    setCellValue(d1, 'P74', (!esConfG1 && (ctx.resUp === 'DUDOSO' || ctx.resUp === 'NO CONCLUYENTE')) ? 'X' : '');
    setCellValue(d1, 'T74', '');

    setCellValue(d1, 'F76', (ctx.hepAplica && ctx.hepExpoUp.includes('CON RIESGO')) ? 'X' : '');
    setCellValue(d1, 'I76', (ctx.hepAplica && ctx.hepExpoUp.includes('SIN RIESGO')) ? 'X' : '');
    setCellValue(d1, 'S76', '');
    setCellValue(d1, 'N77', ctx.hepAplica ? envolverLineasEstricto(ctx.hepFactoresResumen, 2, 75).join(' ') : '');

    setCellValue(d1, 'H78', ctx.confUp.includes('LAB') ? 'X' : '');
    setCellValue(d1, 'H79', ctx.confUp.includes('CL') ? 'X' : '');
    setCellValue(d1, 'H80', ctx.confUp.includes('NEXO') ? 'X' : '');

    setCellValue(d1, 'M79', ctx.tipoCasoUp === 'IMPORTADO' ? 'X' : '');
    setCellValue(d1, 'P79', ctx.tipoCasoUp === 'AUTOCTONO' ? 'X' : '');
    setCellValue(d1, 'S79', ctx.tipoCasoUp === 'NO APLICA' ? 'X' : '');

    setCellValue(d1, 'M81', (ctx.esaviAplica && ctx.esaviClasifUp.includes('VACUNA')) ? 'X' : '');
    setCellValue(d1, 'S81', (ctx.esaviAplica && (ctx.esaviClasifUp.includes('ESTRATEGIA') || ctx.esaviClasifUp.includes('PROGRAMA'))) ? 'X' : '');
    setCellValue(d1, 'W81', (ctx.esaviAplica && ctx.esaviClasifUp.includes('NO CONCL')) ? 'X' : '');
    setCellValue(d1, 'AA81', (ctx.esaviAplica && ctx.esaviClasifUp.includes('COINCIDENTE')) ? 'X' : '');

    s1Obj.entry.rawBytes = serializarHojaSegura(d1, s1Obj.rawStr);
  }

  // -------------------------------------------------------------------------
  // 2. HOJA 2: FICHA CLINICA EPI (ANVERSO R1-88 + REVERSO R89-172)
  // -------------------------------------------------------------------------
  if (s2Obj) {
    const d2 = s2Obj.doc;

    // --- ANVERSO ---
    setCellValue(d2, 'V4', up(datosObj.diagnostico_cie10));
    setCellValue(d2, 'K6', ctx.estabUp);
    setCellValue(d2, 'AC6', ctx.fa.diaPad);
    setCellValue(d2, 'AF6', ctx.fa.mesPad);
    setCellValue(d2, 'AJ6', ctx.fa.ano);
    setCellValue(d2, 'L8', ctx.provEstUp);
    setCellValue(d2, 'Q8', ctx.cantEstUp);
    setCellValue(d2, 'Z8', ctx.parrEstUp);

    setCellValue(d2, 'E11', ctx.ape1);
    setCellValue(d2, 'N11', ctx.ape2);
    setCellValue(d2, 'T11', ctx.nom1);
    setCellValue(d2, 'Z11', ctx.nom2);
    setCellValue(d2, 'AL11', ctx.sexoUp === 'MASCULINO' ? 'X' : '');
    setCellValue(d2, 'AM11', ctx.sexoUp === 'FEMENINO' ? 'X' : '');

    setCellValue(d2, 'D14', ctx.edadAnos);
    setCellValue(d2, 'G14', ctx.edadMeses);
    setCellValue(d2, 'J14', ctx.edadDias);
    setCellValue(d2, 'Q14', up(datosObj.estado_civil));
    setCellValue(d2, 'X14', up(datosObj.etnia));
    setCellValue(d2, 'AF14', up(datosObj.escolaridad));
    setCellValue(d2, 'F16', up(datosObj.ocupacion));
    setCellValue(d2, 'AD16', datosObj.telefono || '');

    setCellValue(d2, 'I18', ctx.provRes);
    setCellValue(d2, 'S18', ctx.cantRes);
    setCellValue(d2, 'AC18', ctx.parrRes);
    setCellValue(d2, 'I20', ctx.dirCompletaRes);
    setCellValue(d2, 'M22', ctx.repNombreCompleto);

    setCellValue(d2, 'S24', datosObj.hora_inicio_sintomas || '');
    setCellValue(d2, 'V24', ctx.fs.diaPad);
    setCellValue(d2, 'Y24', ctx.fs.mesPad);
    setCellValue(d2, 'AB24', ctx.fs.ano);

    setCellValue(d2, 'S26', datosObj.hora_sintoma_relevante || '');
    setCellValue(d2, 'V26', ctx.fr.diaPad);
    setCellValue(d2, 'Y26', ctx.fr.mesPad);
    setCellValue(d2, 'AB26', ctx.fr.ano);
    setCellValue(d2, 'AG26', datosObj.num_dias_sintomas || '');
    setCellValue(d2, 'L27', up(datosObj.cual_sintoma));

    const mapSintomasGeneral = {
      M29: 'adenopatias', M30: 'alt_neuro_periferico', M31: 'alt_neuro_central', M32: 'anorexia',
      M33: 'apnea', M34: 'artralgia', M35: 'ascitis', M36: 'cefalea',
      V29: 'cianosis', V30: 'convulsiones', V31: 'deshidratacion', V32: 'diarrea',
      V33: 'dif_respiratoria', V34: 'dolor_abdominal', V35: 'dolor_garganta', V36: 'erupcion',
      AE29: 'escalofrios', AE30: 'espasmo', AE31: 'estridor', AE32: 'fiebre',
      AE33: 'ictericia', AE34: 'mialgias', AE35: 'nauseas', AE36: 'paralisis',
      AM29: 'prurito', AM30: 'rigidez', AM31: 'sangrados', AM32: 'tos',
      AM33: 'trismus', AM34: 'vision_borrosa', AM35: 'oncocercomas', AM36: 'sudoracion'
    };
    Object.entries(mapSintomasGeneral).forEach(([cellRef, key]) => {
      setCellValue(d2, cellRef, datosObj[key] ? 'X' : '');
    });
    setCellValue(d2, 'H37', up(datosObj.otros_signos));

    // 15. Caracterizar el/los signos/síntomas (C40..C49)
    const caracTxt = up(datosObj.aplica_caracterizar_signos) === 'SI' ? up(datosObj.caracterizar_signos) : '';
    const caracLineas = envolverLineasEstricto(caracTxt, 10, 88);
    for (let i = 0; i < 10; i++) {
      setCellValue(d2, `C${40 + i}`, caracLineas[i] || '');
    }

    // 16. Tratamiento
    const tratSi = up(datosObj.recibio_tratamiento) === 'SI';
    setCellValue(d2, 'I51', tratSi ? 'X' : '');
    setCellValue(d2, 'K51', up(datosObj.recibio_tratamiento) === 'NO' ? 'X' : '');
    setCellValue(d2, 'P51', tratSi ? up(datosObj.especificar_tratamiento) : '');
    setCellValue(d2, 'AJ51', tratSi ? up(datosObj.tiempo_tratamiento) : '');

    const evoUp = up(datosObj.evolucion);
    setCellValue(d2, 'L53', (evoUp === 'MEJORÓ' || evoUp === 'MEJORO') ? 'X' : '');
    setCellValue(d2, 'L54', evoUp === 'IGUALES CONDICIONES' ? 'X' : '');
    setCellValue(d2, 'L55', (evoUp === 'EMPEORÓ' || evoUp === 'EMPEORO') ? 'X' : '');

    const lugTUp = up(datosObj.lugar_tratamiento);
    setCellValue(d2, 'Y53', (tratSi && lugTUp === 'DOMICILIO') ? 'X' : '');
    setCellValue(d2, 'AH53', (tratSi && lugTUp === 'UNIDADES DE SALUD DEL MSP') ? 'X' : '');
    setCellValue(d2, 'Y54', (tratSi && lugTUp === 'FARMACIA') ? 'X' : '');
    setCellValue(d2, 'AH54', (tratSi && lugTUp.includes('SECTOR P')) ? 'X' : '');
    setCellValue(d2, 'AC55', (tratSi && lugTUp === 'UNIDADES DE SALUD PRIVADAS') ? 'X' : '');

    const ctrlUp = up(datosObj.asistio_controles);
    setCellValue(d2, 'G57', (tratSi && ctrlUp === 'SI') ? 'X' : '');
    setCellValue(d2, 'J57', (tratSi && ctrlUp === 'NO') ? 'X' : '');
    setCellValue(d2, 'S57', (tratSi && ctrlUp === 'SI') ? (datosObj.cuantos_controles || '') : '');
    setCellValue(d2, 'Z57', tratSi ? up(datosObj.quien_receto) : '');

    // 17-19. Hospitalización y Egreso
    const hospSi = ctx.hospUp === 'SI';
    setCellValue(d2, 'G60', hospSi ? 'X' : '');
    setCellValue(d2, 'I60', ctx.hospUp === 'NO' ? 'X' : '');
    setCellValue(d2, 'Q60', hospSi ? ctx.fh.diaPad : '');
    setCellValue(d2, 'T60', hospSi ? ctx.fh.mesPad : '');
    setCellValue(d2, 'W60', hospSi ? ctx.fh.ano : '');
    setCellValue(d2, 'AB60', hospSi ? ctx.hcEfectiva : '');
    setCellValue(d2, 'AH60', hospSi ? up(datosObj.servicio_hosp) : '');
    setCellValue(d2, 'G63', hospSi ? up(datosObj.nombre_hospital) : '');
    setCellValue(d2, 'X63', (hospSi && ctx.redPrivUp === 'SI') ? 'X' : '');
    setCellValue(d2, 'Z63', (hospSi && ctx.redPrivUp === 'NO') ? 'X' : '');
    setCellValue(d2, 'AG63', (hospSi && ctx.uciUp === 'SI') ? 'X' : '');
    setCellValue(d2, 'AI63', (hospSi && ctx.uciUp === 'NO') ? 'X' : '');

    setCellValue(d2, 'J65', ctx.condEgUp === 'VIVO' ? 'X' : '');
    setCellValue(d2, 'N65', ctx.esFallecido ? 'X' : '');
    setCellValue(d2, 'AF65', ctx.esFallecido ? ctx.ff.diaPad : '');
    setCellValue(d2, 'AI65', ctx.esFallecido ? ctx.ff.mesPad : '');
    setCellValue(d2, 'AL65', ctx.esFallecido ? ctx.ff.ano : '');

    // 21-24. Vacunas
    const vacUp = up(datosObj.antecedente_vacunal);
    setCellValue(d2, 'J67', vacUp === 'SI' ? 'X' : '');
    setCellValue(d2, 'M67', vacUp === 'NO' ? 'X' : '');
    setCellValue(d2, 'Q67', vacUp === 'DESCONOCE' ? 'X' : '');
    const mapVacGen = {
      D69: 'bcg', F69: 'hb', I69: 'rota', L69: 'opv',
      O69: 'penta', T69: 'influenza', AG69: 'neumococo_conj', AJ69: 'sr',
      D71: 'fa', F71: 'dt', I71: 'dpt', L71: 'dt_adulto',
      O71: 'srp', T71: 'varicela', AG71: 'neumococo_poli'
    };
    Object.entries(mapVacGen).forEach(([cRef, k]) => {
      setCellValue(d2, cRef, (vacUp === 'SI' && datosObj[k]) ? 'X' : '');
    });
    const otrasVacTxt = vacUp === 'SI' ? up(datosObj.otras_vacunas) : '';
    setCellValue(d2, 'AJ71', '');
    setCellValue(d2, 'AK71', otrasVacTxt);
    setCellValue(d2, 'J73', vacUp === 'SI' ? ctx.fv.diaPad : '');
    setCellValue(d2, 'M73', vacUp === 'SI' ? ctx.fv.mesPad : '');
    setCellValue(d2, 'P73', vacUp === 'SI' ? ctx.fv.ano : '');
    setCellValue(d2, 'AG73', vacUp === 'SI' ? up(datosObj.num_dosis) : '');

    const fInfoUp = vacUp === 'SI' ? up(datosObj.fuente_info) : '';
    setCellValue(d2, 'P76', fInfoUp.includes('TARJETA') ? 'X' : '');
    setCellValue(d2, 'AB76', fInfoUp.includes('REGISTRO') ? 'X' : '');
    setCellValue(d2, 'AH76', fInfoUp === 'VERBAL' ? 'X' : '');

    // 25-27. Antecedentes de contacto/exposición
    setCellValue(d2, 'K78', (!ctx.expNinguno && datosObj.exp_animal_vivo) ? 'X' : '');
    setCellValue(d2, 'R78', (!ctx.expNinguno && datosObj.exp_animal_muerto) ? 'X' : '');
    setCellValue(d2, 'X78', (!ctx.expNinguno && datosObj.exp_agua_suelo) ? 'X' : '');
    setCellValue(d2, 'AC78', (!ctx.expNinguno && datosObj.exp_basurales) ? 'X' : '');
    setCellValue(d2, 'AH78', ctx.expNinguno ? 'X' : '');

    setCellValue(d2, 'K80', (!ctx.expNinguno && datosObj.exp_metanol) ? 'X' : '');
    setCellValue(d2, 'R80', (!ctx.expNinguno && datosObj.exp_persona_sint) ? 'X' : '');
    setCellValue(d2, 'V80', (!ctx.expNinguno && datosObj.exp_alimentos) ? 'X' : '');
    setCellValue(d2, 'AC80', (!ctx.expNinguno && datosObj.exp_plaguicidas) ? 'X' : '');
    setCellValue(d2, 'AG80', !ctx.expNinguno ? up(datosObj.exp_otros) : '');

    setCellValue(d2, 'L82', (!ctx.expNinguno && datosObj.exp_metales_pesados) ? 'X' : '');
    setCellValue(d2, 'R82', (!ctx.expNinguno && datosObj.exp_solventes) ? 'X' : '');

    setCellValue(d2, 'D84', !ctx.expNinguno ? up(datosObj.lugar_contacto) : '');
    setCellValue(d2, 'K84', !ctx.expNinguno ? up(datosObj.forma_contacto) : '');
    setCellValue(d2, 'U84', !ctx.expNinguno ? up(datosObj.origen_objeto) : '');
    setCellValue(d2, 'H87', !ctx.expNinguno ? ctx.fc.diaPad : '');
    setCellValue(d2, 'K87', !ctx.expNinguno ? ctx.fc.mesPad : '');
    setCellValue(d2, 'N87', !ctx.expNinguno ? ctx.fc.ano : '');
    setCellValue(d2, 'S87', !ctx.expNinguno ? (datosObj.hora_contacto || '') : '');

    // --- REVERSO ---
    // 28. Procedencia agua/alimentos
    const habAgua = !ctx.expNinguno && (datosObj.exp_agua_suelo || datosObj.exp_alimentos);
    const esProcStd = ['CASA', 'RESTAURANTE', 'CALLE', 'REUNIÓN SOCIAL', 'REUNION SOCIAL'].includes(ctx.procAguaVal);
    setCellValue(d2, 'E90', (habAgua && ctx.procAguaVal === 'CASA') ? 'X' : '');
    setCellValue(d2, 'K90', (habAgua && ctx.procAguaVal === 'RESTAURANTE') ? 'X' : '');
    setCellValue(d2, 'O90', (habAgua && ctx.procAguaVal === 'CALLE') ? 'X' : '');
    setCellValue(d2, 'U90', (habAgua && (ctx.procAguaVal === 'REUNIÓN SOCIAL' || ctx.procAguaVal === 'REUNION SOCIAL')) ? 'X' : '');
    setCellValue(d2, 'Z90', (habAgua && ctx.procAguaVal && !esProcStd) ? ctx.procAguaVal : '');

    // 29. Tipo de exposición
    const esTipoStd = [
      'OCUPACIONAL', 'DESCONOCIDA', 'INTENCIONAL SUICIDA', 'INTENTO SUICIDA',
      'INTENCIONAL HOMICIDA', 'INTENTO HOMICIDA', 'REACCIÓN ADVERSA', 'REACCION ADVERSA', 'ACCIDENTAL'
    ].includes(ctx.tipoExpVal);
    setCellValue(d2, 'L92', (!ctx.expNinguno && ctx.tipoExpVal === 'OCUPACIONAL') ? 'X' : '');
    setCellValue(d2, 'T92', (!ctx.expNinguno && ctx.tipoExpVal === 'DESCONOCIDA') ? 'X' : '');
    setCellValue(d2, 'Z92', (!ctx.expNinguno && (ctx.tipoExpVal === 'INTENCIONAL SUICIDA' || ctx.tipoExpVal === 'INTENTO SUICIDA')) ? 'X' : '');
    setCellValue(d2, 'AF92', (!ctx.expNinguno && (ctx.tipoExpVal === 'INTENCIONAL HOMICIDA' || ctx.tipoExpVal === 'INTENTO HOMICIDA')) ? 'X' : '');
    setCellValue(d2, 'AK92', (!ctx.expNinguno && (ctx.tipoExpVal === 'REACCIÓN ADVERSA' || ctx.tipoExpVal === 'REACCION ADVERSA')) ? 'X' : '');
    setCellValue(d2, 'L93', (!ctx.expNinguno && ctx.tipoExpVal === 'ACCIDENTAL') ? 'X' : '');
    setCellValue(d2, 'R93', (!ctx.expNinguno && ctx.tipoExpVal && !esTipoStd) ? ctx.tipoExpVal : '');

    // 30-32. Transfusión, Embarazo, Quimioterapia
    setCellValue(d2, 'K95', up(datosObj.transfusion) === 'SI' ? 'X' : '');
    setCellValue(d2, 'M95', up(datosObj.transfusion) === 'NO' ? 'X' : '');
    setCellValue(d2, 'S95', (ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'SI') ? 'X' : '');
    setCellValue(d2, 'U95', (ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'NO') ? 'X' : '');
    setCellValue(d2, 'AA95', ctx.semGest);
    setCellValue(d2, 'AK95', up(datosObj.quimioterapia) === 'SI' ? 'X' : '');
    setCellValue(d2, 'AM95', up(datosObj.quimioterapia) === 'NO' ? 'X' : '');

    // 33. Viaje
    setCellValue(d2, 'J97', ctx.viajeSi ? 'X' : '');
    setCellValue(d2, 'L97', up(datosObj.realizo_viaje) === 'NO' ? 'X' : '');
    setCellValue(d2, 'O97', ctx.viajeSi ? ctx.lugarViajeUp : '');
    setCellValue(d2, 'AB97', ctx.viajeSi ? ctx.fvd.diaPad : '');
    setCellValue(d2, 'AE97', ctx.viajeSi ? ctx.fvd.mesPad : '');
    setCellValue(d2, 'AH97', ctx.viajeSi ? ctx.fvd.ano : '');
    setCellValue(d2, 'AB98', ctx.viajeSi ? ctx.fvh.diaPad : '');
    setCellValue(d2, 'AE98', ctx.viajeSi ? ctx.fvh.mesPad : '');
    setCellValue(d2, 'AH98', ctx.viajeSi ? ctx.fvh.ano : '');

    // 34. Otros enfermos
    const otrosEnfSi = up(datosObj.otros_enfermos) === 'SI';
    const dondeUp = up(datosObj.donde_enfermos).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    setCellValue(d2, 'K100', otrosEnfSi ? 'X' : '');
    setCellValue(d2, 'M100', up(datosObj.otros_enfermos) === 'NO' ? 'X' : '');
    setCellValue(d2, 'Q100', (otrosEnfSi && dondeUp === 'CASA') ? 'X' : '');
    setCellValue(d2, 'T100', (otrosEnfSi && dondeUp === 'BARRIO') ? 'X' : '');
    setCellValue(d2, 'Y100', (otrosEnfSi && dondeUp.includes('TRABAJO')) ? 'X' : '');
    setCellValue(d2, 'AE100', (otrosEnfSi && dondeUp.includes('ESTABLECIMIENTO')) ? 'X' : '');
    setCellValue(d2, 'AI100', (otrosEnfSi && dondeUp === 'DESCONOCIDO') ? 'X' : '');
    setCellValue(d2, 'AL100', (otrosEnfSi && dondeUp === 'OTRO') ? 'X' : '');
    const otroDondeTxt = (otrosEnfSi && dondeUp === 'OTRO' && datosObj.donde_enfermos_otro) ? up(datosObj.donde_enfermos_otro) : '';
    setCellValue(d2, 'AA101', otroDondeTxt ? `** ${otroDondeTxt}` : '');

    // 35. Tipo de caso
    setCellValue(d2, 'K103', ctx.tipoCasoUp === 'AUTOCTONO' ? 'X' : '');
    setCellValue(d2, 'P103', ctx.tipoCasoUp === 'IMPORTADO' ? 'X' : '');
    setCellValue(d2, 'U103', ctx.tipoCasoUp === 'INTRODUCIDO' ? 'X' : '');
    setCellValue(d2, 'Z103', ctx.tipoCasoUp === 'INDICATIVO' ? 'X' : '');
    setCellValue(d2, 'AE103', ctx.tipoCasoUp === 'INDUCIDO' ? 'X' : '');
    setCellValue(d2, 'AJ103', ctx.tipoCasoUp === 'NO APLICA' ? 'X' : '');

    // 36. Comorbilidades
    const comorSi = up(datosObj.comorbilidades) === 'SI';
    setCellValue(d2, 'K105', comorSi ? 'X' : '');
    setCellValue(d2, 'N105', up(datosObj.comorbilidades) === 'NO' ? 'X' : '');
    setCellValue(d2, 'S105', comorSi ? up(datosObj.especificar_comor) : '');

    // Hepatitis B/C: Factores de riesgo y Modo de transmisión
    const mapHepGen = {
      O107: 'hep_fr_madre_vhb', S107: 'hep_fr_transfusiones', W107: 'hep_fr_hemodialisis',
      AC107: 'hep_fr_trasplante', AI107: 'hep_fr_drogas',
      L109: 'hep_fr_tatuajes', S109: 'hep_fr_sexo_hombres', Z109: 'hep_fr_sexo_mujeres', AG109: 'hep_fr_sexo_hm',
      N111: 'hep_fr_pinchazos', W111: 'hep_fr_cepillos', AE111: 'hep_fr_madre_vhc', AH111: 'hep_fr_cirugias',
      L113: 'hep_fr_dentales',
      V113: 'hep_mt_materno', AA113: 'hep_mt_horizontal', AE113: 'hep_mt_sexual', AM113: 'hep_mt_transfusiones',
      V115: 'hep_mt_percutanea', AA115: 'hep_mt_nosocomial'
    };
    Object.entries(mapHepGen).forEach(([cRef, k]) => {
      setCellValue(d2, cRef, (ctx.hepAplica && datosObj[k]) ? 'X' : '');
    });

    // 37. Caracterizar factores de riesgo / Observaciones (C117..C122)
    const partesFactores = [
      up(datosObj.carac_factores),
      up(datosObj.obs_epidemiologicas),
      ctx.hepAplica ? up(datosObj.hep_otros_txt) : ''
    ].filter(Boolean).join(' | ');
    const factLineas = envolverLineasEstricto(partesFactores, 6, 92);
    for (let i = 0; i < 6; i++) {
      setCellValue(d2, `C${117 + i}`, factLineas[i] || '');
    }

    // 38. Contactos (hasta 12 filas: 126..137)
    for (let i = 0; i < 12; i++) {
      const r2 = 126 + i;
      const c = ctx.todosContactos[i] || {};
      const hasNom = Boolean(c.nombre && String(c.nombre).trim());
      const cSexo = up(c.sexo);
      const dirVal = up(c.dir !== undefined ? c.dir : c.direccion);
      const enfermoSi = Boolean(hasNom && up(c.enfermo) === 'SI');
      setCellValue(d2, `C${r2}`, hasNom ? up(c.nombre) : '');
      setCellValue(d2, `J${r2}`, hasNom ? (c.edad || '') : '');
      setCellValue(d2, `L${r2}`, (hasNom && cSexo === 'M') ? 'X' : '');
      setCellValue(d2, `M${r2}`, (hasNom && cSexo === 'F') ? 'X' : '');
      setCellValue(d2, `N${r2}`, hasNom ? up(c.relacion) : '');
      setCellValue(d2, `S${r2}`, hasNom ? dirVal : '');
      setCellValue(d2, `Z${r2}`, hasNom ? up(c.lugar) : '');
      setCellValue(d2, `AC${r2}`, enfermoSi ? 'X' : '');
      setCellValue(d2, `AD${r2}`, (hasNom && !enfermoSi) ? 'X' : '');
      setCellValue(d2, `AE${r2}`, enfermoSi ? (c.fecha || '') : '');
      setCellValue(d2, `AG${r2}`, enfermoSi ? up(c.obs) : '');
    }

    // V. Laboratorio (39-42)
    setCellValue(d2, 'L139', ctx.muestraSi ? 'X' : '');
    setCellValue(d2, 'N139', up(datosObj.muestra) === 'NO' ? 'X' : '');
    setCellValue(d2, 'R139', ctx.muestraSi ? ctx.fm.diaPad : '');
    setCellValue(d2, 'U139', ctx.muestraSi ? ctx.fm.mesPad : '');
    setCellValue(d2, 'X139', ctx.muestraSi ? ctx.fm.ano : '');
    setCellValue(d2, 'AH139', (ctx.muestraSi && up(datosObj.antes_tratamiento) === 'SI') ? 'X' : '');
    setCellValue(d2, 'AJ139', (ctx.muestraSi && up(datosObj.antes_tratamiento) === 'NO') ? 'X' : '');

    setCellValue(d2, 'I141', ctx.muestraSi ? [ctx.resUp, up(datosObj.agente)].filter(Boolean).join(' - ') : '');
    setCellValue(d2, 'S141', ctx.muestraSi ? up(datosObj.tecnica) : '');
    setCellValue(d2, 'AE141', ctx.muestraSi ? up(datosObj.tipo_muestra) : '');
    setCellValue(d2, 'G143', ctx.muestraSi ? ctx.resUp : '');

    // Lugar de la atención
    setCellValue(d2, 'W143', (ctx.hospUp === 'SI' && ctx.uciUp !== 'SI') ? 'X' : '');
    setCellValue(d2, 'Y143', (ctx.hospUp === 'SI' && ctx.uciUp === 'SI') ? 'X' : '');
    setCellValue(d2, 'AC143', (ctx.hospUp === 'NO' && datosObj.fecha_atencion) ? 'X' : '');
    setCellValue(d2, 'AF143', '');

    // Condición final, Clasificación final, Hepatitis exposición, ESAVI
    setCellValue(d2, 'R145', ctx.condEgUp === 'VIVO' ? 'X' : '');
    setCellValue(d2, 'W145', ctx.condEgUp === 'CON DISCAPACIDAD' ? 'X' : '');
    setCellValue(d2, 'Z145', ctx.esFallecido ? 'X' : '');

    const esConfG2 = ctx.resUp === 'POSITIVO' || ctx.confUp !== '';
    setCellValue(d2, 'AJ145', (!esConfG2 && ctx.resUp === 'NEGATIVO') ? 'X' : '');
    setCellValue(d2, 'E147', (!esConfG2 && (ctx.resUp === 'DUDOSO' || ctx.resUp === 'NO CONCLUYENTE')) ? 'X' : '');
    setCellValue(d2, 'I147', esConfG2 ? 'X' : '');

    setCellValue(d2, 'L147', (ctx.hepAplica && ctx.hepExpoUp.includes('CON RIESGO')) ? 'X' : '');
    setCellValue(d2, 'O147', (ctx.hepAplica && ctx.hepExpoUp.includes('SIN RIESGO')) ? 'X' : '');

    setCellValue(d2, 'U147', (ctx.esaviAplica && ctx.esaviClasifUp.includes('VACUNA')) ? 'X' : '');
    setCellValue(d2, 'Y147', (ctx.esaviAplica && ctx.esaviClasifUp.includes('COINCIDENTE')) ? 'X' : '');
    setCellValue(d2, 'AC147', (ctx.esaviAplica && ctx.esaviClasifUp.includes('NO CONCL')) ? 'X' : '');
    setCellValue(d2, 'AK147', (ctx.esaviAplica && (ctx.esaviClasifUp.includes('ESTRATEGIA') || ctx.esaviClasifUp.includes('PROGRAMA'))) ? 'X' : '');

    // VI. Clasif (43-44)
    setCellValue(d2, 'AE149', ctx.confUp.includes('LAB') ? 'X' : '');
    setCellValue(d2, 'AE150', ctx.confUp.includes('CL') ? 'X' : '');
    setCellValue(d2, 'AE151', ctx.confUp.includes('NEXO') ? 'X' : '');

    setCellValue(d2, 'G151', ctx.tipoBroteUp.includes('AISLADO') ? 'X' : '');
    setCellValue(d2, 'O151', ctx.tipoBroteUp.includes('BROTE') ? 'X' : '');

    s2Obj.entry.rawBytes = serializarHojaSegura(d2, s2Obj.rawStr);
  }

  return await construirZipDesdeEntries(entries);
}
