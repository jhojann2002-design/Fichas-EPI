// tests/test_derivacion.js - Pruebas completas del módulo Derivación (parsers, fusión, correo, PDF real A4 y contratos UI)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  HEADERS_TABLA_DERIVACION,
  parsearTexto053,
  parsearTextoCertificadoIess,
  extraerCodigosProcedimiento,
  generarChecklistDocumentos,
  extraerDatosDesdeEpicrisis,
  fusionarDatosDerivacion,
  construirMembreteDerivacion,
  construirNombreAdjuntoDerivacion,
  construirCorreoDerivacion
} from '../js/derivacion.js';
import {
  A4_W,
  A4_H,
  compilarPdfDerivacion,
  agregarPdfNormalizadoAPdf
} from '../js/derivacionPdf.js';
import {
  detectarTarjetasDesdeRGBA,
  ajustarEsquinaDesdeRGBA
} from '../js/derivacionScanner.js';

const require = createRequire(import.meta.url);
const PDFLib = require(path.resolve('vendor/pdf-lib.min.js'));

// JPEG mínimo válido 1x1 para pruebas de embebido real en pdf-lib
const TINY_JPEG_B64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a' +
  'HBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIy' +
  'MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIA' +
  'AhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEB' +
  'AQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX' +
  '/9k=';
const TINY_JPEG_DATAURL = `data:image/jpeg;base64,${TINY_JPEG_B64}`;

function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => console.log(`  ✓ PASS: ${name}`))
    .catch((err) => {
      console.error(`  ✗ FAIL: ${name}`);
      console.error(err);
      process.exitCode = 1;
    });
}

console.log('\n=== Testing Módulo Derivación Hospitalaria ===');

await test('parsearTexto053 lee los 3 formatos reales HGP/HCAM y códigos CPT genéricos (sin asumir VAL001)', () => {
  const txt1 = `
    HOSPITAL GENERAL PORTOVIEJO IESS
    ARCHIVO: 1075069
    Cédula: 1353047036
    Apellidos y Nombres: CABEZAS LOPEZ DARA SAHILY
    Sexo: F  F. Nac: 12-01-2019  Edad: 7 A  Teléfono: 963743265
    MANABI/PORTOVIEJO/FRANCISCO PACHECO
    Motivo 9
    Emergencia  PEDIATRIA - NEUMOLOGIA (HO)
    J189 NEUMONIA, NO ESPECIFICADA
    2026-12-26 11:12
    Médico que solicita: BELLO VINUEZA CAROLINA ROCIO 1311420929
    Observaciones: Solicito referencia con codigo VAL 001
  `;
  const r1 = parsearTexto053(txt1);
  assert.equal(r1.cedula, '1353047036');
  assert.equal(r1.nombrePaciente, 'CABEZAS LOPEZ DARA SAHILY');
  assert.equal(r1.sexo, 'F');
  assert.equal(r1.edad, '7');
  assert.equal(r1.condicionEdad, 'A');
  assert.equal(r1.motivoCodigo, '9');
  assert.equal(r1.especialidadSolicitada, 'PEDIATRIA - NEUMOLOGIA (HO)');
  assert.equal(r1.diagnosticos[0].cie, 'J189');
  assert.equal(r1.codigoProcedimiento, 'VAL001');
  assert.equal(r1.fecha053, '2026-12-26');
  assert.equal(r1.hora053, '11:12');
  assert.equal(r1.medicoCedula, '1311420929');

  const txt2 = `
    HOSPITAL GENERAL PORTOVIEJO
    ARCHIVO: 1075079
    Cédula: 1300061668
    Paciente: PLUA MENDOZA NELLY JUDITH
    Sexo: F  F. Nac: 16-10-1938  Edad: 88 A  Tel: 988664974
    MANABI/PORTOVIEJO/18 DE OCTUBRE
    CARDIOLOGIA (HO)
    I210 INFARTO TRANSMURAL AGUDO DEL MIOCARDIO DE LA PARED ANTERIOR
    2026-12-26 13:12
    Médico que solicita: SALTOS MEZA YANDRY ALBERTO 1311851735
    Observaciones: COD: 261010 y VAL002
  `;
  const r2 = parsearTexto053(txt2);
  assert.equal(r2.cedula, '1300061668');
  assert.equal(r2.diagnosticos[0].cie, 'I210');
  assert.ok(r2.codigosProcedimiento.includes('VAL002'));
  assert.ok(r2.codigosProcedimiento.includes('261010'));

  const txt3 = `
    HOSPITAL GENERAL PORTOVIEJO
    ARCHIVO: 1075135
    Cédula: 1354669713
    Paciente: MACIAS CEDEÑO MATEO GAEL
    Sexo: M  Edad: 1 A
    URGENCIAS PEDIATRIAS (EM)
    J46 ESTADO ASMATICO
    J22 INFECCION AGUDA NO ESPECIFICADA DE LAS VIAS RESPIRATORIAS INFERIORES
    2026-12-27 02:12
  `;
  const r3 = parsearTexto053(txt3);
  assert.equal(r3.cedula, '1354669713');
  assert.equal(r3.servicioSolicita, 'EMERGENCIAS');
  assert.equal(r3.diagnosticos.length, 2);
  assert.equal(r3.codigoProcedimiento, '', 'No debe inventar VAL001 si el 053 no trae código');
  assert.deepEqual(extraerCodigosProcedimiento('Sin codigo alguno en 2026'), []);

  // Caso real EXACTO de OCR/PDF HCU-form.053 (con "PACIENTE MASCULINO DE 1 AÑO" en Sección C!)
  const real053 = `
HOSPITAL GENERAL PORTOVIEJO
A. DATOS DEL ESTABLECIMIENTO DE ORIGEN Y USUARIO / PACIENTE
Instituto Ecuatoriano de
Seguridad Social IESS HOSPITAL GENERAL PORTOVIEJO 1354669713
1152232 1075135
PRIMER APELLIDO SEGUNDO APELLIDO PRIMER NOMBRE SEGUNDO NOMBRE Sexo FECHA
MACIAS CEDEÑO MATEO GAEL M 19-07-2025 1 X
No. TELÉFONO (CELULAR O CONVENCIONAL)
939343604
LUGAR DE RESIDENCIA ACTUAL
PROVINCIA CANTÓN PARROQUIA
MANABI PORTOVIEJO COLON
9. Ausencia de la prestación en la cartera de servicios X
B. DATOS DEL ESTABLECIMIENTO AL QUE SE REFIERE - DERIVA
Emergencia URGENCIAS PEDIATRIAS (EM)
C. RESUMEN DEL CUADRO CLÍNICO
PACIENTE MASCULINO DE 1 AÑO, CON ANTECEDENTE DE ARTROGRIPOSIS MÚLTIPLE CONGÉNITA.
E. DIAGNÓSTICO PRE= PRESUNTIVO DEF= DEFINITIVO CIE PRE DEF
ESTADO ASMATICO J46 X
INFECCION AGUDA NO ESPECIFICADA DE LAS VIAS RESPIRATORIAS INFERIORES J22 X
2026-12-27 02:12 JIMENEZ CEDEÑO FATIMA ISABEL
NÚMERO DE DOCUMENTO DE IDENTIFICACIÓN FIRMA SELLO
1306232024
Observaciones:
GESTIONAR DERIVACIÓN. CODIGO
VAL001
  `;
  const rr = parsearTexto053(real053);
  assert.equal(rr.nombrePaciente, 'MACIAS CEDEÑO MATEO GAEL', 'Jamás debe tomar "MASCULINO DE" de la Sección C');
  assert.equal(rr.cedula, '1354669713');
  assert.equal(rr.archivo, '1075135');
  assert.equal(rr.sexo, 'M');
  assert.equal(rr.fechaNacimiento, '2025-07-19');
  assert.equal(rr.edad, '1');
  assert.equal(rr.telefono, '939343604');
  assert.equal(rr.residencia, 'MANABI PORTOVIEJO COLON');
  assert.equal(rr.motivoCodigo, '9');
  assert.equal(rr.especialidadSolicitada, 'URGENCIAS PEDIATRIAS (EM)');
  assert.equal(rr.diagnosticos[0].cie, 'J46');
  assert.equal(rr.diagnosticos[1].cie, 'J22');
  assert.equal(rr.fecha053, '2026-12-27');
  assert.equal(rr.hora053, '02:12');
  assert.equal(rr.medicoSolicita, 'JIMENEZ CEDEÑO FATIMA ISABEL');
  assert.equal(rr.medicoCedula, '1306232024');
  assert.equal(rr.codigoProcedimiento, 'VAL001');

  // Caso 2 columnas lado a lado: la X en la derecha (9.) NO debe atribuirse a la izquierda (4.)
  const dosColsMotivo = `
MOTIVO
1. Accesibilidad geográfica.  6. Problemas de abastecimiento.
2. Falta de espacio físico.  7. Insuficiencia de profesionales.
3. Falta de equipamiento.  8. Inadecuada capacidad resolutiva
4. Equipos en mal estado.  9. Ausencia de la prestación en la cartera de servicios  X
5. Problemas de infraestructura.
B. DATOS DEL ESTABLECIMIENTO AL QUE SE REFIERE - DERIVA
  `;
  const rc9 = parsearTexto053(dosColsMotivo);
  assert.equal(rc9.motivoCodigo, '9', 'Debe detectar motivo 9 y NO 4 ni 3 en dos columnas');
  assert.ok(rc9.motivoDescripcion.includes('AUSENCIA DE LA PRESTACIÓN'));

  // Caso inverso: X en columna izquierda (3.)
  const dosColsIzq = `
MOTIVO
3. Falta de equipamiento.  X  8. Inadecuada capacidad resolutiva
4. Equipos en mal estado.  9. Ausencia de la prestación en la cartera de servicios
B. DATOS DEL ESTABLECIMIENTO AL QUE SE REFIERE - DERIVA
  `;
  const rc3 = parsearTexto053(dosColsIzq);
  assert.equal(rc3.motivoCodigo, '3', 'Debe detectar motivo 3 cuando la X está en la columna izquierda');
});

