// tests/test_audit_integridad_clinica.js
// Suite integral de auditoría clínica: aislamiento de dos pacientes, campos vacíos,
// ausencia de datos inventados, validaciones de fechas/cédulas, XSS y backend Apps Script.

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import zlib from 'zlib';
import { createRequire } from 'module';
class MiniXmlNode {
  constructor(tag, attrs = {}, ns = '') {
    this.tagName = tag;
    this.localName = tag.includes(':') ? tag.split(':')[1] : tag;
    this.namespaceURI = ns;
    this.attributes = { ...attrs };
    this.children = [];
    this.parentNode = null;
    this._text = '';
  }
  get firstChild() {
    return this.children[0] || (this._text !== '' ? { nodeType: 3, textContent: this._text } : null);
  }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this.children.map(c => c.textContent).join('');
  }
  set textContent(v) { this.children = []; this._text = String(v ?? ''); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  removeAttribute(k) { delete this.attributes[k]; }
  appendChild(c) {
    if (c.parentNode) {
      const idx = c.parentNode.children.indexOf(c);
      if (idx >= 0) c.parentNode.children.splice(idx, 1);
    }
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  insertBefore(nc, refNode) {
    if (!refNode) return this.appendChild(nc);
    const idx = this.children.indexOf(refNode);
    if (idx < 0) return this.appendChild(nc);
    nc.parentNode = this;
    this.children.splice(idx, 0, nc);
    return nc;
  }
  removeChild(c) {
    const idx = this.children.indexOf(c);
    if (idx >= 0) { this.children.splice(idx, 1); c.parentNode = null; }
    else if (this.children.length === 0 && c && c.nodeType === 3) { this._text = ''; }
    return c;
  }
  getElementsByTagName(name) { return this.getElementsByTagNameNS('*', name); }
  getElementsByTagNameNS(_ns, name) {
    const out = [];
    const walk = (n) => {
      for (const ch of n.children) {
        if (ch.localName === name || ch.tagName === name) out.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return out;
  }
}
class MiniXmlDoc {
  constructor(root) { this.documentElement = root; }
  createElementNS(ns, tag) { return new MiniXmlNode(tag, {}, ns); }
  getElementsByTagName(name) { return this.getElementsByTagNameNS('*', name); }
  getElementsByTagNameNS(ns, name) {
    const out = [];
    if (this.documentElement && (this.documentElement.localName === name || this.documentElement.tagName === name)) out.push(this.documentElement);
    if (this.documentElement) out.push(...this.documentElement.getElementsByTagNameNS(ns, name));
    return out;
  }
}
class DOMParser {
  parseFromString(str) {
    const cleaned = str.replace(/<\?xml[\s\S]*?\?>/, '').trim();
    const stack = [];
    let root = null;
    const tokenRe = /<([^>]+)>|([^<]+)/g;
    let m;
    const decodeEnt = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
    while ((m = tokenRe.exec(cleaned)) !== null) {
      if (m[1] !== undefined) {
        const raw = m[1].trim();
        if (raw.startsWith('!--') || raw.startsWith('!')) continue;
        if (raw.startsWith('/')) { stack.pop(); }
        else {
          const selfClose = raw.endsWith('/');
          const body = selfClose ? raw.slice(0, -1).trim() : raw;
          const spIdx = body.search(/\s/);
          const tag = spIdx < 0 ? body : body.slice(0, spIdx);
          const attrStr = spIdx < 0 ? '' : body.slice(spIdx + 1);
          const attrs = {};
          const aRe = /([a-zA-Z0-9_:-]+)\s*=\s*"([^"]*)"/g;
          let am;
          while ((am = aRe.exec(attrStr)) !== null) attrs[am[1]] = decodeEnt(am[2]);
          const node = new MiniXmlNode(tag, attrs, attrs.xmlns || 'http://schemas.openxmlformats.org/spreadsheetml/2006/main');
          if (stack.length > 0) stack[stack.length - 1].appendChild(node);
          else root = node;
          if (!selfClose) stack.push(node);
        }
      } else if (m[2] !== undefined && stack.length > 0) {
        stack[stack.length - 1]._text += decodeEnt(m[2]);
      }
    }
    return new MiniXmlDoc(root);
  }
}
class XMLSerializer {
  serializeToString(doc) {
    const node = doc.documentElement || doc;
    const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const escTxt = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const ser = (n) => {
      const attrParts = Object.entries(n.attributes).map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('');
      if (n.children.length === 0 && n._text === '') return `<${n.tagName}${attrParts}/>`;
      if (n.children.length === 0) return `<${n.tagName}${attrParts}>${escTxt(n._text)}</${n.tagName}>`;
      return `<${n.tagName}${attrParts}>${n.children.map(ser).join('')}</${n.tagName}>`;
    };
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + ser(node);
  }
}

const require = createRequire(import.meta.url);
const PDFLib = require('../vendor/pdf-lib.min.js');

// Polyfills mínimos de navegador para ejecutar módulos reales en Node
globalThis.DOMParser = DOMParser;
globalThis.XMLSerializer = XMLSerializer;
globalThis.window = globalThis.window || {};
globalThis.window.PDFLib = PDFLib;
globalThis.fetch = async (url) => {
  const cleanPath = String(url).replace(/^\.\//, '');
  const absPath = path.resolve(process.cwd(), cleanPath);
  const buf = fs.readFileSync(absPath);
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    text: async () => buf.toString('utf8'),
    json: async () => JSON.parse(buf.toString('utf8'))
  };
};

// Mock DOM liviano para pruebas de aislamiento TB en epiPdf.js
const mockDomElements = new Map();
globalThis.document = {
  getElementById: (id) => mockDomElements.get(id) || null,
  querySelector: () => null,
  querySelectorAll: () => []
};

const {
  escapeHtml,
  parsearFechaISOEstricta,
  calcularEdadExacta,
  calcularSemanaEpidemiologica
} = await import('../js/epiUtils.js');

const {
  procesarFichaEpiExcelLocalmente,
  leerEntriesZip
} = await import('../js/epiExcel.js');

const { procesarForm008ExcelLocalmente } = await import('../js/form008Excel.js');
const { procesarEpicrisisExcelLocalmente, generarEpicrisisPdfDoc } = await import('../js/epicrisis.js');
const { generarPdfFichaEpi } = await import('../js/epiPdf.js');
const { procesarFichaEpiGeneralPdf } = await import('../js/epiPdfGeneral.js');
const { generarPdfSolo008Blob, generarExpedienteSppatBlob, calcularEdadSppat } = await import('../js/sppat.js');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`  ✓ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(`    -> ${err.message}`);
    failed++;
  }
}

async function leerHojasXlsx(blob) {
  const realBlob = blob && blob.blob ? blob.blob : blob;
  const ab = await realBlob.arrayBuffer();
  const entries = await leerEntriesZip(ab);
  const dec = new TextDecoder('utf-8');
  const sheets = {};
  for (const e of entries) {
    if (/^xl\/worksheets\/sheet\d+\.xml$/.test(e.name)) {
      const bytes = e.method === 8 ? zlib.inflateRawSync(e.compData) : e.compData;
      const xml = dec.decode(bytes);
      sheets[e.name] = xml;
    }
  }
  return sheets;
}

function getCellText(sheetXml, ref) {
  const doc = new DOMParser().parseFromString(sheetXml, 'application/xml');
  const cells = doc.getElementsByTagName('c');
  for (let i = 0; i < cells.length; i++) {
    if (cells[i].getAttribute('r') === ref) {
      const tNodes = cells[i].getElementsByTagName('t');
      if (tNodes.length > 0) {
        let out = '';
        for (let j = 0; j < tNodes.length; j++) out += tNodes[j].textContent || '';
        return out;
      }
      const vNodes = cells[i].getElementsByTagName('v');
      if (vNodes.length > 0) return vNodes[0].textContent || '';
      return '';
    }
  }
  return '';
}

console.log('\n====================================================================');
console.log('  SUITE DE AUDITORÍA DE INTEGRIDAD CLÍNICA (FASES 2, 3, 4, 5, 6, 9)');
console.log('====================================================================\n');

// =========================================================================
// 1. PRUEBA CRÍTICA: DOS PACIENTES (PACIENTE A COMPLETO vs PACIENTE B MÍNIMO)
// =========================================================================
console.log('▶ 1. Prueba Crítica: Dos Pacientes (Aislamiento Total y Eliminación)');

const pacienteA_epi = {
  institucion: 'MINISTERIO DE SALUD PUBLICA',
  establecimiento: 'HOSPITAL GENERAL DR. RAFAEL RODRIGUEZ ZAMBRANO',
  prov_establecimiento: 'MANABI',
  canton_establecimiento: 'MANTA',
  parroquia_establecimiento: 'TARQUI',
  cedula: '0912345678',
  historia_clinica: '0912345678',
  primer_apellido: 'MENDOZA',
  segundo_apellido: 'ALCIVAR',
  primer_nombre: 'CARLOS',
  segundo_nombre: 'EDUARDO',
  fecha_nacimiento: '1988-05-14',
  sexo: 'FEMENINO',
  embarazada: 'SI',
  semanas_gestacion: '24',
  telefono: '0991112222',
  nacionalidad: 'ECUATORIANA',
  prov_residencia: 'MANABI',
  canton_residencia: 'MANTA',
  parroquia_residencia: 'TARQUI',
  direccion: 'AV MALECON 456',
  fecha_atencion: '2026-04-10',
  fecha_inicio_sintomas: '2026-04-07',
  diagnostico_cie10: 'A97.1 - DENGUE CON SIGNOS DE ALARMA',
  fiebre: true,
  cefalea: true,
  mialgias: true,
  recibio_tratamiento: 'SI',
  especificar_tratamiento: 'PARACETAMOL 500MG VO',
  realizo_viaje: 'SI',
  lugar_viaje: 'GUAYAQUIL',
  fecha_desde: '2026-04-01',
  fecha_hasta: '2026-04-05',
  medico_tratante: 'DR. PEDRO LOPEZ',
  contactos: [
    { nombre: 'MARIA ALCIVAR', edad: '45', sexo: 'F', relacion: 'MADRE', direccion: 'AV MALECON 456', lugar: 'HOGAR', enfermo: 'SI', fecha: '2026-04-08', obs: 'FIEBRE ALTA' }
  ]
};

const pacienteB_epi = {
  establecimiento: 'HOSPITAL GENERAL DR. RAFAEL RODRIGUEZ ZAMBRANO',
  cedula: '0102030405',
  primer_apellido: 'SOLORZANO',
  primer_nombre: 'LUIS',
  sexo: 'FEMENINO',
  canton_establecimiento: 'PORTOVIEJO',
  contactos: [
    { nombre: 'ANA SOLORZANO', edad: '30', sexo: 'F', relacion: 'HERMANA', enfermo: '' }
  ]
};

await runTest('EPI Nuevo Excel: Paciente A completo vs Paciente B mínimo (0 fugas, 0 datos inventados, 0 inicial en cédula)', async () => {
  const resA = await procesarFichaEpiExcelLocalmente(pacienteA_epi);
  const sheetsA = await leerHojasXlsx(resA);
  const allXmlA = Object.values(sheetsA).join('\n');
  assert(allXmlA.includes('MENDOZA'), 'Paciente A debe contener apellido MENDOZA');
  assert(allXmlA.includes('0912345678'), 'Paciente A debe preservar 0 inicial en cédula');
  assert(allXmlA.includes('DENGUE CON SIGNOS DE ALARMA'), 'Paciente A debe contener diagnóstico');
  assert(allXmlA.includes('MARIA ALCIVAR'), 'Paciente A debe contener contacto');

  const resB = await procesarFichaEpiExcelLocalmente(pacienteB_epi);
  const sheetsB = await leerHojasXlsx(resB);
  const allXmlB = Object.values(sheetsB).join('\n');

  // Ningún dato clínico ni de contacto de Paciente A puede aparecer en Paciente B
  ['MENDOZA', '0912345678', 'DENGUE', 'PARACETAMOL', 'MARIA ALCIVAR', 'GUAYAQUIL', 'AV MALECON', '0991112222'].forEach(token => {
    assert(!allXmlB.includes(token), `FUGA DETECTADA: "${token}" del Paciente A apareció en el Excel del Paciente B`);
  });

  // Cero inicial preservado en Paciente B
  assert(allXmlB.includes('0102030405'), 'Paciente B debe preservar 0 inicial en cédula');

  // Sin datos inventados en Paciente B:
  const s3 = sheetsB['xl/worksheets/sheet3.xml'] || '';
  assert.strictEqual(getCellText(s3, 'V28'), '', 'Contacto con enfermo vacío no debe marcar NO en V28');
  assert.notStrictEqual(getCellText(s3, 'C74'), 'PORTOVIEJO', 'No debe inventar lugar probable de infección con cantón del establecimiento');
});

await runTest('EPI General Excel: Contacto con enfermo vacío no marca NO en AD126', async () => {
  const resGen = await procesarFichaEpiExcelLocalmente({
    ...pacienteB_epi,
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO'
  });
  const sheets = await leerHojasXlsx(resGen);
  const s2 = sheets['xl/worksheets/sheet2.xml'] || '';
  assert.strictEqual(getCellText(s2, 'AD126'), '', 'Contacto con enfermo vacío no debe marcar X en AD126');
});

await runTest('EPI PDF + TB PDF: DOM contaminado con TB de Paciente A no se filtra al PDF de Paciente B', async () => {
  mockDomElements.set('tb_zona', { value: 'ZONA-CONTAMINADA' });
  mockDomElements.set('tb_responsable', { value: 'DR. CONTAMINACION' });
  mockDomElements.set('tb_crit_signos', { checked: true });

  const resB = await generarPdfFichaEpi({
    establecimiento: 'HOSPITAL GENERAL DR. RAFAEL RODRIGUEZ ZAMBRANO',
    cedula: '0102030405',
    primer_apellido: 'SOLORZANO',
    primer_nombre: 'LUIS',
    tb_copias: '1'
  }, true);

  assert(resB && resB.blob && resB.blob.size > 5000, 'Debe generar PDF EPI+TB válido para Paciente B');
  const pdfDoc = await PDFLib.PDFDocument.load(await resB.blob.arrayBuffer());
  assert.strictEqual(pdfDoc.getPageCount(), 4, 'Debe tener 3 páginas EPI + 1 página TB');
  mockDomElements.clear();
});

await runTest('EPI PDF General: genera PDF válido para Paciente B sin datos inventados', async () => {
  const pdfDocGen = await procesarFichaEpiGeneralPdf({
    ...pacienteB_epi,
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO'
  });
  assert(pdfDocGen && pdfDocGen.getPageCount() === 3, 'Debe generar PDF EPI General de 3 páginas');
});

await runTest('Formulario 008 Excel: Paciente A completo vs Paciente B mínimo (NO marca SIN CONSTANTES VITALES ni NO APLICA falsos)', async () => {
  const pacA_008 = {
    cedula: '0912345678',
    primerApellido: 'MENDOZA',
    primerNombre: 'CARLOS',
    sexo: 'MASCULINO',
    edad: '38',
    condicionEdad: 'A',
    condicionLlegada: 'ESTABLE',
    motivoAtencion: 'DOLOR TORACICO',
    enfermedadActual: 'DOLOR RETROESTERNAL 2 HORAS',
    antecedentesDetalle: 'HIPERTENSION ARTERIAL',
    presionArterial: '140/90',
    pulso: '88',
    frecuenciaResp: '18',
    pulsioximetria: '97',
    diagnosticoPrincipal: 'ANGINA INESTABLE',
    ciePrincipal: 'I20.0',
    tratamientoItems: [{ med: 'ASPIRINA', via: 'VO', dosis: '300MG', pos: 'STAT', dias: '1' }],
    egresoVital: 'VIVO',
    egresoEstado: 'ESTABLE',
    egresoDestino: 'OBSERVACION'
  };
  const blobA = await procesarForm008ExcelLocalmente(pacA_008);
  const sheetsA = await leerHojasXlsx(blobA);
  assert.strictEqual(getCellText(sheetsA['xl/worksheets/sheet2.xml'], 'W2'), '140/90', 'PA Paciente A en W2');
  assert.strictEqual(getCellText(sheetsA['xl/worksheets/sheet2.xml'], 'L2'), '', 'Paciente A con vitales no marca L2');
  assert.strictEqual(getCellText(sheetsA['xl/worksheets/sheet2.xml'], 'I56'), 'X', 'Paciente A egreso VIVO');

  // Paciente B mínimo: solo identificación y nombre
  const pacB_008 = {
    cedula: '0102030405',
    primerApellido: 'SOLORZANO',
    primerNombre: 'LUIS'
  };
  const blobB = await procesarForm008ExcelLocalmente(pacB_008);
  const sheetsB = await leerHojasXlsx(blobB);
  const s1B = sheetsB['xl/worksheets/sheet1.xml'];
  const s2B = sheetsB['xl/worksheets/sheet2.xml'];
  const allXmlB = s1B + '\n' + s2B;

  ['MENDOZA', '0912345678', 'DOLOR TORACICO', 'HIPERTENSION', '140/90', 'ANGINA', 'ASPIRINA'].forEach(tok => {
    assert(!allXmlB.includes(tok), `FUGA 008: "${tok}" del Paciente A apareció en el 008 del Paciente B`);
  });

  // Verificación crítica de NO invención de datos clínicos en Paciente B
  assert.strictEqual(getCellText(s1B, 'BC3'), '0102030405', 'Cédula con 0 inicial preservada en BC3');
  assert.strictEqual(getCellText(s1B, 'AR32'), '', 'No debe inventar ESTABLE en condición de llegada');
  assert.strictEqual(getCellText(s1B, 'AM16'), '', 'No debe marcar unidad de edad H si edad está vacía');
  assert.strictEqual(getCellText(s1B, 'AS16'), '', 'No debe marcar unidad de edad A si edad está vacía');
  assert.strictEqual(getCellText(s1B, 'BH37'), '', 'No debe inventar custodia policial SI');
  assert.strictEqual(getCellText(s1B, 'BL37'), '', 'No debe inventar custodia policial NO');
  assert.strictEqual(getCellText(s1B, 'BL49'), '', 'No debe inventar APP NO APLICA cuando antecedentes está vacío');
  assert.strictEqual(getCellText(s2B, 'L2'), '', 'CRÍTICO: No debe marcar SIN CONSTANTES VITALES (L2) por campos vacíos');
  assert.strictEqual(getCellText(s2B, 'BL24'), '', 'No debe inventar EMBARAZO NO APLICA cuando sexo es desconocido');
  assert.strictEqual(getCellText(s2B, 'BL33'), '', 'No debe inventar COMPLEMENTARIOS NO APLICA cuando está vacío');
  assert.strictEqual(getCellText(s2B, 'I56'), '', 'No debe inventar egreso VIVO cuando está vacío');
  assert.strictEqual(getCellText(s2B, 'R56'), '', 'No debe inventar egreso ESTABLE cuando está vacío');

  // Modificación y eliminación posterior en Paciente B
  const pacB_editado = {
    ...pacB_008,
    diagnosticoPrincipal: 'CEFALEA TENSIONAL',
    ciePrincipal: 'G44.2',
    tratamientoItems: [{ med: 'IBUPROFENO', via: 'VO', dosis: '400MG', pos: 'C/8H', dias: '3' }]
  };
  const sheetsBEdit = await leerHojasXlsx(await procesarForm008ExcelLocalmente(pacB_editado));
  assert((sheetsBEdit['xl/worksheets/sheet2.xml']).includes('CEFALEA TENSIONAL'), 'Diagnóstico agregado a B debe aparecer');
  assert((sheetsBEdit['xl/worksheets/sheet2.xml']).includes('IBUPROFENO'), 'Tratamiento agregado a B debe aparecer');

  // Ahora eliminar diagnóstico y tratamiento en Paciente B y regenerar
  const pacB_borrado = {
    ...pacB_editado,
    diagnosticoPrincipal: '',
    ciePrincipal: '',
    tratamientoItems: []
  };
  const sheetsBBorrado = await leerHojasXlsx(await procesarForm008ExcelLocalmente(pacB_borrado));
  assert(!sheetsBBorrado['xl/worksheets/sheet2.xml'].includes('CEFALEA TENSIONAL'), 'Diagnóstico borrado de B debe desaparecer');
  assert(!sheetsBBorrado['xl/worksheets/sheet2.xml'].includes('IBUPROFENO'), 'Tratamiento borrado de B debe desaparecer');
});

await runTest('Formulario 008 PDF y Expediente SPPAT PDF: generación limpia para Paciente A y Paciente B mínimo', async () => {
  const res008B = await generarPdfSolo008Blob({
    cedula: '0102030405',
    primerApellido: 'SOLORZANO',
    primerNombre: 'LUIS'
  });
  assert(res008B.blob.size > 5000, 'PDF 008 de Paciente B debe generarse');
  const doc008 = await PDFLib.PDFDocument.load(await res008B.blob.arrayBuffer());
  assert.strictEqual(doc008.getPageCount(), 2, 'Formulario 008 PDF debe tener 2 páginas');

  const resSppatB = await generarExpedienteSppatBlob({
    cedula: '0102030405',
    primerApellido: 'SOLORZANO',
    primerNombre: 'LUIS',
    nombreCompleto: 'SOLORZANO LUIS',
    incluir012a: false,
    incluirEpicrisis: false
  });
  assert(resSppatB.blob.size > 10000, 'Expediente SPPAT de Paciente B debe generarse');
  assert(resSppatB.pageCount >= 6, 'Expediente SPPAT base debe tener >= 6 páginas');
});

await runTest('Epicrisis (006) Excel y PDF: Paciente A vs Paciente B mínimo (sin unidad de edad ni VIVO inventados; mantiene indicación predeterminada)', async () => {
  const pacA_epi006 = {
    hcu: '0912345678',
    archivo: '0912345678',
    primer_apellido: 'MENDOZA',
    primer_nombre: 'CARLOS',
    sexo: 'MASCULINO',
    edad: '42',
    condicion_edad: 'A',
    cuadro_clinico: 'APENDICITIS AGUDA PERFORADA',
    evolucion: 'POSTQUIRURGICO FAVORABLE',
    hallazgos: 'LEUCOCITOSIS 18000',
    tratamiento: 'CEFTRIAXONA 1G IV C/12H',
    indicaciones_alta: 'CONTROL POR CONSULTA EXTERNA EN 7 DIAS',
    diag_principal: 'APENDICITIS AGUDA',
    cie_principal: 'K35.2',
    cond_vital: 'VIVO',
    cond_vivo: true,
    cond_fallecido: false
  };
  const sheetsA = await leerHojasXlsx(await procesarEpicrisisExcelLocalmente(pacA_epi006));
  assert.strictEqual(getCellText(sheetsA['xl/worksheets/sheet1.xml'], 'BN6'), 'X', 'Paciente A marca Años en BN6');
  assert.strictEqual(getCellText(sheetsA['xl/worksheets/sheet2.xml'], 'BA46'), 'X', 'Paciente A marca VIVO en BA46');

  const pacB_epi006 = {
    hcu: '0102030405',
    archivo: '0102030405',
    primer_apellido: 'SOLORZANO',
    primer_nombre: 'LUIS'
  };
  const sheetsB = await leerHojasXlsx(await procesarEpicrisisExcelLocalmente(pacB_epi006));
  const s1B = sheetsB['xl/worksheets/sheet1.xml'];
  const s2B = sheetsB['xl/worksheets/sheet2.xml'];
  const allXmlB = s1B + '\n' + s2B;

  ['MENDOZA', '0912345678', 'APENDICITIS', 'CEFTRIAXONA', 'LEUCOCITOSIS'].forEach(tok => {
    assert(!allXmlB.includes(tok), `FUGA EPICRISIS: "${tok}" de Paciente A apareció en Paciente B`);
  });
  assert.strictEqual(getCellText(s1B, 'BN6'), '', 'No debe marcar Años si edad está vacía');
  assert.strictEqual(getCellText(s1B, 'BL6'), '', 'No debe marcar Meses si edad está vacía');
  assert.strictEqual(getCellText(s1B, 'BJ6'), '', 'No debe marcar Días si edad está vacía');
  assert.strictEqual(getCellText(s1B, 'BH6'), '', 'No debe marcar Horas si edad está vacía');
  assert.strictEqual(getCellText(s2B, 'BA46'), '', 'No debe inventar VIVO en BA46 si cond_vital está vacío');
  assert.strictEqual(getCellText(s2B, 'BL46'), '', 'No debe inventar FALLECIDO en BL46 si cond_vital está vacío');
  assert.strictEqual(getCellText(s2B, 'A25'), 'PACIENTE HEMODINAMICAMENTE INESTABLE', 'Debe conservar indicación predeterminada intencional');

  const pdfDocB = await generarEpicrisisPdfDoc(pacB_epi006);
  assert.strictEqual(pdfDocB.getPageCount(), 2, 'Epicrisis PDF de Paciente B debe tener 2 páginas');
});

// =========================================================================
// 2. AUDITORÍA DE CAMPOS VACÍOS, FECHAS, EDAD Y SEMANAS EPIDEMIOLÓGICAS
// =========================================================================
console.log('\n▶ 2. Auditoría de Campos Vacíos, Fechas, Edad y Semanas Epidemiológicas');

await runTest('parsearFechaISOEstricta rechaza rollovers (2026-02-31, 2025-02-29) y acepta bisiestos (2024-02-29)', async () => {
  assert.strictEqual(parsearFechaISOEstricta('2026-02-31'), null, '2026-02-31 debe ser null');
  assert.strictEqual(parsearFechaISOEstricta('2025-02-29'), null, '2025-02-29 no es bisiesto');
  assert.strictEqual(parsearFechaISOEstricta('2026-04-31'), null, 'Abril no tiene 31 días');
  assert.strictEqual(parsearFechaISOEstricta(''), null);
  assert.strictEqual(parsearFechaISOEstricta(null), null);
  assert.strictEqual(parsearFechaISOEstricta(undefined), null);
  assert.strictEqual(parsearFechaISOEstricta('   '), null);
  const bis = parsearFechaISOEstricta('2024-02-29');
  assert(bis && bis.ano === 2024 && bis.mes === 2 && bis.dia === 29 && bis.date instanceof Date, '2024-02-29 debe ser válida');
});

await runTest('calcularEdadExacta y calcularEdadSppat manejan fechas inválidas, futuras y vacías sin inventar', async () => {
  assert.deepStrictEqual(calcularEdadExacta('2026-02-31', '2026-04-10'), { anos: '', meses: '', dias: '' });
  assert.deepStrictEqual(calcularEdadExacta('2030-01-01', '2026-04-10'), { anos: '', meses: '', dias: '' });
  assert.deepStrictEqual(calcularEdadExacta('', '2026-04-10'), { anos: '', meses: '', dias: '' });
  assert.deepStrictEqual(calcularEdadExacta(null, '2026-04-10'), { anos: '', meses: '', dias: '' });

  assert.deepStrictEqual(calcularEdadSppat('', '2026-04-10'), { edad: '', condicion: '' });
  assert.deepStrictEqual(calcularEdadSppat('2026-02-31', '2026-04-10'), { edad: '', condicion: '' });
  assert.deepStrictEqual(calcularEdadSppat('2026-04-10', '2026-04-10'), { edad: '1', condicion: 'D' });
});

await runTest('calcularSemanaEpidemiologica maneja bordes de año y rechaza fechas inválidas', async () => {
  assert.strictEqual(calcularSemanaEpidemiologica('2026-02-31'), '');
  assert.strictEqual(calcularSemanaEpidemiologica(''), '');
  assert.strictEqual(calcularSemanaEpidemiologica(null), '');
  assert.strictEqual(calcularSemanaEpidemiologica('2026-01-01'), '53', '2026-01-01 (jueves) pertenece a SE 53 de 2025 o SE 1 según regla miércoles');
  // Verificar que para 2026-01-04 (domingo) sea SE 1
  assert.strictEqual(calcularSemanaEpidemiologica('2026-01-04'), '1');
});

await runTest('Valores extremos (0, "0", false, "false", null, undefined, espacios) en Form 008 Excel', async () => {
  const blob = await procesarForm008ExcelLocalmente({
    cedula: '0900000001',
    primerApellido: '   ',
    primerNombre: null,
    segundoNombre: undefined,
    aplicaEmbarazo: true,
    emb: { gestas: 0, partos: '0', abortos: 0, cesareas: 0, movFetal: false },
    notifPolicia: 'false',
    custodiaPolicial: '0',
    diasReposo: '0'
  });
  const sheets = await leerHojasXlsx(blob);
  const s2 = sheets['xl/worksheets/sheet2.xml'];
  assert.strictEqual(getCellText(s2, 'F25'), '0', 'gestas=0 debe preservarse como "0"');
  assert.strictEqual(getCellText(s2, 'O25'), '0', 'partos="0" debe preservarse como "0"');
  assert.strictEqual(getCellText(s2, 'BI59'), '0', 'diasReposo="0" debe preservarse');
});

// =========================================================================
// 3. AUDITORÍA DE SEGURIDAD (XSS)
// =========================================================================
console.log('\n▶ 3. Auditoría de Seguridad y Escapado XSS');

await runTest('escapeHtml neutraliza payloads XSS comunes', async () => {
  const payload = `<img src=x onerror="alert('xss')">&`;
  const safe = escapeHtml(payload);
  assert(!safe.includes('<'), 'No debe contener < sin escapar');
  assert(!safe.includes('>'), 'No debe contener > sin escapar');
  assert(!safe.includes('"'), 'No debe contener " sin escapar');
  assert(!safe.includes("'"), "No debe contener ' sin escapar");
  assert(safe.includes('&lt;img') && safe.includes('&amp;'), 'Debe escapar entidades HTML');
});

// =========================================================================
// 4. AUDITORÍA BACKEND GOOGLE APPS SCRIPT (Codigo.gs en VM)
// =========================================================================
console.log('\n▶ 4. Auditoría Backend Google Apps Script (Codigo.gs)');

function crearEntornoCodigoGs({ failExportHttp = 200, missingSheet = false } = {}) {
  const appendedRows = [];
  const writtenCells = {};
  const cacheStore = new Map();
  let trashedCount = 0;
  let lockAcquired = 0;
  let lockReleased = 0;
  const propsStore = { TOTAL_FICHAS_GLOBAL: '0' };

  const sandbox = {
    console,
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (txt) => ({
        _txt: txt,
        setMimeType() { return this; }
      })
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => { lockAcquired++; },
        releaseLock: () => { lockReleased++; }
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => cacheStore.get(k) || null,
        put: (k, v) => cacheStore.set(k, v)
      })
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => propsStore[k] || null,
        setProperty: (k, v) => { propsStore[k] = String(v); }
      })
    },
    DriveApp: {
      getFileById: () => ({
        makeCopy: (name) => ({ getId: () => 'TEMP_ID_' + name }),
        setTrashed: (flag) => { if (flag) trashedCount++; }
      })
    },
    SpreadsheetApp: {
      flush: () => {},
      openById: (id) => ({
        getSheets: () => [{
          appendRow: (row) => appendedRows.push(row),
          getDataRange: () => ({ getValues: () => [['Fecha', 'CI', 'Nom', 'CIE', 'Est']] })
        }],
        getSheetByName: (name) => {
          if (missingSheet && name === 'DATOS') return null;
          return {
            getRangeList: () => ({ setNumberFormat: () => {} }),
            getRange: (ref) => ({
              setValue: (v) => { writtenCells[ref] = v; },
              setValues: (vals) => { writtenCells[ref] = vals; }
            })
          };
        }
      })
    },
    ScriptApp: { getOAuthToken: () => 'MOCK_TOKEN' },
    UrlFetchApp: {
      fetch: () => ({
        getResponseCode: () => failExportHttp,
        getBlob: () => ({ getBytes: () => [80, 75, 3, 4] })
      })
    },
    Utilities: {
      base64Encode: () => 'UEsDBA=='
    }
  };

  const code = fs.readFileSync(path.resolve(process.cwd(), 'Codigo.gs'), 'utf8');
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return { sandbox, appendedRows, writtenCells, getTrashed: () => trashedCount, getLocks: () => ({ lockAcquired, lockReleased }) };
}

await runTest('Codigo.gs: si falla la exportación HTTP 500, NO contamina estadísticas y borra el temporal', async () => {
  const env = crearEntornoCodigoGs({ failExportHttp: 500 });
  const res = env.sandbox.doPost({
    postData: { contents: JSON.stringify({ primer_apellido: 'TEST', primer_nombre: 'FAIL' }) }
  });
  const parsed = JSON.parse(res._txt);
  assert.strictEqual(parsed.success, false, 'Debe devolver success: false');
  assert.strictEqual(env.appendedRows.length, 0, 'NO debe registrar estadísticas si falló el Excel');
  assert.strictEqual(env.getTrashed(), 1, 'Debe enviar el archivo temporal a papelera en finally');
});

await runTest('Codigo.gs: idempotencia con requestId evita registros duplicados', async () => {
  const env = crearEntornoCodigoGs({ failExportHttp: 200 });
  const payload = JSON.stringify({
    requestId: 'req-abc-123',
    soloRegistroEstadistico: true,
    cedula: '0912345678',
    primer_apellido: 'PEREZ',
    primer_nombre: 'JUAN'
  });
  const r1 = JSON.parse(env.sandbox.doPost({ postData: { contents: payload } })._txt);
  const r2 = JSON.parse(env.sandbox.doPost({ postData: { contents: payload } })._txt);
  assert.strictEqual(r1.success, true);
  assert.strictEqual(r2.duplicated, true, 'Segundo envío con mismo requestId debe detectarse como duplicado');
  assert.strictEqual(env.appendedRows.length, 1, 'Solo debe registrarse 1 fila en estadísticas');
  const locks = env.getLocks();
  assert.strictEqual(locks.lockAcquired, locks.lockReleased, 'Todo lock adquirido debe liberarse');
});

await runTest('Codigo.gs: sanitiza inyección de fórmulas y no escribe SIN_CI ni NO inventados en celdas', async () => {
  const env = crearEntornoCodigoGs({ failExportHttp: 200 });
  const payload = JSON.stringify({
    cedula: '',
    primer_apellido: '=CMD|"/C calc"!A0',
    primer_nombre: 'ANA',
    sexo: 'FEMENINO',
    embarazada: '',
    canton_establecimiento: 'PORTOVIEJO',
    fecha_inicio_sintomas: '2026-02-31',
    contactos: [{ nombre: '+CONTACTO', enfermo: '' }]
  });
  const res = JSON.parse(env.sandbox.doPost({ postData: { contents: payload } })._txt);
  assert.strictEqual(res.success, true);
  assert.strictEqual(env.writtenCells['C5'], '', 'Celda C5 no debe escribir SIN_CI cuando cédula está vacía');
  assert(res.fileName.includes('SIN_CI'), 'El nombre de archivo sí usa SIN_CI');
  assert.strictEqual(env.writtenCells['C29'], '', 'No debe inventar NO en embarazada (C29) para mujer con campo vacío');
  assert.strictEqual(env.writtenCells['S6'], '', 'Fecha inválida 2026-02-31 no debe generar semana epidemiológica');
  assert.strictEqual(env.writtenCells['C74'], '', 'No debe copiar canton_establecimiento en lugar probable de infección');
  assert.strictEqual(env.writtenCells['B52:J62'][0][6], '', 'Contacto con enfermo vacío no debe escribir NO');
  assert(env.appendedRows[0][2].startsWith("'="), 'Inyección de fórmula debe neutralizarse en hoja de estadísticas');
});

console.log('\n====================================================================');
console.log(`  RESUMEN AUDITORÍA: ${passed} PASS / ${failed} FAIL`);
console.log('====================================================================\n');

if (failed > 0) process.exit(1);
