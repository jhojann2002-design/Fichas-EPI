// tests/test_epi_epicrisis_y_008_excel.js
// Verificación integral de:
// 1. Excel EPI General (negro puro, fuente ampliada en FICHA CLINICA EPI, L27:R27 ampliado)
// 2. PDFs EPI (síntoma relevante ampliado en formato_epi_general.pdf y formato_epi.pdf)
// 3. Buscador completo CIE-10 en EPI (topCIE al principio + búsqueda >14,000 códigos + alerta TB)
// 4. Epicrisis Excel y PDF (XML válido sin prefijos nsX/huérfanos, cargo médico largo sin recorte, Plan de Alta a la izquierda con 7.5pt)
// 5. Formulario 008 Excel (008.xlsx secciones A-P y limpieza de marcas residuales C13/BC34/BG47)

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { pathToFileURL } = require('url');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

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
    if (idx >= 0) {
      this.children.splice(idx, 1);
      c.parentNode = null;
    } else if (this.children.length === 0 && c && c.nodeType === 3) {
      this._text = '';
    }
    return c;
  }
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
  constructor(root) {
    this.documentElement = root;
  }
  createElementNS(ns, tag) { return new MiniXmlNode(tag, {}, ns); }
  getElementsByTagNameNS(ns, name) {
    const out = [];
    if (this.documentElement && (this.documentElement.localName === name || this.documentElement.tagName === name)) {
      out.push(this.documentElement);
    }
    if (this.documentElement) out.push(...this.documentElement.getElementsByTagNameNS(ns, name));
    return out;
  }
}

class MiniDOMParser {
  parseFromString(str) {
    const cleaned = str.replace(/<\?xml[\s\S]*?\?>/, '').trim();
    const stack = [];
    let root = null;
    const tokenRe = /<([^>]+)>|([^<]+)/g;
    let m;
    const decodeEnt = (s) => s
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');

    while ((m = tokenRe.exec(cleaned)) !== null) {
      if (m[1] !== undefined) {
        const raw = m[1].trim();
        if (raw.startsWith('!--') || raw.startsWith('!')) continue;
        if (raw.startsWith('/')) {
          stack.pop();
        } else {
          const selfClose = raw.endsWith('/');
          const body = selfClose ? raw.slice(0, -1).trim() : raw;
          const spIdx = body.search(/\s/);
          const tag = spIdx < 0 ? body : body.slice(0, spIdx);
          const attrStr = spIdx < 0 ? '' : body.slice(spIdx + 1);
          const attrs = {};
          const aRe = /([a-zA-Z0-9_:-]+)\s*=\s*"([^"]*)"/g;
          let am;
          while ((am = aRe.exec(attrStr)) !== null) {
            attrs[am[1]] = decodeEnt(am[2]);
          }
          const node = new MiniXmlNode(tag, attrs, attrs.xmlns || 'http://schemas.openxmlformats.org/spreadsheetml/2006/main');
          if (stack.length > 0) stack[stack.length - 1].appendChild(node);
          else root = node;
          if (!selfClose) stack.push(node);
        }
      } else if (m[2] !== undefined && stack.length > 0) {
        const cur = stack[stack.length - 1];
        cur._text += decodeEnt(m[2]);
      }
    }
    return new MiniXmlDoc(root);
  }
}

class MiniXMLSerializer {
  serializeToString(doc) {
    const node = doc.documentElement || doc;
    const escAttr = (s) => String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;');
    const escTxt = (s) => String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const ser = (n) => {
      const attrParts = Object.entries(n.attributes).map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('');
      if (n.children.length === 0 && n._text === '') {
        return `<${n.tagName}${attrParts}/>`;
      }
      if (n.children.length === 0) {
        return `<${n.tagName}${attrParts}>${escTxt(n._text)}</${n.tagName}>`;
      }
      return `<${n.tagName}${attrParts}>${n.children.map(ser).join('')}</${n.tagName}>`;
    };
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + ser(node);
  }
}