await test('parsearTextoCertificadoIess calibra los 3 ejemplos reales (General Titular, SSC Dep deduplicado, SSC Titular)', () => {
  const sgTit = `
CON COBERTURA IESS
Fecha:
27/12/2026
Contingencia:
Enfermedad
Fecha de Consulta:
27 de diciembre del 2026
Identificación del Asegurado:
1314710946
Apellidos y Nombres:
DEMERA GARCIA JHOJANN ALBERTO
Tipo de Afiliación:
Afiliado Seguro General Tiempo Completo
Observación:
Cédula Encontrada en Archivo HL
  `;
  const p1 = parsearTextoCertificadoIess(sgTit);
  assert.equal(p1.conCobertura, true);
  assert.equal(p1.esCampesino, false);
  assert.equal(p1.esDependiente, false);
  assert.equal(p1.cedula, '1314710946');
  assert.equal(p1.acreditadores.length, 0);

  const sscDep = `
CON COBERTURA IESS
Fecha:
27/12/2026
Contingencia:
Enfermedad
Fecha de Consulta:
27 de diciembre del 2026
Identificación del Asegurado:
1350418784
Apellidos y Nombres:
DEMERA GARCIA JHOJANN GABRIEL
Tipo de Afiliación:
Afiliado Seguro Campesino
Observación:
Cédula Registrada con Derecho
Nro.\tC.I. Acreditador\tNombres del Acreditador\tTipo de Afiliación Acreditador
1\t1308805710\tGARCIA AVEIGA JENNY ANABEL\tJefe de Familia del SSC
2\t1308805710\tGARCIA AVEIGA JENNY ANABEL\tJefe de Familia del SSC
  `;
  const p2 = parsearTextoCertificadoIess(sscDep);
  assert.equal(p2.conCobertura, true);
  assert.equal(p2.esCampesino, true);
  assert.equal(p2.esDependiente, true);
  assert.equal(p2.acreditadores.length, 1, 'Debe deduplicar filas repetidas de acreditador');
  assert.equal(p2.afiliadoCedula, '1308805710');
  assert.equal(p2.afiliadoNombre, 'GARCIA AVEIGA JENNY ANABEL');

  const sscTit = `
CON COBERTURA IESS
Fecha:
27/12/2026
Contingencia:
Enfermedad
Fecha de Consulta:
27 de diciembre del 2026
Identificación del Asegurado:
1308805710
Apellidos y Nombres:
GARCIA AVEIGA JENNY ANABEL
Tipo de Afiliación:
Afiliado Seguro Campesino
Observación:
Jefe de Familia del SSC
  `;
  const p3 = parsearTextoCertificadoIess(sscTit);
  assert.equal(p3.conCobertura, true);
  assert.equal(p3.esCampesino, true);
  assert.equal(p3.esDependiente, false);
  assert.equal(p3.esJefeFamiliaSsc, true);

  const sinCob = parsearTextoCertificadoIess('SIN COBERTURA IESS\nIdentificación del Asegurado:\n1314710946');
  assert.equal(sinCob.conCobertura, false);
});

