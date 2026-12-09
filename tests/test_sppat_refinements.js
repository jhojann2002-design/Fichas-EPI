// tests/test_sppat_refinements.js
// Verificación integral del módulo SPPAT / Emergencia (5/6 documentos, hasta 7 páginas)

const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function runSppatTests() {
  console.log('--- Testing SPPAT Refinements & Offline Stamping Engine ---');

  const root = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const mainJs = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
  const sppatJs = fs.readFileSync(path.join(root, 'js/sppat.js'), 'utf8');
  const apiJs = fs.readFileSync(path.join(root, 'js/api.js'), 'utf8');
  const storageJs = fs.readFileSync(path.join(root, 'js/storage.js'), 'utf8');

  // 1. Verificar carga segura en Node.js sin dependencia de CDN en tiempo de import
  assert(!/cdn\.jsdelivr\.net/.test(sppatJs), 'js/sppat.js debe usar asegurarPdfLib (sin import estático CDN)');
  const sppatMod = await import('../js/sppat.js');
  const {
    BOXES_SPPAT,
    compactarPupilas,
    calcularEdadSppat,
    parseTratamientoLineas,
    recopilarDatosSppat,
    compilarExpedienteSppatDoc
  } = sppatMod;
  assert.strictEqual(typeof compilarExpedienteSppatDoc, 'function', 'compilarExpedienteSppatDoc debe exportarse');
  assert.strictEqual(typeof recopilarDatosSppat, 'function', 'recopilarDatosSppat debe exportarse');
  console.log('✓ PASS: js/sppat.js importa limpio en Node.js sin window/document ni CDN');

  // 2. Verificar estructura de contratos HTML y eliminación de IDs muertos
  assert(
    /id="sppat_unicodigo"[^>]*value="13D01"/.test(html),
    '#sppat_unicodigo debe existir con value="13D01"'
  );
  assert(!html.includes('id="sppat_select_cie1"'), 'Select obsoleto sppat_select_cie1 debe haberse eliminado');
  assert(!html.includes('id="sppat_select_cie2"'), 'Select obsoleto sppat_select_cie2 debe haberse eliminado');
  assert(!apiJs.includes('tomSelectSppatCie1'), 'api.js no debe inicializar tomSelectSppatCie1 obsoleto');
  assert(!storageJs.includes('tomSelectSppatCie1'), 'storage.js no debe limpiar tomSelectSppatCie1 obsoleto');

  [
    'sppat_diag_principal_txt', 'sppat_diag_principal_cie', 'sppat_diag_tipo_1',
    'sppat_diag_sec_txt', 'sppat_diag_sec_cie', 'sppat_diag_tipo_2',
    'sppat_diag_3_txt', 'sppat_diag_3_cie', 'sppat_diag_tipo_3',
    'sppat_atencion_tipo', 'sppat_dias_estada',
    'sppat_egreso_vital', 'sppat_egreso_estado', 'sppat_egreso_destino',
    'sppat_egreso_establecimiento', 'sppat_dias_reposo', 'sppat_egreso_obs',
    'sppat_incluir_012a', 'sppat_prioridad_012a', 'sppat_fum_012a',
    'sppat_med_primer_nombre', 'sppat_med_segundo_nombre',
    'sppat_med_primer_ape', 'sppat_med_segundo_ape'
  ].forEach(id => {
    assert(html.includes(`id="${id}"`), `HTML debe contener #${id}`);
  });

  for (let i = 1; i <= 10; i++) {
    assert(html.includes(`id="sppat_app_${i}"`), `HTML debe contener #sppat_app_${i}`);
  }
  for (let i = 1; i <= 15; i++) {
    assert(html.includes(`id="sppat_ef_${i}"`), `HTML debe contener #sppat_ef_${i}`);
  }

  [
    'sppat_relato_accidente',
    'sppat_antecedentes',
    'sppat_examen_fisico',
    'sppat_examen_trauma',
    'sppat_tratamiento'
  ].forEach(id => {
    assert(
      html.includes(`limpiarTextoAS400EnTextarea('${id}')`),
      `HTML debe tener botón 🧹 Limpiar AS400 para #${id}`
    );
  });

  // Confirmar ausencia de IDs muertos en main.js
  assert(!mainJs.includes("getElementById('sppat_institucion')"), 'main.js no debe usar ID muerto sppat_institucion');
  assert(!mainJs.includes("getElementById('sppat_medico_apellidos')"), 'main.js no debe usar ID muerto sppat_medico_apellidos');
  assert(!mainJs.includes("getElementById('sppat_diag_desc')"), 'main.js no debe usar ID muerto sppat_diag_desc');
  assert(mainJs.includes('configurarAutocompleteInput') && mainJs.includes('priorizarSppat: true'), 'main.js debe configurar buscador CIE-10 offline prioritario para SPPAT');
  console.log('✓ PASS: Contratos HTML, controles SPPAT, botones AS400 e IDs en main.js verificados');

  // 3. Verificar invariantes geométricas de BOXES_SPPAT dentro de los límites de página
  const pageDims = {
    autorizacion: { w: 595.32, h: 841.92 },
    form024: { w: 612, h: 792 },
    acta: { w: 595.32, h: 841.92 },
    reclamacion: { w: 595.32, h: 841.92 },
    f008_1: { w: 595.32, h: 841.92 },
    f008_2: { w: 595.32, h: 841.92 },
    f012a: { w: 595.32, h: 841.92 }
  };

  function validateBoxes(node, limit, prefix) {
    if (Array.isArray(node)) {
      if (node.length === 4 && node.every(n => typeof n === 'number')) {
        const [x, y, w, h] = node;
        assert(x >= 0 && y >= 0, `${prefix}: x/y negativos (${x}, ${y})`);
        assert(w > 0 && h > 0, `${prefix}: w/h inválidos (${w}, ${h})`);
        assert(x + w <= limit.w + 1, `${prefix}: x+w (${x + w}) excede ancho ${limit.w}`);
        assert(y + h <= limit.h + 1, `${prefix}: y+h (${y + h}) excede alto ${limit.h}`);
      } else {
        node.forEach((child, idx) => validateBoxes(child, limit, `${prefix}[${idx}]`));
      }
      return;
    }
    if (node && typeof node === 'object') {
      Object.entries(node).forEach(([k, v]) => validateBoxes(v, limit, `${prefix}.${k}`));
    }
  }

  Object.entries(BOXES_SPPAT).forEach(([sec, group]) => {
    const dim = pageDims[sec];
    assert(dim, `Sección desconocida en BOXES_SPPAT: ${sec}`);
    validateBoxes(group, dim, sec);
  });
  console.log('✓ PASS: Todas las cajas de BOXES_SPPAT caen dentro de los límites reales de página');

  // 4. Pruebas unitarias puras: compactarPupilas, calcularEdadSppat, parseTratamientoLineas
  assert.strictEqual(compactarPupilas(''), '');
  assert.strictEqual(compactarPupilas('ISOCORICAS REACTIVAS 3MM'), 'ISOC/+');
  assert.strictEqual(compactarPupilas('ANISOCORICAS ARREACTIVAS'), 'ANIS/AR');
  assert.strictEqual(compactarPupilas('MIDRIATICAS NO REACTIVAS'), 'MIDR/AR');
  assert.strictEqual(compactarPupilas('MIOTICAS REACTIVAS'), 'MIOT/+');
  assert.strictEqual(compactarPupilas('ISOC'), 'ISOC');

  assert.deepStrictEqual(calcularEdadSppat('1995-07-18', '2026-12-08'), { edad: '31', condicion: 'A' });
  assert.deepStrictEqual(calcularEdadSppat('2026-07-08', '2026-12-08'), { edad: '5', condicion: 'M' });
  assert.deepStrictEqual(calcularEdadSppat('2026-11-28', '2026-12-08'), { edad: '10', condicion: 'D' });

  const txLineas = parseTratamientoLineas(
    '1. CEFT RIAXONA 1G IV C/12H\n2. KETOROLACO 60MG IV STAT POR 1 DIA\n3. PARACETAMOL | VO | 500MG | C/8H | 3'
  );
  assert.strictEqual(txLineas.length, 7);
  assert(txLineas[0].med.includes('CEFTRIAXONA'), `AS400 debe unir CEFTRIAXONA, obtenido: ${txLineas[0].med}`);
  assert.strictEqual(txLineas[0].via, 'IV');
  assert.strictEqual(txLineas[0].dosis, '1G');
  assert.strictEqual(txLineas[0].pos, 'C/12H');
  assert(txLineas[1].med.includes('KETOROLACO'), `Debe extraer KETOROLACO, obtenido: ${txLineas[1].med}`);
  assert.strictEqual(txLineas[1].via, 'IV');
  assert.strictEqual(txLineas[1].pos, 'STAT');
  assert.strictEqual(txLineas[2].med, 'PARACETAMOL');
  assert.strictEqual(txLineas[2].dias, '3');
  console.log('✓ PASS: compactarPupilas, calcularEdadSppat y parseTratamientoLineas probados');

  // 5. Prueba de integración offline con PDFDocument Mock (7 páginas con 012A y 6 sin 012A)
  function crearMockPdfLib() {
    const createPage = (pageNum) => {
      const draws = [];
      return {
        _draws: draws,
        drawText(text, opts = {}) {
          draws.push({ pageNum, text: String(text), x: opts.x, y: opts.y, size: opts.size });
        },
        drawRectangle() {}
      };
    };

    const mockFont = {
      widthOfTextAtSize(text, size) {
        return String(text || '').length * size * 0.52;
      }
    };

    const makeLoadedDoc = (pagesArr) => ({
      pages: pagesArr,
      getPageCount() { return pagesArr.length; },
      getPageIndices() { return pagesArr.map((_, i) => i); }
    });

    const PDFDocument = {
      async create() {
        const addedPages = [];
        return {
          _pages: addedPages,
          async embedFont(name) { return { ...mockFont, name }; },
          async copyPages(srcDoc, indices) {
            return indices.map((i) => createPage(addedPages.length + i + 1));
          },
          addPage(page) {
            addedPages.push(page);
            return page;
          },
          getPageCount() { return addedPages.length; }
        };
      },
      async load(bytes) {
        // bytes encode pageCount directly for deterministic mock templates
        const count = Number(bytes) || 1;
        return makeLoadedDoc(Array.from({ length: count }, (_, i) => i));
      }
    };
    const StandardFonts = { Helvetica: 'Helvetica', HelveticaBold: 'HelveticaBold' };
    return { PDFDocument, StandardFonts };
  }

  const { PDFDocument, StandardFonts } = crearMockPdfLib();
  const baseDatos = {
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO',
    institucionCorta: 'IESS',
    unicodigo: '13D01',
    provinciaEstablecimiento: 'MANABI',
    cantonEstablecimiento: 'PORTOVIEJO',
    parroquiaEstablecimiento: '18 DE OCTUBRE',
    historiaClinica: '1314710946',
    numArchivo: '1314710946',
    cama: 'OBS-3',
    sala: 'EMERGENCIA',
    cedula: '1314710946',
    primerApellido: 'QUIROZ',
    segundoApellido: 'MOREIRA',
    primerNombre: 'JESUS',
    segundoNombre: 'RAFAEL',
    nombreCompleto: 'QUIROZ MOREIRA JESUS RAFAEL',
    sexo: 'MASCULINO',
    fechaNacimiento: '2026-07-08',
    edad: '5',
    condicionEdad: 'M',
    ocupacion: 'NINGUNA',
    estadoCivil: 'SOLTERO',
    nacionalidad: 'ECUATORIANA',
    etnia: 'MESTIZO',
    escolaridad: 'NINGUNA',
    tipoDocumento: 'CC/CI',
    seguroSalud: 'IESS-G',
    provincia: 'MANABI',
    canton: 'PORTOVIEJO',
    parroquia: 'PORTOVIEJO',
    barrio: 'LOS ALAMOS',
    direccion: 'AV. DEL EJERCITO SECTOR REY',
    telefono: '0987654321',
    quienFirma: 'REPRESENTANTE',
    esRepresentante: true,
    acomNombre: 'MARIA ELENA MOREIRA CEDEÑO',
    acomCedula: '1305432109',
    acomParentesco: 'MADRE',
    acomTelefono: '0991122334',
    fechaAtencion: '2026-12-08',
    horaAtencion: '14:35',
    motivoAtencion: 'TRAUMA POR ACCIDENTE DE TRÁNSITO',
    condicionLlegada: 'ESTABLE',
    lugarAccidente: 'VIA PORTOVIEJO CRUCITA',
    direccionAccidente: 'VIA PORTOVIEJO CRUCITA',
    condicionAccidentado: 'OCUPANTE',
    relatoAccidente: 'IMPACTO LATERAL EN MOTOCICLETA.',
    custodiaPolicial: 'NO',
    alientoAlcoholico: '',
    modoLlegada: 'AMBULANCIA',
    vehiculoPlaca: 'MBC-1234',
    vehiculoAsegurado: true,
    vehiculoAseguradora: 'SPPAT',
    certificadoSoat: '13D01-SPPAT',
    polizaDesde: '2026-01-01',
    polizaHasta: '2026-12-31',
    atencionTipo: 'OBSERVACION',
    diasEstada: '1',
    presionArterial: '100/60',
    pulso: '110',
    frecuenciaResp: '24',
    pulsioximetria: '98',
    glasgow: '15',
    pupilas: 'ISOCORICAS REACTIVAS',
    llenadoCapilar: '2 SEG',
    peso: '7',
    talla: '65',
    glicemia: '90',
    appSeleccionados: [1],
    antecedentesDetalle: '1. NIEGA ALERGIAS',
    efSeleccionados: [1, 15],
    examenFisicoDetalle: 'HERIDA SUPERFICIAL EN PIERNA.',
    examenTraumaDetalle: 'EDEMA EN TOBILLO DERECHO.',
    tratamiento: 'PARACETAMOL 150MG VO C/8H',
    diagnosticoPrincipal: 'MOTOCICLISTA LESIONADO',
    ciePrincipal: 'V23.4',
    diagTipo1: 'AMBOS',
    diagnosticoSecundario: 'FRACTURA DEL MALEOLO EXTERNO',
    cieSecundario: 'S82.6',
    diagTipo2: 'PRE',
    diagnosticoTercero: 'HERIDA DEL CUERO CABELLUDO',
    cieTercero: 'S01.0',
    diagTipo3: 'DEF',
    egresoVital: 'VIVO',
    egresoEstado: 'ESTABLE',
    egresoDestino: 'OBSERVACION',
    egresoEstablecimiento: '',
    egresoObs: 'OBSERVACION Y ANALGESIA',
    diasReposo: '10',
    incluir012a: true,
    prioridad012a: 'URGENTE',
    estudioImagenSolicitado: '73600 - RX TOBILLO AP Y LATERAL',
    motivoImagen: 'DESCARTAR FRACTURA',
    primerNombreMed: 'YANDRY',
    segundoNombreMed: 'ALBERTO',
    primerApellidoMed: 'SALTOS',
    segundoApellidoMed: 'MEZA',
    medicoNombre: 'YANDRY ALBERTO SALTOS MEZA',
    medicoCedula: '1311851735',
    medicoEspecialidad: 'MEDICO RESIDENTE',
    observacionesEntregaServicio: 'PACIENTE ESTABLE',
    actaTipoPrestador: 'RPIS - IESS',
    actaContacto: 'YANDRY SALTOS MEZA',
    actaTelefono: '052630555',
    actaEmail: 'emergencia@hgp.gob.ec',
    actaRespNombre: 'YANDRY SALTOS MEZA',
    actaRespCedula: '1311851735'
  };

  // Caso A: Con Form 012A (7 páginas: 1 autorizacion, 1 024, 1 acta, 1 reclamacion, 2 008, 1 012A)
  const doc7 = await compilarExpedienteSppatDoc(
    PDFDocument,
    StandardFonts,
    { acta: 2, form024: 1, reclamacion: 1, form008: 2, form012a: 1 },
    baseDatos
  );
  assert.strictEqual(doc7.getPageCount(), 7, 'Debe generar 7 páginas cuando incluir012a es true');

  const p1Texts = doc7._pages[0]._draws.map(x => x.text);
  const p2Texts = doc7._pages[1]._draws.map(x => x.text);
  const p4Texts = doc7._pages[3]._draws.map(x => x.text);
  const p5Texts = doc7._pages[4]._draws.map(x => x.text);
  const p6Texts = doc7._pages[5]._draws.map(x => x.text);
  const p7Texts = doc7._pages[6]._draws.map(x => x.text);

  assert(p1Texts.includes('MARIA ELENA MOREIRA CEDEÑO'), 'Autorización debe estampar representante');
  assert(p2Texts.includes('MADRE'), 'Form 024 debe estampar parentesco');
  assert(p4Texts.includes('S82.6 - FRACTURA DEL MALEOLO EXTERNO'), 'Reclamación debe estampar diagnóstico de egreso');
  assert(p5Texts.includes('5') && p5Texts.includes('X'), '008-B debe marcar edad pediátrica 5 meses');
  assert(p6Texts.includes('YANDRY ALBERTO') || p6Texts.includes('YANDRY'), '008-P debe estampar primer nombre del médico');
  assert(p6Texts.includes('SALTOS') && p6Texts.includes('MEZA'), '008-P debe estampar ambos apellidos del médico');
  assert(p6Texts.includes('PARACETAMOL') && p6Texts.includes('C/8H'), '008-N debe estampar tratamiento');
  assert(p6Texts.includes('10'), '008-O debe estampar días de reposo');
  assert(p7Texts.includes('V23.4') && p7Texts.includes('S82.6') && p7Texts.includes('S01.0'), '012A debe estampar 3 diagnósticos');

  // Caso B: Sin Form 012A + Antecedentes vacíos -> 6 páginas y NO APLICA
  const doc6 = await compilarExpedienteSppatDoc(
    PDFDocument,
    StandardFonts,
    { acta: 2, form024: 1, reclamacion: 1, form008: 2, form012a: null },
    {
      ...baseDatos,
      incluir012a: false,
      estudioImagenSolicitado: '',
      appSeleccionados: [],
      antecedentesDetalle: ''
    }
  );
  assert.strictEqual(doc6.getPageCount(), 6, 'Debe omitir página 012A cuando incluir012a es false (6 páginas)');
  console.log('✓ PASS: Compilación offline SPPAT verificada en escenarios de 7 y 6 páginas');
  console.log('\n--- All SPPAT Refinements & Engine Tests Passed! ---');
}

runSppatTests().catch(err => {
  console.error('FAILED:', err);
  process.exit(1);
});
