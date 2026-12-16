// scripts/extraer_tarifario_imagen.mjs
// Extrae códigos RX, TAC (Tomografía) y ECO (Ultrasonido) del tarifario_prestaciones_sistema_nacional.md
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const mdPath = path.join(rootDir, 'tarifario_prestaciones_sistema_nacional.md');
const outPath = path.join(rootDir, 'catalogo_imagen_iess.json');

const lines = fs.readFileSync(mdPath, 'utf8').split(/\r?\n/);

function rawFirstChar(raw = '') {
  const s = String(raw).replace(/<br\s*\/?>/gi, ' ').replace(/^[,\s.]+/, '').trim();
  return s.charAt(0) || '';
}

function cleanText(raw = '') {
  return String(raw)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/([,;])([^\s])/g, '$1 $2')
    .replace(/\s+([,;.])/g, '$1')
    .replace(/^[.,;:\s]+/, '')
    .replace(/\.\s*$/, '')
    .trim()
    .toUpperCase()
    .replace(/(\d)(PROYECCION|PROYECCIÓN|POSICION|POSICIÓN|POSC|VERTEBRA|ESPACIO|PLACA|GESTACION|GESTACIÓN|MIN\b|HORA)/g, '$1 $2')
    .replace(/\b(UNA|DOS|TRES|CUATRO|MÁS|MAS|CADA|TODAS|VARIAS|OTRAS)(PROYECCION|PROYECCIÓN|POSICION|POSICIÓN|GESTACION|GESTACIÓN|SECUENCIA)/g, '$1 $2')
    .replace(/\b(PRIMERA|SEGUNDA|ÚNICA|UNICA)(GESTACION|GESTACIÓN|PROYECCION|PROYECCIÓN)/g, '$1 $2')
    .replace(/\bEXAMEN(PARCIAL|COMPLETO|COMPLETA)/g, 'EXAMEN $1')
    .replace(/(ANTEROPOSTERIOR|POSTEROANTERIOR|DE|TIBIA|PERONÉ|PERONE|ABDOMEN|TORAX|TÓRAX|CUELLO|CRANEO|CRÁNEO|OBLICUAS|DECUBITO|DECÚBITO|PELVIS|FLEXION|FLEXIÓN)(Y)(LATERAL|PROYECCIONES|OBLICUAS|EN|Y|SUS|PELVIS|EXTENSIÓN|EXTENSION|TORAX|TÓRAX|ABDOMEN|CUELLO|ESPINAL|PERONE|PERONÉ|CONTENIDOS|CONTRASTE|CON|DE\b)/g, '$1 $2 $3')
    .replace(/\bINCLUYENDOPROYECCIONES\b/g, 'INCLUYENDO PROYECCIONES')
    .replace(/(PROYECCIONES|OBLICUAS|DECÚBITO|DECUBITO|ANTEROPOSTERIOR|FLEXIÓN|FLEXION)(Y)(EN|DE|LATERAL|OBLICUAS|EXTENSIÓN|EXTENSION|TÓRAX|TORAX)/g, '$1 $2 $3')
    .replace(/\b(OFTÁLMICA|OFTALMICA)(POR)\b/g, '$1 $2')
    .replace(/\b(DE|EN|CON|SIN|POR|DEL)(GLANDULAS|GLÁNDULAS|PELVIS|PIE|MANO|TORAX|TÓRAX|CRANEO|CRÁNEO|ABDOMEN|COLUMNA|CONTRASTE|EL|LA|LOS|LAS|UN|UNA)\b/g, '$1 $2')
    .replace(/\b(IMÁGENES|IMAGENES)(POSTPROCESAMIENTO|DE|NO)/g, '$1 $2')
    .replace(/\b(Y)(EL)(PROCESAMIENTO)/g, '$1 $2 $3')
    .replace(/\b(UNA)(PARTE)\b/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function esProcedimientoExcluido(descUp) {
  const excl = [
    'RESONANCIA', 'ANGIORESONANCIA', 'ANGIO RESONANCIA',
    'MAMOGRAF', 'ESTEREOTAXIA MAMARIA', 'ANCLAJE MAMARIO',
    'DENSITOMETR', 'MEDICINA NUCLEAR', 'GAMMAGRAF', 'TOMOGRAFIA POR EMISION',
    'BIOPSIA', 'DRENAJE', 'PUNCION', 'PUNCIÓN', 'ASPIRACION', 'ASPIRACIÓN',
    'ABLACION', 'ABLACIÓN', 'CRIOABLACION', 'BRAQUITERAPIA', 'RADIOTERAPIA',
    'COLOCACION DE', 'INSERCION', 'INSERCIÓN', 'CATETER', 'CATÉTER',
    'COLONOSCOPIA', 'ESOFAGO-GASTRODUEDOSCOPIA', 'AMNIOSENTESIS', 'AMNIOCENTESIS',
    'INTRAOPERATORIO', 'TRANS-OPERATORI', 'PRE-OPERATORI', 'POST-OPERATIVA',
    'GUIA ECOGRAFICA', 'GUÍA ECOGRÁFICA', 'GUIADO POR', 'GUIADA POR',
    'PLANEAMIENTO DE TERAPIA', 'ENDOVASCULAR', 'EMBOLIZACION', 'EMBOLIZACIÓN',
    'NEFROSTOMIA', 'GASTROSTOMIA', 'STENT', 'SHUNT', 'LITOTRIPSIA',
    'MODELOS PARA ESTUDIO', 'RECORD FOTOGRAFICO', 'CONTROL DE CIRUGIA',
    'RESIDUO POST-MICCIONAL', 'ESPÉCIMEN', 'ESPECIMEN', 'TRASPLANTADO',
    'ESTEREOTAXIA', 'PLANIFICAR TRATAMIENTO'
  ];
  return excl.some(k => descUp.includes(k));
}

function parseTableRange(startLine1, endLine1, handler) {
  let pendingText = '';
  let lastRecord = null;
  for (let i = startLine1 - 1; i < Math.min(endLine1, lines.length); i++) {
    const line = lines[i].trim();
    if (!line.startsWith('|')) {
      pendingText = '';
      continue;
    }
    if (/^\|[\s-:|]+\|$/.test(line)) continue;
    const cols = line.slice(1, -1).split('|');
    if (cols.length < 2) continue;
    const col0 = cols[0];
    const col1 = cols[1];

    const codesRaw = col0.split(/<br\s*\/?>/i).map(s => s.replace(/[^\d]/g, '').trim()).filter(Boolean);
    const descsRaw = col1.split(/<br\s*\/?>/i).map(s => s.trim()).filter(Boolean);

    if (codesRaw.length === 0) {
      const firstCh = rawFirstChar(col1);
      const fragment = cleanText(col1);
      if (
        !fragment ||
        fragment.startsWith('DESCRIPCION') ||
        fragment.startsWith('TARIFA') ||
        fragment.startsWith('AÑADIR') ||
        fragment.startsWith('ESTE VALOR') ||
        fragment.startsWith('MAS CONTRASTE') ||
        fragment.startsWith('MÁS CONTRASTE')
      ) {
        pendingText = '';
        continue;
      }
      // Si empieza en minúscula o paréntesis, continúa la fila anterior (no la siguiente)
      if (firstCh && (/^[a-záéíóúñ),]/.test(firstCh)) && lastRecord) {
        lastRecord.desc = `${lastRecord.desc} ${fragment}`.trim();
        pendingText = '';
      } else {
        pendingText = pendingText ? `${pendingText} ${fragment}` : fragment;
      }
      continue;
    }

    if (codesRaw.length > 1 && codesRaw.length === descsRaw.length) {
      pendingText = '';
      for (let idx = 0; idx < codesRaw.length; idx++) {
        const rec = { code: codesRaw[idx], desc: cleanText(descsRaw[idx]) };
        lastRecord = rec;
        handler(rec);
      }
    } else if (codesRaw.length === 1) {
      const descJoined = cleanText(col1);
      const fullDesc = pendingText ? `${pendingText} ${descJoined}`.trim() : descJoined;
      pendingText = '';
      if (fullDesc) {
        const rec = { code: codesRaw[0], desc: fullDesc };
        lastRecord = rec;
        handler(rec);
      }
    } else {
      pendingText = '';
      codesRaw.forEach((c, idx) => {
        const d = cleanText(descsRaw[idx] || col1);
        if (d) {
          const rec = { code: c, desc: d };
          lastRecord = rec;
          handler(rec);
        }
      });
    }
  }
}