await test('generarChecklistDocumentos calcula correctamente requisitos de cédulas y SSC', () => {
  const c1 = generarChecklistDocumentos({ esCampesino: false, esDependiente: false, esMenor: false });
  assert.equal(c1.filasCedulasSugeridas, 1);
  assert.equal(c1.requiereSsc, false);

  const c2 = generarChecklistDocumentos({ esCampesino: true, esDependiente: true, esMenor: true });
  assert.equal(c2.filasCedulasSugeridas, 3);
  assert.equal(c2.requiereSsc, true);
  assert.ok(c2.items.some(i => i.id === 'carnet_ssc'));
  assert.ok(c2.items.some(i => i.id === 'comprobante_ssc'));
});

await test('extraerDatosDesdeEpicrisis + fusionarDatosDerivacion prioriza Epicrisis y normaliza J18.9 === J189', () => {
  const epi = extraerDatosDesdeEpicrisis({
    primer_apellido: 'CABEZAS',
    segundo_apellido: 'LOPEZ',
    primer_nombre: 'DARA',
    segundo_nombre: 'SAHILY',
    cedula: '1353047036',
    sexo: 'FEMENINO',
    edad_epicrisis: '7',
    condicion_edad_epicrisis: 'A',
    epicrisis_cie_principal: 'J18.9',
    epicrisis_diag_principal: 'NEUMONIA, NO ESPECIFICADA',
    epicrisis_med1_primer_nombre: 'CAROLINA',
    epicrisis_med1_segundo_nombre: 'ROCIO',
    epicrisis_med1_primer_ape: 'BELLO',
    epicrisis_med1_segundo_ape: 'VINUEZA',
    epicrisis_med1_doc: '1311420929',
    epicrisis_med1_esp: 'PEDIATRA',
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO'
  });
  assert.equal(epi.nombrePaciente, 'CABEZAS LOPEZ DARA SAHILY');
  assert.equal(epi.edad, '7');
  assert.equal(epi.medicoSolicita, 'CAROLINA ROCIO BELLO VINUEZA');

  // Sin falso conflicto entre J18.9 y J189
  const sinConf = fusionarDatosDerivacion({
    epicrisis: epi,
    form053: {
      cedula: '1353047036',
      nombrePaciente: 'CABEZAS LOPEZ DARA SAHILY',
      sexo: 'F',
      diagnosticos: [{ cie: 'J189', descripcion: 'NEUMONIA, NO ESPECIFICADA' }],
      especialidadSolicitada: 'NEUMOLOGIA - PEDIATRIA (HO)',
      codigoProcedimiento: 'VAL001'
    }
  });
  assert.equal(sinConf.conflictos.length, 0);
  assert.equal(sinConf.datos.especialidadSolicitada, 'NEUMOLOGIA - PEDIATRIA (HO)');

  // Médico del correo debe priorizar el que firma el Form. 053 sobre la Epicrisis
  const medPrioridad = fusionarDatosDerivacion({
    epicrisis: epi,
    form053: {
      cedula: '1353047036',
      medicoSolicita: 'JIMENEZ CEDEÑO FATIMA ISABEL',
      medicoCedula: '1306232024'
    }
  });
  assert.equal(medPrioridad.datos.medicoSolicita, 'JIMENEZ CEDEÑO FATIMA ISABEL');
  assert.equal(medPrioridad.datos.medicoCedula, '1306232024');

  // Nunca usar H.C. como cédula cuando cedula está vacía
  const epiSinCed = extraerDatosDesdeEpicrisis({ cedula: '', historia_clinica: '866652', epicrisis_hcu: '866652' });
  assert.equal(epiSinCed.cedula, '', 'HCU jamás debe copiarse como cédula');

  // Dependiente adulto no debe etiquetarse como MENOR DE 18 AÑOS
  const depAdulto = parsearTextoCertificadoIess(`
CON COBERTURA IESS
Identificación del Asegurado:
1311111111
Apellidos y Nombres:
PEREZ GOMEZ MARIA
Tipo de Afiliación:
Afiliado Seguro General Tiempo Completo
Observación:
Dependiente Cónyuge
Nro.\tC.I. Acreditador\tNombres del Acreditador\tTipo de Afiliación Acreditador
1\t1302222222\tPEREZ LOPEZ JUAN\tTitular
  `);
  assert.equal(depAdulto.tipoCoberturaCorreo, 'DEPENDIENTE');

  // Lactante (8 M) debe incluir la unidad en tabla y cuerpo, no solo "8"
  const correoBebe = construirCorreoDerivacion({
    areaSolicita: 'EMERGENCIAS',
    cedula: '1354669713',
    nombrePaciente: 'MACIAS CEDEÑO MATEO GAEL',
    edad: '8',
    condicionEdad: 'M',
    sexo: 'M',
    especialidadSolicitada: 'PEDIATRIA (EM)'
  });
  assert.equal(correoBebe.filaTabla[4], '8 MESES');
  assert.ok(correoBebe.cuerpoTexto.includes('5 Edad: 8 MESES'));

  // 053 no debe robar cédula aleatoria de un tercero ni marcar EMERGENCIA desde el relato clínico
  const p053Guard = parsearTexto053(`
A. DATOS DEL USUARIO/PACIENTE
MACIAS CEDEÑO MATEO GAEL M 19-07-2025 1 X
C. RESUMEN DEL CUADRO CLINICO
PACIENTE ACUDIO A EMERGENCIA HACE 3 DIAS. PADRE CEDULA 1309998887.
  `);
  assert.equal(p053Guard.medicoCedula, '', 'No debe robar la cédula de un tercero en el relato');
  assert.equal(p053Guard.servicioSolicita, '', 'No debe inferir EMERGENCIAS desde el relato clínico');
  assert.equal(p053Guard.alertaAdmision.requiereActualizacion, true, 'Debe alertar si faltan dirección y teléfono');
  assert.ok(p053Guard.alertaAdmision.motivos.length === 2);

  // Teléfonos repetidos o secuenciales en 053 deben disparar alerta de Admisión
  const p053TelRep = parsearTexto053('PROVINCIA CANTÓN PARROQUIA\nMANABI PORTOVIEJO COLON\nTELEFONO: 0999999999');
  assert.equal(p053TelRep.alertaAdmision.requiereActualizacion, true);
  assert.ok(p053TelRep.alertaAdmision.motivos[0].includes('repetidos'));

  const p053Ok = parsearTexto053('PROVINCIA CANTÓN PARROQUIA\nMANABI PORTOVIEJO COLON\nTELEFONO: 0987451236');
  assert.equal(p053Ok.alertaAdmision.requiereActualizacion, false);

  // Dirección en blanco seguida de "REFERENCIA DERIVACIÓN X" NO debe tomarse como dirección válida
  const p053VacioReal = parsearTexto053(`
No. TELÉFONO (CELULAR O CONVENCIONAL)
LUGAR DE RESIDENCIA ACTUAL
PROVINCIA CANTÓN PARROQUIA
REFERENCIA DERIVACIÓN X
  `);
  assert.equal(p053VacioReal.telefono, '');
  assert.equal(p053VacioReal.residencia, '');
  assert.equal(p053VacioReal.alertaAdmision.requiereActualizacion, true);
  assert.equal(p053VacioReal.alertaAdmision.motivos.length, 2);

  // Parroquia multilínea real ("FRANCISCO\nPACHECO")
  const p053Multi = parsearTexto053(`
No. TELÉFONO (CELULAR O CONVENCIONAL)
963743265
LUGAR DE RESIDENCIA ACTUAL
PROVINCIA CANTÓN PARROQUIA
MANABI PORTOVIEJO FRANCISCO
PACHECO
REFERENCIA DERIVACIÓN X
  `);
  assert.equal(p053Multi.telefono, '963743265');
  assert.equal(p053Multi.residencia, 'MANABI PORTOVIEJO FRANCISCO PACHECO');
  assert.equal(p053Multi.alertaAdmision.requiereActualizacion, false);

  // Con conflicto real de CIE-10
  const conConf = fusionarDatosDerivacion({
    epicrisis: epi,
    form053: {
      cedula: '1353047036',
      diagnosticos: [{ cie: 'J46', descripcion: 'ESTADO ASMATICO' }]
    }
  });
  assert.equal(conConf.conflictos.length, 1);
  assert.equal(conConf.conflictos[0].campo, 'ciePrincipal');
});

