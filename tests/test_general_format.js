// tests/test_general_format.js
// Verificación integral del Nuevo Formato EPI General vs Formato Rodríguez Zambrano
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { pathToFileURL } = require('url');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

// ============================================================================
// 1. Mini XML DOMParser / XMLSerializer compatible con epiExcel.js
// ============================================================================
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
  set textContent(v) {
    this.children = [];
    this._text = String(v ?? '');
  }
  getAttribute(k) {
    return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null;
  }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
  }
  removeAttribute(k) {
    delete this.attributes[k];
  }
  appendChild(ch) {
    ch.parentNode = this;
    this.children.push(ch);
    return ch;
  }
  insertBefore(newCh, refCh) {
    const idx = this.children.indexOf(refCh);
    newCh.parentNode = this;
    if (idx === -1) this.children.push(newCh);
    else this.children.splice(idx, 0, newCh);
    return newCh;
  }
  removeChild(ch) {
    if (ch && ch.nodeType === 3) {
      this._text = '';
      return ch;
    }
    const idx = this.children.indexOf(ch);
    if (idx >= 0) this.children.splice(idx, 1);
    if (this.children.length === 0) this._text = '';
    return ch;
  }
  getElementsByTagNameNS(_ns, local) {
    const res = [];
    const walk = (node) => {
      for (const ch of node.children) {
        if (ch.localName === local || ch.tagName === local) res.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return res;
  }
}

class MiniXmlDoc extends MiniXmlNode {
  constructor(root) {
    super('#document');
    if (root) this.appendChild(root);
    this.documentElement = root;
  }
  createElementNS(ns, tag) {
    return new MiniXmlNode(tag, {}, ns);
  }
}

function unescapeXml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

class MiniDOMParser {
  parseFromString(str) {
    const clean = str.replace(/^<\?xml[^>]*\?>\s*/i, '');
    const stack = [];
    let root = null;
    const tokRe = /<([^>]+)>|([^<]+)/g;
    let m;
    while ((m = tokRe.exec(clean)) !== null) {
      if (m[1]) {
        const rawTag = m[1].trim();
        if (rawTag.startsWith('!') || rawTag.startsWith('?')) continue;
        if (rawTag.startsWith('/')) {
          stack.pop();
          continue;
        }
        const selfClose = rawTag.endsWith('/');
        const inner = selfClose ? rawTag.slice(0, -1).trim() : rawTag;
        const spaceIdx = inner.search(/\s/);
        const tag = spaceIdx === -1 ? inner : inner.slice(0, spaceIdx);
        const attrPart = spaceIdx === -1 ? '' : inner.slice(spaceIdx + 1);
        const attrs = {};
        const attrRe = /([A-Za-z0-9_:-]+)\s*=\s*"([^"]*)"/g;
        let am;
        while ((am = attrRe.exec(attrPart)) !== null) {
          attrs[am[1]] = unescapeXml(am[2]);
        }
        const node = new MiniXmlNode(tag, attrs);
        if (stack.length === 0) {
          root = node;
        } else {
          stack[stack.length - 1].appendChild(node);
        }
        if (!selfClose) stack.push(node);
      } else if (m[2] && stack.length > 0) {
        const cur = stack[stack.length - 1];
        if (cur.children.length === 0) {
          cur._text += unescapeXml(m[2]);
        }
      }
    }
    return new MiniXmlDoc(root);
  }
}

class MiniXMLSerializer {
  serializeToString(doc) {
    const node = doc.documentElement || doc;
    const ser = (el) => {
      const attrsStr = Object.entries(el.attributes)
        .map(([k, v]) => ` ${k}="${escapeXml(v)}"`)
        .join('');
      if (el.children.length === 0 && el._text === '') {
        return `<${el.tagName}${attrsStr}/>`;
      }
      const body = el.children.length > 0
        ? el.children.map(ser).join('')
        : escapeXml(el._text);
      return `<${el.tagName}${attrsStr}>${body}</${el.tagName}>`;
    };
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + ser(node);
  }
}

// Globals para ejecutar ES modules locales
global.DOMParser = MiniDOMParser;
global.XMLSerializer = MiniXMLSerializer;
global.fetch = async (url) => {
  const rel = url.replace(/^\.\//, '');
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) return { ok: false, status: 404 };
  const buf = fs.readFileSync(full);
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  };
};