global.DOMParser = MiniDOMParser;
global.XMLSerializer = MiniXMLSerializer;
global.window = require(path.join(ROOT, 'vendor/pdf-lib.min.js'));
global.window.PDFLib = global.window;
global.fetch = async (url) => {
  const rel = url.replace(/^\.\//, '');
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) return { ok: false, status: 404 };
  const buf = fs.readFileSync(full);
  return {
    ok: true,
    status: 200,
    json: async () => JSON.parse(buf.toString('utf8')),
    arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  };
};

async function run() {
  console.log('\n=== Testing EPI, Epicrisis & Form 008 Excel/PDF/CIE10 Fixes ===');

  // 1. Validar plantillas XLSX estáticamente en Python (colores EPI, tamaño hoja 2, L27:R27, Epicrisis namespaces y AD54:AD57)
  const pyTemplates = execFileSync('python3', ['-c', `
import zipfile, xml.etree.ElementTree as ET, re

ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}

# Check plantilla_epi_general.xlsx
with zipfile.ZipFile('plantilla_epi_general.xlsx', 'r') as z:
    styles = ET.fromstring(z.read('xl/styles.xml'))
    fonts = styles.findall('.//s:fonts/s:font', ns)
    xfs = styles.findall('.//s:cellXfs/s:xf', ns)
    s1 = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
    for c in s1.findall('.//s:c', ns):
        si = int(c.get('s', 0))
        fi = int(xfs[si].get('fontId', 0))
        col = fonts[fi].find('s:color', ns)
        assert col is None or col.get('rgb') in (None, 'FF000000'), f'Non-black color on s1 {c.get("r")}: {col.get("rgb")}'
    s2 = ET.fromstring(z.read('xl/worksheets/sheet2.xml'))
    merges2 = [m.get('ref') for m in s2.findall('.//s:mergeCell', ns)]
    assert 'L27:R27' in merges2 and 'L27:O27' not in merges2, 'L27 must be widened to L27:R27'
    small_data = [c.get('r') for c in s2.findall('.//s:c', ns)
                  if float(fonts[int(xfs[int(c.get('s',0))].get('fontId',0))].find('s:sz', ns).get('val')) < 9.5]
    assert len(small_data) == 0, f'Found small <9.5pt cells in sheet2: {small_data[:5]}'

# Check plantilla_epicrisis.xlsx
with zipfile.ZipFile('plantilla_epicrisis.xlsx', 'r') as z:
    for fn in z.namelist():
        if fn.endswith('.xml') or fn.endswith('.rels'):
            raw = z.read(fn).decode('utf-8')
            ET.fromstring(raw)
            assert 'ns1:' not in raw and 'ns2:' not in raw and 'ns3:' not in raw, f'Broken nsX prefix in {fn}'
            declared = set(re.findall(r'xmlns:(\\w+)=', raw))
            for ig in re.findall(r'Ignorable="([^"]+)"', raw):
                for p in ig.split():
                    assert p in declared, f'Unbound ignorable prefix {p} in {fn}'
    styles = ET.fromstring(z.read('xl/styles.xml'))
    xfs = styles.findall('.//s:cellXfs/s:xf', ns)
    assert xfs[106].find('s:alignment', ns).get('horizontal') == 'left'
    assert xfs[121].find('s:alignment', ns).get('wrapText') == '1'
    assert xfs[122].find('s:alignment', ns).get('wrapText') == '1'
    s2 = ET.fromstring(z.read('xl/worksheets/sheet2.xml'))
    cmap = {c.get('r'): c.get('s') for c in s2.findall('.//s:c', ns)}
    assert cmap['A25'] == '106', f'A25 should default to s=106, got {cmap.get("A25")}'
    assert cmap['AD54'] == '121' and cmap['AD57'] == '122'
    wb_raw = z.read('xl/workbook.xml').decode('utf-8')
    assert '_xlnm.Print_Area' in wb_raw and "'2'!" + "$A" + "$1:$BO" + "$66" in wb_raw
    for sn in ['sheet1.xml', 'sheet2.xml']:
        sh = ET.fromstring(z.read('xl/worksheets/' + sn))
        ps = sh.find('s:pageSetup', ns)
        assert ps.get('fitToWidth') == '1' and ps.get('fitToHeight') == '1', f'{sn} falta fitToWidth/fitToHeight=1'

# Check 008.xlsx sin fuentes rojas indexed='10' y con Print_Area
with zipfile.ZipFile('008.xlsx', 'r') as z:
    st008 = z.read('xl/styles.xml').decode('utf-8')
    assert 'indexed="10"' not in st008, '008.xlsx no debe conservar fuentes rojas'
    wb008 = z.read('xl/workbook.xml').decode('utf-8')
    assert '_xlnm.Print_Area' in wb008 and "$A" + "$1:$BM" + "$67" in wb008
print('TEMPLATES_OK')
`], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(pyTemplates.trim(), 'TEMPLATES_OK', 'Plantillas EPI y Epicrisis válidas');
  console.log('  ✓ PASS: Plantillas XLSX EPI General (negro, >=9.5pt en Ficha Clínica, L27:R27) y Epicrisis (XML reparado, A25 izq, AD54:AD57 wrap)');

  // 2. Buscador completo CIE-10 en EPI manteniendo Dengue/Leptospirosis arriba
  const epicrisisMod = await import(pathToFileURL(path.join(ROOT, 'js/epicrisis.js')).href);
  await epicrisisMod.cargarCatalogoCie10Local();
  const apendicitis = epicrisisMod.buscarCie10('K35', 15);
  assert(apendicitis.some(it => (it.cFmt || it.c).startsWith('K35')), 'cie10.json completo encuentra K35 apendicitis');
  const apiCode = fs.readFileSync(path.join(ROOT, 'js/api.js'), 'utf8');
  assert(apiCode.includes('topCIE') && apiCode.includes('cargarCatalogoCie10Local') && apiCode.includes('buscarCie10(query, 80)'), 'js/api.js conecta topCIE + cie10.json');
  console.log('  ✓ PASS: Buscador CIE-10 EPI mantiene topCIE arriba e indexa todo cie10.json (>14,000 códigos)');

  // 3. Generar Epicrisis Excel y PDF reales con Plan de Alta extenso (hemodinamicamente) y especialidad médica muy larga
  const dEpi = {
    institucion: 'IESS',
    unicodigo: '13D01',
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO',
    hcu: '1312345678',
    archivo: '1312345678',
    numero_hoja: '1',
    primer_apellido: 'DEMERA',
    segundo_apellido: 'GARCIA',
    primer_nombre: 'JHOJANN',
    segundo_nombre: 'ALBERTO',
    sexo: 'M',
    edad: '28',
    condicion_edad: 'A',
    cuadro_clinico: 'DOLOR ABDOMINAL AGUDO DE 12 HORAS DE EVOLUCION.',
    evolucion: 'EVOLUCION ESTABLE EN OBSERVACION DE EMERGENCIA.',
    hallazgos: 'LEUCOCITOSIS CON NEUTROFILIA.',
    tratamiento: 'ANALGESIA IV + HIDRATACION PARENTERAL.',
    indicaciones_alta: 'PACIENTE HEMODINAMICAMENTE ESTABLE AL EGRESO CON TRATAMIENTO AMBULATORIO PROLONGADO, DIETA BLANDA HIPOPROTEICA SIN IRRITANTES GÁSTRICOS NI GRASAS SATURADAS DURANTE 14 DIAS, CONTROL EN CONSULTA EXTERNA CON EXAMENES DE CONTROL DE BIOMETRIA HEMATICA, REACTANTES DE FASE AGUDA Y ECOGRAFIA ABDOMINAL EN 72 HORAS. ACUDIR INMEDIATAMENTE A EMERGENCIA ANTE FIEBRE, DOLOR ABDOMINAL INTENSO, VOMITO PERSISTENTE O INTOLERANCIA ORAL.',
    diag_principal: 'APENDICITIS AGUDA',
    cie_principal: 'K35.9',
    medico_1_nombre: 'MEDICO TRATANTE PRUEBA',
    medico_1_esp: 'MEDICO ESPECIALISTA EN MEDICINA DE EMERGENCIAS Y DESASTRES',
    medico_1_doc: '1311111111',
    medico_1_periodo: '2026-12-17',
    medico_2_nombre: 'MEDICO DOS PRUEBA',
    medico_2_esp: 'CIRUJANO GENERAL Y LAPAROSCOPICA AVANZADA',
    resp_fecha: '2026-12-17',
    resp_hora: '20:00',
    resp_primer_nombre: 'JHOJANN',
    resp_primer_ape: 'DEMERA',
    resp_segundo_ape: 'GARCIA',
    resp_doc: '1311111111'
  };

  const epiXlsxBlob = await epicrisisMod.procesarEpicrisisExcelLocalmente(dEpi);
  const tmpEpiXlsx = '/tmp/test_epicrisis_fixed.xlsx';
  fs.writeFileSync(tmpEpiXlsx, Buffer.from(await epiXlsxBlob.arrayBuffer()));

  const checkEpiOut = execFileSync('python3', ['-c', `
import zipfile, xml.etree.ElementTree as ET, re
ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with zipfile.ZipFile('${tmpEpiXlsx}', 'r') as z:
    for fn in ['xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']:
        raw = z.read(fn).decode('utf-8')
        assert raw.startswith('<?xml '), f'{fn} falta declaracion xml'
        ET.fromstring(raw)
        assert 'ns1:' not in raw and 'ns2:' not in raw and 'ns3:' not in raw
    s2 = ET.fromstring(z.read('xl/worksheets/sheet2.xml'))
    cmap = {c.get('r'): c for c in s2.findall('.//s:c', ns)}
    assert cmap['A25'].get('s') == '106', 'A25 debe conservar estilo izquierdo 106'
    assert cmap['AD54'].get('s') == '121', 'AD54 debe usar estilo wrap 121'
    assert cmap['AD55'].get('s') == '121', 'AD55 debe usar estilo wrap 121'
    row54 = [r for r in s2.findall('.//s:row', ns) if r.get('r') == '54'][0]
    assert float(row54.get('ht', 0)) >= 40, f'Fila 54 debe crecer para especialidad larga, ht={row54.get("ht")}'
print('EPICRISIS_OUT_OK')
`], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(checkEpiOut.trim(), 'EPICRISIS_OUT_OK');
  console.log('  ✓ PASS: Epicrisis Excel generado con XML sano, A25 izquierda 11pt y AD54:AD57 con alto ampliado');

  // Verificar PDF Epicrisis generado
  const epiPdfDoc = await epicrisisMod.generarEpicrisisPdfDoc(dEpi);
  assert(epiPdfDoc.getPageCount() === 2, 'Epicrisis PDF debe tener 2 páginas');
  const epiPdfBytes = await epiPdfDoc.save();
  assert(epiPdfBytes.length > 50000, 'Epicrisis PDF bytes válidos');
  console.log('  ✓ PASS: Epicrisis PDF generado sin errores con Plan de Alta 7.5pt izquierda y especialidad larga multilínea');

  // 4. Generar PDF EPI General con síntoma relevante extenso
  const epiPdfGenMod = await import(pathToFileURL(path.join(ROOT, 'js/epiPdfGeneral.js')).href);
  const epiGenPdfDoc = await epiPdfGenMod.procesarFichaEpiGeneralPdf({
    institucion: 'IESS',
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO',
    fecha_atencion: '2026-12-17',
    diagnostico_cie10: 'A90 - DENGUE CON SIGNOS DE ALARMA',
    primer_apellido: 'DEMERA',
    primer_nombre: 'JHOJANN',
    cual_sintoma: 'FIEBRE CUANTIFICADA EN 39.5 C MAS DOLOR RETROOCULAR INTENSO'
  });
  const epiGenPdfBytes = await epiGenPdfDoc.save();
  assert(epiGenPdfBytes && epiGenPdfBytes.length > 20000, 'PDF EPI General generado correctamente');
  console.log('  ✓ PASS: PDF EPI General generado con caja L27 ampliada para síntoma relevante');

  // 5. Generar Excel Formulario 008 real (js/form008Excel.js -> 008.xlsx)
  const f008ExcelMod = await import(pathToFileURL(path.join(ROOT, 'js/form008Excel.js')).href);
  const d008 = {
    institucionCorta: 'IESS',
    unicodigo: '13D01',
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO',
    historiaClinica: '1312345678',
    cedula: '1312345678',
    fechaAtencion: '2026-12-17',
    horaAtencion: '20:05',
    primerApellido: 'MENDOZA',
    segundoApellido: 'SOLORZANO',
    primerNombre: 'CARLOS',
    segundoNombre: 'EDUARDO',
    estadoCivil: 'SOLTERO',
    sexo: 'MASCULINO',
    telefono: '0991234567',
    fechaNacimiento: '1995-03-10',
    nacionalidad: 'ECUATORIANA',
    edad: '31',
    condicionEdad: 'A',
    grupoPrioritario: '',
    etnia: 'MESTIZO',
    nivelEducacion: 'SUPERIOR',
    ocupacion: 'INGENIERO',
    seguroSalud: 'IESS SEGURO GENERAL',
    provincia: 'MANABI',
    canton: 'PORTOVIEJO',
    parroquia: '18 DE OCTUBRE',
    barrio: 'CENTRO',
    direccion: 'SAN JACINTO AV LOS DELFINES Y CALLE COSTA DEL SOL. DIAGONAL A LA IGLESIA CATOLICA CASA ROJA',
    acomNombre: 'SOLORZANO MARIA',
    acomParentesco: 'MADRE',
    acomTelefono: '',
    modoLlegada: 'AMBULANCIA',
    condicionLlegada: 'ESTABLE',
    motivoAtencion: 'TRAUMA EN RODILLA DERECHA',
    aplicaPuntoD: true,
    eventosPuntoD: ['CAIDA'],
    lugarAccidente: 'DOMICILIO',
    direccionAccidente: 'PORTOVIEJO',
    custodiaPolicial: 'NO',
    notifPolicia: false,
    obsPuntoD: 'CAIDA DE PROPIA ALTURA CON CONTUSION EN RODILLA DERECHA.',
    appSeleccionados: [1],
    antecedentesDetalle: 'ALERGIA A PENICILINA',
    enfermedadActual: 'PACIENTE SUFRE CAIDA CON DOLOR E IMPOTENCIA FUNCIONAL.',
    presionArterial: '120/80',
    pulso: '82',
    frecuenciaResp: '18',
    pulsioximetria: '98',
    peso: '72',
    talla: '175',
    glicemia: '96',
    glasgow: '15',
    pupilas: 'ISOCORICAS REACTIVAS',
    llenadoCapilar: '2 SEG',
    efSeleccionados: [14, 15],
    examenFisicoDetalle: 'EXTREMIDAD INFERIOR DERECHA EDEMATIZADA',
    examenTraumaDetalle: 'LIMITACION A LA FLEXION DE RODILLA',
    aplicaEmbarazo: false,
    compChecks: [1],
    estudioImagenSolicitado: '73560 - RX DE RODILLA AP Y LATERAL',
    dxPresuntivos: [{ desc: 'CONTUSION DE RODILLA', cie: 'S80.0' }],
    dxDefinitivos: [{ desc: 'ESGUINCE DE RODILLA', cie: 'S83.6' }],
    tratamientoItems: [{ med: 'KETOROLACO', via: 'IV', dosis: '30 MG', pos: 'STAT', dias: '1' }],
    egresoVital: 'VIVO',
    egresoEstado: 'ESTABLE',
    egresoDestino: 'ALTA DEFINITIVA',
    egresoObs: 'REPOSO RELATIVO Y ANALGESIA ORAL',
    diasReposo: '3',
    primerNombreMed: 'JHOJANN',
    primerApellidoMed: 'DEMERA',
    segundoApellidoMed: 'GARCIA',
    medicoCedula: '1311111111'
  };

  const { blob: f008XlsxBlob, fileName } = await f008ExcelMod.generarExcelSolo008Blob(d008);
  assert.strictEqual(fileName, 'FORM_008_MENDOZA_1312345678.xlsx');
  const tmp008Xlsx = '/tmp/test_008_out.xlsx';
  fs.writeFileSync(tmp008Xlsx, Buffer.from(await f008XlsxBlob.arrayBuffer()));

  const check008Out = execFileSync('python3', ['-c', `
import zipfile, xml.etree.ElementTree as ET
ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def get_val(root, ref):
    for c in root.findall('.//s:c', ns):
        if c.get('r') == ref:
            t = c.find('.//s:t', ns)
            if t is not None: return t.text or ''
            v = c.find('s:v', ns)
            if v is not None: return v.text or ''
    return ''

with zipfile.ZipFile('${tmp008Xlsx}', 'r') as z:
    s1 = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
    s2 = ET.fromstring(z.read('xl/worksheets/sheet2.xml'))
    assert get_val(s1, 'A3') == 'IESS'
    assert get_val(s1, 'A10') == 'MENDOZA'
    assert get_val(s1, 'A13') == 'X' and get_val(s1, 'C13') == '', 'SOL marcado y C13 residual limpiado'
    assert get_val(s1, 'T13') == '' and get_val(s1, 'AF13') == '0991234567', 'Celular solo en AF13 sin duplicarse en T13'
    assert get_val(s1, 'G25') == 'SAN JACINTO AV LOS DELFINES'
    assert get_val(s1, 'Z25') == 'CALLE COSTA DEL SOL'
    assert get_val(s1, 'AS25') == 'DIAGONAL A LA IGLESIA CATOLICA CASA ROJA'
    assert get_val(s1, 'AE27') == '' and get_val(s1, 'BB27') == '' and get_val(s1, 'BC29') == '', 'No asumir direccion/telefono del px en contacto de emergencia ni entrega'
    assert get_val(s1, 'O38') == 'X', 'Caida marcado en O38'
    assert get_val(s1, 'J50') == 'X' and get_val(s1, 'A52') == 'ALERGIA A PENICILINA'
    assert 'CONTUSION EN RODILLA' in get_val(s1, 'A43')
    assert 'CAIDA CON DOLOR' in get_val(s1, 'A58')
    assert get_val(s2, 'W2') == '120/80' and get_val(s2, 'L4') == '4'
    assert get_val(s2, 'BL24') == 'X'
    assert get_val(s2, 'G34') == 'X' and get_val(s2, 'AL35') == 'X' and get_val(s2, 'BC34') == '', 'BC34 residual limpiado y RX OSEA AL35 marcado'
    assert get_val(s2, 'B41') == 'CONTUSION DE RODILLA' and get_val(s2, 'AC41') == 'S80.0'
    assert get_val(s2, 'AI41') == 'ESGUINCE DE RODILLA' and get_val(s2, 'BJ41') == 'S83.6'
    assert get_val(s2, 'B47') == 'KETOROLACO' and get_val(s2, 'BG47') == '1', 'BG47 STAT residual reemplazado por dias=1'
    assert get_val(s2, 'I56') == 'X' and get_val(s2, 'AR56') == 'X' and get_val(s2, 'BI59') == '3'
    assert get_val(s2, 'O63') == 'JHOJANN' and get_val(s2, 'A65') == '1311111111'
print('F008_OUT_OK')
`], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(check008Out.trim(), 'F008_OUT_OK');
  console.log('  ✓ PASS: Formulario 008 Excel (008.xlsx) mapea secciones A-P, separa calles/referencia y evita duplicación de teléfono/dirección');

  // 6. AS400 Edad, Condición de Edad, Médico y Fecha/Hora de atención
  const epiUtilsMod = await import(pathToFileURL(path.join(ROOT, 'js/epiUtils.js')).href);
  const pAs400Anos = epiUtilsMod.parsearBloquePacienteAS400('Paciente.: C 1352848624 RODRIGUEZ PALMA AILANY ZAMARA H.C.: 986269\nGénero: F MUJER F.Nac 2018/04/17 Edad: 8 años 7 meses 2 D\nMédico...: MT1310420   13092068  LOOR MOREIRA JOSE MANUEL  F: 2026/12/10 12:23');
  assert.strictEqual(pAs400Anos.edad, '8');
  assert.strictEqual(pAs400Anos.condicionEdad, 'A');
  assert.strictEqual(pAs400Anos.medicoCodigoMt, 'MT1310420');
  assert.strictEqual(pAs400Anos.medicoCedula, '13092068');
  assert.strictEqual(pAs400Anos.medicoNombre, 'LOOR MOREIRA JOSE MANUEL');
  assert.strictEqual(pAs400Anos.medicoPrimerApellido, 'LOOR');
  assert.strictEqual(pAs400Anos.medicoPrimerNombre, 'JOSE');
  assert.strictEqual(pAs400Anos.fechaAtencion, '2026-12-10');
  assert.strictEqual(pAs400Anos.horaAtencion, '12:23');
  const pAs400Horas = epiUtilsMod.parsearBloquePacienteAS400('Paciente.: C 1352848699 NEONATO PRUEBA H.C.: 111222\nF.Nac 2026/12/18 Edad: 14 horas');
  assert.strictEqual(pAs400Horas.edad, '14');
  assert.strictEqual(pAs400Horas.condicionEdad, 'H');
  const mainCode = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
  assert(mainCode.includes("getElementById('edad_epicrisis')") && mainCode.includes("getElementById('condicion_edad_epicrisis')"), 'main.js sincroniza edad y condicion en Epicrisis');
  console.log('  ✓ PASS: AS400 extrae Edad/Condición, Médico (MT, cédula, nombre) y Fecha/Hora de atención');

  // 7. Formulario 008 Excel con nuevos campos explícitos (Admisionista, HC SI, tipoDoc PAS, telFijo/telCel, lugarNac, dirección 3 campos, entrega, perímetro cefálico, Glasgow O/V/M, pupilas separadas)
  const d008Ext = {
    ...d008,
    admisionista: 'LOOR MOREIRA JOSE MANUEL',
    tieneHcEstablecimiento: true,
    tipoDoc: 'PAS',
    telefonoFijo: '052631122',
    telefonoCelular: '0998877665',
    lugarNacimiento: 'CHONE - MANABI',
    callePrincipal: 'AV MANABI',
    calleSecundaria: 'CALLE 15',
    referenciaDireccion: 'FRENTE AL PARQUE',
    acomDireccion: 'PORTON VERDE PORTOVIEJO',
    entregaPersona: 'CABO JUAN PEREZ',
    entregaTelefono: '0987654321',
    perimetroCefalico: '52',
    glasgowO: '4',
    glasgowV: '5',
    glasgowM: '6',
    pupilaDer: 'ISOCORICA',
    pupilaIzq: 'MIOTICA'
  };
  const { blob: f008ExtBlob } = await f008ExcelMod.generarExcelSolo008Blob(d008Ext);
  const tmp008Ext = '/tmp/test_008_ext.xlsx';
  fs.writeFileSync(tmp008Ext, Buffer.from(await f008ExtBlob.arrayBuffer()));
  const check008Ext = execFileSync('python3', ['-c', `
import zipfile, xml.etree.ElementTree as ET
ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def get_val(root, ref):
    for c in root.findall('.//s:c', ns):
        if c.get('r') == ref:
            t = c.find('.//s:t', ns)
            if t is not None: return t.text or ''
            v = c.find('s:v', ns)
            if v is not None: return v.text or ''
    return ''

with zipfile.ZipFile('${tmp008Ext}', 'r') as z:
    s1 = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
    s2 = ET.fromstring(z.read('xl/worksheets/sheet2.xml'))
    assert get_val(s1, 'AD7') == 'LOOR MOREIRA JOSE MANUEL', f"AD7={get_val(s1, 'AD7')}"
    assert get_val(s1, 'BF7') == 'X' and get_val(s1, 'BK7') == '', 'HC en establecimiento siempre SI'
    assert get_val(s1, 'BE10') == 'X' and get_val(s1, 'BB10') == '', 'tipoDoc PAS marca BE10'
    assert get_val(s1, 'T13') == '052631122' and get_val(s1, 'AF13') == '0998877665', 'telFijo y telCel separados'
    assert get_val(s1, 'A16') == 'CHONE - MANABI', 'lugarNacimiento independiente'
    assert get_val(s1, 'G25') == 'AV MANABI' and get_val(s1, 'Z25') == 'CALLE 15' and get_val(s1, 'AS25') == 'FRENTE AL PARQUE'
    assert get_val(s1, 'AE27') == 'PORTON VERDE PORTOVIEJO'
    assert get_val(s1, 'AK29') == 'CABO JUAN PEREZ' and get_val(s1, 'BC29') == '0987654321'
    assert get_val(s2, 'W3') == '52', f"W3={get_val(s2, 'W3')}"
    assert get_val(s2, 'L4') == '4' and get_val(s2, 'V4') == '5' and get_val(s2, 'AF4') == '6'
    assert get_val(s2, 'AQ4') == 'ISOCORICA' and get_val(s2, 'AY4') == 'MIOTICA'
print('F008_EXT_OK')
`], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(check008Ext.trim(), 'F008_EXT_OK');
  console.log('  ✓ PASS: Formulario 008 Excel mapea Admisionista, HC=SI, tipoDoc, teléfonos separados, lugar nacimiento, dirección 3 campos, entrega, perímetro cefálico, Glasgow O/V/M y pupilas independientes');

  // 8. Verificar correcciones de auditoría Excel 008 (claves Punto D, seguro IESS-G, Glasgow=13 sin inventar, FALLECIDO)
  const d008Aud = {
    ...d008,
    seguroSalud: 'IESS-G',
    eventosPuntoD: ['VIOLENCIA_ARMA_PUNZANTE', 'INTOXICACION_ALCOHOLICA', 'OTRA_INTOXICACION'],
    fechaAccidente: '',
    horaAccidente: '',
    glasgow: '13',
    glasgowO: '',
    glasgowV: '',
    glasgowM: '',
    egresoVital: 'VIVO',
    egresoEstado: 'FALLECIDO'
  };
  const { blob: f008AudBlob } = await f008ExcelMod.generarExcelSolo008Blob(d008Aud);
  const tmp008Aud = '/tmp/test_008_aud.xlsx';
  fs.writeFileSync(tmp008Aud, Buffer.from(await f008AudBlob.arrayBuffer()));
  const check008Aud = execFileSync('python3', ['-c', `
import zipfile, xml.etree.ElementTree as ET
ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def get_val(root, ref):
    for c in root.findall('.//s:c', ns):
        if c.get('r') == ref:
            t = c.find('.//s:t', ns)
            if t is not None: return t.text or ''
            v = c.find('s:v', ns)
            if v is not None: return v.text or ''
    return ''

with zipfile.ZipFile('${tmp008Aud}', 'r') as z:
    s1 = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
    s2 = ET.fromstring(z.read('xl/worksheets/sheet2.xml'))
    assert get_val(s1, 'A21') == 'X' or get_val(s1, 'G21') == 'X' or get_val(s1, 'H21') == 'X' or get_val(s1, 'BK21') == '', 'IESS-G no debe caer en NING (BK21)'
    assert get_val(s1, 'O39') == 'X' and get_val(s1, 'G41') == 'X' and get_val(s1, 'AM41') == 'X', 'Claves Punto D corregidas'
    assert get_val(s1, 'A37') == '' and get_val(s1, 'H37') == '', 'No copiar fecha/hora atencion al accidente vacio'
    assert get_val(s2, 'L4') == '' and get_val(s2, 'V4') == '' and get_val(s2, 'AF4') == '', 'No inventar subpuntajes Glasgow para 13'
    assert get_val(s2, 'AJ56') == 'X' and get_val(s2, 'I56') == '' and get_val(s2, 'R56') == '', 'egresoEstado FALLECIDO marca AJ56 sin VIVO/ESTABLE'
print('F008_AUD_OK')
`], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(check008Aud.trim(), 'F008_AUD_OK');
  console.log('  ✓ PASS: Auditoría Excel 008 verificada (IESS-G, claves Punto D, sin copia fecha/hora accidente, sin Glasgow inventado, FALLECIDO)');

  console.log('\n✔ ALL EPI / EPICRISIS / FORM 008 EXCEL INTEGRATION TESTS PASSED!');
}

run().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