await test('Nombres oficiales y correo exacto (Asunto + 24 columnas exactas + texto 1..27)', () => {
  assert.equal(
    construirMembreteDerivacion('CABEZAS LOPEZ DARA SAHILY', 'EPICRISIS', '2026-12-27'),
    'CABEZAS LOPEZ DARA SAHILY – EPICRISIS – 27-12-2026'
  );
  assert.equal(
    construirNombreAdjuntoDerivacion('CABEZAS LOPEZ DARA SAHILY', 'REFERENCIA', '2026-12-27'),
    'CABEZAS LOPEZ DARA SAHILY – REFERENCIA – 27-12-2026.pdf'
  );

  const correo = construirCorreoDerivacion({
    areaSolicita: 'HOSPITALIZACION',
    cedula: '1353047036',
    nombrePaciente: 'CABEZAS LOPEZ DARA SAHILY',
    edad: '7',
    condicionEdad: 'A',
    sexo: 'F',
    codigoProcedimiento: 'VAL001',
    nombreProcedimiento: 'TRATAMIENTO INTEGRAL',
    especialidadSolicitada: 'NEUMOLOGIA - PEDIATRIA (HO)',
    diagnosticoPrincipalCie: 'J189',
    diagnosticoPrincipalDesc: 'NEUMONIA, NO ESPECIFICADA.',
    unidadDeriva: 'HOSPITAL GENERAL - PORTOVIEJO',
    fechaInicio053: '2026-12-26',
    fechaGestion: '2026-12-26',
    subsistema: 'IESS',
    nivelAtencion: 'III',
    afiliadoCedula: '1307525145',
    afiliadoNombre: 'CABEZAS ARTEAGA MARIO GERARDO',
    afiliadoSexo: 'MASCULINO',
    afiliadoEdad: '36 AÑOS',
    afiliadoRelacion: 'PADRE',
    jefeServicio: 'CARLA DELGADO'
  });

  assert.equal(correo.headersTabla.length, 24);
  assert.equal(correo.filaTabla.length, 24);
  assert.equal(HEADERS_TABLA_DERIVACION[9], 'FECHA DE INCIO DE GESTION (053)');
  assert.equal(HEADERS_TABLA_DERIVACION[13], 'SUBSISTEMA QUE PERTENCE');
  assert.ok(correo.asunto.startsWith('HOSPITALIZACION ++++++++++++++++++++++++++++++++++1353047036'));
  assert.ok(correo.cuerpoTexto.includes('27 Profesional Jefe de servicio: CARLA DELGADO'));
  assert.ok(!correo.cuerpoTexto.includes('undefined') && !correo.cuerpoTexto.includes('null'));
  assert.ok(correo.tablaHtml.includes('width:4200px;table-layout:fixed') && correo.tablaHtml.includes('border:1px solid black'));
  assert.ok(correo.tablaHtml.includes('rgb(242,242,242)') && correo.tablaHtml.includes('background-color:#FFFFFF') && correo.tablaHtml.includes('font-size:11px'));
  assert.ok(correo.tablaHtml.includes('width:90px;') && correo.tablaHtml.includes('width:350px;'));
  assert.ok(correo.cuerpoHtml.includes('<br>') && !correo.cuerpoHtml.includes('white-space:pre-line'));

  // Caso titular: afiliado es el mismo paciente -> autocompleta datos y parentesco "EL O ELLA MISMO"
  const correoTitular = construirCorreoDerivacion({
    areaSolicita: 'EMERGENCIA',
    cedula: '1309998887',
    nombrePaciente: 'PEREZ LOPEZ ANA MARIA',
    edad: '34',
    condicionEdad: 'A',
    sexo: 'F',
    afiliadoCedula: '1309998887',
    esDependiente: false
  });
  assert.ok(correoTitular.cuerpoTexto.includes('22 Apellidos y Nombres: PEREZ LOPEZ ANA MARIA'));
  assert.ok(correoTitular.cuerpoTexto.includes('23 Cédula de identidad: 1309998887'));
  assert.ok(correoTitular.cuerpoTexto.includes('24 Sexo: FEMENINO'));
  assert.ok(correoTitular.cuerpoTexto.includes('25 Edad: 34 AÑOS'));
  assert.ok(correoTitular.cuerpoTexto.includes('26 Relación con el paciente: EL O ELLA MISMO'));
});

