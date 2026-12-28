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
  const rxMod = await import('../js/rxCatalog.js');
  const medicosMod = await import('../js/medicos.js');
  const {
    BOXES_SPPAT,
    compactarPupilas,
    calcularEdadSppat,
    parseTratamientoLineas,
    recopilarDatosSppat,
    construirDatosEpicrisisDesdeSppat,
    compilarExpedienteSppatDoc
  } = sppatMod;
  assert.strictEqual(typeof compilarExpedienteSppatDoc, 'function', 'compilarExpedienteSppatDoc debe exportarse');
  assert.strictEqual(typeof construirDatosEpicrisisDesdeSppat, 'function', 'construirDatosEpicrisisDesdeSppat debe exportarse');
  assert.strictEqual(typeof recopilarDatosSppat, 'function', 'recopilarDatosSppat debe exportarse');
  assert.strictEqual(typeof rxMod.guardarEstudioRxPersonalizado, 'function', 'rxCatalog.js debe importar limpio en Node');
  assert.strictEqual(typeof medicosMod.validarCedulaEcuatoriana, 'function', 'medicos.js debe importar limpio en Node');

  const epicrisisJs = fs.readFileSync(path.join(root, 'js/epicrisis.js'), 'utf8');
  assert(epicrisisJs.includes('export async function generarEpicrisisPdfDoc'), 'epicrisis.js debe exportar generarEpicrisisPdfDoc para reutilización en SPPAT');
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
    'sppat_diag_principal_txt', 'sppat_diag_principal_cie',
    'sppat_diag_sec_txt', 'sppat_diag_sec_cie',
    'sppat_diag_3_txt', 'sppat_diag_3_cie',
    'sppat_diag_def1_txt', 'sppat_diag_def1_cie',
    'sppat_diag_def2_txt', 'sppat_diag_def2_cie',
    'sppat_diag_def3_txt', 'sppat_diag_def3_cie',
    'estado_nivel_educacion', 'tipo_empresa_trabajo',
    'grupo_prioritario', 'especificar_grupo_prioritario',
    'sppat_atencion_tipo', 'sppat_dias_estada',
    'sppat_egreso_vital', 'sppat_egreso_estado', 'sppat_egreso_destino',
    'sppat_egreso_establecimiento', 'sppat_dias_reposo', 'sppat_egreso_obs',
    'sppat_incluir_012a', 'sppat_prioridad_012a', 'sppat_fum_012a',
    'sppat_med_primer_nombre', 'sppat_med_segundo_nombre',
    'sppat_med_primer_ape', 'sppat_med_segundo_ape',
    'sppat_incluir_epicrisis', 'bloqueCamposEpicrisisSppat',
    'sppat_epi_evolucion', 'sppat_epi_hallazgos', 'sppat_epi_indicaciones',
    'sppat_epi_cuadro_custom', 'sppat_epi_tratamiento_custom',
    'sppat_epi_causa_ext_txt', 'sppat_epi_causa_ext_cie',
    'sppat_epi_hora', 'sppat_fecha_egreso', 'sppat_relato_reclamacion',
    'sppat_acta_incluir_cabecera',
    'accordionSppat', 'sppat_fecha_accidente', 'sppat_hora_accidente',
    'sppat_recl_incluir_p3_5', 'bloqueReclPuntos3a5', 'sppat_recl_diag_ingreso', 'sppat_recl_diag_egreso',
    'sppat_tratamiento_rows', 'sppat_rx_buscador', 'sppat_rx_seleccionados', 'nuevo_rx_estudio', 'sppat_rx_resumen',
    'sppat_epi_diag_principal_txt', 'sppat_epi_med1_primer_nombre',
    'epi_medicos_sugeridos', 'epicrisis_medicos_sugeridos',
    'sppat_medicos_sugeridos', 'sppat_epi_medicos_sugeridos'
  ].forEach(id => {
    assert(html.includes(`id="${id}"`), `HTML debe contener #${id}`);
  });
  assert(!html.includes('id="chipsRxContainer"'), 'HTML no debe incluir pastillas redundantes #chipsRxContainer');

  // Sin códigos numéricos Rx erróneos hardcoded en catálogo base ni HTML
  assert(
    rxMod.ESTUDIOS_RX_BASE.every(it => !it.codigo && !/^\d{4,6}\s*-/.test(it.estudio)),
    'ESTUDIOS_RX_BASE no debe traer códigos numéricos erróneos prefijados'
  );
  assert(!/onclick="window\.alternarEstudioRx\(this,\s*'736/.test(html), 'index.html no debe quemar códigos Rx erróneos');

  const tagSwitchEpi = html.match(/<input[^>]*id="sppat_incluir_epicrisis"[^>]*>/)?.[0] || '';
  assert(tagSwitchEpi && !/\schecked(?:\s|>|=)/.test(tagSwitchEpi), '#sppat_incluir_epicrisis debe iniciar apagado por defecto');
  assert(mainJs.includes('export function alternarEpicrisisSppat'), 'main.js debe exportar alternarEpicrisisSppat');

  ['sppat_diag_def1_txt', 'sppat_diag_def2_txt', 'sppat_diag_def3_txt'].forEach(txtId => {
    assert(html.includes(`id="${txtId}"`), `HTML debe permitir 3 definitivos (#${txtId})`);
  });
  assert(!/id="sppat_veh_asegurado"[^>]*checked/.test(html), '#sppat_veh_asegurado NO debe iniciar marcado por defecto');

  assert.strictEqual(medicosMod.validarFormatoCedulaPaciente('0912345678'), true, 'Cédula provincia 09 debe aceptarse para paciente');
  assert.strictEqual(medicosMod.validarFormatoCedulaPaciente('0991234567'), true, 'Cédula 09 con 3er dígito 9 debe aceptarse para paciente');
  assert.strictEqual(medicosMod.validarFormatoCedulaPaciente('2400123456'), true, 'Cédula provincia 24 debe aceptarse');
  assert.strictEqual(medicosMod.validarFormatoCedulaPaciente('3012345678'), true, 'Cédula exterior 30 debe aceptarse');
  assert.strictEqual(medicosMod.validarFormatoCedulaPaciente('2512345678'), false, 'Provincia 25 inválida debe rechazarse');

  [
    'sppat_epi_evolucion',
    'sppat_epi_hallazgos',
    'sppat_epi_cuadro_custom',
    'sppat_epi_tratamiento_custom'
  ].forEach(id => {
    assert(
      html.includes(`limpiarTextoAS400EnTextarea('${id}')`),
      `HTML debe tener botón Limpiar AS400 para #${id}`
    );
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
      `HTML debe tener botón Limpiar AS400 para #${id}`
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
  // Verificar alineación exacta de las 2 líneas de Informe del Accidente en Reclamación SPPAT
  assert(
    BOXES_SPPAT.reclamacion.relatoLinea1[0] >= 218.5 && BOXES_SPPAT.reclamacion.relatoLinea2[0] >= 218.5,
    'Ambas líneas de Informe del Accidente deben iniciar en x >= 218.5 sobre sus rayas impresas'
  );
  assert.strictEqual(
    BOXES_SPPAT.reclamacion.relatoLinea1[0],
    BOXES_SPPAT.reclamacion.relatoLinea2[0],
    'Línea 1 y Línea 2 del relato en Reclamación deben estar alineadas en X'
  );
  console.log('✓ PASS: Todas las cajas de BOXES_SPPAT caen dentro de los límites reales de página y alineación relato verificada');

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

  // Lista AS400 multilínea sin numeración, con vías/unidades variadas y continuación de renglón
  const txAs400Lista = parseTratamientoLineas(
    'PARACETAMOL 1GR VIA ORAL C/8H\nKETOROLACO 30MG ENDOVENOSO STAT\nPOR 2 DIAS\nOMEPRAZOL 40MG IV QD\n- METOCLOPRAMIDA 10MG IV PRN\nCLORURO DE SODIO 0.9% 1000CC IV; TRAMADOL 50MG IV'
  );
  assert.strictEqual(txAs400Lista[0].med, 'PARACETAMOL', 'Fila 1 debe ser PARACETAMOL');
  assert.strictEqual(txAs400Lista[0].via, 'VO', 'Fila 1 debe detectar VIA ORAL -> VO');
  assert.strictEqual(txAs400Lista[0].dosis, '1GR', 'Fila 1 dosis 1GR');
  assert.strictEqual(txAs400Lista[1].med, 'KETOROLACO', 'Fila 2 debe ser KETOROLACO y unir continuación POR 2 DIAS');
  assert.strictEqual(txAs400Lista[1].dias, '2', 'Fila 2 debe conservar días de la línea de continuación');
  assert.strictEqual(txAs400Lista[2].med, 'OMEPRAZOL', 'Fila 3 debe ser OMEPRAZOL (sin colapsar en fila 2)');
  assert.strictEqual(txAs400Lista[2].pos, 'C/24H', 'Fila 3 QD -> C/24H');
  assert.strictEqual(txAs400Lista[3].med, 'METOCLOPRAMIDA', 'Fila 4 debe limpiar guión "- "');
  assert(txAs400Lista[4].med.includes('CLORURO DE SODIO'), 'Fila 5 debe separar por ";"');
  assert.strictEqual(txAs400Lista[5].med, 'TRAMADOL', 'Fila 6 debe extraer TRAMADOL tras ";"');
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
    fechaAccidente: '2026-12-07',
    horaAccidente: '22:15',
    motivoAtencion: 'TRAUMA POR ACCIDENTE DE TRÁNSITO',
    condicionLlegada: 'ESTABLE',
    lugarAccidente: 'VIA PORTOVIEJO CRUCITA',
    direccionAccidente: 'VIA PORTOVIEJO CRUCITA',
    condicionAccidentado: 'OCUPANTE',
    relatoAccidente: 'CONDUCTOR DE MOTOCICLETA IMPACTADO LATERALMENTE POR AUTOMOVIL EN VIA PRINCIPAL, PRESENTANDO TRAUMA DE TOBILLO DERECHO Y HERIDA EN CUERO CABELLUDO.',
    custodiaPolicial: 'NO',
    alientoAlcoholico: '',
    modoLlegada: 'AMBULANCIA',
    vehiculoPlaca: '',
    vehiculoAsegurado: false,
    vehiculoAseguradora: '',
    certificadoSoat: '',
    polizaDesde: '',
    polizaHasta: '',
    llenarVehiculoSppat: false,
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
    tratamientoItems: [
      { med: 'PARACETAMOL', via: 'VO', dosis: '150MG', pos: 'C/8H', dias: '3' },
      { med: 'KETOROLACO', via: 'IV', dosis: '30MG', pos: 'STAT', dias: '1' }
    ],
    // Caso clave: Diag 1 = DEF, Diag 2 = PRE (Causa Ext), Diag 3 = PRE -> debe compactar L1/L2 y M1 sin huecos
    diagnosticoPrincipal: 'FRACTURA DEL MALEOLO EXTERNO',
    ciePrincipal: 'S82.6',
    diagTipo1: 'DEF',
    diagnosticoSecundario: 'MOTOCICLISTA LESIONADO',
    cieSecundario: 'V23.4',
    diagTipo2: 'PRE',
    diagnosticoTercero: 'HERIDA DEL CUERO CABELLUDO',
    cieTercero: 'S01.0',
    diagTipo3: 'PRE',
    egresoVital: 'VIVO',
    egresoEstado: 'ESTABLE',
    egresoDestino: 'OBSERVACION',
    egresoEstablecimiento: '',
    egresoObs: 'OBSERVACION Y ANALGESIA',
    diasReposo: '10',
    incluirReclPuntos3a5: false,
    epiCuadro: 'CUADRO CLINICO INDEPENDIENTE DE EPICRISIS',
    epiEvolucion: 'EVOLUCION FAVORABLE DURANTE ESTANCIA EN OBSERVACION',
    epiHallazgos: 'RX DE TOBILLO: FRACTURA NO DESPLAZADA DEL MALEOLO EXTERNO.',
    epiTratamiento: 'KETOROLACO 30MG IV STAT + ANALGESIA AMBULATORIA',
    epiIndicaciones: 'ALTA CON SIGNOS DE ALARMA Y FERULA',
    epiDiagPrincipal: 'FRACTURA DEL MALEOLO EXTERNO',
    epiCiePrincipal: 'S82.6',
    epiDiagSec1: 'HERIDA DEL CUERO CABELLUDO',
    epiCieSec1: 'S01.0',
    epiCausaExtDesc: 'MOTOCICLISTA LESIONADO',
    epiCausaExtCie: 'V23.4',
    epiCondVital: 'VIVO',
    epiDiasEstada: '1',
    epiDiasReposo: '10',
    epiMed1PrimerNombre: 'MAYRA',
    epiMed1SegundoNombre: 'ALEJANDRA',
    epiMed1PrimerApellido: 'CEDEÑO',
    epiMed1SegundoApellido: 'MERA',
    epiMed1Nombre: 'DRA. MAYRA ALEJANDRA CEDEÑO MERA',
    epiMed1Doc: '1312124991',
    epiMed1Esp: 'CIRUGIA GENERAL',
    incluir012a: true,
    prioridad012a: 'URGENTE',
    estudioImagenSolicitado: 'RX TOBILLO AP Y LATERAL',
    motivoImagen: 'DESCARTAR FRACTURA',
    primerNombreMed: 'YANDRY',
    segundoNombreMed: 'ALBERTO',
    primerApellidoMed: 'SALTOS',
    segundoApellidoMed: 'MEZA',
    medicoNombre: 'YANDRY ALBERTO SALTOS MEZA',
    medicoCedula: '1311851735',
    medicoEspecialidad: 'MEDICO RESIDENTE',
    observacionesEntregaServicio: 'NINGUNA',
    actaIncluirCabecera: false,
    actaTipoPrestador: '',
    actaContacto: '',
    actaTelefono: '',
    actaEmail: '',
    actaRespNombre: '',
    actaRespCedula: ''
  };

  // Pruebas unitarias de construirDatosEpicrisisDesdeSppat (Independencia total respecto al 008)
  const dEpi = construirDatosEpicrisisDesdeSppat(baseDatos);
  assert.strictEqual(dEpi.cie_principal, 'S82.6', 'Epicrisis debe usar su propio diagnóstico principal');
  assert.strictEqual(dEpi.cie_sec_1, 'S01.0', 'Epicrisis debe usar su propio diagnóstico secundario');
  assert.strictEqual(dEpi.cie_causa_ext, 'V23.4', 'Epicrisis debe usar su propia causa externa');
  assert.strictEqual(dEpi.cuadro_clinico, 'CUADRO CLINICO INDEPENDIENTE DE EPICRISIS');
  assert.strictEqual(dEpi.tratamiento, 'KETOROLACO 30MG IV STAT + ANALGESIA AMBULATORIA');
  assert.strictEqual(dEpi.medico_1_doc, '1312124991', 'Epicrisis usa su médico independiente y no el del 008');

  const dEpiSolo008Vacio = construirDatosEpicrisisDesdeSppat({
    ...baseDatos,
    epiCuadro: '',
    epiEvolucion: '',
    epiHallazgos: '',
    epiTratamiento: '',
    epiIndicaciones: '',
    epiDiagPrincipal: '',
    epiCiePrincipal: '',
    epiDiagSec1: '',
    epiCieSec1: '',
    epiCausaExtDesc: '',
    epiCausaExtCie: '',
    epiDiasEstada: '',
    epiDiasReposo: '',
    epiMed1PrimerNombre: '',
    epiMed1SegundoNombre: '',
    epiMed1PrimerApellido: '',
    epiMed1SegundoApellido: '',
    epiMed1Nombre: '',
    epiMed1Doc: '',
    epiMed1Esp: ''
  });
  assert.strictEqual(dEpiSolo008Vacio.cuadro_clinico, '', 'Form 006 NO debe heredar en silencio el relato del 008');
  assert.strictEqual(dEpiSolo008Vacio.tratamiento, '', 'Form 006 NO debe heredar en silencio el tratamiento del 008');
  assert.strictEqual(dEpiSolo008Vacio.cie_principal, '', 'Form 006 NO debe heredar en silencio los diagnósticos del 008');
  assert.strictEqual(dEpiSolo008Vacio.medico_1_nombre, '', 'Form 006 NO debe heredar en silencio el médico del 008');
  console.log('✓ PASS: construirDatosEpicrisisDesdeSppat es 100% independiente del Form. 008');

  // Caso A: Con Epicrisis (2 págs) y Form 012A + Reclamación Puntos 3-5 APAGADOS -> 9 páginas totales
  const doc9 = await compilarExpedienteSppatDoc(
    PDFDocument,
    StandardFonts,
    { acta: 2, form024: 1, reclamacion: 1, form008: 2, epicrisis: 2, form012a: 1 },
    { ...baseDatos, incluirEpicrisis: true }
  );
  assert.strictEqual(doc9.getPageCount(), 9, 'Debe generar 9 páginas cuando incluye Epicrisis (2) + 012A (1)');

  const p1Texts = doc9._pages[0]._draws.map(x => x.text);
  const p2Texts = doc9._pages[1]._draws.map(x => x.text);
  const p3Texts = doc9._pages[2]._draws.map(x => x.text);
  const p4Draws = doc9._pages[3]._draws;
  const p4Texts = p4Draws.map(x => x.text);
  const p5Texts = doc9._pages[4]._draws.map(x => x.text);
  const p6Draws = doc9._pages[5]._draws;
  const p6Texts = p6Draws.map(x => x.text);
  // págs índices 6 y 7 = Epicrisis; pág índice 8 = 012A
  const p9Texts = doc9._pages[8]._draws.map(x => x.text);

  assert(p1Texts.includes('MARIA ELENA MOREIRA CEDEÑO'), 'Autorización debe estampar representante');

  // Form. 024: encabezado lleno, Secciones 1, 2 y 3 COMPLETAMENTE EN BLANCO
  assert(p2Texts.includes('QUIROZ') && p2Texts.includes('HOSPITAL GENERAL PORTOVIEJO'), 'Form 024 debe estampar encabezado superior');
  assert(!p2Texts.includes('MARIA ELENA MOREIRA CEDEÑO'), 'Form 024 NO debe llenar representante en Sección 1');
  assert(!p2Texts.includes('1305432109'), 'Form 024 NO debe llenar cédula de representante en Sección 1');
  assert(!p2Texts.includes('MADRE'), 'Form 024 NO debe llenar parentesco en Sección 1');
  assert(!p2Texts.includes('YANDRY ALBERTO SALTOS MEZA'), 'Form 024 NO debe llenar médico en Sección 1');

  // Acta: cuadro superior de Prestador en blanco por defecto + NINGUNA omitida + Beneficiario/Acuse presentes
  assert(p3Texts.includes('QUIROZ MOREIRA JESUS RAFAEL'), 'Acta debe estampar beneficiario');
  assert(!p3Texts.includes('RPIS - IESS'), 'Acta NO debe estampar cuadro superior de prestador por defecto');
  assert(!p3Texts.includes('NINGUNA'), 'Acta NO debe estampar texto NINGUNA');

  // Reclamación (Puntos 3-5 APAGADOS por defecto): 2.2 usa Fecha/Hora Accidente (2026-12-07 22:15), Puntos 3-5 completamente en blanco
  const relatoDraws = p4Draws.filter(d => d.y >= 508 && d.y <= 530);
  assert(relatoDraws.length >= 2, `Informe del Accidente debe aprovechar las 2 líneas cuando es largo (actual: ${relatoDraws.length})`);
  assert(relatoDraws.every(d => d.x >= 218.5), 'Ambas líneas de Informe del Accidente deben iniciar en x >= 218.5 (nunca a la izquierda x=62)');
  assert(!p4Texts.includes('13D01-SPPAT'), 'Reclamación NO debe forzar 2.3 Vehículo Asegurado por defecto');
  const p4UbicAccDraws = p4Draws.filter(d => d.y >= 540 && d.y <= 555);
  assert.strictEqual(p4UbicAccDraws.length, 0, 'Reclamación 2.2 NO debe copiar provincia/cantón/parroquia/barrio de residencia si no se ingresaron');
  const p4Punto3a5Draws = p4Draws.filter(d => d.y <= 400);
  assert.strictEqual(p4Punto3a5Draws.length, 0, 'Con incluirReclPuntos3a5=false, Puntos 3, 4 y 5 deben quedar completamente en blanco');
  assert(p4Draws.some(d => d.y >= 565 && d.x >= 510 && d.text === '2'), 'Reclamación 2.2 debe estampar hora del ACCIDENTE (22:15)');

  // Form. 008 Pág 1: Admisionista = nombre médico + Punto D usa fecha/hora del ACCIDENTE, Punto B/C conserva atención
  assert(p5Texts.includes('SALTOS MEZA YANDRY ALBERTO'), '008-B Admisionista debe estampar nombre del médico responsable');
  assert(p5Texts.includes('2026-12-07') && p5Texts.includes('22:15'), '008-D debe estampar fecha y hora del ACCIDENTE');
  assert(p5Texts.includes('2026-12-08') && p5Texts.includes('14:35'), '008 B/C debe conservar fecha y hora de ATENCIÓN');
  assert(p5Texts.includes('5') && p5Texts.includes('X'), '008-B debe marcar edad pediátrica 5 meses');

  // 008-L / M: Compactación independiente desde la fila 1 (S82.6 DEF -> M1; V23.4 PRE -> L1; S01.0 PRE -> L2)
  const s82Draw = p6Draws.find(d => d.text === 'S82.6');
  const v23Draw = p6Draws.find(d => d.text === 'V23.4');
  const s01Draw = p6Draws.find(d => d.text === 'S01.0');
  assert(s82Draw && s82Draw.x >= 540 && s82Draw.y >= 452, `DEF #1 (S82.6) debe ir en M1 (dxDefCie1), obtenido: ${JSON.stringify(s82Draw)}`);
  assert(v23Draw && v23Draw.x >= 258 && v23Draw.x < 300 && v23Draw.y >= 452, `PRE #1 (V23.4) debe compactarse en L1 (dxPresCie1), obtenido: ${JSON.stringify(v23Draw)}`);
  assert(s01Draw && s01Draw.x >= 258 && s01Draw.x < 300 && s01Draw.y >= 437 && s01Draw.y < 452, `PRE #2 (S01.0) debe compactarse en L2 (dxPresCie2), obtenido: ${JSON.stringify(s01Draw)}`);

  assert(p6Texts.includes('YANDRY ALBERTO') || p6Texts.includes('YANDRY'), '008-P debe estampar primer nombre del médico');
  assert(p6Texts.includes('SALTOS') && p6Texts.includes('MEZA'), '008-P debe estampar ambos apellidos del médico');
  assert(p6Texts.includes('PARACETAMOL') && p6Texts.includes('C/8H') && p6Texts.includes('KETOROLACO') && p6Texts.includes('STAT'), '008-N debe estampar filas estructuradas tratamientoItems');
  assert(p6Texts.includes('10'), '008-O debe estampar días de reposo');
  assert(p9Texts.includes('S82.6') && p9Texts.includes('V23.4') && p9Texts.includes('S01.0'), '012A debe estampar los 3 diagnósticos en pág 9');

  // Caso B: Sin Form 012A + Con Epicrisis (2 págs) -> 8 páginas totales
  const doc8 = await compilarExpedienteSppatDoc(
    PDFDocument,
    StandardFonts,
    { acta: 2, form024: 1, reclamacion: 1, form008: 2, epicrisis: 2, form012a: null },
    {
      ...baseDatos,
      incluir012a: false,
      estudioImagenSolicitado: '',
      appSeleccionados: [],
      antecedentesDetalle: ''
    }
  );
  assert.strictEqual(doc8.getPageCount(), 8, 'Debe omitir página 012A manteniendo Epicrisis (8 páginas)');

  // Caso C: Reclamación con Puntos 3-5 ACTIVOS + ALTA DEFINITIVA + Diagnósticos editados + 3.2/4/5 + vehículo explícito
  const docAlta = await compilarExpedienteSppatDoc(
    PDFDocument,
    StandardFonts,
    { acta: 2, form024: 1, reclamacion: 1, form008: 2, epicrisis: 2, form012a: null },
    {
      ...baseDatos,
      incluirEpicrisis: true,
      incluir012a: false,
      incluirReclPuntos3a5: true,
      egresoDestino: 'ALTA DEFINITIVA',
      atencionTipo: 'AMBULATORIO',
      reclDiagIngreso: 'S82.6 - DIAGNOSTICO EDITADO INGRESO RECLAMACION',
      reclDiagEgreso: 'S82.6 - DIAGNOSTICO EDITADO EGRESO RECLAMACION',
      reclRefDeServicio: 'C.S. CRUCITA',
      reclRefDeCiudad: 'PORTOVIEJO',
      reclRefDeFecha: '2026-12-08',
      reclDeclAutorizado: 'DR. DIRECTOR HOSPITALARIO',
      reclDeclFecha: '2026-12-08',
      vehiculoAsegurado: true,
      vehiculoAseguradora: 'SPPAT',
      llenarVehiculoSppat: true,
      provinciaAccidente: 'MANABI',
      cantonAccidente: 'PORTOVIEJO',
      parroquiaAccidente: 'CRUCITA',
      barrioAccidente: 'LAS GILCES',
      modoLlegada: 'AMBULANCIA',
      fuenteInfoManual: 'PARAMEDICO ECU 911',
      entregaPersona: 'CUERPO DE BOMBEROS',
      entregaTelefono: '052630911'
    }
  );
  const p4AltaDraws = docAlta._pages[3]._draws;
  const p4AltaTexts = p4AltaDraws.map(x => x.text);
  const p5AltaDraws = docAlta._pages[4]._draws;
  const p5AltaTexts = p5AltaDraws.map(x => x.text);
  assert(p4AltaDraws.some(d => d.y >= 540 && d.y <= 555 && d.text === 'MANABI'), 'Reclamación 2.2 debe estampar provinciaAccidente');
  assert(p4AltaDraws.some(d => d.y >= 540 && d.y <= 555 && d.text === 'PORTOVIEJO'), 'Reclamación 2.2 debe estampar cantonAccidente');
  assert(p4AltaDraws.some(d => d.y >= 540 && d.y <= 555 && d.text === 'CRUCITA'), 'Reclamación 2.2 debe estampar parroquiaAccidente');
  assert(p4AltaDraws.some(d => d.y >= 540 && d.y <= 555 && d.text === 'LAS GILCES'), 'Reclamación 2.2 debe estampar barrioAccidente');
  assert(p5AltaDraws.some(d => d.text === 'X' && d.x >= 137 && d.x <= 156 && d.y >= 441 && d.y <= 457), '008 SPPAT debe marcar casilla AMBULANCIA');
  assert(p5AltaTexts.includes('PARAMEDICO ECU 911') && p5AltaTexts.includes('CUERPO DE BOMBEROS') && p5AltaTexts.includes('052630911'), '008 SPPAT debe estampar fuenteInfoManual, entregaPersona y entregaTelefono');
  const egrAltaFechaDraws = p4AltaDraws.filter(d => d.y >= 354 && d.y <= 366 && d.x >= 139 && d.x <= 245);
  assert(egrAltaFechaDraws.length >= 6, 'Reclamación con Puntos 3-5 activos debe estampar Fecha de Egreso en ALTA DEFINITIVA');
  assert(p4AltaDraws.some(d => d.text === '13D01-SPPAT'), 'Reclamación debe estampar 2.3 cuando se marca vehículo asegurado');
  assert(p4AltaTexts.some(t => t.includes('DIAGNOSTICO EDITADO INGRESO RECLAMACION')), 'Reclamación debe respetar diagnóstico editable propio');
  assert(p4AltaTexts.includes('C.S. CRUCITA') && p4AltaTexts.includes('DR. DIRECTOR HOSPITALARIO'), 'Reclamación debe estampar 3.2 Referencia y 5 Declaración cuando Puntos 3-5 están activos');

  // Caso D: Switch Epicrisis APAGADO (paciente queda ingresado) -> 7 págs con 012A y 6 págs sin 012A
  const doc7SinEpi = await compilarExpedienteSppatDoc(
    PDFDocument,
    StandardFonts,
    { acta: 2, form024: 1, reclamacion: 1, form008: 2, epicrisis: 2, form012a: 1 },
    { ...baseDatos, incluirEpicrisis: false, incluir012a: true }
  );
  assert.strictEqual(doc7SinEpi.getPageCount(), 7, 'Switch Epicrisis OFF + 012A debe generar exactamente 7 páginas');

  const doc6SinEpi = await compilarExpedienteSppatDoc(
    PDFDocument,
    StandardFonts,
    { acta: 2, form024: 1, reclamacion: 1, form008: 2, epicrisis: 2, form012a: null },
    { ...baseDatos, incluirEpicrisis: false, incluir012a: false }
  );
  assert.strictEqual(doc6SinEpi.getPageCount(), 6, 'Switch Epicrisis OFF sin 012A debe generar exactamente 6 páginas');

  // Caso E: Catálogo Rx personalizado en Node (sin códigos erróneos y CRUD limpio)
  const rxSaved = rxMod.guardarEstudioRxPersonalizado({ estudio: 'RX CLAVICULA AP', codigo: '73000' }, { sincronizarNube: false });
  assert(rxSaved && rxMod.formatearEstudioRx(rxSaved) === '73000 - RX CLAVICULA AP', 'rxCatalog debe guardar y formatear estudio personalizado');
  assert(rxMod.obtenerEstudiosRxGuardados().some(x => x.id === rxSaved.id), 'Estudio guardado debe aparecer en obtenerEstudiosRxGuardados');
  rxMod.eliminarEstudioRxPersonalizado(rxSaved.id, { sincronizarNube: false });
  assert(!rxMod.obtenerEstudiosRxGuardados().some(x => x.id === rxSaved.id), 'Estudio eliminado no debe aparecer');

  // Caso F: Módulo Médicos Frecuentes (Validación C.I. Mod 10, Anti-Basura, Aislamiento por Hospital y Edición sin Duplicados)
  assert.strictEqual(medicosMod.validarCedulaEcuatoriana('1311851735'), true, 'Cédula real 1311851735 debe pasar Módulo 10');
  assert.strictEqual(medicosMod.validarCedulaEcuatoriana('1312124991'), true, 'Cédula real 1312124991 debe pasar Módulo 10');
  assert.strictEqual(medicosMod.validarCedulaEcuatoriana('0000000000'), false, 'Cédula ceros repetidos debe rechazarse');
  assert.strictEqual(medicosMod.validarCedulaEcuatoriana('1311851739'), false, 'Cédula con dígito verificador incorrecto debe rechazarse');

  assert.strictEqual(medicosMod.esNombreMedicoValidoParaNube('DR. CARLOS ANDRES LOPEZ VERA').valido, true, 'Nombre real debe validarse');
  assert.strictEqual(medicosMod.esNombreMedicoValidoParaNube('PRUEBA TEST').valido, false, 'Nombres de prueba deben bloquearse para la nube');
  assert.strictEqual(medicosMod.esNombreMedicoValidoParaNube('DR. JUAN').valido, false, 'Palabra única tras prefijo debe bloquearse');
  assert.strictEqual(medicosMod.esNombreMedicoValidoParaNube('ASDFGH QWRTY').valido, false, 'Teclazos sin vocales o basura deben bloquearse');

  const prepBasura = medicosMod.prepararMedicoParaNube({
    nombreCompleto: 'PRUEBA RANDOM',
    cedula: '1311851735',
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO'
  });
  assert.strictEqual(prepBasura.elegible, false, 'Nombre basura aunque traiga cédula válida no debe subir a la nube');

  const medManta = medicosMod.registrarOActualizarMedico({
    nombreCompleto: 'DRA. ELENA MARIA BRAVO MENDOZA',
    cedula: '1311851735',
    establecimiento: 'HOSPITAL GENERAL MANTA',
    especialidad: 'CIRUGIA'
  }, { esEdicionManual: true, sincronizarNube: false });
  assert(medManta, 'Debe registrar médico en Hospital Manta');
  const soloPortoviejo = medicosMod.obtenerMedicos('HOSPITAL GENERAL PORTOVIEJO');
  const soloManta = medicosMod.obtenerMedicos('HOSPITAL GENERAL MANTA');
  assert(soloPortoviejo.every(m => m.establecimiento === 'HOSPITAL GENERAL PORTOVIEJO'), 'Portoviejo solo debe listar médicos de Portoviejo');
  assert(soloManta.some(m => m.id === medManta.id) && soloManta.every(m => m.establecimiento === 'HOSPITAL GENERAL MANTA'), 'Manta solo debe listar médicos de Manta');

  const editadoManta = medicosMod.registrarOActualizarMedico({
    _editingKey: medManta.id,
    nombreCompleto: 'DRA. ELENA BRAVO TORRES',
    cedula: '1311851735',
    establecimiento: 'HOSPITAL GENERAL MANTA',
    especialidad: 'TRAUMATOLOGIA'
  }, { esEdicionManual: true, sincronizarNube: false });
  assert.strictEqual(editadoManta.especialidad, 'TRAUMATOLOGIA', 'Edición manual debe actualizar especialidad');
  assert.strictEqual(medicosMod.obtenerMedicos('HOSPITAL GENERAL MANTA').filter(m => m.cedula === '1311851735').length, 1, 'Editar un médico por _editingKey no debe duplicar');

  console.log('✓ PASS: Compilación offline SPPAT verificada en 9, 8, 7 (sin Epicrisis) y 6 páginas');
  console.log('\n--- All SPPAT Refinements & Engine Tests Passed! ---');
}

runSppatTests().catch(err => {
  console.error('FAILED:', err);
  process.exit(1);
});