const rawCollected = [];

function pushRows(start, end, transformer) {
  const rows = [];
  parseTableRange(start, end, rec => rows.push(rec));
  rows.forEach(rec => transformer(rec));
}

// 1. Institucional RX Convencional (2400xx - 2402xx) y Maxilofacial RX (9300xx)
pushRows(2458, 2574, ({ code, desc }) => {
  if (!/^\d{5,6}$/.test(code)) return;
  if (/COLESCITOGRAFIA|COLANGIOGRAFIA|CISTOGRAFIA|URETROCISTOGRAFIA|UROGRAMA|UROGRAFIA|GINECOGRAFIA|FISTULOGRAFIA|ARTOGRAFIA|ENEMA DE BARIO|FLUOROSCOPIA|FLUROSCOPIA|ESOFAGOGRAMA|SERIE E\.G\.D|TRANSITO INTESTINAL/.test(desc)) return;
  const descFmt = /^(RX\b|RADIO|\d+\s+RX\b)/.test(desc) ? desc : `RX ${desc}`;
  rawCollected.push({ c: code, d: descFmt, k: 'RX', s: 'INST' });
});

pushRows(2945, 2968, ({ code, desc }) => {
  if (!/^\d{5,6}$/.test(code)) return;
  rawCollected.push({ c: code, d: desc, k: 'RX', s: 'INST' });
});