await test('PDF real con vendor/pdf-lib.min.js: A4 1/2/3 cédulas, Hoja SSC, rotación /Rotate 90 y WinAnsi', async () => {
  // 1) Crear PDF externo rotado 90 grados (simula escaneo de hospital girado)
  const rotDoc = await PDFLib.PDFDocument.create();
  const rotPage = rotDoc.addPage([612, 792]);
  rotPage.setRotation(PDFLib.degrees(90));
  rotPage.drawText('ESCANEADO ROTADO 90', { x: 100, y: 400, size: 18 });
  const rotBytes = await rotDoc.save();

  const normCheck = await PDFLib.PDFDocument.create();
  await agregarPdfNormalizadoAPdf(normCheck, rotBytes, {
    membrete: 'MACIAS CEDEÑO MATEO GAEL – REFERENCIA – 27-12-2026 (Μ×³)',
    lib: PDFLib
  });
  assert.equal(normCheck.getPageCount(), 1);
  const sz = normCheck.getPage(0).getSize();
  assert.ok(Math.abs(sz.width - A4_H) < 2 && Math.abs(sz.height - A4_W) < 2, 'Página rotada 90° debe normalizarse a A4 apaisado');

  // 2) Paquete completo: Cédulas (3 filas = 1 hoja) + IESS texto (1 hoja) + SSC (1 hoja) + 053 rotado (1 hoja) + Epicrisis img (1 hoja) = 5 hojas
  const res = await compilarPdfDerivacion(
    {
      nombrePaciente: 'MACIAS CEDEÑO MATEO GAEL',
      fechaActualizacion: '2026-12-27',
      membretar: true,
      mostrarEtiquetasCedulas: true,
      tipoSalida: 'PRELACION',
      filasCedulas: [
        { etiqueta: 'PADRE', anverso: TINY_JPEG_DATAURL, reverso: TINY_JPEG_DATAURL },
        { etiqueta: 'MADRE', anverso: TINY_JPEG_DATAURL, reverso: TINY_JPEG_DATAURL },
        { etiqueta: 'PACIENTE', anverso: TINY_JPEG_DATAURL, reverso: TINY_JPEG_DATAURL }
      ],
      calificacionIessTexto: 'CON COBERTURA IESS\nIdentificación del Asegurado:\n1354669713',
      ssc: {
        carnetAnverso: TINY_JPEG_DATAURL,
        carnetReverso: TINY_JPEG_DATAURL,
        comprobantePago: TINY_JPEG_DATAURL
      },
      referencia053: { tipo: 'pdf', bytes: rotBytes, mime: 'application/pdf' },
      epicrisis: { tipo: 'img', dataUrl: TINY_JPEG_DATAURL, mime: 'image/jpeg' }
    },
    PDFLib
  );
  assert.equal(res.pageCount, 5);
  assert.ok(res.bytes.length > 1000);
  assert.equal(res.fileName, 'MACIAS CEDEÑO MATEO GAEL – PRELACION – 27-12-2026.pdf');
  // 3) Orden oficial por defecto: 053 -> Epicrisis (2 fotos) -> Cédulas -> SSC -> Calificación IESS = 6 páginas
  const resOrden = await compilarPdfDerivacion(
    {
      nombrePaciente: 'MACIAS CEDEÑO MATEO GAEL',
      fechaActualizacion: '2026-12-27',
      membretar: true,
      tipoSalida: 'PRELACION',
      referencia053: { tipo: 'pdf', bytes: rotBytes, mime: 'application/pdf' },
      epicrisis: { tipo: 'imgs', pages: [{ dataUrl: TINY_JPEG_DATAURL }, { dataUrl: TINY_JPEG_DATAURL }] },
      filasCedulas: [{ etiqueta: 'PACIENTE', anverso: TINY_JPEG_DATAURL, reverso: TINY_JPEG_DATAURL }],
      ssc: { carnetAnverso: TINY_JPEG_DATAURL, carnetReverso: TINY_JPEG_DATAURL, comprobantePago: TINY_JPEG_DATAURL },
      calificacionIessTexto: 'CON COBERTURA IESS\nIdentificación del Asegurado:\n1354669713'
    },
    PDFLib
  );
  assert.equal(resOrden.pageCount, 6);
  const ordenDoc = await PDFLib.PDFDocument.load(resOrden.bytes);
  const p0 = ordenDoc.getPage(0).getSize();
  assert.ok(p0.width > p0.height, 'La primera página debe ser la 053 (apaisada tras rotación 90°)');

  // 4) Fechas independientes por tipo de documento (REFERENCIA != EPICRISIS != PRELACION)
  const resFechasRef = await compilarPdfDerivacion(
    {
      nombrePaciente: 'MACIAS CEDEÑO MATEO GAEL',
      fechaActualizacion: '2026-12-28',
      fechasPorTipo: { REFERENCIA: '2026-12-25', EPICRISIS: '2026-12-26', PRELACION: '2026-12-28' },
      tipoSalida: 'REFERENCIA',
      secciones: ['referencia053'],
      referencia053: { tipo: 'pdf', bytes: rotBytes, mime: 'application/pdf' }
    },
    PDFLib
  );
  assert.equal(resFechasRef.fileName, 'MACIAS CEDEÑO MATEO GAEL – REFERENCIA – 25-12-2026.pdf');
  const resFechasEpi = await compilarPdfDerivacion(
    {
      nombrePaciente: 'MACIAS CEDEÑO MATEO GAEL',
      fechaActualizacion: '2026-12-28',
      fechasPorTipo: { REFERENCIA: '2026-12-25', EPICRISIS: '2026-12-26', PRELACION: '2026-12-28' },
      tipoSalida: 'EPICRISIS',
      secciones: ['epicrisis'],
      epicrisis: { tipo: 'img', dataUrl: TINY_JPEG_DATAURL, mime: 'image/jpeg' }
    },
    PDFLib
  );
  assert.equal(resFechasEpi.fileName, 'MACIAS CEDEÑO MATEO GAEL – EPICRISIS – 26-12-2026.pdf');
});

