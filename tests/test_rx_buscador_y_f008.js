// tests/test_rx_buscador_y_f008.js
// Verificación del catálogo de Imagenología (Tarifario + Nube) y del módulo independiente Form. 008

const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function runTests() {
  console.log('--- Testing Buscador Imagenología (Tarifario + Nube) y Módulo Form. 008 ---');
  const root = path.resolve(__dirname, '..');

  // 1. Verificar catalogo_imagen_iess.json y sw.js
  const catPath = path.join(root, 'catalogo_imagen_iess.json');
  assert(fs.existsSync(catPath), 'catalogo_imagen_iess.json debe existir');
  const catalogoJson = JSON.parse(fs.readFileSync(catPath, 'utf8'));
  assert(Array.isArray(catalogoJson) && catalogoJson.length > 250, 'El catálogo debe tener > 250 estudios de imagen');

  const cats = new Set(catalogoJson.map(it => it.k));
  assert(cats.has('RX') && cats.has('TAC') && cats.has('ECO'), 'Debe incluir categorías RX, TAC y ECO');
  assert(!catalogoJson.some(it => /RESONANCIA/i.test(it.d)), 'No debe incluir Resonancias Magnéticas');

  const codigosSet = new Set(catalogoJson.map(it => it.c));
  ['73030', '73600', '71010', '240057', '710015', '810007'].forEach(c => {
    assert(codigosSet.has(c), `El catálogo debe incluir el código ${c}`);
  });

  const swCode = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert(swCode.includes("'./catalogo_imagen_iess.json'"), 'sw.js debe cachear ./catalogo_imagen_iess.json');
  console.log(`✓ PASS: catalogo_imagen_iess.json (${catalogoJson.length} ítems RX/TAC/ECO) verificado y cacheado en SW`);

  // 2. Verificar js/rxCatalog.js: carga tarifario, preservación nube, límite 10 chips, buscador
  const storeMem = {};
  global.localStorage = {
    getItem: k => (k in storeMem ? storeMem[k] : null),
    setItem: (k, v) => { storeMem[k] = String(v); },
    removeItem: k => { delete storeMem[k]; }
  };

  const rxMod = await import('../js/rxCatalog.js');
  await rxMod.asegurarTarifarioImagen();

  // Simular 15 estudios personalizados incluyendo 74060 (presente en nube, ausente en tarifario 2012)
  rxMod.guardarEstudioRxPersonalizado(
    { codigo: '74060', estudio: 'RX ABDOMEN; COMPLETO, POSICION DE DECUBITO Y/O ERGUIDA' },
    { sincronizarNube: false, incrementarUso: true }
  );
  for (let i = 1; i <= 14; i++) {
    rxMod.guardarEstudioRxPersonalizado(
      { codigo: `9900${i}`, estudio: `ESTUDIO CUSTOM PRUEBA ${i}` },
      { sincronizarNube: false, incrementarUso: true }
    );
  }

  const buscado74060 = rxMod.buscarEstudiosImagen('74060');
  assert(buscado74060.some(it => it.codigo === '74060'), 'Debe conservar y encontrar estudios guardados en nube aunque no estén en el tarifario (74060)');

  const buscadoTobillo = rxMod.buscarEstudiosImagen('73600');
  assert(buscadoTobillo.some(it => it.codigo === '73600' && it.categoria === 'RX'), 'Debe encontrar RX tobillo 73600 por código');

  const buscadoTac = rxMod.buscarEstudiosImagen('TAC CRANEO');
  assert(buscadoTac.some(it => it.categoria === 'TAC'), 'Debe encontrar Tomografías al buscar TAC CRANEO');

  const buscadoEco = rxMod.buscarEstudiosImagen('ULTRASONIDO ABDOMEN');
  assert(buscadoEco.some(it => it.categoria === 'ECO'), 'Debe encontrar Ecografías al buscar ULTRASONIDO ABDOMEN');

  const chipsRapidos = rxMod.obtenerChipsRapidosRx(10);
  assert(chipsRapidos.length <= 10 && chipsRapidos.length > 0, `obtenerChipsRapidosRx debe limitar a máx 10 chips (obtuvo ${chipsRapidos.length})`);
  console.log('✓ PASS: Buscador Imagenología, conservación nube (74060) y tope de 10 chips verificados');

  // 3. Verificar contratos HTML/CSS/Storage/Cloud/Main del módulo Form. 008
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const storageJs = fs.readFileSync(path.join(root, 'js/storage.js'), 'utf8');
  const cloudJs = fs.readFileSync(path.join(root, 'js/cloud.js'), 'utf8');
  const mainJs = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');

  [
    'optSwitchF008', 'optSwitchF008Mobile', 'contenedorF008', 'accordionF008',
    'f008_unicodigo', 'f008_aplica_punto_d', 'bloqueF008PuntoD',
    'f008_aplica_embarazo', 'bloqueF008Embarazo',
    'f008_rx_buscador', 'f008_rx_seleccionados',
    'sppat_rx_buscador', 'sppat_rx_seleccionados',
    'f008_tratamiento_rows', 'btnGenerarF008Bottom', 'btnGenerarF008ExcelBottom',
    'f008_medicos_sugeridos', 'f008_diag_principal_txt',
    'f008_diag_def1_txt', 'f008_diag_def2_txt', 'f008_diag_def3_txt'
  ].forEach(id => {
    assert(html.includes(`id="${id}"`), `index.html debe contener #${id}`);
  });
  assert(!html.includes('id="chipsRxContainer"'), 'No debe mostrar pastillas frecuentes en 012A');
  assert(!html.includes('id="f008_chips_rx"'), 'No debe mostrar pastillas frecuentes en Form 008 Sec K');

  const medsMod = await import('../js/medsEmergencia.js');
  assert(medsMod.MEDICAMENTOS_EMERGENCIA.length >= 100, 'Debe tener >= 100 fármacos genéricos de emergencias');
  const medMatch = medsMod.buscarMedicamentosEmergencia('KETOROL');
  assert(
    medMatch.some(m => m.med === 'KETOROLACO' && m.via === undefined && m.dosis === undefined),
    'Buscador de fármacos debe sugerir solo el nombre genérico limpio (KETOROLACO) sin vía ni dosis'
  );

  assert(css.includes('body[data-modo="f008"]'), 'styles.css debe incluir paleta para modo f008');
  assert(css.includes('.badge-form-mode.badge-f008'), 'styles.css debe incluir badge-f008');
  assert(css.includes('.form-switch.form-switch-sm'), 'styles.css debe soportar interruptores pequeños sin desfase');
  assert(css.includes('min-width: 20px !important; height: 20px !important'), 'styles.css debe mantener los radios circulares');
  assert(css.includes('.accordion .collapsing'), 'styles.css debe evitar saltos de altura al desplegar acordeones');
  assert(css.includes('#accordionF008 .accordion-button.collapsed'), 'styles.css debe redondear desplegables colapsados del 008');
  assert(storageJs.includes("'f008FormData'"), 'storage.js debe usar f008FormData independiente');
  assert(storageJs.includes("startsWith('f008_')"), 'storage.js debe aislar campos f008_');
  assert(cloudJs.includes('(epi|sppat|f008|epicrisis)_'), 'cloud.js debe soportar documentos f008 en Firestore');
  assert(mainJs.includes('export async function descargarSolo008'), 'main.js debe exportar descargarSolo008');
  assert(mainJs.includes('split(/\\s+\\/\\s+|\\n+/)'), 'main.js no debe cortar descripciones CPT con comas');
  assert(mainJs.includes('e.preventDefault()'), 'main.js debe bloquear apertura de Epicrisis SPPAT cuando switch está apagado');
  assert(html.includes('<textarea id="sppat_rx_estudio"'), 'sppat_rx_estudio debe ser textarea redimensionable');
  assert(html.includes('<textarea id="f008_rx_estudio"'), 'f008_rx_estudio debe ser textarea redimensionable');
  assert(html.includes('id="btnSwitchAccount"'), 'index.html debe incluir botón Cambiar de cuenta');
  assert(cloudJs.includes('window.cambiarCuentaNube = cambiarCuentaNube'), 'cloud.js debe exportar cambiarCuentaNube');
  assert(!mainJs.includes('bienvenida_v2_vista') && !mainJs.includes('¡Nuevas Funciones!'), 'main.js no debe mostrar el modal de bienvenida inicial');
  assert(mainJs.includes('isMobileDevice && !isStandalone'), 'main.js no debe mostrar el banner PWA en PC');
  assert(fs.existsSync(path.join(root, 'favicon.svg')), 'favicon.svg debe existir');
  assert(html.includes('href="favicon.png"') || html.includes('href="favicon.svg"'), 'index.html debe enlazar favicon');
  assert(html.includes('id="paciente_nombre_completo"'), 'index.html debe incluir celda única de paciente');
  assert(html.includes('id="rep_nombre_completo"'), 'index.html debe incluir celda única de representante');
  assert(html.includes('id="sppat_dx_rows"') && html.includes('id="f008_dx_rows"'), 'index.html debe incluir diagnósticos unificados');
  assert(!html.includes('(hasta 3)'), 'index.html no debe mostrar texto redundante "(hasta 3)" en diagnósticos');
  assert(html.includes('id="btnGenerarSppatEpicrisisBottom"'), 'index.html debe incluir botón Exportar Solo Epicrisis en SPPAT');
  assert(html.includes('id="btnModoGrinchMenu"'), 'index.html debe incluir botón Modo Grinch en menú móvil');
  assert(medsMod.VIAS_TRATAMIENTO_GENERAL.includes('IV') && medsMod.POSOLOGIAS_TRATAMIENTO_GENERAL.includes('STAT'), 'medsEmergencia debe exportar catálogos generales de Vía y Posología');
  assert(medsMod.buscarMedicamentosEmergencia('MEROPENEM').some(m => m.viaFija === 'IV'), 'Fármacos estrictamente IV deben incluir viaFija: IV');

  const epiUtilsMod = await import('../js/epiUtils.js');
  assert.deepStrictEqual(
    epiUtilsMod.dividirNombreEnCuatro('DE LA CRUZ GARCIA MARIA DEL CARMEN'),
    { ape1: 'DE LA CRUZ', ape2: 'GARCIA', nom1: 'MARIA', nom2: 'DEL CARMEN' },
    'dividirNombreEnCuatro debe agrupar partículas compuestas'
  );
  assert.deepStrictEqual(
    epiUtilsMod.dividirNombreEnCuatro('DE LEON JUAN'),
    { ape1: 'DE LEON', ape2: '', nom1: 'JUAN', nom2: '' },
    'dividirNombreEnCuatro debe soportar 1 apellido compuesto y 1 nombre'
  );

  const as400Block = `H.GENERAL PORTOVIEJO                IRME90      26/12/10
MR1310497          VISUALIZAR REGISTRO MEDICO   QPADEV052D 12:40:40
Paciente.: C  1352848624 RODRIGUEZ PALMA AILANY ZAMARA  H.C.:   986269
Género   : F MUJER       F.Nac 2018/04/17   Edad: 8 años 7 meses 2 d
Dependenc: 2261000000    1519  NEUROLOGIA (HO)
Médico...: MT1310420  13092068 LOOR MOREIRA JOSE MANUEL  F: 2026/12/10  12:23`;
  const parsedAs400 = epiUtilsMod.parsearBloquePacienteAS400(as400Block);
  assert(parsedAs400, 'parsearBloquePacienteAS400 debe reconocer pantalla IRME90');
  assert.strictEqual(parsedAs400.cedula, '1352848624', 'Debe extraer cédula de AS400');
  assert.strictEqual(parsedAs400.historiaClinica, '986269', 'Debe extraer H.C. de AS400');
  assert.strictEqual(parsedAs400.nombreCompleto, 'RODRIGUEZ PALMA AILANY ZAMARA');
  assert.strictEqual(parsedAs400.primerApellido, 'RODRIGUEZ');
  assert.strictEqual(parsedAs400.segundoApellido, 'PALMA');
  assert.strictEqual(parsedAs400.primerNombre, 'AILANY');
  assert.strictEqual(parsedAs400.segundoNombre, 'ZAMARA');
  assert.strictEqual(parsedAs400.sexo, 'FEMENINO');
  assert.strictEqual(parsedAs400.fechaNacimiento, '2018-04-17');
  assert.strictEqual(parsedAs400.fechaAtencion, '2026-12-10');

  assert(html.includes('id="btnPegarAs400"'), 'index.html debe incluir botón Pegar AS400');
  assert(css.includes('body:not([data-es-iess="1"]) #btnPegarAs400'), 'styles.css debe ocultar controles AS400 cuando no hay establecimiento IESS');
  assert(html.includes('id="colInstitucionEst"') && html.includes('id="colEstablecimientoSelect"'), 'index.html debe incluir IDs de columna de Establecimiento');
  assert(cloudJs.includes('pacientes_cache') && cloudJs.includes('estado_civil') && cloudJs.includes('etnia') && cloudJs.includes('escolaridad') && cloudJs.includes('ocupacion'), 'cloud.js debe guardar estado_civil, etnia, escolaridad y ocupacion en caché de pacientes');
  assert(mainJs.includes('VIAS_TRATAMIENTO_GENERAL') && mainJs.includes('POSOLOGIAS_TRATAMIENTO_GENERAL'), 'main.js debe usar menús generales de vía y posología');
  console.log('✓ PASS: Contratos HTML, CSS, Medicamentos, PWA, Bienvenida, Storage, Cloud y Main verificados');

  // 4. Prueba real con PDF-Lib local generando Form. 008 (2 páginas) en ambos escenarios clínicos
  const { PDFDocument, StandardFonts } = require(path.join(root, 'vendor/pdf-lib.min.js'));
  const sppatMod = await import('../js/sppat.js');
  const form008Bytes = fs.readFileSync(path.join(root, 'plantillas_sppat/form_008_emergencia.pdf'));

  const docEnfermedadGeneral = await sppatMod.compilarSolo008Doc(PDFDocument, StandardFonts, form008Bytes, {
    institucion: 'INSTITUTO ECUATORIANO DE SEGURIDAD SOCIAL',
    institucionCorta: 'IESS',
    unicodigo: '13D01',
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO',
    cedula: '1314710946',
    primerApellido: 'DEMERA',
    segundoApellido: 'GARCIA',
    primerNombre: 'JHOJANN',
    segundoNombre: 'ALBERTO',
    sexo: 'MASCULINO',
    fechaNacimiento: '1998-05-10',
    fechaAtencion: '2026-12-15',
    horaAtencion: '22:30',
    edad: '28',
    condicionEdad: 'A',
    condicionLlegada: 'ESTABLE',
    modoLlegada: 'AMBULATORIO',
    motivoAtencion: 'DOLOR ABDOMINAL AGUDO',
    enfermedadActual: 'CUADRO DE 12 HORAS DE DOLOR EPIGASTRICO QUE MIGRA A FID',
    aplicaPuntoD: false,
    aplicaEmbarazo: false,
    compChecks: [1, 3, 6],
    compDetalleExtra: 'BH, PCR, TP/TPT',
    estudioImagenSolicitado: '810007 - ULTRASONIDO ABDOMEN SUPERIOR',
    diagnosticoPrincipal: 'APENDICITIS AGUDA, NO ESPECIFICADA',
    ciePrincipal: 'K35.9',
    diagTipo1: 'PRE',
    tratamientoItems: [{ med: 'LACTATO RINGER 1000ML', via: 'IV', dosis: '1000ML', pos: 'STAT', dias: '1' }],
    egresoVital: 'VIVO',
    egresoEstado: 'ESTABLE',
    egresoDestino: 'OBSERVACION',
    medicoNombre: 'DR. YANDRY SALTOS',
    primerNombreMed: 'YANDRY',
    primerApellidoMed: 'SALTOS',
    segundoApellidoMed: 'MEZA',
    medicoCedula: '1311851735'
  });
  assert.strictEqual(docEnfermedadGeneral.getPageCount(), 2, 'Form. 008 debe tener exactamente 2 páginas');
  const bytesGen = await docEnfermedadGeneral.save();
  assert(bytesGen.length > 50000, 'PDF Form. 008 generado debe ser válido');

  const docObstetrico = await sppatMod.compilarSolo008Doc(PDFDocument, StandardFonts, form008Bytes, {
    institucionCorta: 'MSP',
    unicodigo: '13D01',
    establecimiento: 'HOSPITAL VERDI CEVALLOS BALDA',
    cedula: '0912345678',
    primerApellido: 'PEREZ',
    primerNombre: 'MARIA',
    sexo: 'FEMENINO',
    estadoNivelEducacion: 'COMPLETA',
    tipoEmpresaTrabajo: 'PRIVADA',
    fechaNacimiento: '1999-02-14',
    fechaAtencion: '2026-12-15',
    horaAtencion: '22:40',
    edad: '27',
    condicionEdad: 'A',
    aplicaPuntoD: true,
    eventosPuntoD: ['CAIDA'],
    fechaAccidente: '2026-12-15',
    horaAccidente: '21:15',
    lugarAccidente: 'DOMICILIO',
    obsPuntoD: 'CAIDA DE PROPIA ALTURA EN BANIO',
    enfermedadActual: 'EMBARAZADA DE 38 SEMANAS ACUDE TRAS CAIDA',
    aplicaEmbarazo: true,
    emb: {
      gestas: '2', partos: '1', abortos: '0', cesareas: '0', fum: '2026-03-20',
      semanas: '38', movFetal: true, fcf: '144', rupturaMembranas: false,
      afu: '34', presentacion: 'CEFALICA', dilatacion: '2', borramiento: '50%',
      plano: 'I', pelvisViable: 'SI', sangrado: false, contracciones: true, scoreMama: '0'
    },
    compChecks: [1, 2],
    estudioImagenSolicitado: '76815 - ECOGRAFIA, UTERO GESTANTE',
    dxPresuntivos: [
      { desc: 'ATENCION MATERNA POR TRAUMA EN EL EMBARAZO', cie: 'O26.8' },
      { desc: 'DOLOR ABDOMINAL', cie: 'R10.4' },
      { desc: 'CONTUSION DE RODILLA', cie: 'S80.0' }
    ],
    dxDefinitivos: [
      { desc: 'ATENCION MATERNA POR TRAUMA EN EL EMBARAZO', cie: 'O26.8' },
      { desc: 'CONTUSION LEVE', cie: 'S80.1' },
      { desc: 'CONTROL PRENATAL', cie: 'Z34.8' }
    ],
    egresoVital: 'VIVO',
    egresoEstado: 'ESTABLE',
    egresoDestino: 'REFERENCIA',
    egresoEstablecimiento: 'HOSPITAL ESPECIALIDADES PORTOVIEJO',
    egresoObs: 'PACIENTE ESTABLE REFERIDA PARA VALORACION',
    diasReposo: '3'
  });
  assert.strictEqual(docObstetrico.getPageCount(), 2, 'Form. 008 obstétrico/trauma debe tener exactamente 2 páginas');
  const bytesObs = await docObstetrico.save();
  assert(bytesObs.length > 50000, 'PDF Form. 008 obstétrico generado debe ser válido');
  console.log('✓ PASS: Compilación PDF offline de Form. 008 (General + D/J/K + 3+3 Dx + O) verificada en 2 páginas reales');

  console.log('\n--- All Buscador Imagenología & Form. 008 Tests Passed Successfully! ---');
}

runTests().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