// 2. Institucional Tomografía (7100xx)
pushRows(2819, 2902, ({ code, desc }) => {
  if (!/^\d{5,6}$/.test(code)) return;
  const descFmt = /(TAC|TOMOGRAF|ANGIOTAC|TC\.)/.test(desc) ? desc : `TAC ${desc}`;
  rawCollected.push({ c: code, d: descFmt, k: 'TAC', s: 'INST' });
});

// 3. Institucional Ultrasonido (8100xx)
pushRows(2903, 2935, ({ code, desc }) => {
  if (!/^\d{5,6}$/.test(code)) return;
  const descFmt = /(ECO|ULTRASONIDO|ULTRA\.|US\.|DUPLEX|DOPPLER)/.test(desc) ? desc : `ECO ${desc}`;
  rawCollected.push({ c: code, d: descFmt, k: 'ECO', s: 'INST' });
});

// 4. CPT Radiología (70010 - 76499) -> RX y TAC únicamente
let ultimoPrefijoCpt = '';
pushRows(13159, 13682, ({ code, desc }) => {
  if (!/^\d{5}$/.test(code)) return;
  let d = desc;
  if (/^(SIN MATERIAL DE CONTRASTE|CON MATERIAL DE CONTRASTE|ANTEROPOSTERIOR|POSTEROANTERIOR|DOS PROYECCIONES|TRES PROYECCIONES|CUATRO PROYECCIONES|MINIMO|MÍNIMO|COMPLETA|COMPLETO|UNILATERAL|BILATERAL|EX[AÁ]MEN PARCIAL|EXAMENPARCIAL|SEGUIDO)/.test(d) && ultimoPrefijoCpt) {
    d = `${ultimoPrefijoCpt}; ${d}`;
  }
  const baseHeader = d.split(';')[0].split(',')[0].trim();
  const twoParts = d.split(';')[0].trim();
  if (/^(TAC|TOMOGRAF|EXAMEN RADIOLOGICO|EXAMEN RADIOLÓGICO|ANGIO TAC|ANGIOTAC|RESONANCIA|ANGIORESONANCIA)/.test(baseHeader)) {
    ultimoPrefijoCpt = twoParts.length > 65 ? baseHeader : twoParts;
  }

  if (/RESONANCIA|ANGIORESONANCIA|ARTROGRAF|MIELOGRAF|MELOGRAF|CISTERNOGRAF|DACRIOCISTOGRAF|SIALOGRAF|LARINGOGRAF|BRONCOGRAF|FISTULOGRAF|URETRO|URETERO|PIELOGRAF|HISTEROSALPINGO|COLANGIOGRAF|LINFANGIOGRAF|FLEBOGRAF|ARTERIOGRAF|ANGIOGRAF[IÍ]A|FLUOROSCOP|DISCOGRAF|EPIDUROGRAF|CINE|VENOGRAF|CAVERNOSOGRAF|MAMOGRAF|GALACTOGRAF|XEROMAMOGRAF|DUACTOGRAF|PELVIMETRIA|CEFALOMETR|ORTOPANTOGRAMA|SILLA TURCA|POLITOMOGRAF|ESCANOGRAMA|TRANSITO|ESOFAGO|SERIE GASTRO|ENEMA|DENSITOMETRIA|AORTOGRAF|DEGLUTORIA|PERITONEOGRAMA|DUODENOGRAF|COLECISTOGRAF|CARDIOANGIOGRAF|ANGIOCARDIOGRAF|LINFANGIOGRAF|SPLENOPORTOGRAF|ESPLENOPORTOGRAF|ANGIOPLASTIA|PR[OÓ]TESIS|FILTRO IVC|DISPOSITIVO VENOSO|PORTOGRAFIA|SUBSTRACCI[OÓ]N|INTRAVASCULAR|XERORADIOGRAFIA|TRACTO SINUSOIDAL|CONSULTA DE EXAMEN|HIPERCICOIDAL/.test(d)) {
    if (!/ANGIO\s*TAC|ANGIOTAC|ANGIOGRAF[IÍ]A TAC|ANGIOGRAFIA TAC/.test(d)) return;
  }

  if (code === '72114') {
    d = 'EXAMEN RADIOLÓGICO, COLUMNA LUMBOSACRA; COMPLETA, INCLUYENDO PROYECCIONES OBLICUAS Y/O FUNCIONALES';
  } else if (code === '74178') {
    d = 'TOMOGRAFÍA COMPUTARIZADA DE ABDOMEN Y PELVIS; SIN CONTRASTE SEGUIDA DE CONTRASTE';
  }

  const esTac = /\bTAC\b|ANGIOTAC|ANGIO\s*TAC|ANGIOGRAF[IÍ]A TAC|TOMOGRAF/.test(d);
  rawCollected.push({ c: code, d, k: esTac ? 'TAC' : 'RX', s: 'CPT' });
});