await test('Contratos HTML, CSS, Storage, Cloud, Main y Service Worker para Derivación', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const css = fs.readFileSync('styles.css', 'utf8');
  const storage = fs.readFileSync('js/storage.js', 'utf8');
  const cloud = fs.readFileSync('js/cloud.js', 'utf8');
  const main = fs.readFileSync('js/main.js', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');

  assert.ok(html.includes('id="contenedorDerivacion"'));
  assert.ok(html.includes('id="modalEditorCedula"'));
  assert.ok(html.includes('id="optSwitchDerivacion"') && html.includes('id="optSwitchDerivacionMobile"'));
  assert.ok(html.includes('id="btnDrvFirmadoPdfUnico"') && html.includes('id="btnDrvFirmadoFotos"'));
  assert.ok(html.includes('id="drvCardPrev_053"') && html.includes('id="drvCardPrev_calificacion"'));
  assert.ok(html.includes('id="drv_fecha_membrete_053"') && html.includes('id="drv_fecha_membrete_epicrisis"'));
  assert.ok(html.includes('id="drv_cedula" name="drv_px_doc_no_af" autocomplete="off"'));
  assert.ok(!html.includes('id="drv_inc_rx"') && !html.includes('id="drv_inc_ekg"') && !html.includes('id="drv_inc_imagen"'), 'No debe incluir estudios RX/EKG/Imagen en Paso 4A');
  assert.ok(html.indexOf('id="drvCardPrev_053"') < html.indexOf('id="drvCardPrev_epicrisis"'));
  assert.ok(html.indexOf('id="drvCardPrev_epicrisis"') < html.indexOf('id="drvCardPrev_cedulas"'));
  assert.ok(html.indexOf('id="drvCardPrev_cedulas"') < html.indexOf('id="drvCardPrev_ssc"'));
  assert.ok(html.indexOf('id="drvCardPrev_ssc"') < html.indexOf('id="drvCardPrev_calificacion"'));
  assert.ok(html.includes("modoInit !== 'derivacion'"));
  assert.ok(!html.includes('iess_calificacion_apps_script'), 'No debe existir proxy para evadir Altcha');
  assert.ok(css.includes('body[data-modo="derivacion"] #epiForm'));
  assert.ok(storage.includes("if (modo === 'derivacion') return 'derivacionFormData'"));
  assert.ok(cloud.includes("derivacion_${cedula}") && cloud.includes('archivosCloud'));
  const derivUi = fs.readFileSync('js/derivacionUi.js', 'utf8');
  const derivPdf = fs.readFileSync('js/derivacionPdf.js', 'utf8');
  assert.ok(derivUi.includes('copiarRichHtmlConFallback(c.tablaHtml, c.tablaTsv)'), 'Copiar tabla debe enviar HTML real para Gmail + TSV fallback');
  assert.ok(!derivPdf.includes("mb('PRELACION')"), 'Cédulas, SSC y Calificación IESS no deben llevar membrete PRELACION');
  assert.ok(main.includes('inicializarModuloDerivacion'));
  assert.ok(sw.includes('./js/derivacion.js') && sw.includes('./js/derivacionUi.js'));
  assert.ok(sw.includes('./js/derivacionStore.js') && sw.includes('./js/derivacionPdf.js'));
  assert.ok(!sw.includes('opencv.js') && !sw.includes('pdf.min.js'), 'OpenCV.js y PDF.js deben mantenerse fuera del precache inicial');
});