// Cargar módulo médico CJS/ESM compatible o validar estáticamente
function buildDatosPruebaCompleto(establecimiento, institucion = 'Ministerio de Salud Pública') {
  const contactos = [];
  for (let i = 1; i <= 15; i++) {
    contactos.push({
      nombre: `CONTACTO PRUEBA ${i}`,
      edad: String(20 + i),
      sexo: i % 2 === 0 ? 'F' : 'M',
      relacion: i % 2 === 0 ? 'HERMANA' : 'HIJO',
      direccion: `AV. UNIVERSITARIA #${i}00`,
      lugar: i % 3 === 0 ? 'TRABAJO' : 'CASA',
      enfermo: i <= 3 ? 'SI' : 'NO',
      fecha: i <= 3 ? '2026-11-28' : '',
      obs: i <= 3 ? `FIEBRE Y TOS DIA ${i}` : ''
    });
  }
  return {
    institucion,
    establecimiento,
    prov_establecimiento: 'MANABI',
    canton_establecimiento: establecimiento.includes('ZAMBRANO') ? 'MANTA' : 'PORTOVIEJO',
    parroquia_establecimiento: establecimiento.includes('ZAMBRANO') ? 'MANTA' : 'PORTOVIEJO',
    fecha_atencion: '2026-12-01',
    medico_tratante: 'DR. CARLOS MENDOZA VERA',
    medico_cargo: 'MEDICO EPIDEMIOLOGO',
    primer_apellido: 'GARCIA',
    segundo_apellido: 'CEDENO',
    primer_nombre: 'MARIA',
    segundo_nombre: 'FERNANDA',
    cedula: '1312345678',
    historia_clinica: 'HC-998877',
    nacionalidad: 'ECUATORIANA',
    sexo: 'FEMENINO',
    fecha_nacimiento: '1992-05-14',
    ocupacion: 'DOCENTE',
    etnia: 'MESTIZO',
    escolaridad: 'SUPERIOR',
    nombre_madre: 'CEDENO LOPEZ ROSA ELENA',
    cedula_representante: '1309876543',
    prov_residencia: 'MANABI',
    canton_residencia: 'PORTOVIEJO',
    parroquia_residencia: '12 DE MARZO',
    direccion: 'CDLA. EL MAESTRO CALLE 5',
    telefono: '0991234567',
    diagnostico_cie10: 'B16.9 HEPATITIS AGUDA TIPO B SIN AGENTE DELTA',
    embarazada: 'SI',
    semanas_gestacion: '24',
    fecha_inicio_sintomas: '2026-11-26',
    hora_inicio_sintomas: '08:30',
    fecha_sintoma_relevante: '2026-11-27',
    hora_sintoma_relevante: '14:15',
    cual_sintoma: 'ICTERICIA Y FIEBRE',
    num_dias_sintomas: '5',
    fiebre: true,
    ictericia: true,
    anorexia: true,
    nauseas: true,
    dolor_abdominal: true,
    cefalea: true,
    sudoracion: true,
    oncocercomas: false,
    otros_signos: 'COLURIA LEVE',
    aplica_caracterizar_signos: 'SI',
    caracterizar_signos: 'PACIENTE CON CUADRO DE 5 DIAS DE EVOLUCION CARACTERIZADO POR ALZA TERMICA NO CUANTIFICADA, NAUSEAS E ICTERICIA GENERALIZADA.',
    recibio_tratamiento: 'SI',
    especificar_tratamiento: 'PARACETAMOL 500MG VO C/8H + HIDRATACION ORAL',
    tiempo_tratamiento: '4 DIAS',
    evolucion: 'MEJORÓ',
    lugar_tratamiento: 'Unidades de Salud del MSP',
    asistio_controles: 'SI',
    cuantos_controles: '2',
    quien_receto: 'DR. MENDOZA',
    hospitalizado: 'SI',
    fecha_hosp: '2026-11-29',
    hc_hosp: 'HOSP-456',
    nombre_hospital: 'HOSPITAL GENERAL PORTOVIEJO',
    servicio_hosp: 'MEDICINA INTERNA',
    hospital_red_privada: 'NO',
    ingreso_uci: 'NO',
    condicion_egreso: 'VIVO',
    fecha_fallecimiento: '',
    antecedente_vacunal: 'SI',
    bcg: true,
    hb: true,
    penta: true,
    srp: true,
    otras_vacunas: 'COVID-19 2 DOSIS',
    fecha_ultima_dosis: '2024-03-10',
    num_dosis: '3',
    fuente_info: 'TARJETA DE VACUNACION',
    exp_ninguno: false,
    exp_agua_suelo: true,
    exp_alimentos: true,
    exp_persona_sint: true,
    exp_otros: 'MARISCOS CRUDOS',
    lugar_contacto: 'PORTOVIEJO CENTRO',
    forma_contacto: 'INGESTA ALIMENTOS',
    origen_objeto: 'CEVICHERIA LOCAL',
    fecha_contacto: '2026-11-22',
    hora_contacto: '13:00',
    procedencia_agua: 'Restaurante',
    tipo_exposicion: 'Accidental',
    transfusion: 'SI',
    quimioterapia: 'NO',
    realizo_viaje: 'SI',
    lugar_viaje: 'MANTA',
    fecha_desde: '2026-11-20',
    fecha_hasta: '2026-11-21',
    otros_enfermos: 'SI',
    donde_enfermos: 'Otro',
    donde_enfermos_otro: 'RESTAURANTE FAMILIAR',
    tipo_caso: 'Indicativo',
    comorbilidades: 'SI',
    especificar_comor: 'HIPERTENSION ARTERIAL CRONICA',
    esavi_aplica: 'SI',
    esavi_grave: 'SI',
    esavi_clasificacion: 'Relacionado con la estrategia',
    hep_aplica: 'SI',
    hep_exposicion_riesgo: 'Con riesgo',
    hep_fr_transfusiones: true,
    hep_fr_cirugias: true,
    hep_fr_dentales: true,
    hep_mt_transfusiones: true,
    hep_mt_nosocomial: true,
    hep_otros_txt: 'TRANSFUSION PREVIA EN CIRUGIA DENTAL HACE 3 MESES',
    carac_factores: 'CONSUMO DE ALIMENTOS FUERA DEL HOGAR',
    obs_epidemiologicas: 'SEGUIMIENTO DE CONTACTOS EN CASA',
    muestra: 'SI',
    fecha_muestra: '2026-11-30',
    muestra_adecuada: 'SI',
    tipo_muestra: 'SUERO',
    antes_tratamiento: 'SI',
    resultado: 'POSITIVO',
    tecnica: 'ELISA IGM',
    agente: 'VIRUS HEPATITIS B',
    confirmado_por: 'LABORATORIO',
    tipo_caso_brote: 'BROTE',
    contactos: contactos.slice(0, 11),
    contactos_12_14: contactos.slice(11)
  };
}