// 5. CPT Ultrasonido Diagnóstico (76506 - 76999)
let ultimoEcoPrefijo = '';
pushRows(13683, 13821, ({ code, desc }) => {
  if (!/^\d{5}$/.test(code)) return;
  let d = desc;
  if (/^(LIMITADA|COMPLETA|CADA GESTACION|SEGUIMIENTO)/.test(d) && ultimoEcoPrefijo) {
    d = `${ultimoEcoPrefijo}; ${d}`;
  }
  const baseHeader = d.split(';')[0].split(',')[0].trim();
  if (/^(ULTRASONIDO|ECOGRAF[IÍ]A|ECOENCEFALOGRAF|ECOCARDIOGRAF|ECOCARDIOGRAMA|DOPPLER)/.test(baseHeader)) {
    ultimoEcoPrefijo = baseHeader;
  }
  rawCollected.push({ c: code, d, k: 'ECO', s: 'CPT' });
});

const itemsMap = new Map();
for (const item of rawCollected) {
  if (!item.c || !item.d || item.d.length < 4) continue;
  if (esProcedimientoExcluido(item.d)) continue;
  const key = `${item.c}__${item.d}`;
  if (!itemsMap.has(key)) itemsMap.set(key, item);
}

const lista = Array.from(itemsMap.values()).sort((a, b) => {
  const ordCat = { RX: 0, TAC: 1, ECO: 2 };
  if (ordCat[a.k] !== ordCat[b.k]) return ordCat[a.k] - ordCat[b.k];
  return a.d.localeCompare(b.d, 'es');
});

fs.writeFileSync(outPath, JSON.stringify(lista));
const stats = lista.reduce((acc, it) => {
  acc[it.k] = (acc[it.k] || 0) + 1;
  acc[it.s] = (acc[it.s] || 0) + 1;
  return acc;
}, {});
console.log('Total extraído:', lista.length, stats);
console.log('Primeros 5 RX:', lista.filter(x => x.k === 'RX').slice(0, 5));
console.log('Primeros 5 TAC:', lista.filter(x => x.k === 'TAC').slice(0, 5));
console.log('Primeros 5 ECO:', lista.filter(x => x.k === 'ECO').slice(0, 5));