await test('Detector Sobel / convex hull / RDP (claro sobre claro, grupal 2–3, inclinada, ruido e imán)', () => {
  function mkBuf(w, h, bg, noise = 0) {
    const d = new Uint8ClampedArray(w * h * 4);
    let seed = 42;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 0xffffffff) - 0.5; };
    for (let i = 0; i < w * h * 4; i += 4) {
      const n = noise ? rand() * noise : 0;
      d[i] = Math.max(0, Math.min(255, Math.round(bg[0] + n)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(bg[1] + n)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(bg[2] + n)));
      d[i + 3] = 255;
    }
    return d;
  }
  function fillRect(d, w, h, x0, y0, x1, y1, col, border) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        const isB = border && (x <= x0 + 1 || x >= x1 - 1 || y <= y0 + 1 || y >= y1 - 1);
        const c = isB ? border : col;
        const i = (y * w + x) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
      }
    }
  }
  function fillRotRect(d, w, h, cx, cy, rw, rh, angRad, col, border) {
    const cs = Math.cos(angRad); const sn = Math.sin(angRad);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const lx = (x - cx) * cs + (y - cy) * sn;
        const ly = -(x - cx) * sn + (y - cy) * cs;
        if (Math.abs(lx) <= rw / 2 && Math.abs(ly) <= rh / 2) {
          const isB = border && (Math.abs(lx) >= rw / 2 - 2 || Math.abs(ly) >= rh / 2 - 2);
          const c = isB ? border : col;
          const i = (y * w + x) * 4;
          d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
        }
      }
    }
  }

  // 1. Tarjeta clara sobre fondo claro con borde sutil y algo de ruido
  const bLight = mkBuf(320, 240, [226, 222, 215], 10);
  fillRect(bLight, 320, 240, 60, 55, 250, 175, [238, 240, 243], [125, 125, 130]);
  const rLight = detectarTarjetasDesdeRGBA(bLight, 320, 240, { modo: 'individual', tipo: 'cedula' });
  assert.equal(rLight.length, 1);
  assert.ok(Math.abs(rLight[0][0].x - 60) <= 10 && Math.abs(rLight[0][0].y - 55) <= 10, `TL claro: ${JSON.stringify(rLight[0][0])}`);
  assert.ok(Math.abs(rLight[0][2].x - 250) <= 10 && Math.abs(rLight[0][2].y - 175) <= 10, `BR claro: ${JSON.stringify(rLight[0][2])}`);

  // 2. Tarjeta inclinada (~12°)
  const bTilt = mkBuf(320, 240, [50, 60, 75], 6);
  fillRotRect(bTilt, 320, 240, 160, 120, 190, 118, 0.21, [230, 234, 240], [160, 165, 170]);
  const rTilt = detectarTarjetasDesdeRGBA(bTilt, 320, 240, { modo: 'individual', tipo: 'cedula' });
  assert.equal(rTilt.length, 1);
  const wTilt = Math.hypot(rTilt[0][1].x - rTilt[0][0].x, rTilt[0][1].y - rTilt[0][0].y);
  const hTilt = Math.hypot(rTilt[0][3].x - rTilt[0][0].x, rTilt[0][3].y - rTilt[0][0].y);
  assert.ok(wTilt > 165 && wTilt < 215 && hTilt > 98 && hTilt < 140, `Tilt dims ${wTilt.toFixed(1)}x${hTilt.toFixed(1)}`);

  // 3. Modo grupal: 3 cédulas apiladas verticalmente
  const bGrp3 = mkBuf(320, 380, [42, 54, 68], 4);
  fillRect(bGrp3, 320, 380, 65, 18, 255, 118, [235, 237, 240], [170, 170, 175]);
  fillRect(bGrp3, 320, 380, 62, 138, 252, 238, [235, 237, 240], [170, 170, 175]);
  fillRect(bGrp3, 320, 380, 68, 258, 258, 358, [235, 237, 240], [170, 170, 175]);
  const rGrp3 = detectarTarjetasDesdeRGBA(bGrp3, 320, 380, { modo: 'grupal', maxTarjetas: 3, tipo: 'cedula' });
  assert.equal(rGrp3.length, 3, `Esperaba 3 tarjetas en grupal, obtuvo ${rGrp3.length}`);

  // 4. Imán suave a borde
  const snap = ajustarEsquinaDesdeRGBA(bLight, 320, 240, { x: 66, y: 61 }, 18);
  assert.ok(Math.abs(snap.y - 55) <= 4, `Esperaba snap cercano a y=55, obtuvo y=${snap.y}`);
});

await test('Generador QR local offline (vendor/qrcode.min.js) + contratos QR, SPPAT y modo imprimir', () => {
  const qrSrc = fs.readFileSync('vendor/qrcode.min.js', 'utf8');
  const fn = new Function(`${qrSrc}\nreturn qrcode;`);
  const qrcode = fn();
  const qr = qrcode(0, 'M');
  qr.addData('https://example.com/app/?captura=0123456789abcdef0123');
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 5, margin: 4, scalable: true });
  assert.ok(svg.includes('<svg') && svg.includes('</svg>'));

  const html = fs.readFileSync('index.html', 'utf8');
  const cloud = fs.readFileSync('js/cloud.js', 'utf8');
  const derivUi = fs.readFileSync('js/derivacionUi.js', 'utf8');
  const main = fs.readFileSync('js/main.js', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');

  assert.ok(html.includes('id="vistaCapturaMovil"'));
  assert.ok(html.includes('id="modalCapturaQr"'));
  assert.ok(html.includes('id="drvEditorIman"'));
  assert.ok(html.includes('id="btnLimpiarHeader"') && html.includes('id="drvModeCardImprimir"') && html.includes('id="drvModeCardFirmados"'));
  assert.ok(html.includes('id="btnDrvExportarPdf"') && html.includes('id="drvFirmadoPanelImprimir"') && html.includes('id="drvFirmadoPanelContainer"'));
  assert.ok(main.includes("'Nueva derivación'") && main.includes('actualizarEtiquetaBotonPdfDerivacion'));
  assert.ok(main.includes('buscarMejorMedicoAs400') && main.includes('medicos-autocomplete-menu'));
  assert.ok(html.includes("abrirQrCapturaMovil('derivacion')") && html.includes("abrirQrCapturaMovil('sppat')"));
  assert.ok(html.includes('./vendor/qrcode.min.js'));
  assert.ok(html.indexOf('id="modalCapturaQr"') > html.indexOf('id="modalEditorCedula"'));

  assert.ok(cloud.includes('capturas_sesion') && cloud.includes('onSnapshot'));
  assert.ok(cloud.includes('crearSesionCapturaMovil') && cloud.includes('cerrarYLimpiarSesionCapturaMovil'));
  assert.ok(cloud.includes('sppatCedulasCloud') && cloud.includes('obtenerSnapshotCedulasSppatParaNube'));
  assert.ok(derivUi.includes('form053Digital') && derivUi.includes('generarEpicrisisPdfDoc'));
  assert.ok(derivUi.includes('ajustarEsquinaABorde') && derivUi.includes('abrirQrCapturaMovil'));
  assert.ok(main.includes('iniciarVistaCapturaMovil'));
  assert.ok(sw.includes('./js/capturaMovil.js') && sw.includes('./vendor/qrcode.min.js'));
});