async function runTests() {
  console.log('\n=== Testing Formato EPI General & Rodríguez Zambrano Compatibility ===');
  let passed = 0;
  const pass = (msg) => { console.log('  ✓ PASS:', msg); passed++; };

  const utils = await import(pathToFileURL(path.join(ROOT, 'js/epiUtils.js')).href);
  const excel = await import(pathToFileURL(path.join(ROOT, 'js/epiExcel.js')).href);

  // 1. Verificar archivos reales de plantillas y HTML/CSS/SW
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const formLogic = fs.readFileSync(path.join(ROOT, 'js/formLogic.js'), 'utf8');
  const contacts = fs.readFileSync(path.join(ROOT, 'js/contacts.js'), 'utf8');
  const medicos = fs.readFileSync(path.join(ROOT, 'js/medicos.js'), 'utf8');
  const epiPdf = fs.readFileSync(path.join(ROOT, 'js/epiPdf.js'), 'utf8');
  const epiPdfGen = fs.readFileSync(path.join(ROOT, 'js/epiPdfGeneral.js'), 'utf8');

  const mainJs = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
  const apiJs = fs.readFileSync(path.join(ROOT, 'js/api.js'), 'utf8');
  const storageJs = fs.readFileSync(path.join(ROOT, 'js/storage.js'), 'utf8');
  const epiExcelJs = fs.readFileSync(path.join(ROOT, 'js/epiExcel.js'), 'utf8');

  assert.ok(fs.existsSync(path.join(ROOT, 'plantilla_epi_general.xlsx')), 'Falta plantilla_epi_general.xlsx');
  assert.ok(fs.existsSync(path.join(ROOT, 'formato_epi_general.pdf')), 'Falta formato_epi_general.pdf');
  assert.ok(sw.includes('./plantilla_epi_general.xlsx') && sw.includes('./formato_epi_general.pdf') && sw.includes('./js/epiPdfGeneral.js'), 'sw.js debe cachear plantillas generales y epiPdfGeneral.js');
  pass('Archivos de plantillas generales existen y están cacheados en sw.js');

  // 2. Verificar aislación SPPAT / Epicrisis y toggles por establecimiento
  for (const fieldId of ['cedula_representante', 'medico_cargo', 'tiempo_tratamiento', 'quien_receto', 'hospital_red_privada', 'donde_enfermos_otro', 'esavi_aplica', 'hep_aplica', 'rep_primer_apellido', 'rep_segundo_apellido', 'rep_primer_nombre', 'rep_segundo_nombre', 'rep_relacion', 'rep_en_contactos']) {
    assert.ok(html.includes(`id="${fieldId}"`), `Falta campo ${fieldId} en index.html`);
  }
  assert.ok(!html.includes('id="hc_hosp"'), 'hc_hosp redundante debe haberse eliminado de index.html');
  assert.ok(!/id="cedula_representante"[^>]*Opcional/i.test(html), 'cedula_representante no debe mostrar placeholder Opcional');
  assert.ok(html.includes('class="col-7 col-sm-6 col-md-3 ocultar-en-epicrisis"') && html.includes('class="col-5 col-sm-6 col-md-3" id="colSexoIdent"'), 'Distribución móvil 7+5 para mantener nombres en 2 líneas');
  assert.ok(html.includes('field-toggle-wrap mt-2 solo-formato-general'), 'donde_enfermos_otro aislado en field-toggle-wrap para no deshabilitar rad-donde');
  assert.ok(mainJs.includes("`<div class=\"form-check${disabled ? ' disabled-block' : ''}\">`"), 'Vacunas .disabled-block vive dentro de .form-check');
  assert.ok(apiJs.includes("dropdownParent: 'body'"), 'TomSelect CIE-10 usa dropdownParent: body');
  assert.ok(css.includes('.ts-dropdown') && css.includes('z-index: 1080'), 'CSS TomSelect listo para dropdownParent: body');
  assert.ok(storageJs.includes('dividirNombreEnCuatro(data.nombre_madre)'), 'storage.js migra borradores antiguos de nombre_madre');
  assert.ok(contacts.includes('sincronizarContactoRepresentante'), 'contacts.js incluye sincronización de representante a contactos');
  assert.ok(css.includes('body[data-formato-epi="zambrano"] .solo-formato-general'), 'Falta regla CSS ocultar solo-formato-general en Zambrano');
  assert.ok(css.includes('body[data-modo="epicrisis"] #col_medico_cargo'), 'Falta regla CSS ocultar medico_cargo en Epicrisis');
  assert.ok(/<div[^>]*ocultar-en-sppat[^>]*id="col_medico_cargo"/.test(html), 'medico_cargo debe llevar ocultar-en-sppat');
  assert.ok(formLogic.includes('actualizarFormatoSegunEstablecimiento') && contacts.includes('esFormatoRodriguezZambrano(estab) ? 18 : 12'), 'Límite de contactos dinámico 18 vs 12 configurado');
  assert.ok(medicos.includes('especialidad') && medicos.includes('btn-editar-medico'), 'medicos.js soporta edición y cargo');
  assert.ok(epiPdf.includes("esFormatoRodriguezZambrano(datosObj?.establecimiento)") && epiPdf.includes("procesarFichaEpiGeneralPdf"), 'epiPdf.js enruta correctamente entre Zambrano y General');
  pass('HTML, CSS, SW, límites de contactos y aislamiento de modos verificados');

  // 3. Generar Excel REAL para Hospital General Portoviejo (General)
  const datosGeneral = buildDatosPruebaCompleto('HOSPITAL GENERAL PORTOVIEJO');
  const blobGen = await excel.procesarFichaEpiExcelLocalmente(datosGeneral);
  const bufGen = Buffer.from(await blobGen.arrayBuffer());
  fs.writeFileSync('/tmp/filled_general_sample.xlsx', bufGen);
  assert.ok(bufGen.length > 40000, 'XLSX General generado con tamaño válido');
  pass('Generación local XLSX Formato General completada');

  // 4. Generar Excel REAL para HG Dr. Rafael Rodríguez Zambrano (Zambrano)
  const datosZambrano = buildDatosPruebaCompleto('HG DR. RAFAEL RODRÍGUEZ ZAMBRANO');
  const blobZam = await excel.procesarFichaEpiExcelLocalmente(datosZambrano);
  const bufZam = Buffer.from(await blobZam.arrayBuffer());
  fs.writeFileSync('/tmp/filled_zambrano_sample.xlsx', bufZam);
  assert.ok(bufZam.length > 40000, 'XLSX Zambrano generado con tamaño válido');
  pass('Generación local XLSX Formato Rodríguez Zambrano preservada');

  // 5. Verificar en contexto prepararContextoEpiGeneral derivaciones exactas
  const ctx = utils.prepararContextoEpiGeneral(datosGeneral);
  assert.strictEqual(ctx.zonaNum, '4');
  assert.strictEqual(ctx.distrito, '13D01');
  assert.strictEqual(ctx.paisRes, 'ECUADOR');
  assert.strictEqual(ctx.repNomParts.ape1, 'CEDENO');
  assert.strictEqual(ctx.repNomParts.ape2, 'LOPEZ');
  assert.strictEqual(ctx.repNomParts.nom1, 'ROSA');
  assert.strictEqual(ctx.repNomParts.nom2, 'ELENA');
  assert.strictEqual(ctx.todosContactos.length, 12, 'General recorta contactos a máximo 12');
  assert.strictEqual(ctx.totalSintomaticos, 3);
  assert.strictEqual(ctx.medicoCargo, 'MEDICO EPIDEMIOLOGO');
  assert.ok(ctx.vacunasLista.includes('BCG') && ctx.vacunasLista.includes('COVID-19 2 DOSIS'));
  assert.ok(ctx.hepFactoresResumen.includes('TRANSFUSIONES') && ctx.hepFactoresResumen.includes('CIRUGÍAS'));
  pass('Reglas de derivación (Zona, Distrito, País, Representante, Vacunas, Hepatitis, Tope 12 contactos) verificadas');

  // 6. Verificar sintaxis y cajas PDF de epiPdfGeneral.js (extración estática de BOXES y cobertura)
  const boxesMatch = epiPdfGen.match(/const BOXES = (\{[\s\S]*?\n?\});\n/);
  assert.ok(boxesMatch, 'BOXES encontrado en epiPdfGeneral.js');
  const boxesObj = JSON.parse(boxesMatch[1]);
  assert.ok(boxesObj.p0.V4 && boxesObj.p1.AA101 && boxesObj.p2.Z2 && boxesObj.p2.M81 && boxesObj.p1.AK147, 'Páginas p0, p1, p2 completas en BOXES');
  for (const [pgKey, map] of Object.entries(boxesObj)) {
    for (const [ref, rect] of Object.entries(map)) {
      const [x, y, w, h] = rect;
      assert.ok(x >= 10 && x + w <= 595 && y >= 15 && y + h <= 842 && w > 0 && h > 0, `Coordenada válida ${pgKey}.${ref}: ${rect}`);
    }
  }
  pass(`Todas las ${Object.keys(boxesObj.p0).length + Object.keys(boxesObj.p1).length + Object.keys(boxesObj.p2).length} coordenadas PDF dentro de márgenes A4`);

  // 7. Pruebas de regresiones reportadas por el usuario y mejoras de plantilla
  const datosNuevoRepYNoVac = {
    ...datosGeneral,
    nombre_madre: '',
    rep_primer_apellido: 'ALVAREZ',
    rep_segundo_apellido: 'DE LA CRUZ',
    rep_primer_nombre: 'CARMEN',
    rep_segundo_nombre: 'LUCIA',
    hc_hosp: '',
    hospitalizado: 'SI',
    antecedente_vacunal: 'NO',
    fuente_info: 'Verbal',
    bcg: true,
    direccion: 'CDLA. LOS TAMARINDOS MZ. G VILLA 14 JUNTO AL PARQUE CENTRAL SECTOR NORTE',
    lugar_contacto: 'MERCADO MUNICIPAL BLOQUE C PUESTO 42 CALLE 9 DE OCTUBRE Y COLON'
  };
  const ctxNuevo = utils.prepararContextoEpiGeneral(datosNuevoRepYNoVac);
  assert.strictEqual(ctxNuevo.repNomParts.ape1, 'ALVAREZ');
  assert.strictEqual(ctxNuevo.repNomParts.ape2, 'DE LA CRUZ', 'Respeta apellido compuesto en campo separado');
  assert.strictEqual(ctxNuevo.repNomParts.nom1, 'CARMEN');
  assert.strictEqual(ctxNuevo.repNomParts.nom2, 'LUCIA');
  assert.strictEqual(ctxNuevo.hcEfectiva, 'HC-998877', 'Usa historia_clinica principal cuando paciente está hospitalizado');

  const bufNoVacGen = Buffer.from(await (await excel.procesarFichaEpiExcelLocalmente(datosNuevoRepYNoVac)).arrayBuffer());
  fs.writeFileSync('/tmp/filled_no_vac_gen.xlsx', bufNoVacGen);
  const readZipSheet = (zipPath, entry) => execFileSync('unzip', ['-p', zipPath, entry], { encoding: 'utf8' });
  const s1NoVac = readZipSheet('/tmp/filled_no_vac_gen.xlsx', 'xl/worksheets/sheet1.xml');
  const s2NoVac = readZipSheet('/tmp/filled_no_vac_gen.xlsx', 'xl/worksheets/sheet2.xml');
  const matchCellVal = (xml, ref) => {
    const m = xml.match(new RegExp(`<c[^>]*r="${ref}"[^>]*?(?:/>|>([\\s\\S]*?)</c>)`));
    if (!m || !m[1]) return '';
    const v = m[1].match(/<v>([\s\S]*?)<\/v>/) || m[1].match(/<t[^>]*>([\s\S]*?)<\/t>/);
    return v ? v[1] : '';
  };
  assert.strictEqual(matchCellVal(s2NoVac, 'AB60'), 'HC-998877', 'AB60 usa historia_clinica automáticamente al hospitalizar');
  assert.strictEqual(matchCellVal(s2NoVac, 'AH76'), '', 'No marca Verbal (AH76) cuando antecedente_vacunal es NO');
  assert.strictEqual(matchCellVal(s2NoVac, 'D69'), '', 'No marca vacunas cuando antecedente_vacunal es NO');
  assert.strictEqual(matchCellVal(s2NoVac, 'AG126'), 'FIEBRE Y TOS DIA 1', 'Contactos Observaciones ampliada en AG126');
  assert.ok(s2NoVac.includes('ref="AE124:AF125"') && s2NoVac.includes('ref="AG124:AM125"'), 'Contactos Fecha angosta (AE:AF) y Observaciones ancha (AG:AM)');
  assert.ok(boxesObj.p1.AG126[2] > boxesObj.p1.AE126[2] * 2, 'En PDF Observaciones de contactos mide más del doble que Fecha');
  assert.ok(boxesObj.p2.Q38[3] >= 12, 'EPI-1 Q38 Diagnóstico inicial conserva altura suficiente');
  assert.ok(epiPdfGen.includes('drawLines('), 'epiPdfGeneral.js ajusta párrafos por ancho real de fuente PDF');
  assert.strictEqual(matchCellVal(s1NoVac, 'G24'), 'DE LA CRUZ', 'EPI-1 G24 conserva segundo apellido compuesto');
  assert.ok(s1NoVac.includes('ref="E33:AB33"'), 'Plantilla EPI-1 tiene E33:AB33 expandido a ancho completo');

  const bufNoVacZam = Buffer.from(await (await excel.procesarFichaEpiExcelLocalmente({
    ...datosNuevoRepYNoVac,
    establecimiento: 'HG DR. RAFAEL RODRÍGUEZ ZAMBRANO'
  })).arrayBuffer());
  fs.writeFileSync('/tmp/filled_no_vac_zam.xlsx', bufNoVacZam);
  const s2Zam = readZipSheet('/tmp/filled_no_vac_zam.xlsx', 'xl/worksheets/sheet2.xml');
  assert.strictEqual(matchCellVal(s2Zam, 'Y57'), 'HC-998877', 'Zambrano Y57 usa historia_clinica al hospitalizar');
  assert.strictEqual(matchCellVal(s2Zam, 'Y72'), '', 'Zambrano Y72 no marca Verbal cuando antecedente_vacunal es NO');
  assert.ok(epiExcelJs.includes('vacUp === \'SI\'') && epiPdf.includes('vacUp === "SI"'), 'Exporters protegen fuente_info y vacunas con vacUp === SI');
  pass('Regresiones críticas (HC hosp automática, fuente_info solo SI, rep separado compuesto, E33:AB33) verificadas');

  // Guardar datos de prueba para script verificador Python + Overlay Visual PDF
  fs.writeFileSync('/tmp/datos_prueba_general.json', JSON.stringify(datosGeneral));
  console.log(`\n✔ ALL ${passed} GENERAL FORMAT TESTS PASSED!\n`);
}

runTests().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