await test('Modo imprimir sin escanear: compila 053 digital + Epicrisis 006 + Cédulas + SSC + IESS en orden', async () => {
  const mkPdf = async (pages) => {
    const d = await PDFLib.PDFDocument.create();
    for (let i = 0; i < pages; i++) {
      const p = d.addPage([A4_W, A4_H]);
      p.drawText(`PAG ${i + 1}`, { x: 40, y: 700, size: 18 });
    }
    return await d.save();
  };
  const b053 = await mkPdf(1);
  const bEpi = await mkPdf(2);
  const bIess = await mkPdf(1);
  const res = await compilarPdfDerivacion(
    {
      nombrePaciente: 'MACIAS CEDEÑO MATEO GAEL',
      fechaActualizacion: '2026-12-28',
      fechasPorTipo: { REFERENCIA: '2026-12-27', EPICRISIS: '2026-12-28', PRELACION: '2026-12-28' },
      membretar: true,
      tipoSalida: 'DERIVACION',
      secciones: ['referencia053', 'epicrisis', 'cedulas', 'ssc', 'calificacion'],
      referencia053: { tipo: 'pdf', bytes: b053, mime: 'application/pdf' },
      epicrisis: { tipo: 'pdf', bytes: bEpi, mime: 'application/pdf' },
      filasCedulas: [{ etiqueta: 'Paciente', anverso: { dataUrl: TINY_JPEG_DATAURL }, reverso: { dataUrl: TINY_JPEG_DATAURL } }],
      ssc: { carnetAnverso: { dataUrl: TINY_JPEG_DATAURL }, carnetReverso: { dataUrl: TINY_JPEG_DATAURL }, comprobantePago: { dataUrl: TINY_JPEG_DATAURL } },
      calificacionIess: { tipo: 'pdf', bytes: bIess, mime: 'application/pdf' }
    },
    PDFLib
  );
  // 1 (053) + 2 (Epicrisis) + 1 (Cédulas) + 1 (SSC) + 1 (IESS) = 6 páginas
  assert.equal(res.pageCount, 6);
  assert.equal(res.fileName, 'MACIAS CEDEÑO MATEO GAEL – DERIVACION – 28-12-2026.pdf');
});

await test('buscarMejorMedicoAs400: orden invertido, nombre/cédula truncados y prioridad registro válido', async () => {
  const { buscarMejorMedicoAs400 } = await import('../js/medicos.js');
  const lista = [
    // Duplicado incompleto que aparece primero (8 dígitos + sin especialidad)
    { nombreCompleto: 'CEDEÑO MUÑOZ BRYAN ELIAS', cedula: '13108105', especialidad: '' },
    // Registro completo válido guardado en la nube en orden "NOMBRES APELLIDOS"
    { nombreCompleto: 'BRYAN ELIAS CEDEÑO MUÑOZ', cedula: '1310810559', especialidad: 'MEDICO EMERGENCIOLOGO' },
    // Médico con nombre largo que AS400 corta ("CARLOS ENRIQU")
    { nombreCompleto: 'CARLOS ENRIQUE GUERRERO PIN', cedula: '1307231801', especialidad: 'PEDIATRA' }
  ];

  // Caso 1: AS400 da 8 dígitos + "CEDEÑO MUÑOZ BRYAN ELIAS" → debe elegir el de 10 dígitos válido
  const r1 = buscarMejorMedicoAs400(lista, { medicoNombre: 'CEDEÑO MUÑOZ BRYAN ELIAS', medicoCedula: '13108105' });
  assert.equal(r1.matchValido?.cedula, '1310810559');
  assert.equal(r1.matchValido?.especialidad, 'MEDICO EMERGENCIOLOGO');

  // Caso 2: Solo nombre en orden AS400 invertido (sin cédula)
  const r2 = buscarMejorMedicoAs400(lista, { medicoNombre: 'CEDEÑO MUÑOZ BRYAN ELIAS', medicoCedula: '' });
  assert.equal(r2.matchValido?.cedula, '1310810559');

  // Caso 3: Nombre truncado por AS400 ("GUERRERO PIN CARLOS ENRIQU")
  const r3 = buscarMejorMedicoAs400(lista, { medicoNombre: 'GUERRERO PIN CARLOS ENRIQU', medicoCedula: '13072318' });
  assert.equal(r3.matchValido?.cedula, '1307231801');
});

await test('Motor híbrido pro: visionEngine (lazy + caché), separador de tarjetas pegadas y contratos editor', () => {
  const ve = fs.readFileSync('js/visionEngine.js', 'utf8');
  const scanner = fs.readFileSync('js/derivacionScanner.js', 'utf8');
  const html = fs.readFileSync('index.html', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');

  // Carga diferida + Cache API + NO precache pesado en sw.js
  assert.ok(ve.includes('fichas-epi-cv-models-v1') && ve.includes('asegurarOpenCV') && ve.includes('asegurarDocAligner'));
  const veCodeOnly = ve.replace(/\/\/.*$/gm, '');
  assert.ok(!veCodeOnly.includes('cv.then('), 'Nunca llamar cv.then() por bug Emscripten Module.then');
  assert.ok(ve.includes('lcnet100_h_e_bifpn_256_fp32.onnx') && ve.includes('opencv.js'));
  assert.ok(sw.includes('./js/visionEngine.js'));
  assert.ok(!sw.includes('opencv.js') && !sw.includes('lcnet100'), 'OpenCV y ONNX NO deben bloquear el precache inicial');

  // OpenCV multi-pasada + liberación WASM + DocAligner + valley split
  assert.ok(scanner.includes('adaptiveThreshold') && scanner.includes('CLAHE') && scanner.includes('dividirSiSonDosTarjetas'));
  assert.ok(scanner.includes('mats[i]?.delete?.()') && scanner.includes('detectarConDocAligner'));

  // Editor con badge de motor y botones de redetección
  assert.ok(html.includes('id="drvEditorMotorBadge"') && html.includes("redetectarConMotorEditor('opencv')") && html.includes("redetectarConMotorEditor('ia')"));

  // Prueba real del separador de tarjetas pegadas (2 carnets lado a lado simulados)
  const w = 240; const h = 180;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h * 4; i += 4) { rgba[i] = 245; rgba[i + 1] = 245; rgba[i + 2] = 245; rgba[i + 3] = 255; }
  const drawCard = (x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = (y * w + x) * 4;
        const borde = (x <= x0 + 2 || x >= x1 - 2 || y <= y0 + 2 || y >= y1 - 2);
        const texto = (y > y0 + 20 && y < y1 - 20 && x > x0 + 14 && x < x1 - 14 && (y % 8 < 2));
        const v = borde ? 120 : (texto ? 90 : 225);
        rgba[i] = v; rgba[i + 1] = v; rgba[i + 2] = v;
      }
    }
  };
  // Separación muy estrecha (4 px) que fusiona ambos carnets en una sola máscara
  drawCard(20, 20, 114, 155);
  drawCard(118, 20, 212, 155);
  const splitRes = detectarTarjetasDesdeRGBA(rgba, w, h, { modo: 'grupal', maxTarjetas: 3, tipo: 'carnet' });
  assert.equal(splitRes.length, 2, `Esperaba 2 carnets separados, obtuvo ${splitRes.length}`);
});
