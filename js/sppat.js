// js/sppat.js - Lógica Integral y Generación Calibrada de Expedientes SPPAT / Emergencia
import {
  asegurarPdfLib,
  limpiarTextoAS400,
  desglosarNombreMedico,
  generarEpicrisisPdfDoc
} from './epicrisis.js';
import { obtenerFechaLocalISO, parsearFechaISOEstricta } from './epiUtils.js';
import { agregarHojaCedulasAPdf } from './derivacionPdf.js';

const MESES_ES = [
  'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
  'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
];

// Coordenadas calibradas [x, y, w, h] sobre las plantillas limpias de plantillas_sppat/
export const BOXES_SPPAT = {
  // DOC 1: Autorización al Hospital (acta_y_autorizacion.pdf página índice 1, 595.32 x 841.92)
  autorizacion: {
    dia: [131.5, 761.2, 26.0, 12.0],
    mes: [172.0, 761.2, 100.0, 12.0],
    anio: [284.0, 761.2, 28.0, 12.0],
    estabHeader: [86.0, 692.2, 175.0, 13.0],
    yo: [100.0, 602.2, 275.0, 12.0],
    numero: [121.0, 589.6, 105.0, 12.0],
    chkPaciente: [330.0, 589.0, 30.0, 11.5],
    chkRep: [474.0, 589.0, 17.5, 11.5],
    estabBody1: [86.0, 555.0, 222.0, 12.0],
    aseguradora: [244.0, 528.6, 190.0, 12.0],
    fechaAtencion: [84.8, 502.8, 71.5, 11.0],
    estabBody2: [86.0, 441.6, 406.0, 12.0],
    estabBody3: [86.0, 381.4, 378.0, 12.0],
    nombrePaciente: [173.5, 284.8, 197.5, 13.0],
    ciFinal: [110.5, 199.4, 126.5, 13.0]
  },

  // DOC 2: Consentimiento Informado Form. 024 (form_024_consentimiento.pdf pág 0, 612 x 792)
  form024: {
    institucion: [31.5, 687.1, 108.0, 29.3],
    estab: [141.4, 687.1, 107.3, 29.3],
    unicodigo: [251.0, 687.1, 52.3, 29.3],
    parroquia: [306.0, 686.6, 52.6, 17.3],
    canton: [360.5, 686.6, 52.6, 17.3],
    provincia: [415.0, 686.6, 52.8, 17.3],
    hcu: [469.9, 687.1, 107.0, 29.3],
    ape1: [32.6, 637.2, 106.8, 30.5],
    ape2: [141.4, 637.2, 107.5, 30.5],
    nombres: [251.3, 637.2, 107.3, 30.5],
    servicio: [361.0, 637.2, 52.1, 30.5],
    cama: [415.4, 637.2, 52.6, 30.5],
    fecha: [470.4, 637.2, 52.3, 30.5],
    hora: [525.1, 637.2, 52.3, 30.5],
    declFecha: [415.5, 612.2, 52.0, 14.2],
    declHora: [525.0, 612.2, 52.0, 14.2],
    pxNombre: [30.7, 509.8, 166.1, 14.2],
    pxCedula: [249.6, 509.8, 111.4, 14.2],
    medNombre: [30.7, 477.8, 275.5, 14.2],
    repNombre: [32.6, 446.4, 162.2, 14.2],
    repCedula: [249.6, 446.6, 111.4, 14.2],
    repParentesco: [32.6, 430.0, 162.2, 13.0]
  },

  // DOC 3: Acta Entrega-Recepción de Servicios (acta_y_autorizacion.pdf pág 0, 595.32 x 841.92)
  acta: {
    tipoPrestador: [338.0, 738.8, 171.0, 9.5],
    prestador: [223.0, 721.9, 286.0, 7.3],
    contacto: [223.0, 714.1, 286.0, 7.3],
    telefono: [223.0, 706.3, 147.0, 7.3],
    email: [440.5, 706.3, 68.5, 7.3],
    mesAnio: [223.0, 698.5, 147.0, 7.3],
    cie10: [440.5, 698.5, 68.5, 7.3],
    validacion: [223.0, 690.6, 147.0, 7.3],
    hcu: [223.0, 682.8, 286.0, 7.3],
    servicio: [223.0, 675.0, 286.0, 7.3],
    cedula: [85.6, 622.3, 212.5, 13.1],
    beneficiario: [298.6, 622.3, 212.5, 13.1],
    observaciones: [88.0, 593.0, 418.0, 9.5],
    respMedioNom: [246.0, 480.8, 260.0, 8.0],
    respMedioCed: [246.0, 472.9, 260.0, 8.0],
    ciudad: [110.0, 449.0, 74.0, 8.5],
    aLas: [195.0, 449.0, 45.0, 8.5],
    mes: [287.0, 449.0, 62.0, 8.5],
    anio: [374.0, 449.0, 50.0, 8.5],
    yo: [135.0, 413.2, 78.0, 8.5],
    calidad: [275.0, 413.2, 88.0, 8.5],
    pacienteObs: [85.0, 405.5, 114.0, 8.5],
    respFinalNom: [215.0, 249.6, 210.0, 8.5]
  },

  // DOC 4: Formulario Único de Reclamación SPPAT (reclamacion_sppat.pdf pág 0, 595 x 842)
  reclamacion: {
    estab: [45.6, 743.3, 514.0, 13.3],
    codServicio: [44.9, 720.5, 209.4, 13.3],
    numTramite: [368.9, 720.5, 190.8, 11.8],
    dirEstab: [45.6, 695.8, 221.5, 13.3],
    correoEstab: [266.8, 696.8, 115.1, 11.8],
    telEstab: [381.5, 696.8, 177.8, 12.4],
    ape1: [62.0, 644.0, 90.3, 17.8],
    ape2: [152.1, 644.0, 101.5, 17.8],
    nombres: [253.6, 643.8, 147.7, 18.2],
    cedula: [401.0, 643.8, 136.7, 17.6],
    sexo: [537.7, 643.6, 21.3, 18.2],
    dirPx: [61.1, 617.6, 237.5, 15.5],
    ciudadPx: [297.6, 617.6, 151.6, 15.2],
    telPx: [449.5, 617.6, 109.1, 15.5],
    nacD1: [139.8, 596.1, 12.6, 12.3],
    nacD2: [151.8, 595.5, 12.9, 13.2],
    nacM1: [164.1, 595.8, 14.3, 12.6],
    nacM2: [177.9, 595.8, 15.4, 12.9],
    nacAnio: [193.0, 594.9, 37.5, 13.7],
    edad: [254.4, 596.4, 43.2, 11.2],
    chkOcupante: [449.1, 595.7, 13.5, 12.8],
    chkPeaton: [524.6, 595.8, 13.0, 12.8],
    callesAcc: [62.8, 567.4, 256.4, 14.4],
    accA1: [357.0, 566.7, 13.2, 16.5],
    accA2: [369.5, 566.7, 12.6, 16.3],
    accA3: [381.9, 566.7, 19.5, 16.2],
    accA4: [401.4, 566.7, 12.2, 16.0],
    accM1: [413.3, 566.6, 13.0, 16.3],
    accM2: [426.0, 566.6, 23.3, 16.4],
    accD1: [448.7, 566.7, 14.3, 16.4],
    accD2: [462.5, 566.7, 12.9, 16.2],
    accH1: [512.6, 567.4, 11.9, 14.8],
    accH2: [524.3, 567.4, 13.0, 14.8],
    accH3: [536.9, 567.4, 13.0, 14.8],
    accH4: [549.1, 567.4, 9.8, 14.8],
    provAcc: [61.3, 540.8, 132.9, 13.3],
    cantAcc: [193.5, 540.5, 117.4, 14.6],
    parrAcc: [310.6, 540.8, 115.6, 13.6],
    barrioAcc: [425.6, 540.5, 133.2, 14.6],
    relatoLinea1: [219.0, 519.5, 340.0, 9.6],
    relatoLinea2: [219.0, 509.6, 340.0, 9.6],
    chkVehAsegurado: [265.2, 487.0, 9.2, 12.8],
    chkVehNoIdent: [139.6, 472.1, 12.9, 12.8],
    chkVehNoAsegurado: [139.5, 459.7, 12.9, 12.9],
    codCobertura: [178.5, 472.4, 119.9, 12.2],
    placa: [310.6, 472.4, 71.7, 12.7],
    certificadoSoat: [400.6, 472.2, 158.6, 13.1],
    aseguradora: [61.5, 434.3, 179.3, 22.2],
    vigDesdeA1: [310.5, 444.1, 9.3, 12.7],
    vigDesdeA2: [319.6, 444.6, 12.1, 12.1],
    vigDesdeA3: [332.1, 444.4, 13.1, 11.9],
    vigDesdeA4: [344.7, 443.7, 12.3, 12.7],
    vigDesdeM1: [356.9, 444.1, 13.3, 12.5],
    vigDesdeM2: [369.5, 444.1, 12.1, 12.7],
    vigDesdeD1: [381.7, 443.9, 19.5, 12.5],
    vigDesdeD2: [401.2, 443.9, 11.9, 12.7],
    vigHastaA1: [462.5, 444.4, 12.5, 11.9],
    vigHastaA2: [474.8, 444.1, 12.7, 12.3],
    vigHastaA3: [487.5, 443.7, 12.9, 12.9],
    vigHastaA4: [499.8, 444.1, 12.1, 12.7],
    vigHastaM1: [511.3, 443.9, 13.4, 13.1],
    vigHastaM2: [524.8, 444.1, 11.9, 12.7],
    vigHastaD1: [536.7, 444.1, 13.3, 12.5],
    vigHastaD2: [549.8, 443.7, 9.3, 13.3],
    ingA1: [139.8, 383.4, 12.5, 12.4],
    ingA2: [152.3, 383.1, 12.5, 12.9],
    ingA3: [164.5, 382.9, 14.7, 13.2],
    ingA4: [178.5, 383.3, 14.9, 12.5],
    ingM1: [193.4, 383.4, 12.9, 12.4],
    ingM2: [205.9, 383.6, 11.7, 12.2],
    ingD1: [217.4, 383.4, 13.0, 12.7],
    ingD2: [230.3, 383.3, 10.9, 12.7],
    ingH1: [266.2, 383.6, 7.4, 12.7],
    ingH2: [273.7, 383.6, 11.9, 12.7],
    ingH3: [286.0, 383.2, 11.9, 12.7],
    ingH4: [298.1, 383.4, 11.9, 12.7],
    hcu: [332.5, 383.1, 142.4, 13.5],
    egrA1: [140.0, 355.5, 12.5, 10.0],
    egrA2: [152.6, 355.7, 12.5, 9.4],
    egrA3: [164.8, 355.9, 14.7, 9.3],
    egrA4: [178.8, 355.3, 14.9, 10.2],
    egrM1: [193.7, 355.5, 12.9, 10.1],
    egrM2: [206.2, 355.7, 11.7, 9.7],
    egrD1: [217.7, 355.5, 13.0, 9.8],
    egrD2: [230.6, 355.3, 10.9, 9.8],
    chkAmbulatorio: [319.6, 355.9, 13.1, 9.5],
    chkObservacion: [319.5, 345.8, 13.2, 10.5],
    chkHospitalizacion: [413.4, 355.8, 12.9, 9.7],
    diasEstada: [427.0, 346.6, 47.5, 8.8],
    diagIngresoL1: [139.4, 330.2, 420.1, 9.8],
    diagIngresoL2: [62.0, 313.8, 497.0, 9.8],
    diagEgresoL1: [192.5, 301.8, 367.0, 9.8],
    diagEgresoL2: [62.0, 291.4, 497.0, 9.8],
    // 3.2 Referencia
    refDeServicio: [152.7, 262.7, 158.0, 12.8],
    refDeCiudad: [320.4, 262.7, 93.0, 12.8],
    refDeAnio: [449.5, 262.4, 49.5, 13.5],
    refDeMes: [500.2, 262.4, 24.0, 13.5],
    refDeDia: [524.5, 262.4, 25.2, 13.5],
    refAServicio: [152.7, 238.6, 158.0, 12.8],
    refACiudad: [320.4, 238.6, 93.0, 12.8],
    refAAnio: [449.5, 238.0, 49.5, 13.5],
    refAMes: [500.2, 238.0, 24.0, 13.5],
    refADia: [524.5, 238.0, 25.2, 13.5],
    // 4. Fallecimiento
    causaBasica: [152.7, 207.1, 132.8, 9.8],
    causaDirecta: [320.4, 207.1, 154.4, 9.8],
    muerteA1: [127.8, 191.3, 11.6, 9.1],
    muerteA2: [140.3, 191.3, 11.6, 9.1],
    muerteA3: [152.7, 191.3, 11.6, 9.1],
    muerteA4: [165.2, 191.3, 12.4, 9.1],
    muerteM1: [179.3, 191.3, 14.1, 9.1],
    muerteM2: [194.2, 191.3, 10.8, 9.1],
    muerteD1: [206.7, 191.3, 10.8, 9.1],
    muerteD2: [218.3, 191.3, 11.6, 9.1],
    muerteH1: [241.5, 191.3, 11.6, 9.1],
    muerteH2: [253.9, 191.3, 11.6, 9.1],
    muerteH3: [266.2, 191.3, 6.9, 9.1],
    muerteH4: [273.8, 191.3, 11.6, 9.1],
    muerteCodMed: [357.7, 191.3, 104.6, 9.1],
    muerteMedNombre: [62.3, 171.4, 400.0, 10.8],
    // 5. Declaración del Servicio de Salud
    declAutorizado: [69.7, 103.5, 360.0, 12.0],
    declFecha: [462.3, 103.5, 88.0, 12.0]
  },

  // DOC 5A: Formulario 008 Página 1 (595 x 842)
  f008_1: {
    institucion: [20.9, 751.9, 124.9, 11.4],
    unicodigo: [147.5, 751.9, 52.8, 11.4],
    estab: [202.0, 751.9, 125.8, 11.4],
    hcu: [329.4, 751.9, 151.3, 11.4],
    archivo: [482.4, 751.9, 91.0, 11.4],
    fechaAdm: [20.8, 712.8, 247.6, 10.7],
    admisionista: [269.8, 712.8, 219.6, 10.7],
    chkHcSi: [507.0, 712.7, 25.5, 11.5],
    chkHcNo: [557.7, 712.1, 11.5, 12.1],
    ape1: [20.8, 676.3, 125.2, 10.7],
    ape2: [147.4, 676.3, 121.0, 10.7],
    nom1: [269.8, 676.3, 100.6, 10.7],
    nom2: [371.8, 676.3, 100.6, 10.7],
    chkIdCi: [473.7, 675.6, 24.3, 12.5],
    chkIdPas: [499.2, 675.6, 23.7, 11.8],
    chkIdCarne: [524.8, 676.8, 23.7, 10.0],
    chkIdSd: [550.3, 675.6, 23.7, 13.1],
    ecSol: [20.1, 642.9, 15.6, 12.4],
    ecCas: [35.7, 643.3, 17.2, 12.4],
    ecDiv: [52.9, 642.9, 17.2, 12.7],
    ecViu: [69.7, 642.9, 17.2, 12.4],
    ecUn: [86.6, 642.9, 16.9, 13.1],
    ecUh: [103.5, 642.9, 17.5, 12.7],
    ecNa: [120.4, 642.9, 17.8, 12.4],
    sexo: [139.0, 644.0, 41.0, 10.7],
    telFijo: [181.4, 644.0, 103.9, 10.7],
    telCel: [286.8, 644.0, 126.0, 10.7],
    fechaNac: [414.4, 644.0, 159.1, 10.7],
    lugarNac: [20.8, 609.1, 142.2, 10.7],
    nacionalidad: [164.4, 609.1, 138.0, 10.7],
    edad: [303.8, 609.1, 41.0, 10.7],
    chkEdadH: [345.2, 608.2, 16.9, 12.7],
    chkEdadD: [361.8, 608.9, 17.2, 12.1],
    chkEdadM: [379.9, 608.9, 15.9, 12.1],
    chkEdadA: [396.2, 608.2, 16.9, 12.4],
    chkGrupoSi: [522.5, 629.8, 19.8, 15.7],
    chkGrupoNo: [556.8, 630.4, 19.2, 14.0],
    especGrupo: [413.6, 608.5, 159.8, 11.5],
    etnia: [20.8, 587.0, 116.6, 10.7],
    educacion: [439.8, 587.0, 133.7, 10.7],
    estadoEducacion: [21.0, 547.9, 127.0, 17.3],
    tipoEmpresaTrabajo: [150.0, 547.9, 127.0, 17.3],
    ocupacion: [278.5, 547.9, 142.6, 17.3],
    chkSegIessG: [421.7, 547.4, 26.4, 18.5],
    chkSegIessC: [447.8, 547.1, 24.5, 19.7],
    chkSegIsspol: [472.9, 547.1, 25.2, 19.1],
    chkSegIssfa: [497.8, 546.8, 26.1, 19.1],
    chkSegPriv: [524.2, 547.1, 25.2, 18.8],
    chkSegNing: [549.4, 547.1, 27.4, 19.4],
    provRes: [70.9, 524.2, 137.9, 10.7],
    cantRes: [210.4, 524.2, 100.4, 10.7],
    parrRes: [312.4, 524.2, 92.0, 10.7],
    barrioRes: [405.8, 524.2, 167.6, 10.7],
    callePrincipal: [71.2, 493.6, 163.0, 17.3],
    calleSecundaria: [236.0, 493.6, 159.5, 17.3],
    referenciaDir: [397.5, 493.6, 176.5, 17.3],
    repNombre: [20.8, 469.8, 179.6, 10.7],
    repParentesco: [201.8, 469.8, 75.0, 10.7],
    repDir: [278.3, 469.8, 194.0, 10.7],
    repTel: [473.8, 469.8, 99.7, 10.7],
    chkLlegAmb: [69.8, 442.7, 17.4, 13.4],
    chkLlegAmbu: [137.8, 441.5, 17.4, 15.1],
    chkLlegOtro: [200.5, 442.1, 17.4, 15.1],
    fuenteInfo: [218.9, 442.6, 108.8, 12.2],
    instEntrega: [329.4, 442.6, 151.3, 12.2],
    telEntrega: [482.4, 442.6, 91.0, 12.2],
    fechaInicioAt: [79.6, 404.3, 83.3, 12.2],
    horaInicioAt: [210.5, 404.3, 66.2, 12.2],
    chkLlegaEstable: [387.0, 404.5, 18.1, 13.7],
    chkLlegaInestable: [463.7, 403.2, 18.1, 14.3],
    chkLlegaFallecido: [557.2, 403.2, 17.5, 15.0],
    motivoAtencion: [77.3, 388.6, 498.1, 15.7],
    fechaPuntoD: [21.0, 346.4, 56.8, 16.4],
    horaPuntoD: [79.7, 346.4, 57.5, 16.4],
    lugarPuntoD: [139.2, 346.4, 137.4, 16.4],
    dirPuntoD: [278.5, 346.4, 227.6, 16.4],
    chkCustSi: [523.7, 345.6, 17.4, 17.4],
    chkCustNo: [558.0, 346.8, 17.4, 18.0],
    chkAccTransito: [69.8, 332.8, 18.6, 13.4],
    puntoDEventos: {
      ACCIDENTE_TRANSITO: [69.8, 332.8, 17.6, 13.4],
      CAIDA: [137.8, 332.8, 17.6, 13.4],
      QUEMADURA: [209.1, 332.8, 17.6, 13.4],
      MORDEDURA: [277.1, 332.8, 17.6, 13.4],
      AHOGAMIENTO: [345.1, 332.8, 17.6, 13.4],
      CUERPO_EXTRANO: [413.1, 332.8, 17.6, 13.4],
      APLASTAMIENTO: [489.6, 332.8, 17.6, 13.4],
      OTRO_ACCIDENTE: [557.5, 332.8, 17.1, 13.4],
      VIOLENCIA_ARMA_FUEGO: [69.8, 312.4, 17.6, 19.6],
      VIOLENCIA_ARMA_PUNZANTE: [137.8, 312.4, 17.6, 19.6],
      VIOLENCIA_RINA: [209.1, 312.4, 17.6, 19.6],
      VIOLENCIA_FAMILIAR: [277.1, 312.4, 17.6, 19.6],
      VIOLENCIA_FISICA: [345.1, 312.4, 17.6, 19.6],
      VIOLENCIA_PSICOLOGICA: [413.1, 312.4, 17.6, 19.6],
      VIOLENCIA_SEXUAL: [489.6, 312.4, 17.6, 19.6],
      INTOXICACION_ALCOHOLICA: [69.8, 298.9, 17.6, 12.8],
      INTOXICACION_ALIMENTARIA: [137.8, 298.9, 17.6, 12.8],
      INTOXICACION_DROGAS: [209.1, 298.9, 17.6, 12.8],
      INHALACION_GASES: [277.1, 298.9, 17.6, 12.8],
      OTRA_INTOXICACION: [345.1, 298.9, 17.6, 12.8],
      PICADURA: [413.1, 298.9, 17.6, 12.8],
      ENVENENAMIENTO: [489.6, 298.9, 17.6, 12.8],
      ANAFILAXIA: [557.5, 298.9, 17.1, 12.8]
    },
    chkNotifSi: [524.3, 313.1, 19.2, 8.7],
    chkNotifNo: [558.0, 311.3, 16.9, 11.0],
    obsPuntoD: [21.4, 251.3, 551.5, 34.9],
    chkAliento: [558.6, 236.3, 15.1, 15.1],
    appChecks: {
      1: [94.2, 201.5, 20.3, 15.1],   // ALÉRGICOS
      2: [96.1, 190.1, 17.0, 11.6],   // CLÍNICOS
      3: [200.6, 201.3, 17.5, 13.9],  // GINECOLÓGICOS
      4: [200.5, 188.5, 18.0, 13.4],  // TRAUMATOLÓGICOS
      5: [319.8, 201.7, 17.7, 13.7],  // PEDIÁTRICOS
      6: [319.8, 188.3, 17.3, 13.4],  // QUIRÚRGICOS
      7: [447.3, 201.2, 17.5, 14.0],  // FARMACOLÓGICOS
      8: [447.3, 188.3, 17.5, 13.5],  // HÁBITOS
      9: [557.4, 201.2, 17.0, 14.4],  // FAMILIARES
      10: [557.6, 188.3, 17.0, 13.5]  // OTROS
    },
    chkAppNoAplica: [556.9, 215.4, 17.9, 13.1],
    appDesc: [18.6, 151.5, 555.7, 36.6],
    enfActual: [21.6, 49.8, 551.0, 78.7]
  },

  // DOC 5B: Formulario 008 Página 2 (595 x 842)
  f008_2: {
    pa: [208.3, 782.9, 75.7, 8.8],
    pulso: [362.0, 782.9, 50.0, 8.8],
    fr: [515.8, 782.9, 58.0, 8.8],
    spo2: [105.8, 773.2, 33.0, 8.8],
    perimetroCefalico: [208.3, 773.2, 75.7, 8.8],
    peso: [319.4, 773.2, 41.4, 8.8],
    talla: [387.7, 773.2, 67.1, 8.8],
    glicemia: [515.8, 773.2, 58.0, 8.8],
    glasgowO: [114.5, 763.9, 49.9, 8.3],
    glasgowV: [199.8, 763.9, 50.0, 8.3],
    glasgowM: [285.2, 763.9, 50.0, 8.3],
    pupilaDer: [379.2, 763.9, 24.4, 8.3],
    pupilaIzq: [447.5, 763.9, 24.4, 8.3],
    llenadoCapilar: [515.8, 763.9, 58.0, 8.3],
    // H. Examen Físico 1..15 (cajas blancas a la derecha de cada etiqueta)
    efChecks: {
      1: [121.8, 738.0, 17.2, 8.2],
      2: [121.8, 729.0, 17.2, 8.2],
      3: [121.8, 720.0, 17.2, 8.2],
      4: [191.5, 738.0, 16.5, 8.2],
      5: [191.5, 729.0, 16.5, 8.2],
      6: [191.5, 720.0, 16.5, 8.2],
      7: [268.0, 738.0, 17.0, 8.2],
      8: [268.0, 729.0, 17.0, 8.2],
      9: [268.0, 720.0, 17.0, 8.2],
      10: [404.5, 738.0, 17.0, 8.2],
      11: [404.5, 729.0, 17.0, 8.2],
      12: [404.5, 720.0, 17.0, 8.2],
      13: [557.3, 738.0, 16.5, 8.2],
      14: [557.3, 729.0, 16.5, 8.2],
      15: [557.3, 720.0, 16.5, 8.2]
    },
    traumaCritico: [22.0, 588.2, 550.9, 116.5],
    chkEmbNoAplica: [558.5, 579.1, 15.4, 7.1],
    emb: {
      gestas: [62.5, 569.3, 34.0, 9.2],
      partos: [139.5, 569.3, 34.0, 9.2],
      abortos: [207.8, 569.3, 34.0, 9.2],
      cesareas: [284.8, 569.3, 34.0, 9.2],
      fum: [361.6, 569.3, 34.0, 9.2],
      semanas: [447.0, 569.3, 34.0, 9.2],
      movFetal: [541.0, 569.3, 17.0, 9.2],
      fcf: [97.0, 559.6, 42.2, 9.2],
      rupturaMembranas: [207.8, 559.6, 34.0, 9.2],
      tiempoRuptura: [284.8, 559.6, 34.0, 9.2],
      afu: [361.6, 559.6, 34.0, 9.2],
      presentacion: [455.6, 559.6, 102.0, 9.2],
      dilatacion: [97.0, 549.8, 42.2, 9.2],
      borramiento: [207.8, 549.8, 34.0, 9.2],
      plano: [284.8, 549.8, 34.0, 9.2],
      pelvisViable: [361.6, 549.8, 34.0, 9.2],
      sangrado: [438.5, 549.8, 33.8, 9.2],
      contracciones: [541.0, 549.8, 17.0, 9.2],
      scoreMama: [97.0, 540.0, 461.0, 9.2]
    },
    chkCompRxTorax: [275.8, 500.9, 17.5, 10.1],
    chkCompRxOsea: [335.5, 501.1, 17.5, 9.6],
    chkCompEcoAbdomen: [403.8, 510.2, 18.0, 9.6],
    chkCompTomo: [480.8, 510.5, 17.5, 9.4],
    chkCompResonancia: [480.6, 500.9, 17.3, 10.1],
    chkCompOtros: [557.5, 501.3, 16.8, 9.1],
    chkCompNoAplica: [557.3, 519.6, 17.1, 9.1],
    compChecks: {
      1: [71.2, 510.8, 16.8, 8.5],
      2: [71.2, 501.0, 16.8, 9.2],
      3: [139.6, 510.8, 16.8, 8.5],
      4: [139.6, 501.0, 16.8, 9.2],
      5: [207.9, 510.8, 16.8, 8.5],
      6: [207.9, 501.0, 16.8, 9.2],
      7: [276.2, 510.8, 16.8, 8.5],
      8: [275.8, 500.9, 17.5, 10.1],
      9: [336.0, 510.8, 16.8, 8.5],
      10: [335.5, 501.1, 17.5, 9.6],
      11: [403.8, 510.2, 18.0, 9.6],
      12: [404.3, 501.0, 16.8, 9.2],
      13: [480.8, 510.5, 17.5, 9.4],
      14: [480.6, 500.9, 17.3, 10.1],
      15: [557.5, 510.8, 16.8, 8.5],
      16: [557.5, 501.3, 16.8, 9.1]
    },
    compDetalle: [20.7, 493.7, 553.0, 6.7],
    compDetalle2: [20.7, 487.0, 553.0, 6.1],
    dxPres1: [29.5, 452.3, 228.4, 23.5],
    dxPresCie1: [260.0, 452.3, 31.4, 23.5],
    dxPres2: [29.2, 437.6, 229.1, 13.6],
    dxPresCie2: [259.7, 437.6, 32.2, 13.6],
    dxPres3: [29.2, 424.8, 229.1, 11.8],
    dxPresCie3: [259.7, 424.8, 32.2, 11.8],
    dxDef1: [311.3, 452.3, 228.5, 23.5],
    dxDefCie1: [541.9, 452.3, 31.3, 23.5],
    dxDef2: [310.9, 437.6, 229.2, 13.6],
    dxDefCie2: [541.6, 437.6, 32.0, 13.6],
    dxDef3: [310.9, 424.8, 229.2, 11.8],
    dxDefCie3: [541.6, 424.8, 32.0, 11.8],
    ttRows: [
      { y: 394.3, h: 8.8 },
      { y: 384.6, h: 8.8 },
      { y: 374.8, h: 8.8 },
      { y: 365.0, h: 8.8 },
      { y: 355.3, h: 8.8 },
      { y: 346.1, h: 8.2 },
      { y: 337.0, h: 8.2 }
    ],
    ttCols: {
      med: [29.0, 272.0],
      via: [302.3, 58.6],
      dosis: [362.0, 58.6],
      pos: [421.9, 92.6],
      dias: [515.8, 58.0]
    },
    // O. Condición al Egreso de Emergencia (medido sobre plantilla oficial)
    chkEgrVivo: [88.5, 314.5, 16.5, 9.5],
    chkEgrEstable: [165.5, 314.5, 17.5, 9.5],
    chkEgrInestable: [242.5, 314.5, 17.5, 9.5],
    chkEgrFallecido: [319.5, 314.5, 17.5, 9.5],
    chkEgrAlta: [387.5, 314.5, 17.5, 9.5],
    chkEgrConsulta: [455.5, 314.5, 17.5, 9.5],
    chkEgrObservacion: [549.5, 314.5, 24.5, 9.5],
    chkEgrHospitalizacion: [88.5, 304.5, 16.5, 9.5],
    chkEgrReferencia: [165.5, 304.5, 17.5, 9.5],
    chkEgrRefInversa: [242.5, 304.5, 17.5, 9.5],
    chkEgrDerivacion: [319.5, 304.5, 17.5, 9.5],
    egrEstablecimiento: [413.0, 304.5, 161.0, 9.5],
    egrObs: [97.0, 287.0, 434.5, 17.0],
    egrDiasReposo: [532.0, 287.0, 42.0, 9.5],
    // P. Profesional Responsable
    respFecha: [21.1, 258.8, 66.5, 7.6],
    respHora: [88.8, 258.8, 50.0, 7.6],
    respNombre1: [140.0, 258.8, 161.0, 7.6],
    respApe1: [302.3, 258.8, 144.0, 7.6],
    respApe2: [447.5, 258.8, 126.2, 7.6],
    respCedula: [21.5, 227.2, 117.0, 20.6]
  },

  // DOC 6: Formulario 012A Imagenología (612 x 792 Letter)
  f012a: {
    institucion: [21.7, 712.9, 111.7, 12.5],
    unicodigo: [135.0, 712.9, 44.0, 12.5],
    estab: [180.6, 712.9, 135.2, 12.5],
    hcu: [317.4, 712.9, 142.8, 12.5],
    cedula: [461.8, 712.9, 128.4, 12.5],
    ape1: [21.7, 678.7, 111.7, 11.8],
    ape2: [135.0, 678.7, 97.2, 11.8],
    nom1: [233.8, 678.7, 97.2, 11.8],
    nom2: [332.6, 678.7, 74.4, 11.8],
    sexo: [408.6, 678.7, 28.8, 11.8],
    fechaNac: [439.0, 678.7, 60.7, 11.8],
    edad: [501.4, 678.7, 28.8, 11.8],
    chkEdadH: [530.4, 677.7, 16.4, 14.1],
    chkEdadD: [546.0, 677.7, 14.5, 13.8],
    chkEdadM: [560.9, 676.9, 15.8, 14.6],
    chkEdadA: [576.3, 677.2, 15.0, 14.5],
    chkServEmerg: [57.6, 634.2, 15.8, 12.8],
    especialidad: [209.4, 634.5, 130.2, 12.9],
    cama: [339.2, 634.2, 46.2, 12.9],
    sala: [384.8, 634.2, 53.8, 12.9],
    chkPrioUrg: [468.3, 634.3, 32.5, 12.3],
    chkPrioRut: [530.3, 634.1, 15.9, 12.7],
    chkPrioCtrl: [576.2, 634.3, 15.2, 12.6],
    chkImgRxConv: [65.3, 603.9, 16.0, 12.4],
    chkImgRxPort: [111.1, 603.7, 15.6, 12.7],
    chkImgTomo: [171.9, 603.7, 15.8, 12.5],
    chkImgReso: [225.0, 603.7, 15.7, 12.8],
    chkImgEco: [278.3, 603.7, 15.5, 12.5],
    chkImgOtro: [453.0, 603.9, 15.6, 12.4],
    chkSedSi: [545.8, 603.8, 15.6, 12.3],
    chkSedNo: [576.2, 603.8, 14.9, 12.6],
    estudioDetalle: [19.1, 555.5, 563.0, 36.4],
    fum: [96.8, 526.0, 89.9, 10.3],
    chkContamSi: [308.6, 525.8, 15.6, 11.4],
    chkContamNo: [339.1, 525.6, 15.5, 11.6],
    motivoSolicitud: [20.3, 492.9, 561.0, 33.5],
    resumenClinico: [22.4, 408.2, 554.0, 69.5],
    dx1: [29.3, 341.3, 202.2, 52.8],
    dxCie1: [234.2, 341.3, 27.8, 53.0],
    chkPre1: [263.1, 341.0, 14.9, 54.8],
    chkDef1: [278.6, 340.8, 14.5, 55.1],
    dx2: [28.8, 320.8, 203.2, 19.1],
    dxCie2: [234.0, 320.8, 28.3, 19.1],
    chkPre2: [263.1, 320.8, 15.5, 20.5],
    chkDef2: [278.5, 320.5, 14.2, 20.8],
    dx3: [28.7, 301.1, 203.4, 18.4],
    dxCie3: [233.9, 301.1, 27.8, 18.4],
    chkPre3: [263.4, 300.8, 15.2, 20.0],
    chkDef3: [278.0, 300.0, 15.5, 20.8],
    respFecha: [21.7, 256.2, 58.4, 12.5],
    respHora: [81.8, 256.2, 51.6, 12.5],
    respNombre1: [135.0, 256.2, 158.0, 12.5],
    respApe1: [294.6, 256.2, 150.4, 12.5],
    respApe2: [446.6, 256.2, 143.5, 12.5],
    respCedula: [22.1, 216.7, 111.0, 25.7]
  }
};

function up(val) {
  return String(val ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
}

function splitWrapLines(font, text, maxWidth, fontSize) {
  const safe = String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const out = [];
  for (const rawPara of safe.split('\n')) {
    const para = rawPara.replace(/\s+/g, ' ').trim();
    if (!para) {
      out.push('');
      continue;
    }
    const words = para.split(' ');
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(test, fontSize) > maxWidth) {
        if (line) {
          out.push(line);
          line = w;
        } else {
          // Partir token individual más ancho que maxWidth
          let chunk = '';
          for (const ch of w) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          line = chunk;
        }
      } else {
        line = test;
      }
    }
    if (line) out.push(line);
  }
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out;
}

/**
 * Estampa texto ajustado con métricas reales dentro de box [x, y, w, h].
 * Evita recortes horizontales y desbordes fuera de su celda.
 */
function drawBoxText(page, font, texto, box, opts = {}) {
  const raw = String(texto ?? '').trim();
  if (!raw || !box || !page) return;
  const [x, y, w, h] = box;
  const padL = opts.padLeft ?? 2.0;
  const padR = opts.padRight ?? 2.0;
  const padY = opts.padY ?? 1.2;
  const align = opts.align ?? 'center';
  const multiline = Boolean(opts.multiline);
  const topAlign = Boolean(opts.topAlign);
  const maxWidth = Math.max(4, w - padL - padR);
  const maxHeight = Math.max(4, h - padY * 2);

  let fs = opts.fontSize ?? Math.min(8.5, Math.max(5.5, Number((h * 0.68).toFixed(1))));
  const minFs = opts.minSize ?? 4.0;
  if (!multiline) {
    fs = Math.min(fs, Math.max(minFs, Number((h * 0.72).toFixed(1))));
  }

  let lines = [raw.replace(/\s+/g, ' ').trim()];
  if (!multiline) {
    const single = lines[0];
    while (fs > minFs && font.widthOfTextAtSize(single, fs) > maxWidth) {
      fs = Number((fs - 0.2).toFixed(2));
    }
    if (font.widthOfTextAtSize(single, fs) > maxWidth) {
      // Truncar limpiamente como última salvaguarda para jamás invadir la celda vecina
      let clipped = single;
      while (clipped.length > 1 && font.widthOfTextAtSize(clipped, fs) > maxWidth) {
        clipped = clipped.slice(0, -1);
      }
      lines = [clipped.trim()];
    } else {
      lines = [single];
    }
  } else {
    let chosenFs = minFs;
    let chosenLines = splitWrapLines(font, raw, maxWidth, minFs);
    for (let testFs = fs; testFs >= minFs - 1e-6; testFs = Number((testFs - 0.2).toFixed(2))) {
      const candidate = splitWrapLines(font, raw, maxWidth, testFs);
      const lineStep = testFs * 1.16;
      const totalH = candidate.length > 0 ? ((candidate.length - 1) * lineStep + testFs * 0.72) : 0;
      if (totalH <= maxHeight) {
        chosenFs = testFs;
        chosenLines = candidate;
        break;
      }
    }
    fs = chosenFs;
    const lineStep = fs * 1.16;
    const maxLinesFit = Math.max(1, Math.floor((maxHeight - fs * 0.72) / lineStep) + 1);
    lines = chosenLines.slice(0, maxLinesFit);
  }

  const lineStep = fs * 1.16;
  const blockH = lines.length > 0 ? ((lines.length - 1) * lineStep + fs * 0.72) : 0;
  let startY;
  if (topAlign && multiline) {
    startY = y + h - padY - fs * 0.78;
  } else if (opts.bottomAlign) {
    startY = y + padY + (lines.length - 1) * lineStep;
  } else {
    const firstCenterOffset = (h - blockH) / 2;
    startY = y + h - firstCenterOffset - fs * 0.72;
  }

  lines.forEach((ln, idx) => {
    if (!ln) return;
    const tw = font.widthOfTextAtSize(ln, fs);
    let drawX = x + padL;
    if (align === 'center') drawX = x + padL + Math.max(0, (maxWidth - tw) / 2);
    else if (align === 'right') drawX = x + w - padR - tw;
    const drawY = startY - idx * lineStep;
    page.drawText(ln, { x: drawX, y: drawY, size: fs, font, color: opts.color });
  });
}

/**
 * Estampa un párrafo dividido entre una primera línea corta (a la derecha de etiqueta)
 * y líneas siguientes a ancho completo debajo (ej. Informe del Accidente en Reclamación SPPAT).
 */
function drawSegmentedParagraph(page, font, text, boxLine1, boxRest) {
  const clean = up(text);
  if (!clean || !page) return;
  let fs = 6.8;
  const minFs = 4.0;
  let l1 = '';
  let rest = clean;
  const restUnaLinea = boxRest[3] <= 11.0;

  for (let testFs = fs; testFs >= minFs - 1e-6; testFs = Number((testFs - 0.2).toFixed(2))) {
    const words = clean.split(' ');
    let cur1 = '';
    let idxBreak = words.length;
    for (let i = 0; i < words.length; i++) {
      const candidate = cur1 ? `${cur1} ${words[i]}` : words[i];
      if (font.widthOfTextAtSize(candidate, testFs) <= boxLine1[2] - 4) {
        cur1 = candidate;
      } else {
        idxBreak = i;
        break;
      }
    }
    const rem = words.slice(idxBreak).join(' ');
    if (!rem) {
      fs = testFs;
      l1 = cur1;
      rest = '';
      break;
    }
    if (restUnaLinea) {
      if (font.widthOfTextAtSize(rem, testFs) <= boxRest[2] - 4 || testFs <= minFs + 0.05) {
        fs = testFs;
        l1 = cur1;
        rest = rem;
        break;
      }
    } else {
      const remLines = splitWrapLines(font, rem, boxRest[2] - 4, testFs);
      const restH = (remLines.length - 1) * (testFs * 1.12) + testFs * 0.72;
      if (restH <= boxRest[3] - 1.5 || testFs <= minFs + 0.05) {
        fs = testFs;
        l1 = cur1;
        rest = rem;
        break;
      }
    }
  }

  if (l1) {
    drawBoxText(page, font, l1, boxLine1, { align: 'left', fontSize: fs, minSize: minFs, padLeft: 2, padY: 0.6 });
  }
  if (rest) {
    drawBoxText(page, font, rest, boxRest, {
      multiline: !restUnaLinea,
      align: 'left',
      fontSize: fs,
      minSize: minFs,
      padLeft: 2,
      padRight: 2,
      padY: 0.6,
      topAlign: !restUnaLinea
    });
  }
}

function drawCheckX(page, font, box, checked, color) {
  if (!checked || !box || !page) return;
  const [x, y, w, h] = box;
  const fs = Math.min(8.5, Math.max(4.5, Number((Math.min(w, h) * 0.68).toFixed(1))));
  const tw = font.widthOfTextAtSize('X', fs);
  const drawX = x + (w - tw) / 2;
  const drawY = y + (h - fs * 0.72) / 2;
  page.drawText('X', { x: drawX, y: drawY, size: fs, font, color });
}

/**
 * Abrevia valores largos de reacción pupilar para que quepan nítidos dentro de 24.4pt en 008-G.
 */
export function compactarPupilas(rawVal) {
  const s = up(rawVal);
  if (!s) return '';
  if (s.length <= 7) return s;
  const esAnis = s.includes('ANIS');
  const esIsoc = !esAnis && s.includes('ISOC');
  const esReac = s.includes('REACT') && !s.includes('ARREAC') && !s.includes('NO REAC');
  const esArreac = s.includes('ARREAC') || s.includes('NO REAC');
  const esMiot = s.includes('MIOT') || s.includes('MIOS');
  const esMidr = s.includes('MIDR');
  const partes = [];
  if (esAnis) partes.push('ANIS');
  else if (esIsoc) partes.push('ISOC');
  if (esMiot) partes.push('MIOT');
  else if (esMidr) partes.push('MIDR');
  if (esArreac) partes.push('AR');
  else if (esReac) partes.push('+');
  if (partes.length > 0) return partes.join('/');
  return s.slice(0, 7);
}

/**
 * Calcula edad numérica y condición de edad oficial MSP ('A', 'M', 'D', 'H').
 */
export function calcularEdadSppat(fechaNacimiento, fechaReferencia) {
  const nacP = parsearFechaISOEstricta(fechaNacimiento);
  if (!nacP) return { edad: '', condicion: '' };
  const refP = fechaReferencia ? parsearFechaISOEstricta(fechaReferencia) : null;
  if (fechaReferencia && !refP) return { edad: '', condicion: '' };
  const nac = nacP.date;
  const ref = refP ? refP.date : new Date();
  if (isNaN(ref.getTime()) || nac > ref) {
    return { edad: '', condicion: '' };
  }
  let anos = ref.getFullYear() - nac.getFullYear();
  let meses = ref.getMonth() - nac.getMonth();
  let dias = ref.getDate() - nac.getDate();
  if (dias < 0) {
    meses--;
    dias += new Date(ref.getFullYear(), ref.getMonth(), 0).getDate();
  }
  if (meses < 0) {
    anos--;
    meses += 12;
  }
  if (anos >= 1) return { edad: String(anos), condicion: 'A' };
  if (meses >= 1) return { edad: String(meses), condicion: 'M' };
  return { edad: String(Math.max(1, dias)), condicion: 'D' };
}

/**
 * Parsea el texto del tratamiento médico en hasta 7 filas normalizadas para el Formulario 008 (Cuadro N),
 * limpiando previamente saltos/cortes AS400 y separando medicamento, vía, dosis, posología y días.
 */
export function parseTratamientoLineas(tratamientoStr) {
  let raw = String(tratamientoStr || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[\t\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/([A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ]{2,})-[ \t]*\n[ \t]*([A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ]{2,})/gu, '$1$2');

  // Separar viñetas o numeraciones que vengan pegadas en una sola línea (ej: "1. MED A 2. MED B")
  raw = raw.replace(
    /(\S+)[ \t]+((?:(?:\d+|[A-Za-z])[.)\-][ \t]*[-*•\u2013\u2014+>]|[-*•\u2013\u2014+>]|(?:\d+|[A-Za-z])[.)\-])[ \t]+([A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ]{2,}))/gu,
    (match, prev, bulletWithWord) => {
      if (/^(?:\d+|[A-Za-z])[.)\-]$/u.test(prev) && /^[-*•\u2013\u2014+>]/u.test(bulletWithWord)) {
        return match;
      }
      return prev + '\n' + bulletWithWord;
    }
  );

  // Separar por punto y coma cuando no se usa el formato estructurado con "|"
  const lineasBase = [];
  raw.split('\n').forEach((ln) => {
    const t = ln.trim();
    if (!t) return;
    if (!t.includes('|') && t.includes(';')) {
      t.split(';').forEach((part) => {
        const pt = part.trim();
        if (pt) lineasBase.push(pt);
      });
    } else {
      lineasBase.push(t);
    }
  });

  // Cada línea representa un fármaco distinto salvo que sea claramente continuación del renglón anterior
  const grupos = [];
  const esNuevaVinetaRe = /^(?:\d+[.)\-]\s*|[-*•\u2013\u2014+>]\s+)/;
  const esContinuacionRe = /^(?:(?:MG|G|GR|MCG|ML|CC|UI|MEQ|IV|I\.?V\.?|VO|V\.?O\.?|IM|I\.?M\.?|SC|E\.?V\.?|SL|INHAL|T[OÓ]PIC[OA]|V[IÍ]A|C\/|CADA|POR|PRN|STAT|QD|OD|HS|BID|TID|QID|HORAS?|D[IÍ]AS?|DILUIDO|PASAR|INFUSI[OÓ]N|GOTAS|EN|CON|DE|A)\b|\d+(?:[\.,]\d+)?\s*(?:MG|G|GR|MCG|ML|CC|UI|MEQ|HORAS?|D[IÍ]AS?|GOTAS)\b)/i;
  const terminaConectorRe = /(?:\b(?:DE|CON|EN|PARA|CADA|POR|A|Y)|[,+\-\/:])$/i;

  for (let i = 0; i < lineasBase.length; i++) {
    const cur = lineasBase[i];
    if (grupos.length === 0) {
      grupos.push(cur);
      continue;
    }
    const prev = grupos[grupos.length - 1];
    const esContinuacion =
      !esNuevaVinetaRe.test(cur) &&
      !cur.includes('|') &&
      !prev.includes('|') &&
      (esContinuacionRe.test(cur) || /^[a-záéíóúüñ]/.test(cur) || terminaConectorRe.test(prev));

    if (esContinuacion) {
      grupos[grupos.length - 1] = `${prev} ${cur}`;
    } else {
      grupos.push(cur);
    }
  }

  const lineas = grupos
    .map(g => limpiarTextoAS400(g).replace(/\n+/g, ' ').toUpperCase())
    .map(l => l.replace(/^(?:\d+[.)\-]\s*(?:[-*•\u2013\u2014+>]\s*)?|[-*•\u2013\u2014+>]\s+)/, '').trim())
    .filter(l => l.length > 0);

  const res = [];
  for (let i = 0; i < 7; i++) {
    const l = lineas[i];
    if (!l) {
      res.push({ med: '', via: '', dosis: '', pos: '', dias: '' });
      continue;
    }

    if (l.includes('|')) {
      const partes = l.split('|').map(p => p.trim().toUpperCase());
      res.push({
        med: partes[0] || '',
        via: partes[1] || '',
        dosis: partes[2] || '',
        pos: partes[3] || '',
        dias: partes[4] || '1'
      });
      continue;
    }

    let via = '';
    if (/\b(VO|V\.O\.|ORAL|VIA ORAL|VÍA ORAL)\b/i.test(l)) via = 'VO';
    else if (/\b(IM|I\.M\.|INTRAMUSCULAR)\b/i.test(l)) via = 'IM';
    else if (/\b(SC|S\.C\.|SUBCUTANEA|SUBCUTÁNEA|SUBCUTANEO|SUBCUTÁNEO)\b/i.test(l)) via = 'SC';
    else if (/\b(TOPICA|TÓPICA|TOPICO|TÓPICO|LOCAL|CURACION|CURACIÓN)\b/i.test(l)) via = 'TOPICA';
    else if (/\b(INHALATORIA|INHALATORIO|INHAL)\b/i.test(l)) via = 'INHAL';
    else if (/\b(IV|I\.V\.|EV|INTRAVENOSA|INTRAVENOSO|ENDOVENOSA|ENDOVENOSO)\b/i.test(l)) via = 'IV';

    const regexDosis = /\b(\d+(?:[\.,]\d+)?\s*(?:MG|G|GR|MCG|UI|ML|CC|MEQ|AMP|AMPOLLA|TAB|TABLETA|CAP|CAPSULA|GOTAS|PUFF)S?)\b/i;
    const dosisMatch = l.match(regexDosis);
    const dosis = dosisMatch ? dosisMatch[1].replace(/\s+/g, ' ').toUpperCase() : (via === 'TOPICA' ? '-' : '');

    const regexDias = /\b(?:POR|X)?\s*(\d+)\s*D[IÍ]AS?\b/i;
    const diasMatch = l.match(regexDias);

    let pos = '';
    if (/\b(STAT|INMEDIATO|AHORA|DOSIS\s*[UÚ]NICA|DU)\b/i.test(l)) pos = 'STAT';
    else if (/\b(C\/8\s*H|CADA\s*8\s*HORAS?|C8H|TID)\b/i.test(l)) pos = 'C/8H';
    else if (/\b(C\/12\s*H|CADA\s*12\s*HORAS?|C12H|BID)\b/i.test(l)) pos = 'C/12H';
    else if (/\b(C\/6\s*H|CADA\s*6\s*HORAS?|C6H|QID)\b/i.test(l)) pos = 'C/6H';
    else if (/\b(C\/4\s*H|CADA\s*4\s*HORAS?|C4H)\b/i.test(l)) pos = 'C/4H';
    else if (/\b(C\/24\s*H|CADA\s*24\s*HORAS?|QD|C24H|CADA\s*D[IÍ]A)\b/i.test(l)) pos = 'C/24H';
    else if (/\b(PRN|POR\s*RAZ[OÓ]N\s*NECESARIA|SI\s*DOLOR)\b/i.test(l)) pos = 'PRN';

    const dias = diasMatch ? diasMatch[1] : ((dosis || via || pos) ? '1' : '');

    let med = l
      .replace(regexDosis, '')
      .replace(regexDias, '')
      .replace(/\b(IV|I\.V\.|EV|IM|I\.M\.|VO|V\.O\.|SC|S\.C\.|TOPICA|TÓPICA|TOPICO|TÓPICO|INHALATORIA|INHALATORIO|INHAL|VIA\s+ORAL|VÍA\s+ORAL|INTRAMUSCULAR|INTRAVENOSA|INTRAVENOSO|ENDOVENOSA|ENDOVENOSO|SUBCUTANEA|SUBCUTÁNEA|SUBCUTANEO|SUBCUTÁNEO)\b/gi, '')
      .replace(/\b(STAT|INMEDIATO|AHORA|DOSIS\s*[UÚ]NICA|DU|PRN|POR\s*RAZ[OÓ]N\s*NECESARIA|C\/\d+\s*H|C\d+H|CADA\s*\d+\s*HORAS?|QD|BID|TID|QID)\b/gi, '')
      .replace(/[,;:\-\/]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!med) med = l.toUpperCase();

    res.push({ med: med.toUpperCase(), via, dosis, pos, dias });
  }
  return res;
}

function leerBaseClinica008(prefix = 'sppat', opts = {}) {
  const getVal = id => (typeof document !== 'undefined' ? (document.getElementById(id)?.value ?? '').trim() : '');
  const getChk = id => (typeof document !== 'undefined' ? Boolean(document.getElementById(id)?.checked) : false);
  const p = `${prefix}_`;

  const medPNom = up(getVal(`${p}med_primer_nombre`));
  const medSNom = up(getVal(`${p}med_segundo_nombre`));
  const medPApe = up(getVal(`${p}med_primer_ape`));
  const medSApe = up(getVal(`${p}med_segundo_ape`));

  let medicoNombre = up([medPNom, medSNom, medPApe, medSApe].filter(Boolean).join(' '));
  const rawMedicoNom = up(getVal(`${p}medico_nombre`));
  if (!medicoNombre) medicoNombre = rawMedicoNom;
  else if (rawMedicoNom && /^(DR\.?|DRA\.?|MED\.?|MD\.?)\s+/i.test(rawMedicoNom) && !medicoNombre.startsWith('DR')) {
    const pref = rawMedicoNom.match(/^(DR\.?|DRA\.?|MED\.?|MD\.?)/i)?.[1] || '';
    medicoNombre = pref ? `${pref} ${medicoNombre}` : medicoNombre;
  }

  const medicoCedula = getVal(`${p}medico_cedula`).trim();
  const medicoEspecialidad = up(getVal(`${p}medico_esp`) || 'MEDICO RESIDENTE');

  let primerNombreMed = medPNom;
  let segundoNombreMed = medSNom;
  let primerApellidoMed = medPApe;
  let segundoApellidoMed = medSApe;

  if (!primerNombreMed && !primerApellidoMed && medicoNombre) {
    const desg = desglosarNombreMedico(medicoNombre);
    const nomParts = (desg.primerNombre || '').split(/\s+/).filter(Boolean);
    primerNombreMed = nomParts[0] || '';
    segundoNombreMed = nomParts.slice(1).join(' ');
    primerApellidoMed = desg.primerApellido || '';
    segundoApellidoMed = desg.segundoApellido || '';
  }

  const instRaw = up(getVal('institucion') || '');
  const estabRaw = up(getVal('establecimiento') || '');
  const institucionCorta = instRaw.includes('SEGURIDAD SOCIAL') || instRaw === 'IESS'
    ? 'IESS'
    : (instRaw.includes('MINISTERIO DE SALUD') || instRaw === 'MSP' ? 'MSP' : (instRaw || 'IESS'));

  const fechaAtencion = getVal('fecha_atencion') || obtenerFechaLocalISO();
  const fechaNacimiento = getVal('fecha_nacimiento');
  const edadInfo = calcularEdadSppat(fechaNacimiento, fechaAtencion);

  const appSeleccionados = [];
  for (let i = 1; i <= 10; i++) {
    if (getChk(`${p}app_${i}`)) appSeleccionados.push(i);
  }
  const antecedentesDetalle = up(limpiarTextoAS400(getVal(`${p}antecedentes`)));

  const efSeleccionados = [];
  for (let i = 1; i <= 15; i++) {
    if (getChk(`${p}ef_${i}`)) efSeleccionados.push(i);
  }

  const tratamientoItemsDom = [];
  if (typeof document !== 'undefined') {
    document.querySelectorAll(`#${p}tratamiento_rows .sppat-tt-row`).forEach((rowEl) => {
      const med = up(limpiarTextoAS400(rowEl.querySelector('.tt-med')?.value || ''));
      const via = up(rowEl.querySelector('.tt-via')?.value || '');
      const dosis = up(limpiarTextoAS400(rowEl.querySelector('.tt-dosis')?.value || ''));
      const pos = up(limpiarTextoAS400(rowEl.querySelector('.tt-pos')?.value || ''));
      const dias = up(rowEl.querySelector('.tt-dias')?.value || '');
      if (med || via || dosis || pos || dias) {
        tratamientoItemsDom.push({ med, via, dosis, pos, dias });
      }
    });
  }
  const tratamientoRaw = up(limpiarTextoAS400(getVal(`${p}tratamiento`)));
  const tratamiento = tratamientoItemsDom.length > 0
    ? tratamientoItemsDom.map(it => [it.med, it.via, it.dosis, it.pos, it.dias].join(' | ')).join('\n')
    : tratamientoRaw;
  const tratamientoItems = tratamientoItemsDom.length > 0
    ? tratamientoItemsDom.slice(0, 7)
    : parseTratamientoLineas(tratamientoRaw);

  return {
    getVal,
    getChk,
    institucion: instRaw || institucionCorta,
    institucionCorta,
    unicodigo: up(getVal(`${p}unicodigo`) || '13D01'),
    establecimiento: estabRaw,
    provinciaEstablecimiento: up(getVal('prov_establecimiento')),
    cantonEstablecimiento: up(getVal('canton_establecimiento')),
    parroquiaEstablecimiento: up(getVal('parroquia_establecimiento')),
    historiaClinica: up(getVal('historia_clinica') || getVal('cedula')),
    numArchivo: up(getVal('cedula') || getVal('historia_clinica')),
    cama: up(getVal(`${p}cama`)),
    sala: up(getVal(`${p}sala`) || 'EMERGENCIA'),
    primerApellido: up(getVal('primer_apellido')),
    segundoApellido: up(getVal('segundo_apellido')),
    primerNombre: up(getVal('primer_nombre')),
    segundoNombre: up(getVal('segundo_nombre')),
    nombreCompleto: up(`${getVal('primer_apellido')} ${getVal('segundo_apellido')} ${getVal('primer_nombre')} ${getVal('segundo_nombre')}`),
    cedula: up(getVal('cedula')),
    sexo: up(getVal('sexo')),
    fechaNacimiento,
    edad: edadInfo.edad || up(getVal(`${p}edad`)),
    condicionEdad: edadInfo.condicion,
    estadoCivil: up(getVal('estado_civil')),
    nacionalidad: up(getVal('nacionalidad') || 'ECUATORIANA'),
    etnia: up(getVal('etnia')),
    nivelEducacion: up(getVal('escolaridad')),
    estadoNivelEducacion: up(getVal('estado_nivel_educacion')),
    tipoEmpresaTrabajo: up(getVal('tipo_empresa_trabajo')),
    grupoPrioritario: up(getVal('grupo_prioritario')),
    especGrupoPrioritario: up(getVal('especificar_grupo_prioritario')),
    ocupacion: up(getVal('ocupacion')),
    seguroSalud: up(getVal(`${p}seguro`)),
    telefono: getVal('telefono').trim(),
    direccion: up(getVal('direccion')),
    provincia: up(getVal('prov_residencia')),
    canton: up(getVal('canton_residencia')),
    parroquia: up(getVal('parroquia_residencia')),
    barrio: up(getVal(`${p}barrio`)),
    fechaAtencion,
    horaAtencion: getVal(`${p}hora_atencion`),
    condicionLlegada: up(getVal(`${p}condicion_llegada`)),
    modoLlegada: up(getVal(`${p}modo_llegada`) || (opts.defaultModoLlegada || 'AMBULATORIO')),
    presionArterial: up(getVal(`${p}pa`)),
    pulso: getVal(`${p}pulso`),
    frecuenciaResp: getVal(`${p}fr`),
    pulsioximetria: getVal(`${p}spo2`),
    glasgow: getVal(`${p}glasgow`),
    pupilas: up(getVal(`${p}pupilas`)),
    llenadoCapilar: up(getVal(`${p}llenado_capilar`)),
    peso: getVal(`${p}peso`),
    talla: getVal(`${p}talla`),
    glicemia: getVal(`${p}glicemia`),
    appSeleccionados,
    antecedentesDetalle,
    efSeleccionados,
    examenFisicoDetalle: up(limpiarTextoAS400(getVal(`${p}examen_fisico`))),
    examenTraumaDetalle: up(limpiarTextoAS400(getVal(`${p}examen_trauma`))),
    tratamiento,
    tratamientoItems,
    diagnosticoPrincipal: up(getVal(`${p}diag_principal_txt`)),
    ciePrincipal: up(getVal(`${p}diag_principal_cie`)),
    diagTipo1: up(getVal(`${p}diag_tipo_1`) || 'PRE'),
    diagnosticoSecundario: up(getVal(`${p}diag_sec_txt`)),
    cieSecundario: up(getVal(`${p}diag_sec_cie`)),
    diagTipo2: up(getVal(`${p}diag_tipo_2`) || 'PRE'),
    diagnosticoTercero: up(getVal(`${p}diag_3_txt`)),
    cieTercero: up(getVal(`${p}diag_3_cie`)),
    diagTipo3: up(getVal(`${p}diag_tipo_3`) || 'PRE'),
    dxPresuntivos: [
      { desc: up(getVal(`${p}diag_principal_txt`)), cie: up(getVal(`${p}diag_principal_cie`)) },
      { desc: up(getVal(`${p}diag_sec_txt`)), cie: up(getVal(`${p}diag_sec_cie`)) },
      { desc: up(getVal(`${p}diag_3_txt`)), cie: up(getVal(`${p}diag_3_cie`)) }
    ].filter(x => x.desc || x.cie),
    dxDefinitivos: [
      { desc: up(getVal(`${p}diag_def1_txt`)), cie: up(getVal(`${p}diag_def1_cie`)) },
      { desc: up(getVal(`${p}diag_def2_txt`)), cie: up(getVal(`${p}diag_def2_cie`)) },
      { desc: up(getVal(`${p}diag_def3_txt`)), cie: up(getVal(`${p}diag_def3_cie`)) }
    ].filter(x => x.desc || x.cie),
    egresoVital: up(getVal(`${p}egreso_vital`)),
    egresoEstado: up(getVal(`${p}egreso_estado`)),
    egresoDestino: up(getVal(`${p}egreso_destino`) || 'OBSERVACION'),
    egresoEstablecimiento: up(getVal(`${p}egreso_establecimiento`)),
    egresoObs: up(getVal(`${p}egreso_obs`)),
    diasReposo: up(getVal(`${p}dias_reposo`)),
    medicoNombre,
    medicoCedula,
    medicoEspecialidad,
    primerNombreMed,
    segundoNombreMed,
    primerApellidoMed,
    segundoApellidoMed
  };
}

/**
 * Recopila datos del módulo independiente Formulario 008 (Emergencia General).
 */
export function recopilarDatosF008() {
  const base = leerBaseClinica008('f008', { defaultModoLlegada: 'AMBULATORIO' });
  const { getVal, getChk } = base;
  delete base.getVal;
  delete base.getChk;

  const acomNombre = up(getVal('f008_acom_nombre'));
  const acomParentesco = up(getVal('f008_acom_parentesco') || (acomNombre ? 'FAMILIAR' : ''));
  const aplicaPuntoD = getChk('f008_aplica_punto_d');
  const eventosPuntoD = [];
  if (aplicaPuntoD && typeof document !== 'undefined') {
    document.querySelectorAll('.f008-d-evt:checked').forEach(chk => {
      if (chk.value) eventosPuntoD.push(up(chk.value));
    });
  }

  const esFemenino = base.sexo === 'FEMENINO';
  const aplicaEmbarazo = esFemenino && getChk('f008_aplica_embarazo');

  const compChecks = [];
  if (typeof document !== 'undefined') {
    document.querySelectorAll('.f008-comp-chk:checked').forEach(chk => {
      const n = parseInt(chk.value, 10);
      if (!isNaN(n)) compChecks.push(n);
    });
  }

  const estudioImagenSolicitado = up(getVal('f008_rx_estudio'));
  const compDetalleExtra = up(limpiarTextoAS400(getVal('f008_comp_obs')));

  return {
    ...base,
    acomNombre,
    acomParentesco,
    esRepresentante: Boolean(acomNombre),
    acomTelefono: getVal('f008_acom_telefono').trim(),
    acomDireccion: up(getVal('f008_acom_direccion')),
    entregaPersona: up(getVal('f008_entrega_persona')),
    entregaTelefono: getVal('f008_entrega_telefono').trim(),
    tipoDoc: up(getVal('f008_tipo_doc') || 'CC/CI'),
    telefonoFijo: getVal('f008_tel_fijo').trim(),
    telefonoCelular: getVal('telefono').trim(),
    lugarNacimiento: up(getVal('f008_lugar_nacimiento')),
    callePrincipal: up(getVal('f008_calle_principal')),
    calleSecundaria: up(getVal('f008_calle_secundaria')),
    referenciaDireccion: up(getVal('f008_referencia_dir')),
    perimetroCefalico: getVal('f008_perimetro_cefalico').trim(),
    glasgowO: getVal('f008_glasgow_o').trim(),
    glasgowV: getVal('f008_glasgow_v').trim(),
    glasgowM: getVal('f008_glasgow_m').trim(),
    pupilaDer: up(getVal('f008_pupila_der')),
    pupilaIzq: up(getVal('f008_pupila_izq')),
    admisionista: up(base.medicoNombre),
    tieneHcEstablecimiento: true,
    motivoAtencion: up(getVal('f008_motivo_atencion')),
    fuenteInfoManual: up(getVal('f008_fuente_info')),
    enfermedadActual: up(limpiarTextoAS400(getVal('f008_enf_actual'))),
    aplicaPuntoD,
    esAccidenteTransito: eventosPuntoD.includes('ACCIDENTE_TRANSITO'),
    eventosPuntoD,
    fechaAccidente: getVal('f008_fecha_evento'),
    horaAccidente: getVal('f008_hora_evento'),
    lugarAccidente: up(getVal('f008_lugar_evento')),
    direccionAccidente: up(getVal('f008_dir_evento') || getVal('f008_lugar_evento')),
    custodiaPolicial: getChk('f008_custodia_policial') ? 'SI' : 'NO',
    notifPolicia: getChk('f008_notif_policia'),
    alientoAlcoholico: getChk('f008_aliento_alcohol') ? 'SUGESTIVO' : '',
    obsPuntoD: up(limpiarTextoAS400(getVal('f008_obs_punto_d'))),
    aplicaEmbarazo,
    emb: aplicaEmbarazo ? {
      gestas: up(getVal('f008_emb_gestas')),
      partos: up(getVal('f008_emb_partos')),
      abortos: up(getVal('f008_emb_abortos')),
      cesareas: up(getVal('f008_emb_cesareas')),
      fum: getVal('f008_emb_fum'),
      semanas: up(getVal('f008_emb_semanas')),
      movFetal: getChk('f008_emb_mov_fetal'),
      fcf: up(getVal('f008_emb_fcf')),
      rupturaMembranas: getChk('f008_emb_ruptura'),
      tiempoRuptura: up(getVal('f008_emb_tiempo_ruptura')),
      afu: up(getVal('f008_emb_afu')),
      presentacion: up(getVal('f008_emb_presentacion')),
      dilatacion: up(getVal('f008_emb_dilatacion')),
      borramiento: up(getVal('f008_emb_borramiento')),
      plano: up(getVal('f008_emb_plano')),
      pelvisViable: up(getVal('f008_emb_pelvis')),
      sangrado: getChk('f008_emb_sangrado'),
      contracciones: getChk('f008_emb_contracciones'),
      scoreMama: up(getVal('f008_emb_score'))
    } : null,
    compChecks,
    compNoAplica: compChecks.length === 0 && !estudioImagenSolicitado && !compDetalleExtra,
    compDetalleExtra,
    estudioImagenSolicitado
  };
}

/**
 * Recopila todos los datos del formulario SPPAT, aplicando limpieza AS400, mayúsculas estrictas,
 * desglose de médico en 4 bloques y cálculo pediátrico/adulto de edad.
 */
export function recopilarDatosSppat() {
  const getVal = id => (typeof document !== 'undefined' ? (document.getElementById(id)?.value ?? '').trim() : '');
  const getChk = id => (typeof document !== 'undefined' ? Boolean(document.getElementById(id)?.checked) : false);

  const tipoEvento = 'TRANSITO';
  const esAccidenteTransito = true;

  // Médico tratante: priorizar 4 bloques desglosados y sincronizar con sppat_medico_nombre
  const medPNom = up(getVal('sppat_med_primer_nombre'));
  const medSNom = up(getVal('sppat_med_segundo_nombre'));
  const medPApe = up(getVal('sppat_med_primer_ape'));
  const medSApe = up(getVal('sppat_med_segundo_ape'));

  let medicoNombre = up([medPNom, medSNom, medPApe, medSApe].filter(Boolean).join(' '));
  const rawMedicoNom = up(getVal('sppat_medico_nombre'));
  if (!medicoNombre) medicoNombre = rawMedicoNom;
  else if (rawMedicoNom && /^(DR\.?|DRA\.?|MED\.?|MD\.?)\s+/i.test(rawMedicoNom) && !medicoNombre.startsWith('DR')) {
    const pref = rawMedicoNom.match(/^(DR\.?|DRA\.?|MED\.?|MD\.?)/i)?.[1] || '';
    medicoNombre = pref ? `${pref} ${medicoNombre}` : medicoNombre;
  }

  const medicoCedula = getVal('sppat_medico_cedula').trim();
  const medicoEspecialidad = up(getVal('sppat_medico_esp') || 'MEDICO RESIDENTE');

  let primerNombreMed = medPNom;
  let segundoNombreMed = medSNom;
  let primerApellidoMed = medPApe;
  let segundoApellidoMed = medSApe;

  if (!primerNombreMed && !primerApellidoMed && medicoNombre) {
    const desg = desglosarNombreMedico(medicoNombre);
    const nomParts = (desg.primerNombre || '').split(/\s+/).filter(Boolean);
    primerNombreMed = nomParts[0] || '';
    segundoNombreMed = nomParts.slice(1).join(' ');
    primerApellidoMed = desg.primerApellido || '';
    segundoApellidoMed = desg.segundoApellido || '';
  }

  // Acompañante / Representante
  const acomNombre = up(getVal('sppat_acom_nombre'));
  const acomCedula = getVal('sppat_acom_cedula').trim();
  const acomParentesco = up(getVal('sppat_acom_parentesco') || (acomNombre ? 'FAMILIAR' : ''));
  const quienFirma = (typeof document !== 'undefined'
    ? document.querySelector('input[name="sppat_quien_firma"]:checked')?.value
    : '') || (acomNombre ? 'REPRESENTANTE' : 'PACIENTE');
  const esRepresentante = (quienFirma === 'REPRESENTANTE');

  const instRaw = up(getVal('institucion') || '');
  const estabRaw = up(getVal('establecimiento') || '');
  const institucionCorta = instRaw.includes('SEGURIDAD SOCIAL') || instRaw === 'IESS'
    ? 'IESS'
    : (instRaw.includes('MINISTERIO DE SALUD') || instRaw === 'MSP' ? 'MSP' : (instRaw || 'IESS'));

  const fechaAtencion = getVal('fecha_atencion') || obtenerFechaLocalISO();
  const fechaNacimiento = getVal('fecha_nacimiento');
  const edadInfo = calcularEdadSppat(fechaNacimiento, fechaAtencion);

  // Recoger categorías marcadas de Antecedentes (008-E 1..10)
  const appSeleccionados = [];
  for (let i = 1; i <= 10; i++) {
    if (getChk(`sppat_app_${i}`)) appSeleccionados.push(i);
  }
  const antecedentesDetalle = up(limpiarTextoAS400(getVal('sppat_antecedentes')));

  // Recoger regiones marcadas de Examen Físico (008-H 1..15)
  const efSeleccionados = [];
  for (let i = 1; i <= 15; i++) {
    if (getChk(`sppat_ef_${i}`)) efSeleccionados.push(i);
  }

  const relatoAccidente = up(limpiarTextoAS400(getVal('sppat_relato_accidente')));
  const relatoReclamacion = up(limpiarTextoAS400(getVal('sppat_relato_reclamacion')));
  const examenFisicoDetalle = up(limpiarTextoAS400(getVal('sppat_examen_fisico')));
  const examenTraumaDetalle = up(limpiarTextoAS400(getVal('sppat_examen_trauma')));

  // Plan de Tratamiento estructurado (008-N: filas con Vía/Dosis/Posología/Días) o texto libre fallback
  const tratamientoItemsDom = [];
  if (typeof document !== 'undefined') {
    document.querySelectorAll('#sppat_tratamiento_rows .sppat-tt-row').forEach((rowEl) => {
      const med = up(limpiarTextoAS400(rowEl.querySelector('.tt-med')?.value || ''));
      const via = up(rowEl.querySelector('.tt-via')?.value || '');
      const dosis = up(limpiarTextoAS400(rowEl.querySelector('.tt-dosis')?.value || ''));
      const pos = up(limpiarTextoAS400(rowEl.querySelector('.tt-pos')?.value || ''));
      const dias = up(rowEl.querySelector('.tt-dias')?.value || '');
      if (med || via || dosis || pos || dias) {
        tratamientoItemsDom.push({ med, via, dosis, pos, dias });
      }
    });
  }
  const tratamientoRaw = up(limpiarTextoAS400(getVal('sppat_tratamiento')));
  const tratamiento = tratamientoItemsDom.length > 0
    ? tratamientoItemsDom.map(it => [it.med, it.via, it.dosis, it.pos, it.dias].join(' | ')).join('\n')
    : tratamientoRaw;
  const tratamientoItems = tratamientoItemsDom.length > 0
    ? tratamientoItemsDom.slice(0, 7)
    : parseTratamientoLineas(tratamientoRaw);

  const estudioImagenSolicitado = up(getVal('sppat_rx_estudio'));
  const resumenClinico012a = up(limpiarTextoAS400(getVal('sppat_rx_resumen')));
  const incluir012aModo = up(getVal('sppat_incluir_012a') || 'AUTO');
  const incluir012a = incluir012aModo === 'SI' || (incluir012aModo !== 'NO' && Boolean(estudioImagenSolicitado));

  const fechaAccidente = getVal('sppat_fecha_accidente');
  const horaAccidente = getVal('sppat_hora_accidente');
  const incluirReclPuntos3a5 = typeof document !== 'undefined' && document.getElementById('sppat_recl_incluir_p3_5')
    ? getChk('sppat_recl_incluir_p3_5')
    : false;
  const reclDiagIngresoEl = typeof document !== 'undefined' ? document.getElementById('sppat_recl_diag_ingreso') : null;
  const reclDiagEgresoEl = typeof document !== 'undefined' ? document.getElementById('sppat_recl_diag_egreso') : null;

  const vehiculoPlaca = up(getVal('sppat_veh_placa'));
  const vehiculoAsegurado = typeof document !== 'undefined' && document.getElementById('sppat_veh_asegurado')
    ? getChk('sppat_veh_asegurado')
    : false;
  const vehiculoAseguradora = up(getVal('sppat_veh_aseguradora'));
  const certificadoSoat = up(getVal('sppat_veh_certificado'));
  const polizaDesde = getVal('sppat_poliza_desde');
  const polizaHasta = getVal('sppat_poliza_hasta');
  const llenarVehiculoSppat = Boolean(
    vehiculoAsegurado || vehiculoPlaca || vehiculoAseguradora || certificadoSoat || polizaDesde || polizaHasta
  );

  const actaTipoPrestador = up(getVal('sppat_acta_tipo_prestador'));
  const actaContacto = up(getVal('sppat_acta_contacto'));
  const actaTelefono = getVal('sppat_acta_telefono').trim();
  const actaEmail = getVal('sppat_acta_email').trim();
  const actaIncluirCabecera = Boolean(
    getChk('sppat_acta_incluir_cabecera') || actaTipoPrestador || actaContacto || actaTelefono || actaEmail
  );

  const egresoDestino = up(getVal('sppat_egreso_destino') || 'OBSERVACION');
  let atencionTipoRaw = up(getVal('sppat_atencion_tipo'));
  if (!atencionTipoRaw) {
    if (['ALTA DEFINITIVA', 'ALTA', 'CONSULTA EXTERNA', 'CONSULTA'].includes(egresoDestino)) {
      atencionTipoRaw = 'AMBULATORIO';
    } else if (egresoDestino === 'HOSPITALIZACION') {
      atencionTipoRaw = 'HOSPITALIZACION';
    } else {
      atencionTipoRaw = 'OBSERVACION';
    }
  }

  return {
    tipoEvento,
    esAccidenteTransito,

    institucion: instRaw || institucionCorta,
    institucionCorta,
    unicodigo: up(getVal('sppat_unicodigo') || '13D01'),
    establecimiento: estabRaw,
    provinciaEstablecimiento: up(getVal('prov_establecimiento')),
    cantonEstablecimiento: up(getVal('canton_establecimiento')),
    parroquiaEstablecimiento: up(getVal('parroquia_establecimiento')),
    historiaClinica: up(getVal('historia_clinica') || getVal('cedula')),
    numArchivo: up(getVal('cedula') || getVal('historia_clinica')),
    cama: up(getVal('sppat_cama')),
    sala: up(getVal('sppat_sala') || 'EMERGENCIA'),

    // Datos paciente
    primerApellido: up(getVal('primer_apellido')),
    segundoApellido: up(getVal('segundo_apellido')),
    primerNombre: up(getVal('primer_nombre')),
    segundoNombre: up(getVal('segundo_nombre')),
    nombreCompleto: up(`${getVal('primer_apellido')} ${getVal('segundo_apellido')} ${getVal('primer_nombre')} ${getVal('segundo_nombre')}`),
    cedula: up(getVal('cedula')),
    sexo: up(getVal('sexo')),
    fechaNacimiento,
    edad: edadInfo.edad || up(getVal('sppat_edad')),
    condicionEdad: edadInfo.condicion,
    estadoCivil: up(getVal('estado_civil')),
    nacionalidad: up(getVal('nacionalidad') || 'ECUATORIANA'),
    etnia: up(getVal('etnia')),
    nivelEducacion: up(getVal('escolaridad')),
    estadoNivelEducacion: up(getVal('estado_nivel_educacion')),
    tipoEmpresaTrabajo: up(getVal('tipo_empresa_trabajo')),
    grupoPrioritario: up(getVal('grupo_prioritario')),
    especGrupoPrioritario: up(getVal('especificar_grupo_prioritario')),
    ocupacion: up(getVal('ocupacion')),
    seguroSalud: up(getVal('sppat_seguro')),
    telefono: getVal('telefono').trim(),
    direccion: up(getVal('direccion')),
    provincia: up(getVal('prov_residencia')),
    canton: up(getVal('canton_residencia')),
    parroquia: up(getVal('parroquia_residencia')),
    barrio: up(getVal('sppat_barrio')),

    acomNombre,
    acomCedula,
    acomParentesco,
    esRepresentante,
    acomTelefono: getVal('sppat_acom_telefono').trim(),
    acomDireccion: up(getVal('sppat_acom_direccion')),

    // Atención y Accidente
    fechaAtencion,
    callePrincipal: up(getVal('sppat_calle_principal')),
    calleSecundaria: up(getVal('sppat_calle_secundaria')),
    referenciaDireccion: up(getVal('sppat_referencia_dir')),
    horaAtencion: getVal('sppat_hora_atencion'),
    fechaAccidente,
    horaAccidente,
    motivoAtencion: up(getVal('sppat_motivo_atencion') || 'TRAUMA POR ACCIDENTE DE TRÁNSITO'),
    condicionLlegada: up(getVal('sppat_condicion_llegada')),
    lugarAccidente: up(getVal('sppat_lugar_evento')),
    direccionAccidente: up(getVal('sppat_dir_evento')),
    provinciaAccidente: up(getVal('sppat_prov_evento')),
    cantonAccidente: up(getVal('sppat_canton_evento')),
    parroquiaAccidente: up(getVal('sppat_parroquia_evento')),
    barrioAccidente: up(getVal('sppat_barrio_evento')),
    condicionAccidentado: up(getVal('sppat_condicion_accidentado') || 'CONDUCTOR'),
    relatoAccidente,
    relatoReclamacion,
    custodiaPolicial: getChk('sppat_custodia_policial') ? 'SI' : 'NO',
    alientoAlcoholico: getChk('sppat_aliento_alcohol') ? 'SUGESTIVO' : '',
    modoLlegada: up(getVal('sppat_modo_llegada') || 'OTRO'),
    fuenteInfoManual: up(getVal('sppat_fuente_info')),
    entregaPersona: up(getVal('sppat_entrega_persona')),
    entregaTelefono: getVal('sppat_entrega_telefono').trim(),

    // Vehículo y póliza (Reclamación SPPAT - en blanco por defecto salvo ingreso explícito)
    vehiculoPlaca,
    vehiculoAsegurado,
    vehiculoAseguradora,
    certificadoSoat,
    polizaDesde,
    polizaHasta,
    llenarVehiculoSppat,
    atencionTipo: atencionTipoRaw,
    fechaEgreso: getVal('sppat_fecha_egreso'),
    diasEstada: up(getVal('sppat_dias_estada')),

    // Puntos 3–5 de Reclamación (en blanco por defecto salvo activar sppat_recl_incluir_p3_5)
    incluirReclPuntos3a5,
    reclFechaIngreso: getVal('sppat_recl_fecha_ingreso'),
    reclHoraIngreso: getVal('sppat_recl_hora_ingreso'),
    reclAtencionTipo: up(getVal('sppat_recl_atencion_tipo')),
    reclFechaEgreso: getVal('sppat_recl_fecha_egreso'),
    reclDiasEstada: up(getVal('sppat_recl_dias_estada')),
    reclDiagIngreso: reclDiagIngresoEl ? up(limpiarTextoAS400(reclDiagIngresoEl.value || '')) : undefined,
    reclDiagEgreso: reclDiagEgresoEl ? up(limpiarTextoAS400(reclDiagEgresoEl.value || '')) : undefined,
    reclRefDeServicio: up(getVal('sppat_recl_ref_de_servicio')),
    reclRefDeCiudad: up(getVal('sppat_recl_ref_de_ciudad')),
    reclRefDeFecha: getVal('sppat_recl_ref_de_fecha'),
    reclRefAServicio: up(getVal('sppat_recl_ref_a_servicio')),
    reclRefACiudad: up(getVal('sppat_recl_ref_a_ciudad')),
    reclRefAFecha: getVal('sppat_recl_ref_a_fecha'),
    reclMuerteCausaBasica: up(getVal('sppat_recl_muerte_causa_basica')),
    reclMuerteCausaDirecta: up(getVal('sppat_recl_muerte_causa_directa')),
    reclMuerteFecha: getVal('sppat_recl_muerte_fecha'),
    reclMuerteHora: getVal('sppat_recl_muerte_hora'),
    reclMuerteCodMed: up(getVal('sppat_recl_muerte_cod_med')),
    reclMuerteMedNombre: up(getVal('sppat_recl_muerte_med_nombre')),
    reclDeclAutorizado: up(getVal('sppat_recl_decl_autorizado')),
    reclDeclFecha: getVal('sppat_recl_decl_fecha'),

    // Constantes Vitales
    presionArterial: up(getVal('sppat_pa')),
    pulso: getVal('sppat_pulso'),
    frecuenciaResp: getVal('sppat_fr'),
    pulsioximetria: getVal('sppat_spo2'),
    glasgow: getVal('sppat_glasgow'),
    pupilas: up(getVal('sppat_pupilas')),
    llenadoCapilar: up(getVal('sppat_llenado_capilar')),
    peso: getVal('sppat_peso'),
    talla: getVal('sppat_talla'),
    glicemia: getVal('sppat_glicemia'),

    // Clínica 008
    appSeleccionados,
    antecedentesDetalle,
    efSeleccionados,
    examenFisicoDetalle,
    examenTraumaDetalle,
    tratamiento,
    tratamientoItems,

    // Diagnósticos 008: 3 Presuntivos (L) y 3 Definitivos (M)
    diagnosticoPrincipal: up(getVal('sppat_diag_principal_txt')),
    ciePrincipal: up(getVal('sppat_diag_principal_cie')),
    diagTipo1: up(getVal('sppat_diag_tipo_1') || 'PRE'),
    diagnosticoSecundario: up(getVal('sppat_diag_sec_txt')),
    cieSecundario: up(getVal('sppat_diag_sec_cie')),
    diagTipo2: up(getVal('sppat_diag_tipo_2') || 'PRE'),
    diagnosticoTercero: up(getVal('sppat_diag_3_txt')),
    cieTercero: up(getVal('sppat_diag_3_cie')),
    diagTipo3: up(getVal('sppat_diag_tipo_3') || 'PRE'),
    dxPresuntivos: [
      { desc: up(getVal('sppat_diag_principal_txt')), cie: up(getVal('sppat_diag_principal_cie')) },
      { desc: up(getVal('sppat_diag_sec_txt')), cie: up(getVal('sppat_diag_sec_cie')) },
      { desc: up(getVal('sppat_diag_3_txt')), cie: up(getVal('sppat_diag_3_cie')) }
    ].filter(x => x.desc || x.cie),
    dxDefinitivos: [
      { desc: up(getVal('sppat_diag_def1_txt')), cie: up(getVal('sppat_diag_def1_cie')) },
      { desc: up(getVal('sppat_diag_def2_txt')), cie: up(getVal('sppat_diag_def2_cie')) },
      { desc: up(getVal('sppat_diag_def3_txt')), cie: up(getVal('sppat_diag_def3_cie')) }
    ].filter(x => x.desc || x.cie),

    // Egreso 008-O
    egresoVital: up(getVal('sppat_egreso_vital')),
    egresoEstado: up(getVal('sppat_egreso_estado')),
    egresoDestino,
    egresoEstablecimiento: up(getVal('sppat_egreso_establecimiento')),
    egresoObs: up(getVal('sppat_egreso_obs')),
    diasReposo: up(getVal('sppat_dias_reposo')),

    // Epicrisis (Form. 006 opcional según switch — valoración clínica y médico totalmente independientes del 008)
    incluirEpicrisis: typeof document !== 'undefined' && document.getElementById('sppat_incluir_epicrisis')
      ? getChk('sppat_incluir_epicrisis')
      : false,
    epiCuadro: up(limpiarTextoAS400(getVal('sppat_epi_cuadro_custom'))),
    epiEvolucion: up(limpiarTextoAS400(getVal('sppat_epi_evolucion'))),
    epiHallazgos: up(limpiarTextoAS400(getVal('sppat_epi_hallazgos'))),
    epiTratamiento: up(limpiarTextoAS400(getVal('sppat_epi_tratamiento_custom'))),
    epiIndicaciones: up(limpiarTextoAS400(getVal('sppat_epi_indicaciones'))),
    epiDiagPrincipal: up(getVal('sppat_epi_diag_principal_txt')),
    epiCiePrincipal: up(getVal('sppat_epi_diag_principal_cie')),
    epiDiagSec1: up(getVal('sppat_epi_diag_sec1_txt')),
    epiCieSec1: up(getVal('sppat_epi_diag_sec1_cie')),
    epiDiagSec2: up(getVal('sppat_epi_diag_sec2_txt')),
    epiCieSec2: up(getVal('sppat_epi_diag_sec2_cie')),
    epiCausaExtDesc: up(getVal('sppat_epi_causa_ext_txt')),
    epiCausaExtCie: up(getVal('sppat_epi_causa_ext_cie')),
    epiCondVital: up(getVal('sppat_epi_cond_vital')),
    epiDiasEstada: up(getVal('sppat_epi_dias_estada')),
    epiDiasReposo: up(getVal('sppat_epi_dias_reposo')),
    epiFecha: getVal('sppat_epi_fecha'),
    epiHora: getVal('sppat_epi_hora'),
    epiMed1PrimerNombre: up(getVal('sppat_epi_med1_primer_nombre')),
    epiMed1SegundoNombre: up(getVal('sppat_epi_med1_segundo_nombre')),
    epiMed1PrimerApellido: up(getVal('sppat_epi_med1_primer_ape')),
    epiMed1SegundoApellido: up(getVal('sppat_epi_med1_segundo_ape')),
    epiMed1Nombre: up(getVal('sppat_epi_med1_nombre')),
    epiMed1Doc: getVal('sppat_epi_med1_doc').trim(),
    epiMed1Esp: up(getVal('sppat_epi_med1_esp')),
    epiMed1Periodo: up(getVal('sppat_epi_med1_periodo')),
    epiMed2Nombre: up(getVal('sppat_epi_med2_nombre')),
    epiMed2Esp: up(getVal('sppat_epi_med2_esp')),
    epiMed2Doc: getVal('sppat_epi_med2_doc').trim(),
    epiMed2Periodo: up(getVal('sppat_epi_med2_periodo')),

    // 012A Imagenología
    incluir012a,
    prioridad012a: up(getVal('sppat_prioridad_012a') || 'URGENTE'),
    estudioImagenSolicitado,
    motivoImagen: up(getVal('sppat_rx_motivo')),
    resumenClinico012a,
    fum012a: up(getVal('sppat_fum_012a')),

    // Médico
    medicoNombre,
    medicoCedula,
    medicoEspecialidad,
    primerNombreMed,
    segundoNombreMed,
    primerApellidoMed,
    segundoApellidoMed,

    // Acta entrega-recepción (bloque superior opcional/en blanco por defecto)
    observacionesEntregaServicio: up(getVal('sppat_observaciones_entrega')),
    actaIncluirCabecera,
    actaTipoPrestador,
    actaContacto,
    actaTelefono,
    actaEmail,
    actaRespNombre: up(getVal('sppat_acta_resp_nombre')),
    actaRespCedula: getVal('sppat_acta_resp_cedula').trim()
  };
}

// =========================================================================
// FUNCIONES DE ESTAMPADO CALIBRADO POR DOCUMENTO
// =========================================================================

function estamparAutorizacion(page, d, fontReg, fontBold) {
  const B = BOXES_SPPAT.autorizacion;
  const fAt = d.fechaAtencion ? new Date(d.fechaAtencion + 'T12:00:00') : new Date();
  const dia = String(fAt.getDate()).padStart(2, '0');
  const mes = MESES_ES[fAt.getMonth()] || 'ENERO';
  const anio = String(fAt.getFullYear());
  const fechaDma = `${dia}/${String(fAt.getMonth() + 1).padStart(2, '0')}/${anio}`;

  const nomDecl = d.esRepresentante ? (d.acomNombre || '') : d.nombreCompleto;
  const cedDecl = d.esRepresentante ? (d.acomCedula || '') : d.cedula;
  const aseguradora = d.vehiculoAseguradora || 'SPPAT';

  drawBoxText(page, fontReg, dia, B.dia, { fontSize: 9.0 });
  drawBoxText(page, fontReg, mes, B.mes, { fontSize: 9.0 });
  drawBoxText(page, fontReg, anio, B.anio, { fontSize: 9.0 });
  drawBoxText(page, fontReg, d.establecimiento, B.estabHeader, { align: 'left', fontSize: 9.0 });
  drawBoxText(page, fontReg, nomDecl, B.yo, { fontSize: 8.8 });
  drawBoxText(page, fontReg, cedDecl, B.numero, { fontSize: 8.8 });
  drawCheckX(page, fontBold, B.chkPaciente, !d.esRepresentante);
  drawCheckX(page, fontBold, B.chkRep, d.esRepresentante);
  drawBoxText(page, fontReg, d.establecimiento, B.estabBody1, { fontSize: 8.5 });
  drawBoxText(page, fontReg, aseguradora, B.aseguradora, { fontSize: 8.5 });
  drawBoxText(page, fontReg, fechaDma, B.fechaAtencion, { fontSize: 8.5 });
  drawBoxText(page, fontReg, d.establecimiento, B.estabBody2, { fontSize: 8.5 });
  drawBoxText(page, fontReg, d.establecimiento, B.estabBody3, { fontSize: 8.5 });
  drawBoxText(page, fontReg, d.nombreCompleto, B.nombrePaciente, { fontSize: 8.8 });
  drawBoxText(page, fontReg, cedDecl, B.ciFinal, { fontSize: 8.8 });
}

function estamparForm024(page, d, fontBold) {
  const B = BOXES_SPPAT.form024;
  const horaFmt = (d.horaAtencion || '').slice(0, 5);
  const nombresPx = [d.primerNombre, d.segundoNombre].filter(Boolean).join(' ').trim();

  // Encabezado de identificación institucional y paciente (Secciones 1, 2 y 3 quedan en blanco para firma manual)
  drawBoxText(page, fontBold, d.institucionCorta || 'IESS', B.institucion, { fontSize: 8.5 });
  drawBoxText(page, fontBold, d.establecimiento, B.estab, { fontSize: 7.5 });
  drawBoxText(page, fontBold, d.unicodigo, B.unicodigo, { fontSize: 7.5 });
  drawBoxText(page, fontBold, d.parroquiaEstablecimiento || d.parroquia, B.parroquia, { fontSize: 6.5 });
  drawBoxText(page, fontBold, d.cantonEstablecimiento || d.canton, B.canton, { fontSize: 6.5 });
  drawBoxText(page, fontBold, d.provinciaEstablecimiento || d.provincia, B.provincia, { fontSize: 6.5 });
  drawBoxText(page, fontBold, d.historiaClinica || d.cedula, B.hcu, { fontSize: 8.5 });

  drawBoxText(page, fontBold, d.primerApellido, B.ape1, { fontSize: 7.5 });
  drawBoxText(page, fontBold, d.segundoApellido, B.ape2, { fontSize: 7.5 });
  drawBoxText(page, fontBold, nombresPx, B.nombres, { fontSize: 7.5 });
  drawBoxText(page, fontBold, 'EMERGENCIA', B.servicio, { fontSize: 6.5 });
  drawBoxText(page, fontBold, d.cama, B.cama, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.fechaAtencion, B.fecha, { fontSize: 7.2 });
  drawBoxText(page, fontBold, horaFmt, B.hora, { fontSize: 7.2 });
}

function estamparActa(page, d, fontReg, fontBold) {
  const B = BOXES_SPPAT.acta;
  const fAt = d.fechaAtencion ? new Date(d.fechaAtencion + 'T12:00:00') : new Date();
  const dia = String(fAt.getDate()).padStart(2, '0');
  const mes = MESES_ES[fAt.getMonth()] || 'ENERO';
  const anio = String(fAt.getFullYear());
  const cieList = [d.ciePrincipal, d.cieSecundario, d.cieTercero].filter(Boolean).join(' / ');
  const ciudad = d.cantonEstablecimiento || d.canton || 'PORTOVIEJO';
  const nomDecl = d.esRepresentante ? (d.acomNombre || d.nombreCompleto) : d.nombreCompleto;
  const calidad = d.esRepresentante ? (d.acomParentesco || 'REPRESENTANTE') : 'PACIENTE';
  const aLasHora = dia;

  const mostrarCabeceraPrestador = Boolean(
    d.actaIncluirCabecera ||
    d.actaTelefono ||
    d.actaEmail ||
    d.actaTipoPrestador ||
    d.actaContacto
  );

  if (mostrarCabeceraPrestador) {
    drawBoxText(page, fontBold, d.actaTipoPrestador || `RPIS - ${d.institucionCorta || 'IESS'}`, B.tipoPrestador, { align: 'left', fontSize: 6.2 });
    drawBoxText(page, fontReg, d.establecimiento, B.prestador, { align: 'left', fontSize: 6.2, padLeft: 3 });
    drawBoxText(page, fontReg, d.actaContacto || d.medicoNombre, B.contacto, { align: 'left', fontSize: 6.0, padLeft: 3 });
    drawBoxText(page, fontReg, d.actaTelefono, B.telefono, { align: 'left', fontSize: 6.0, padLeft: 3 });
    drawBoxText(page, fontReg, d.actaEmail, B.email, { align: 'left', fontSize: 5.5, padLeft: 3 });
    drawBoxText(page, fontReg, `${mes} ${anio}`, B.mesAnio, { align: 'left', fontSize: 6.0, padLeft: 3 });
    drawBoxText(page, fontBold, cieList, B.cie10, { align: 'left', fontSize: 5.8, padLeft: 3 });
    drawBoxText(page, fontReg, d.historiaClinica || d.cedula, B.hcu, { align: 'left', fontSize: 6.0, padLeft: 3 });
    drawBoxText(page, fontReg, 'EMERGENCIA', B.servicio, { align: 'left', fontSize: 6.0, padLeft: 3 });
  }

  drawBoxText(page, fontBold, d.cedula, B.cedula, { fontSize: 8.2 });
  drawBoxText(page, fontBold, d.nombreCompleto, B.beneficiario, { fontSize: 8.2 });
  if (d.observacionesEntregaServicio && d.observacionesEntregaServicio !== 'NINGUNA') {
    drawBoxText(page, fontReg, d.observacionesEntregaServicio, B.observaciones, { align: 'left', fontSize: 7.2 });
  }

  if (d.actaRespNombre) {
    drawBoxText(page, fontReg, d.actaRespNombre, B.respMedioNom, { align: 'left', fontSize: 5.8 });
    drawBoxText(page, fontReg, d.actaRespCedula, B.respMedioCed, { align: 'left', fontSize: 5.8 });
    drawBoxText(page, fontReg, `${d.actaRespNombre}${d.actaRespCedula ? ' - C.I. ' + d.actaRespCedula : ''}`, B.respFinalNom, { fontSize: 5.8 });
  }

  drawBoxText(page, fontReg, ciudad, B.ciudad, { fontSize: 6.2 });
  drawBoxText(page, fontReg, aLasHora, B.aLas, { fontSize: 6.0 });
  drawBoxText(page, fontReg, mes, B.mes, { fontSize: 6.2 });
  drawBoxText(page, fontReg, anio, B.anio, { fontSize: 6.2 });

  drawBoxText(page, fontReg, nomDecl, B.yo, { fontSize: 5.5, minSize: 3.5, padLeft: 1, padRight: 1 });
  drawBoxText(page, fontReg, calidad, B.calidad, { fontSize: 6.0 });
  drawBoxText(page, fontReg, d.nombreCompleto, B.pacienteObs, { fontSize: 5.5, minSize: 3.8, padLeft: 1, padRight: 1 });
}

function estamparReclamacion(page, d, fontBold) {
  const B = BOXES_SPPAT.reclamacion;
  const fYmd = (d.fechaAtencion || '').replace(/-/g, '');
  const fAccYmd = (d.fechaAccidente || '').replace(/-/g, '');
  const fNac = (d.fechaNacimiento || '').replace(/-/g, '');
  const fPolD = (d.polizaDesde || '').replace(/-/g, '');
  const fPolH = (d.polizaHasta || '').replace(/-/g, '');
  const hAtRaw = (d.horaAtencion || '').replace(/:/g, '');
  const hAt = hAtRaw.length >= 3 ? hAtRaw.padStart(4, '0').slice(0, 4) : '';
  const hAccRaw = (d.horaAccidente || '').replace(/:/g, '');
  const hAcc = hAccRaw.length >= 3 ? hAccRaw.padStart(4, '0').slice(0, 4) : '';
  const dirEstab = [d.cantonEstablecimiento, d.provinciaEstablecimiento, d.parroquiaEstablecimiento].filter(Boolean).join(' - ')
    || [d.canton, d.provincia].filter(Boolean).join(' - ');

  drawBoxText(page, fontBold, d.establecimiento, B.estab, { fontSize: 7.5 });
  drawBoxText(page, fontBold, d.unicodigo, B.codServicio, { fontSize: 7.5 });
  drawBoxText(page, fontBold, dirEstab, B.dirEstab, { fontSize: 6.8 });
  drawBoxText(page, fontBold, d.actaEmail, B.correoEstab, { fontSize: 6.2 });
  drawBoxText(page, fontBold, d.actaTelefono, B.telEstab, { fontSize: 6.5 });

  drawBoxText(page, fontBold, d.primerApellido, B.ape1, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.segundoApellido, B.ape2, { fontSize: 7.2 });
  drawBoxText(page, fontBold, [d.primerNombre, d.segundoNombre].filter(Boolean).join(' ').trim(), B.nombres, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.cedula, B.cedula, { fontSize: 7.2 });
  const sexoReclUp = up(d.sexo);
  drawBoxText(page, fontBold, sexoReclUp.startsWith('M') ? 'M' : (sexoReclUp ? 'F' : ''), B.sexo, { fontSize: 7.5 });

  const dirPxRecl = [
    [d.callePrincipal, d.calleSecundaria].filter(Boolean).join(' Y '),
    d.referenciaDireccion
  ].filter(Boolean).join('. ') || d.direccion;
  drawBoxText(page, fontBold, dirPxRecl, B.dirPx, { multiline: true, align: 'left', fontSize: 6.5, minSize: 4.5 });
  drawBoxText(page, fontBold, d.canton, B.ciudadPx, { fontSize: 6.8 });
  drawBoxText(page, fontBold, d.telefono, B.telPx, { fontSize: 7.0 });

  drawBoxText(page, fontBold, fNac[6] || '', B.nacD1, { fontSize: 7.2 });
  drawBoxText(page, fontBold, fNac[7] || '', B.nacD2, { fontSize: 7.2 });
  drawBoxText(page, fontBold, fNac[4] || '', B.nacM1, { fontSize: 7.2 });
  drawBoxText(page, fontBold, fNac[5] || '', B.nacM2, { fontSize: 7.2 });
  drawBoxText(page, fontBold, fNac.slice(0, 4), B.nacAnio, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.edad, B.edad, { fontSize: 7.2 });

  drawCheckX(page, fontBold, B.chkOcupante, d.condicionAccidentado === 'CONDUCTOR' || d.condicionAccidentado === 'OCUPANTE');
  drawCheckX(page, fontBold, B.chkPeaton, d.condicionAccidentado === 'PEATON');

  // 2.2 Ubicación, Fecha y Hora DEL ACCIDENTE
  drawBoxText(page, fontBold, d.direccionAccidente, B.callesAcc, { multiline: true, align: 'left', fontSize: 6.5, minSize: 4.5 });
  [B.accA1, B.accA2, B.accA3, B.accA4, B.accM1, B.accM2, B.accD1, B.accD2].forEach((bx, idx) => {
    drawBoxText(page, fontBold, fAccYmd[idx] || '', bx, { fontSize: 7.2 });
  });
  [B.accH1, B.accH2, B.accH3, B.accH4].forEach((bx, idx) => {
    drawBoxText(page, fontBold, hAcc[idx] || '', bx, { fontSize: 7.2 });
  });

  drawBoxText(page, fontBold, d.provinciaAccidente || '', B.provAcc, { fontSize: 6.8 });
  drawBoxText(page, fontBold, d.cantonAccidente || '', B.cantAcc, { fontSize: 6.8 });
  drawBoxText(page, fontBold, d.parroquiaAccidente || '', B.parrAcc, { fontSize: 6.8 });
  drawBoxText(page, fontBold, d.barrioAccidente || '', B.barrioAcc, { fontSize: 6.8 });

  // Relato segmentado alineado estrictamente sobre ambas rayas impresas (x=219..559)
  drawSegmentedParagraph(page, fontBold, d.relatoReclamacion || d.relatoAccidente, B.relatoLinea1, B.relatoLinea2);

  // 2.3 Información del Vehículo (queda en blanco por defecto salvo ingreso explícito)
  const llenarVeh = d.llenarVehiculoSppat !== undefined
    ? Boolean(d.llenarVehiculoSppat)
    : Boolean(d.vehiculoAsegurado || d.vehiculoPlaca || d.vehiculoAseguradora || d.certificadoSoat || d.polizaDesde || d.polizaHasta);

  if (llenarVeh) {
    drawCheckX(page, fontBold, B.chkVehAsegurado, Boolean(d.vehiculoAsegurado));
    drawCheckX(page, fontBold, B.chkVehNoAsegurado, !d.vehiculoAsegurado);
    if (d.vehiculoAsegurado && d.unicodigo) {
      drawBoxText(page, fontBold, `${d.unicodigo}-SPPAT`, B.codCobertura, { fontSize: 6.5 });
    }
    drawBoxText(page, fontBold, d.vehiculoPlaca, B.placa, { fontSize: 7.0 });
    drawBoxText(page, fontBold, d.certificadoSoat, B.certificadoSoat, { fontSize: 6.5 });
    drawBoxText(page, fontBold, d.vehiculoAseguradora, B.aseguradora, { fontSize: 7.2 });

    if (d.vehiculoAsegurado && (fPolD || fPolH)) {
      [B.vigDesdeA1, B.vigDesdeA2, B.vigDesdeA3, B.vigDesdeA4, B.vigDesdeM1, B.vigDesdeM2, B.vigDesdeD1, B.vigDesdeD2].forEach((bx, idx) => {
        drawBoxText(page, fontBold, fPolD[idx] || '', bx, { fontSize: 7.0 });
      });
      [B.vigHastaA1, B.vigHastaA2, B.vigHastaA3, B.vigHastaA4, B.vigHastaM1, B.vigHastaM2, B.vigHastaD1, B.vigHastaD2].forEach((bx, idx) => {
        drawBoxText(page, fontBold, fPolH[idx] || '', bx, { fontSize: 7.0 });
      });
    }
  }

  // Puntos 3 al 5: EN BLANCO por defecto salvo activar el interruptor (incluirReclPuntos3a5 === true)
  if (d.incluirReclPuntos3a5) {
    // 3.1 Información de la Atención Médica
    const fIngYmd = (d.reclFechaIngreso || d.fechaAtencion || '').replace(/-/g, '') || fYmd;
    const hIngRaw = (d.reclHoraIngreso || d.horaAtencion || '').replace(/:/g, '');
    const hIng = (hIngRaw.length >= 3 ? hIngRaw.padStart(4, '0').slice(0, 4) : '') || hAt;
    [B.ingA1, B.ingA2, B.ingA3, B.ingA4, B.ingM1, B.ingM2, B.ingD1, B.ingD2].forEach((bx, idx) => {
      drawBoxText(page, fontBold, fIngYmd[idx] || '', bx, { fontSize: 7.0 });
    });
    [B.ingH1, B.ingH2, B.ingH3, B.ingH4].forEach((bx, idx) => {
      drawBoxText(page, fontBold, hIng[idx] || '', bx, { fontSize: 7.0 });
    });
    drawBoxText(page, fontBold, d.historiaClinica || d.cedula, B.hcu, { fontSize: 7.2 });

    const destinoUp = up(d.egresoDestino);
    const tipoAtRecl = up(d.reclAtencionTipo || d.atencionTipo);
    const fechaEgresoBase = d.reclFechaEgreso !== undefined && d.reclFechaEgreso !== '' ? d.reclFechaEgreso : d.fechaEgreso;
    const tieneEgresoEfectivo = Boolean(fechaEgresoBase) ||
      ['ALTA DEFINITIVA', 'ALTA', 'CONSULTA EXTERNA', 'CONSULTA'].includes(destinoUp) ||
      tipoAtRecl === 'AMBULATORIO';
    const fEgr = (fechaEgresoBase || (tieneEgresoEfectivo ? (d.reclFechaIngreso || d.fechaAtencion) : '') || '').replace(/-/g, '');
    if (fEgr) {
      [B.egrA1, B.egrA2, B.egrA3, B.egrA4, B.egrM1, B.egrM2, B.egrD1, B.egrD2].forEach((bx, idx) => {
        drawBoxText(page, fontBold, fEgr[idx] || '', bx, { fontSize: 7.0 });
      });
    }
    drawCheckX(page, fontBold, B.chkAmbulatorio, tipoAtRecl === 'AMBULATORIO');
    drawCheckX(page, fontBold, B.chkObservacion, tipoAtRecl === 'OBSERVACION');
    drawCheckX(page, fontBold, B.chkHospitalizacion, tipoAtRecl === 'HOSPITALIZACION');
    const estadaRecl = d.reclDiasEstada || d.diasEstada;
    if (tipoAtRecl !== 'AMBULATORIO' && estadaRecl) {
      drawBoxText(page, fontBold, estadaRecl, B.diasEstada, { fontSize: 7.0 });
    }

    const dxRes = resolverDx008PorTipo(d);
    const firstIng = dxRes.presuntivos[0] || dxRes.definitivos[0];
    const firstEg = dxRes.definitivos[0] || dxRes.presuntivos[1] || dxRes.presuntivos[0];
    const diag008IngStr = firstIng ? `${firstIng.cie ? firstIng.cie + ' - ' : ''}${firstIng.desc || ''}` : '';
    const diag008EgStr = firstEg ? `${firstEg.cie ? firstEg.cie + ' - ' : ''}${firstEg.desc || ''}` : '';

    const diagIngStr = d.reclDiagIngreso || diag008IngStr;
    const diagEgStr = d.reclDiagEgreso || diag008EgStr;

    drawSegmentedParagraph(page, fontBold, diagIngStr, B.diagIngresoL1, B.diagIngresoL2);
    drawSegmentedParagraph(page, fontBold, diagEgStr, B.diagEgresoL1, B.diagEgresoL2);

    // 3.2 Referencia
    drawBoxText(page, fontBold, d.reclRefDeServicio, B.refDeServicio, { fontSize: 6.5 });
    drawBoxText(page, fontBold, d.reclRefDeCiudad, B.refDeCiudad, { fontSize: 6.5 });
    if (d.reclRefDeFecha) {
      const [a, m, dia] = String(d.reclRefDeFecha).split('-');
      drawBoxText(page, fontBold, a || '', B.refDeAnio, { fontSize: 6.8 });
      drawBoxText(page, fontBold, m || '', B.refDeMes, { fontSize: 6.8 });
      drawBoxText(page, fontBold, dia || '', B.refDeDia, { fontSize: 6.8 });
    }
    drawBoxText(page, fontBold, d.reclRefAServicio, B.refAServicio, { fontSize: 6.5 });
    drawBoxText(page, fontBold, d.reclRefACiudad, B.refACiudad, { fontSize: 6.5 });
    if (d.reclRefAFecha) {
      const [a, m, dia] = String(d.reclRefAFecha).split('-');
      drawBoxText(page, fontBold, a || '', B.refAAnio, { fontSize: 6.8 });
      drawBoxText(page, fontBold, m || '', B.refAMes, { fontSize: 6.8 });
      drawBoxText(page, fontBold, dia || '', B.refADia, { fontSize: 6.8 });
    }

    // 4. En caso de fallecimiento
    drawBoxText(page, fontBold, d.reclMuerteCausaBasica, B.causaBasica, { fontSize: 6.2 });
    drawBoxText(page, fontBold, d.reclMuerteCausaDirecta, B.causaDirecta, { fontSize: 6.2 });
    const fMuerte = (d.reclMuerteFecha || '').replace(/-/g, '');
    if (fMuerte) {
      [B.muerteA1, B.muerteA2, B.muerteA3, B.muerteA4, B.muerteM1, B.muerteM2, B.muerteD1, B.muerteD2].forEach((bx, idx) => {
        drawBoxText(page, fontBold, fMuerte[idx] || '', bx, { fontSize: 6.5 });
      });
    }
    const hMuerte = (d.reclMuerteHora || '').replace(/:/g, '');
    if (hMuerte) {
      [B.muerteH1, B.muerteH2, B.muerteH3, B.muerteH4].forEach((bx, idx) => {
        drawBoxText(page, fontBold, hMuerte[idx] || '', bx, { fontSize: 6.5 });
      });
    }
    drawBoxText(page, fontBold, d.reclMuerteCodMed, B.muerteCodMed, { fontSize: 6.5 });
    drawBoxText(page, fontBold, d.reclMuerteMedNombre, B.muerteMedNombre, { fontSize: 6.8, align: 'left' });

    // 5. Declaración del Servicio de Salud
    drawBoxText(page, fontBold, d.reclDeclAutorizado, B.declAutorizado, { fontSize: 7.0, align: 'left' });
    drawBoxText(page, fontBold, d.reclDeclFecha, B.declFecha, { fontSize: 7.0 });
  }
}

export function resolverDx008PorTipo(d = {}) {
  const tieneNuevos = Array.isArray(d.dxPresuntivos) || Array.isArray(d.dxDefinitivos);
  if (tieneNuevos) {
    return {
      presuntivos: (d.dxPresuntivos || []).filter(dg => dg && (dg.desc || dg.cie)).slice(0, 3),
      definitivos: (d.dxDefinitivos || []).filter(dg => dg && (dg.desc || dg.cie)).slice(0, 3)
    };
  }
  const diags = [
    { desc: d.diagnosticoPrincipal, cie: d.ciePrincipal, tipo: up(d.diagTipo1 || 'PRE') },
    { desc: d.diagnosticoSecundario, cie: d.cieSecundario, tipo: up(d.diagTipo2 || 'PRE') },
    { desc: d.diagnosticoTercero, cie: d.cieTercero, tipo: up(d.diagTipo3 || 'PRE') }
  ].filter(dg => dg.desc || dg.cie);
  return {
    presuntivos: diags.filter(dg => dg.tipo === 'PRE' || dg.tipo === 'AMBOS').slice(0, 3),
    definitivos: diags.filter(dg => dg.tipo === 'DEF' || dg.tipo === 'AMBOS').slice(0, 3)
  };
}

export function resolverCompChecksConImagen(d = {}) {
  const estImg = up(d.estudioImagenSolicitado || '');
  const compSet = new Set(Array.isArray(d.compChecks) ? d.compChecks.map(Number) : []);
  if (estImg) {
    const hasTorax = estImg.includes('TORAX');
    const hasAbdomenRx = estImg.includes('ABDOMEN') && /\bRX\b/.test(estImg);
    const hasTomo = estImg.includes('TOMO') || /\bTAC\b/.test(estImg) || estImg.includes('ANGIOTAC');
    const hasEcoPelv = (estImg.includes('ECO') || estImg.includes('ULTRASON')) && estImg.includes('PELV');
    const hasEcoAbd = (estImg.includes('ECO') || estImg.includes('ULTRASON') || estImg.includes('DOPPLER')) && !hasEcoPelv;
    const hasReso = estImg.includes('RESO') || estImg.includes('RMN');
    const hasOsea = estImg.includes('OSEA') || (/\bRX\b/.test(estImg) && (!hasTorax && !hasAbdomenRx || /(PIE|TOBILLO|TIBIA|PERONE|FEMUR|RODILLA|PELVIS|ANTEBRAZO|MANO|CRANEO|HUMERO|CLAVICULA|COLUMNA|HOMBRO|CODO|MUNECA|CADERA)/.test(estImg)));
    if (hasTorax) compSet.add(8);
    if (hasAbdomenRx) compSet.add(9);
    if (hasOsea) compSet.add(10);
    if (hasEcoAbd) compSet.add(11);
    if (hasEcoPelv) compSet.add(12);
    if (hasTomo) compSet.add(13);
    if (hasReso) compSet.add(14);
  }
  const hayComp = compSet.size > 0 || Boolean(estImg) || Boolean(d.compDetalleExtra);
  return { estImg, compSet, hayComp };
}

function resolverDxListPara012a(d = {}) {
  const tieneNuevos = Array.isArray(d.dxPresuntivos) || Array.isArray(d.dxDefinitivos);
  if (!tieneNuevos) {
    return [
      { desc: d.diagnosticoPrincipal, cie: d.ciePrincipal, tipo: up(d.diagTipo1 || 'PRE') },
      { desc: d.diagnosticoSecundario, cie: d.cieSecundario, tipo: up(d.diagTipo2 || 'PRE') },
      { desc: d.diagnosticoTercero, cie: d.cieTercero, tipo: up(d.diagTipo3 || 'PRE') }
    ].filter(r => r.desc || r.cie);
  }
  const mapa = new Map();
  const clave = r => `${up(r.cie)}|${up(r.desc)}`;
  (d.dxPresuntivos || []).filter(r => r && (r.desc || r.cie)).forEach(r => {
    mapa.set(clave(r), { desc: up(r.desc), cie: up(r.cie), tipo: 'PRE' });
  });
  (d.dxDefinitivos || []).filter(r => r && (r.desc || r.cie)).forEach(r => {
    const k = clave(r);
    mapa.set(k, { desc: up(r.desc), cie: up(r.cie), tipo: mapa.has(k) ? 'AMBOS' : 'DEF' });
  });
  return Array.from(mapa.values());
}

function estamparForm008(page1, page2, d, fontBold) {
  const B1 = BOXES_SPPAT.f008_1;
  const B2 = BOXES_SPPAT.f008_2;
  const horaFmt = (d.horaAtencion || '').slice(0, 5);
  const seg = d.seguroSalud;
  const inst = d.institucionCorta;
  const esIessG = seg ? (seg === 'IESS-G' || seg === 'IESS') : inst === 'IESS';
  const esIessC = seg === 'IESS-C';
  const esIsspol = seg === 'ISSPOL';
  const esIssfa = seg === 'ISSFA';
  const esPriv = seg === 'PRIV';
  const esNing = seg === 'NINGUNO' || (!esIessG && !esIessC && !esIsspol && !esIssfa && !esPriv && inst === 'MSP');

  // --- PÁGINA 1 (A..F) ---
  drawBoxText(page1, fontBold, inst, B1.institucion, { fontSize: 7.5 });
  drawBoxText(page1, fontBold, d.unicodigo, B1.unicodigo, { fontSize: 7.0 });
  drawBoxText(page1, fontBold, d.establecimiento, B1.estab, { fontSize: 6.8 });
  drawBoxText(page1, fontBold, d.historiaClinica || d.cedula, B1.hcu, { fontSize: 7.0 });
  drawBoxText(page1, fontBold, d.numArchivo || d.cedula, B1.archivo, { fontSize: 7.0 });

  drawBoxText(page1, fontBold, d.fechaAtencion, B1.fechaAdm, { fontSize: 7.0 });
  const admisionistaNombre = up(
    d.admisionista
    || [d.primerApellidoMed, d.segundoApellidoMed, d.primerNombreMed, d.segundoNombreMed].filter(Boolean).join(' ')
    || d.medicoNombre
  );
  drawBoxText(page1, fontBold, admisionistaNombre, B1.admisionista, { fontSize: 6.8 });
  drawCheckX(page1, fontBold, B1.chkHcSi, true);
  drawCheckX(page1, fontBold, B1.chkHcNo, false);

  drawBoxText(page1, fontBold, d.primerApellido, B1.ape1, { fontSize: 7.0 });
  drawBoxText(page1, fontBold, d.segundoApellido, B1.ape2, { fontSize: 7.0 });
  drawBoxText(page1, fontBold, d.primerNombre, B1.nom1, { fontSize: 7.0 });
  drawBoxText(page1, fontBold, d.segundoNombre, B1.nom2, { fontSize: 7.0 });
  const tipoDoc = up(d.tipoDoc || 'CC/CI');
  drawCheckX(page1, fontBold, B1.chkIdCi, tipoDoc === 'CC/CI' || tipoDoc === 'CI' || tipoDoc === 'CEDULA');
  drawCheckX(page1, fontBold, B1.chkIdPas, tipoDoc === 'PAS' || tipoDoc === 'PASAPORTE');
  drawCheckX(page1, fontBold, B1.chkIdCarne, tipoDoc === 'CARNE');
  drawCheckX(page1, fontBold, B1.chkIdSd, tipoDoc === 'SD' || tipoDoc === 'S/D');

  const ec = up(d.estadoCivil || '');
  drawCheckX(page1, fontBold, B1.ecSol, ec.includes('SOL'));
  drawCheckX(page1, fontBold, B1.ecCas, ec.includes('CAS'));
  drawCheckX(page1, fontBold, B1.ecDiv, ec.includes('DIV'));
  drawCheckX(page1, fontBold, B1.ecViu, ec.includes('VIU'));
  drawCheckX(page1, fontBold, B1.ecUn, ec.includes('UN') && !ec.includes('U-H'));
  drawCheckX(page1, fontBold, B1.ecUh, ec.includes('U-H'));

  drawBoxText(page1, fontBold, d.sexo, B1.sexo, { fontSize: 6.5 });
  const telFijoPdf = d.telefonoFijo !== undefined ? d.telefonoFijo : '';
  const telCelPdf = d.telefonoCelular !== undefined ? d.telefonoCelular : (d.telefono || '');
  drawBoxText(page1, fontBold, telFijoPdf, B1.telFijo, { fontSize: 6.8 });
  drawBoxText(page1, fontBold, telCelPdf, B1.telCel, { fontSize: 6.8 });
  drawBoxText(page1, fontBold, d.fechaNacimiento, B1.fechaNac, { fontSize: 6.8 });

  drawBoxText(page1, fontBold, d.lugarNacimiento || '', B1.lugarNac, { fontSize: 6.8 });
  drawBoxText(page1, fontBold, d.nacionalidad, B1.nacionalidad, { fontSize: 6.8 });
  const tieneEdad008 = Boolean(up(d.edad));
  drawBoxText(page1, fontBold, d.edad, B1.edad, { fontSize: 7.0 });
  drawCheckX(page1, fontBold, B1.chkEdadH, tieneEdad008 && d.condicionEdad === 'H');
  drawCheckX(page1, fontBold, B1.chkEdadD, tieneEdad008 && d.condicionEdad === 'D');
  drawCheckX(page1, fontBold, B1.chkEdadM, tieneEdad008 && d.condicionEdad === 'M');
  drawCheckX(page1, fontBold, B1.chkEdadA, tieneEdad008 && d.condicionEdad === 'A');
  const gp = up(d.grupoPrioritario || '');
  drawCheckX(page1, fontBold, B1.chkGrupoSi, gp === 'SI');
  drawCheckX(page1, fontBold, B1.chkGrupoNo, gp === 'NO');
  if (gp === 'SI' && d.especGrupoPrioritario) {
    drawBoxText(page1, fontBold, d.especGrupoPrioritario, B1.especGrupo, { fontSize: 6.2 });
  }

  drawBoxText(page1, fontBold, d.etnia, B1.etnia, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, d.nivelEducacion, B1.educacion, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, d.estadoNivelEducacion, B1.estadoEducacion, { fontSize: 6.2 });
  drawBoxText(page1, fontBold, d.tipoEmpresaTrabajo, B1.tipoEmpresaTrabajo, { fontSize: 6.2 });
  drawBoxText(page1, fontBold, d.ocupacion, B1.ocupacion, { fontSize: 6.5 });

  drawCheckX(page1, fontBold, B1.chkSegIessG, esIessG);
  drawCheckX(page1, fontBold, B1.chkSegIessC, esIessC);
  drawCheckX(page1, fontBold, B1.chkSegIsspol, esIsspol);
  drawCheckX(page1, fontBold, B1.chkSegIssfa, esIssfa);
  drawCheckX(page1, fontBold, B1.chkSegPriv, esPriv);
  drawCheckX(page1, fontBold, B1.chkSegNing, esNing);

  drawBoxText(page1, fontBold, d.provincia, B1.provRes, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, d.canton, B1.cantRes, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, d.parroquia, B1.parrRes, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, d.barrio, B1.barrioRes, { fontSize: 6.5 });
  const tieneDirSeparada = Boolean(d.callePrincipal || d.calleSecundaria || d.referenciaDireccion);
  if (tieneDirSeparada) {
    drawBoxText(page1, fontBold, d.callePrincipal || '', B1.callePrincipal, { multiline: true, align: 'left', fontSize: 6.5, minSize: 4.5 });
    drawBoxText(page1, fontBold, d.calleSecundaria || '', B1.calleSecundaria, { multiline: true, align: 'left', fontSize: 6.5, minSize: 4.5 });
    drawBoxText(page1, fontBold, d.referenciaDireccion || '', B1.referenciaDir, { multiline: true, align: 'left', fontSize: 6.5, minSize: 4.5 });
  } else if (d.direccion) {
    drawBoxText(page1, fontBold, d.direccion, B1.callePrincipal, { multiline: true, align: 'left', fontSize: 6.5, minSize: 4.5 });
  }

  drawBoxText(page1, fontBold, d.acomNombre, B1.repNombre, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, d.acomNombre ? (d.acomParentesco || 'FAMILIAR') : '', B1.repParentesco, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, d.acomNombre ? (d.acomDireccion || '') : '', B1.repDir, { fontSize: 6.2 });
  drawBoxText(page1, fontBold, d.acomNombre ? (d.acomTelefono || '') : '', B1.repTel, { fontSize: 6.5 });

  drawCheckX(page1, fontBold, B1.chkLlegAmb, d.modoLlegada === 'AMBULATORIO');
  drawCheckX(page1, fontBold, B1.chkLlegAmbu, d.modoLlegada === 'AMBULANCIA');
  drawCheckX(page1, fontBold, B1.chkLlegOtro, d.modoLlegada === 'OTRO');
  const fuente = d.fuenteInfoManual || (d.esRepresentante ? (d.acomParentesco || 'FAMILIAR') : (d.nombreCompleto ? 'PACIENTE' : ''));
  const entrega = d.entregaPersona || '';
  const telEntrega = d.entregaTelefono || '';
  drawBoxText(page1, fontBold, fuente, B1.fuenteInfo, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, entrega, B1.instEntrega, { fontSize: 6.5 });
  drawBoxText(page1, fontBold, telEntrega, B1.telEntrega, { fontSize: 6.5 });

  drawBoxText(page1, fontBold, d.fechaAtencion, B1.fechaInicioAt, { fontSize: 6.8 });
  drawBoxText(page1, fontBold, horaFmt, B1.horaInicioAt, { fontSize: 6.8 });
  drawCheckX(page1, fontBold, B1.chkLlegaEstable, d.condicionLlegada === 'ESTABLE');
  drawCheckX(page1, fontBold, B1.chkLlegaInestable, d.condicionLlegada === 'INESTABLE');
  drawCheckX(page1, fontBold, B1.chkLlegaFallecido, d.condicionLlegada === 'FALLECIDO');
  drawBoxText(page1, fontBold, d.motivoAtencion, B1.motivoAtencion, { multiline: true, align: 'left', fontSize: 6.6, minSize: 4.5 });

  if (d.aplicaPuntoD !== false) {
    const fechaAcc = d.fechaAccidente || '';
    const horaAccFmt = (d.horaAccidente || '').slice(0, 5);
    drawBoxText(page1, fontBold, fechaAcc, B1.fechaPuntoD, { fontSize: 6.8 });
    drawBoxText(page1, fontBold, horaAccFmt, B1.horaPuntoD, { fontSize: 6.8 });
    drawBoxText(page1, fontBold, d.lugarAccidente, B1.lugarPuntoD, { fontSize: 6.5 });
    drawBoxText(page1, fontBold, d.direccionAccidente, B1.dirPuntoD, { fontSize: 6.5 });

    const eventosD = Array.isArray(d.eventosPuntoD) && d.eventosPuntoD.length > 0
      ? d.eventosPuntoD
      : (d.esAccidenteTransito !== false ? ['ACCIDENTE_TRANSITO'] : []);
    eventosD.forEach(evtKey => {
      if (B1.puntoDEventos?.[evtKey]) {
        drawCheckX(page1, fontBold, B1.puntoDEventos[evtKey], true);
      }
    });

    const custUp = up(d.custodiaPolicial);
    const notifUp = typeof d.notifPolicia === 'boolean' ? (d.notifPolicia ? 'SI' : 'NO') : up(d.notifPolicia);
    const notifSi = notifUp === 'SI' || (notifUp === '' && (Boolean(d.esAccidenteTransito) || custUp === 'SI'));
    const notifNo = notifUp === 'NO';
    drawCheckX(page1, fontBold, B1.chkCustSi, custUp === 'SI');
    drawCheckX(page1, fontBold, B1.chkCustNo, custUp === 'NO');
    drawCheckX(page1, fontBold, B1.chkNotifSi, notifSi);
    drawCheckX(page1, fontBold, B1.chkNotifNo, !notifSi && notifNo);
    const obsD = d.obsPuntoD !== undefined ? d.obsPuntoD : d.relatoAccidente;
    drawBoxText(page1, fontBold, obsD, B1.obsPuntoD, {
      multiline: true, align: 'left', fontSize: 7.0, minSize: 4.5, topAlign: true
    });
    drawCheckX(page1, fontBold, B1.chkAliento, Boolean(d.alientoAlcoholico));
  }

  // E. Antecedentes 008-E
  const appSel = Array.isArray(d.appSeleccionados) ? d.appSeleccionados : [];
  const antUp008 = up(d.antecedentesDetalle);
  const tieneAntText = Boolean(antUp008 && !['NO APLICA', 'NINGUNO', 'NIEGA'].includes(antUp008));
  const tieneApp = appSel.length > 0 || tieneAntText;
  const antNoAplicaExp = ['NO APLICA', 'NINGUNO', 'NIEGA'].includes(antUp008) || d.appNoAplica === true;
  drawCheckX(page1, fontBold, B1.chkAppNoAplica, !tieneApp && antNoAplicaExp);
  appSel.forEach(num => {
    if (B1.appChecks[num]) drawCheckX(page1, fontBold, B1.appChecks[num], true);
  });
  if (tieneAntText) {
    drawBoxText(page1, fontBold, d.antecedentesDetalle, B1.appDesc, {
      multiline: true, align: 'left', fontSize: 7.0, minSize: 4.5, topAlign: true
    });
  }

  // F. Enfermedad o Problema Actual
  drawBoxText(page1, fontBold, d.enfermedadActual || d.relatoAccidente, B1.enfActual, {
    multiline: true, align: 'left', fontSize: 8.0, minSize: 5.0, topAlign: true, padY: 2.5
  });

  // --- PÁGINA 2 (G..P) ---
  drawBoxText(page2, fontBold, d.presionArterial, B2.pa, { fontSize: 6.5 });
  drawBoxText(page2, fontBold, d.pulso, B2.pulso, { fontSize: 6.5 });
  drawBoxText(page2, fontBold, d.frecuenciaResp, B2.fr, { fontSize: 6.5 });
  drawBoxText(page2, fontBold, d.pulsioximetria, B2.spo2, { fontSize: 6.5 });
  drawBoxText(page2, fontBold, d.perimetroCefalico, B2.perimetroCefalico, { fontSize: 6.5 });
  drawBoxText(page2, fontBold, d.peso, B2.peso, { fontSize: 6.5 });
  drawBoxText(page2, fontBold, d.talla, B2.talla, { fontSize: 6.5 });
  drawBoxText(page2, fontBold, d.glicemia, B2.glicemia, { fontSize: 6.5 });
  drawBoxText(page2, fontBold, d.llenadoCapilar, B2.llenadoCapilar, { fontSize: 6.2 });

  const tieneGlasgowComp = Boolean(d.glasgowO || d.glasgowV || d.glasgowM);
  if (tieneGlasgowComp) {
    drawBoxText(page2, fontBold, d.glasgowO, B2.glasgowO, { fontSize: 6.5 });
    drawBoxText(page2, fontBold, d.glasgowV, B2.glasgowV, { fontSize: 6.5 });
    drawBoxText(page2, fontBold, d.glasgowM, B2.glasgowM, { fontSize: 6.5 });
  } else {
    const gTot = parseInt(d.glasgow, 10);
    if (gTot === 15) {
      drawBoxText(page2, fontBold, '4', B2.glasgowO, { fontSize: 6.5 });
      drawBoxText(page2, fontBold, '5', B2.glasgowV, { fontSize: 6.5 });
      drawBoxText(page2, fontBold, '6', B2.glasgowM, { fontSize: 6.5 });
    } else if (gTot === 3) {
      drawBoxText(page2, fontBold, '1', B2.glasgowO, { fontSize: 6.5 });
      drawBoxText(page2, fontBold, '1', B2.glasgowV, { fontSize: 6.5 });
      drawBoxText(page2, fontBold, '1', B2.glasgowM, { fontSize: 6.5 });
    }
  }
  const pupDerVal = d.pupilaDer || compactarPupilas(d.pupilas);
  const pupIzqVal = d.pupilaIzq || compactarPupilas(d.pupilas);
  drawBoxText(page2, fontBold, pupDerVal, B2.pupilaDer, { fontSize: 5.8, minSize: 4.0, padLeft: 1, padRight: 1 });
  drawBoxText(page2, fontBold, pupIzqVal, B2.pupilaIzq, { fontSize: 5.8, minSize: 4.0, padLeft: 1, padRight: 1 });

  // H. Examen Físico 1..15 checkboxes
  const efSel = Array.isArray(d.efSeleccionados) ? d.efSeleccionados : [];
  efSel.forEach(num => {
    if (B2.efChecks[num]) drawCheckX(page2, fontBold, B2.efChecks[num], true);
  });

  // I. Examen Físico de Trauma / Crítico (H + I)
  const traumaTxt = [d.examenFisicoDetalle, d.examenTraumaDetalle].filter(Boolean).join('\n');
  drawBoxText(page2, fontBold, traumaTxt, B2.traumaCritico, {
    multiline: true, align: 'left', fontSize: 8.0, minSize: 5.0, topAlign: true, padY: 2.5
  });

  // J. Embarazo-Parto
  if (d.aplicaEmbarazo && d.emb) {
    const E = B2.emb;
    const emb = d.emb;
    drawBoxText(page2, fontBold, emb.gestas, E.gestas, { fontSize: 6.2 });
    drawBoxText(page2, fontBold, emb.partos, E.partos, { fontSize: 6.2 });
    drawBoxText(page2, fontBold, emb.abortos, E.abortos, { fontSize: 6.2 });
    drawBoxText(page2, fontBold, emb.cesareas, E.cesareas, { fontSize: 6.2 });
    drawBoxText(page2, fontBold, emb.fum, E.fum, { fontSize: 5.8 });
    drawBoxText(page2, fontBold, emb.semanas, E.semanas, { fontSize: 6.2 });
    drawCheckX(page2, fontBold, E.movFetal, Boolean(emb.movFetal));
    drawBoxText(page2, fontBold, emb.fcf, E.fcf, { fontSize: 6.2 });
    drawCheckX(page2, fontBold, E.rupturaMembranas, Boolean(emb.rupturaMembranas));
    drawBoxText(page2, fontBold, emb.tiempoRuptura, E.tiempoRuptura, { fontSize: 6.0 });
    drawBoxText(page2, fontBold, emb.afu, E.afu, { fontSize: 6.2 });
    drawBoxText(page2, fontBold, emb.presentacion, E.presentacion, { fontSize: 6.0 });
    drawBoxText(page2, fontBold, emb.dilatacion, E.dilatacion, { fontSize: 6.2 });
    drawBoxText(page2, fontBold, emb.borramiento, E.borramiento, { fontSize: 6.2 });
    drawBoxText(page2, fontBold, emb.plano, E.plano, { fontSize: 6.2 });
    drawBoxText(page2, fontBold, emb.pelvisViable, E.pelvisViable, { fontSize: 6.0 });
    drawCheckX(page2, fontBold, E.sangrado, Boolean(emb.sangrado));
    drawCheckX(page2, fontBold, E.contracciones, Boolean(emb.contracciones));
    drawBoxText(page2, fontBold, emb.scoreMama, E.scoreMama, { align: 'left', fontSize: 6.0 });
  } else {
    const esMascEmb = up(d.sexo).startsWith('M');
    drawCheckX(page2, fontBold, B2.chkEmbNoAplica, esMascEmb || d.embNoAplica === true);
  }

  // K. Exámenes Complementarios
  const { estImg, compSet, hayComp } = resolverCompChecksConImagen(d);
  if (!hayComp || d.compNoAplica) {
    drawCheckX(page2, fontBold, B2.chkCompNoAplica, d.compNoAplica === true);
  } else {
    compSet.forEach(num => {
      if (B2.compChecks?.[num]) drawCheckX(page2, fontBold, B2.compChecks[num], true);
    });
    const detalleTxt = [
      d.compDetalleExtra ? `LAB/OTROS: ${d.compDetalleExtra}` : '',
      estImg ? (d.compDetalleExtra ? `IMAGEN: ${estImg}` : `SOLICITUD: ${estImg}`) : ''
    ].filter(Boolean).join(' | ');
    if (detalleTxt) {
      drawSegmentedParagraph(page2, fontBold, detalleTxt, B2.compDetalle, B2.compDetalle2);
    }
  }

  // L & M Diagnósticos (hasta 3 Presuntivos y hasta 3 Definitivos, con retrocompatibilidad)
  const { presuntivos, definitivos } = resolverDx008PorTipo(d);

  const presSlots = [
    { b: B2.dxPres1, c: B2.dxPresCie1 },
    { b: B2.dxPres2, c: B2.dxPresCie2 },
    { b: B2.dxPres3, c: B2.dxPresCie3 }
  ];
  const defSlots = [
    { b: B2.dxDef1, c: B2.dxDefCie1 },
    { b: B2.dxDef2, c: B2.dxDefCie2 },
    { b: B2.dxDef3, c: B2.dxDefCie3 }
  ];

  presuntivos.forEach((dg, i) => {
    drawBoxText(page2, fontBold, dg.desc, presSlots[i].b, { multiline: true, align: 'left', fontSize: 6.0, minSize: 4.3 });
    drawBoxText(page2, fontBold, dg.cie, presSlots[i].c, { fontSize: 6.5 });
  });
  definitivos.forEach((dg, i) => {
    drawBoxText(page2, fontBold, dg.desc, defSlots[i].b, { multiline: true, align: 'left', fontSize: 6.0, minSize: 4.3 });
    drawBoxText(page2, fontBold, dg.cie, defSlots[i].c, { fontSize: 6.5 });
  });

  // N. Plan de Tratamiento (7 filas estructuradas o fallback por texto)
  const ttItems = (Array.isArray(d.tratamientoItems) && d.tratamientoItems.some(it => it?.med || it?.via || it?.dosis || it?.pos || it?.dias))
    ? d.tratamientoItems.slice(0, 7)
    : parseTratamientoLineas(d.tratamiento);
  ttItems.forEach((item, idx) => {
    const row = B2.ttRows[idx];
    if (!row) return;
    drawBoxText(page2, fontBold, item.med, [B2.ttCols.med[0], row.y, B2.ttCols.med[1], row.h], { align: 'left', fontSize: 6.0 });
    drawBoxText(page2, fontBold, item.via, [B2.ttCols.via[0], row.y, B2.ttCols.via[1], row.h], { fontSize: 6.0 });
    drawBoxText(page2, fontBold, item.dosis, [B2.ttCols.dosis[0], row.y, B2.ttCols.dosis[1], row.h], { fontSize: 6.0 });
    drawBoxText(page2, fontBold, item.pos, [B2.ttCols.pos[0], row.y, B2.ttCols.pos[1], row.h], { fontSize: 6.0 });
    drawBoxText(page2, fontBold, item.dias, [B2.ttCols.dias[0], row.y, B2.ttCols.dias[1], row.h], { fontSize: 6.0 });
  });

  // O. Condición al Egreso de Emergencia
  const egrVitalUp = up(d.egresoVital || '');
  const egrEstadoUp = up(d.egresoEstado || '');
  const esFallecidoEgr = egrVitalUp === 'FALLECIDO' || egrEstadoUp === 'FALLECIDO';
  const esVivoEgr = egrVitalUp === 'VIVO';
  drawCheckX(page2, fontBold, B2.chkEgrVivo, esVivoEgr);
  drawCheckX(page2, fontBold, B2.chkEgrFallecido, esFallecidoEgr);
  drawCheckX(page2, fontBold, B2.chkEgrEstable, !esFallecidoEgr && egrEstadoUp === 'ESTABLE');
  drawCheckX(page2, fontBold, B2.chkEgrInestable, !esFallecidoEgr && egrEstadoUp === 'INESTABLE');
  drawCheckX(page2, fontBold, B2.chkEgrAlta, d.egresoDestino === 'ALTA' || d.egresoDestino === 'ALTA DEFINITIVA');
  drawCheckX(page2, fontBold, B2.chkEgrConsulta, d.egresoDestino === 'CONSULTA' || d.egresoDestino === 'CONSULTA EXTERNA');
  drawCheckX(page2, fontBold, B2.chkEgrObservacion, d.egresoDestino === 'OBSERVACION');
  drawCheckX(page2, fontBold, B2.chkEgrHospitalizacion, d.egresoDestino === 'HOSPITALIZACION');
  drawCheckX(page2, fontBold, B2.chkEgrReferencia, d.egresoDestino === 'REFERENCIA');
  drawCheckX(page2, fontBold, B2.chkEgrRefInversa, d.egresoDestino === 'REFERENCIA_INV' || d.egresoDestino === 'REFERENCIA INVERSA');
  drawCheckX(page2, fontBold, B2.chkEgrDerivacion, d.egresoDestino === 'DERIVACION');
  drawBoxText(page2, fontBold, d.egresoEstablecimiento, B2.egrEstablecimiento, { fontSize: 5.8 });
  drawBoxText(page2, fontBold, d.egresoObs, B2.egrObs, { multiline: true, align: 'left', fontSize: 6.2, minSize: 4.5 });
  drawBoxText(page2, fontBold, d.diasReposo, B2.egrDiasReposo, { fontSize: 6.5 });

  // P. Profesional Responsable
  drawBoxText(page2, fontBold, d.fechaAtencion, B2.respFecha, { fontSize: 6.0 });
  drawBoxText(page2, fontBold, horaFmt, B2.respHora, { fontSize: 6.0 });
  drawBoxText(page2, fontBold, d.primerNombreMed, B2.respNombre1, { fontSize: 6.0 });
  drawBoxText(page2, fontBold, d.primerApellidoMed, B2.respApe1, { fontSize: 6.0 });
  drawBoxText(page2, fontBold, d.segundoApellidoMed, B2.respApe2, { fontSize: 6.0 });
  drawBoxText(page2, fontBold, d.medicoCedula, B2.respCedula, { fontSize: 7.0 });
}

function estamparForm012A(page, d, fontBold) {
  const B = BOXES_SPPAT.f012a;
  const horaFmt = (d.horaAtencion || '').slice(0, 5);
  const estImg = d.estudioImagenSolicitado;

  drawBoxText(page, fontBold, d.institucionCorta || 'IESS', B.institucion, { fontSize: 7.5 });
  drawBoxText(page, fontBold, d.unicodigo, B.unicodigo, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.establecimiento, B.estab, { fontSize: 7.0 });
  drawBoxText(page, fontBold, d.historiaClinica || d.cedula, B.hcu, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.cedula, B.cedula, { fontSize: 7.2 });

  drawBoxText(page, fontBold, d.primerApellido, B.ape1, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.segundoApellido, B.ape2, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.primerNombre, B.nom1, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.segundoNombre, B.nom2, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.sexo ? d.sexo.slice(0, 1) : '', B.sexo, { fontSize: 7.2 });
  drawBoxText(page, fontBold, d.fechaNacimiento, B.fechaNac, { fontSize: 7.0 });
  const tieneEdad012a = Boolean(up(d.edad));
  drawBoxText(page, fontBold, d.edad, B.edad, { fontSize: 7.2 });

  drawCheckX(page, fontBold, B.chkEdadH, tieneEdad012a && d.condicionEdad === 'H');
  drawCheckX(page, fontBold, B.chkEdadD, tieneEdad012a && d.condicionEdad === 'D');
  drawCheckX(page, fontBold, B.chkEdadM, tieneEdad012a && d.condicionEdad === 'M');
  drawCheckX(page, fontBold, B.chkEdadA, tieneEdad012a && d.condicionEdad === 'A');

  drawCheckX(page, fontBold, B.chkServEmerg, true);
  drawBoxText(page, fontBold, 'EMERGENCIA', B.especialidad, { fontSize: 7.0 });
  drawBoxText(page, fontBold, d.cama, B.cama, { fontSize: 7.0 });
  drawBoxText(page, fontBold, d.sala || 'EMERGENCIA', B.sala, { fontSize: 7.0 });
  drawCheckX(page, fontBold, B.chkPrioUrg, d.prioridad012a === 'URGENTE' || !d.prioridad012a);
  drawCheckX(page, fontBold, B.chkPrioRut, d.prioridad012a === 'RUTINA');
  drawCheckX(page, fontBold, B.chkPrioCtrl, d.prioridad012a === 'CONTROL');

  if (estImg) {
    drawCheckX(page, fontBold, B.chkImgRxPort, estImg.includes('PORTATIL'));
    drawCheckX(page, fontBold, B.chkImgTomo, estImg.includes('TOMO') || estImg.includes('TAC'));
    drawCheckX(page, fontBold, B.chkImgReso, estImg.includes('RESO') || estImg.includes('RMN'));
    drawCheckX(page, fontBold, B.chkImgEco, estImg.includes('ECO'));
    drawCheckX(page, fontBold, B.chkImgRxConv, /\bRX\b/.test(estImg) && !estImg.includes('PORTATIL'));
  }
  drawBoxText(page, fontBold, estImg, B.estudioDetalle, { multiline: true, align: 'left', fontSize: 7.2, minSize: 4.8 });

  if (d.fum012a) {
    drawBoxText(page, fontBold, d.fum012a, B.fum, { fontSize: 6.8 });
  }
  drawBoxText(page, fontBold, d.motivoImagen, B.motivoSolicitud, { multiline: true, align: 'left', fontSize: 7.2, minSize: 4.8 });

  const resumenPartes = [d.relatoAccidente, d.examenFisicoDetalle, d.examenTraumaDetalle]
    .map(s => (s || '').replace(/\.+$/, '').trim())
    .filter(Boolean);
  const resumen012Texto = d.resumenClinico012a || resumenPartes.join('. ');
  drawBoxText(page, fontBold, resumen012Texto, B.resumenClinico, {
    multiline: true, align: 'left', fontSize: 7.6, minSize: 4.8, topAlign: true, padY: 2.0
  });

  const dxList = resolverDxListPara012a(d);

  const dxSlots = [
    { b: B.dx1, c: B.dxCie1, p: B.chkPre1, df: B.chkDef1 },
    { b: B.dx2, c: B.dxCie2, p: B.chkPre2, df: B.chkDef2 },
    { b: B.dx3, c: B.dxCie3, p: B.chkPre3, df: B.chkDef3 }
  ];
  dxList.slice(0, 3).forEach((r, idx) => {
    const s = dxSlots[idx];
    drawBoxText(page, fontBold, r.desc, s.b, { multiline: true, align: 'left', fontSize: 6.5, minSize: 4.5 });
    drawBoxText(page, fontBold, r.cie, s.c, { fontSize: 7.2 });
    drawCheckX(page, fontBold, s.p, r.tipo === 'PRE' || r.tipo === 'AMBOS');
    drawCheckX(page, fontBold, s.df, r.tipo === 'DEF' || r.tipo === 'AMBOS');
  });

  drawBoxText(page, fontBold, d.fechaAtencion, B.respFecha, { fontSize: 6.8 });
  drawBoxText(page, fontBold, horaFmt, B.respHora, { fontSize: 6.8 });
  drawBoxText(page, fontBold, d.primerNombreMed, B.respNombre1, { fontSize: 7.0 });
  drawBoxText(page, fontBold, d.primerApellidoMed, B.respApe1, { fontSize: 7.0 });
  drawBoxText(page, fontBold, d.segundoApellidoMed, B.respApe2, { fontSize: 7.0 });
  drawBoxText(page, fontBold, d.medicoCedula, B.respCedula, { fontSize: 7.2 });
}

/**
 * Construye el objeto de datos de Epicrisis (Form. 006) de forma INDEPENDIENTE al 008:
 * solo comparte Establecimiento e Identificación del paciente desde las tarjetas universales;
 * cuadro clínico, evolución, hallazgos, tratamiento, diagnósticos y médico provienen exclusivamente de Form. 006.
 */
export function construirDatosEpicrisisDesdeSppat(d) {
  const cuadroClinico = up(d.epiCuadro ?? d.epicrisisCuadroCustom ?? '');
  const evolucion = up(d.epiEvolucion ?? d.epicrisisEvolucion ?? '') || cuadroClinico;
  const hallazgos = up(d.epiHallazgos ?? d.epicrisisHallazgos ?? '');
  const tratamiento = up(d.epiTratamiento ?? d.epicrisisTratamientoCustom ?? '');
  const indicacionesAlta = up(d.epiIndicaciones ?? d.epicrisisIndicaciones ?? '');

  const epiPNom = up(d.epiMed1PrimerNombre || '');
  const epiSNom = up(d.epiMed1SegundoNombre || '');
  const epiPApe = up(d.epiMed1PrimerApellido || '');
  const epiSApe = up(d.epiMed1SegundoApellido || '');
  let epiMed1Nombre = up([epiPNom, epiSNom, epiPApe, epiSApe].filter(Boolean).join(' ') || d.epiMed1Nombre || '');

  let rPNom = epiPNom;
  let rSNom = epiSNom;
  let rPApe = epiPApe;
  let rSApe = epiSApe;
  if (!rPNom && !rPApe && epiMed1Nombre) {
    const desg = desglosarNombreMedico(epiMed1Nombre);
    const nomParts = (desg.primerNombre || '').split(/\s+/).filter(Boolean);
    rPNom = nomParts[0] || '';
    rSNom = nomParts.slice(1).join(' ');
    rPApe = desg.primerApellido || '';
    rSApe = desg.segundoApellido || '';
  }

  const epiMed1Doc = up(d.epiMed1Doc || '');
  const epiMed1Esp = up(d.epiMed1Esp || (epiMed1Nombre || epiMed1Doc ? 'MEDICO TRATANTE' : ''));
  const respFecha = d.epiFecha || d.fechaAtencion || '';
  const respHora = (d.epiHora || d.epicrisisHora || '').slice(0, 5);
  const condVitalEpi = up(d.epiCondVital || '');

  const med2Nom = up(d.epiMed2Nombre ?? d.epicrisisMed2Nombre ?? '');
  const med2Esp = up(d.epiMed2Esp ?? d.epicrisisMed2Esp ?? '');
  const med2Doc = up(d.epiMed2Doc ?? d.epicrisisMed2Doc ?? '');
  const med2Per = up(d.epiMed2Periodo ?? d.epicrisisMed2Periodo ?? (med2Nom ? respFecha : ''));

  return {
    institucion: up(d.institucionCorta || 'IESS'),
    unicodigo: up(d.unicodigo || '13D01'),
    establecimiento: up(d.establecimiento || 'HOSPITAL GENERAL PORTOVIEJO'),
    hcu: up(d.historiaClinica || d.cedula),
    archivo: up(d.numArchivo || d.cedula || d.historiaClinica),
    numero_hoja: '1',

    primer_apellido: up(d.primerApellido),
    segundo_apellido: up(d.segundoApellido),
    primer_nombre: up(d.primerNombre),
    segundo_nombre: up(d.segundoNombre),
    sexo: up(d.sexo),
    edad: up(d.edad),
    condicion_edad: up(d.edad) ? up(d.condicionEdad || 'A') : '',

    cuadro_clinico: cuadroClinico,
    evolucion,
    hallazgos,
    tratamiento,
    indicaciones_alta: indicacionesAlta,

    diag_principal: up(d.epiDiagPrincipal || ''),
    cie_principal: up(d.epiCiePrincipal || ''),
    diag_sec_1: up(d.epiDiagSec1 || ''),
    cie_sec_1: up(d.epiCieSec1 || ''),
    diag_sec_2: up(d.epiDiagSec2 || ''),
    cie_sec_2: up(d.epiCieSec2 || ''),
    diag_sec_3: up(d.epiDiagSec3 || ''),
    cie_sec_3: up(d.epiCieSec3 || ''),
    diag_sec_4: up(d.epiDiagSec4 || ''),
    cie_sec_4: up(d.epiCieSec4 || ''),
    diag_sec_5: up(d.epiDiagSec5 || ''),
    cie_sec_5: up(d.epiCieSec5 || ''),
    diag_causa_ext: up(d.epiCausaExtDesc ?? d.epicrisisCausaExtDesc ?? ''),
    cie_causa_ext: up(d.epiCausaExtCie ?? d.epicrisisCausaExtCie ?? ''),

    cond_vital: condVitalEpi,
    cond_vivo: condVitalEpi === 'VIVO',
    cond_fallecido: condVitalEpi === 'FALLECIDO',
    tipo_alta: up(d.epiTipoAlta || ''),
    dias_estada: up(d.epiDiasEstada || ''),
    dias_reposo: up(d.epiDiasReposo || ''),

    medico_1_nombre: epiMed1Nombre,
    medico_1_esp: epiMed1Esp,
    medico_1_doc: epiMed1Doc,
    medico_1_periodo: up(d.epiMed1Periodo || (epiMed1Nombre || epiMed1Doc ? respFecha : '')),

    medico_2_nombre: med2Nom,
    medico_2_esp: med2Esp,
    medico_2_doc: med2Doc,
    medico_2_periodo: med2Per,

    resp_primer_nombre: rPNom,
    resp_nombre: [rPNom, rSNom].filter(Boolean).join(' '),
    resp_primer_ape: rPApe,
    resp_segundo_ape: rSApe,
    resp_doc: epiMed1Doc,
    resp_fecha: respFecha,
    resp_hora: respHora
  };
}

/**
 * Compone el expediente completo dentro de un PDFDocument destino a partir de buffers de plantillas.
 */
export async function compilarExpedienteSppatDoc(PDFDocument, StandardFonts, plantillas, d, pdfLibExtra = null) {
  const masterDoc = await PDFDocument.create();
  const fontReg = await masterDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await masterDoc.embedFont(StandardFonts.HelveticaBold);

  // 1. Autorización al Hospital (pág índice 1 de acta_y_autorizacion)
  const docActa = await PDFDocument.load(plantillas.acta, { ignoreEncryption: true });
  const [pageAutorizacion] = await masterDoc.copyPages(docActa, [1]);
  masterDoc.addPage(pageAutorizacion);
  estamparAutorizacion(pageAutorizacion, d, fontReg, fontBold);

  // 2. Consentimiento Informado (Form. 024 - Solo Pág. 2)
  const doc024 = await PDFDocument.load(plantillas.form024, { ignoreEncryption: true });
  const [page024] = await masterDoc.copyPages(doc024, [doc024.getPageCount() > 1 ? 1 : 0]);
  masterDoc.addPage(page024);
  estamparForm024(page024, d, fontBold);

  // 3. Acta Entrega-Recepción de Servicios (pág índice 0 de acta_y_autorizacion)
  const [pageActa] = await masterDoc.copyPages(docActa, [0]);
  masterDoc.addPage(pageActa);
  estamparActa(pageActa, d, fontReg, fontBold);

  // 4. Formulario Único de Reclamación SPPAT
  const docRecl = await PDFDocument.load(plantillas.reclamacion, { ignoreEncryption: true });
  const [pageRecl] = await masterDoc.copyPages(docRecl, [0]);
  masterDoc.addPage(pageRecl);
  estamparReclamacion(pageRecl, d, fontBold);

  // 5. Formulario 008 (Emergencia, 2 páginas)
  const doc008 = await PDFDocument.load(plantillas.form008, { ignoreEncryption: true });
  const [page008_1, page008_2] = await masterDoc.copyPages(doc008, [0, 1]);
  masterDoc.addPage(page008_1);
  masterDoc.addPage(page008_2);
  estamparForm008(page008_1, page008_2, d, fontBold);

  // 6. Epicrisis (Form. 006 - opcional según switch cuando egresa el mismo día)
  const incluirEpi = d.incluirEpicrisis !== undefined ? Boolean(d.incluirEpicrisis) : Boolean(plantillas.epicrisis);
  if (incluirEpi && plantillas.epicrisis) {
    const docEpi = await PDFDocument.load(plantillas.epicrisis, { ignoreEncryption: true });
    const epiPages = await masterDoc.copyPages(docEpi, docEpi.getPageIndices());
    epiPages.forEach(p => masterDoc.addPage(p));
  }

  // 7. Formulario 012A (Imagenología - si aplica o forzado)
  if (d.incluir012a && plantillas.form012a) {
    const doc012 = await PDFDocument.load(plantillas.form012a, { ignoreEncryption: true });
    const [page012] = await masterDoc.copyPages(doc012, [0]);
    masterDoc.addPage(page012);
    estamparForm012A(page012, d, fontBold);
  }

  // 8. Hoja de Cédulas A4 (opcional, reutiliza el mismo motor que Derivación)
  const incluirCedulas = d.incluirCedulas !== false;
  if (incluirCedulas && Array.isArray(d.filasCedulas) && d.filasCedulas.some(f => f && (f.anverso || f.reverso))) {
    const libRef = pdfLibExtra || await asegurarPdfLib();
    await agregarHojaCedulasAPdf(masterDoc, d.filasCedulas, {
      membrete: '',
      mostrarEtiquetas: Boolean(d.mostrarEtiquetasCedulas),
      lib: libRef
    });
  }

  return masterDoc;
}

/**
 * Función principal: Carga perezosa de pdf-lib + plantillas limpias y compila el Blob PDF SPPAT (incluyendo Epicrisis 006).
 */
export async function generarExpedienteSppatBlob(datosSppat) {
  const libPdf = await asegurarPdfLib();
  const { PDFDocument, StandardFonts } = libPdf;
  if (!PDFDocument) {
    throw new Error('La librería PDF-Lib no está cargada en el navegador.');
  }

  const cargarBytes = async (rutaPdf) => {
    const res = await fetch(rutaPdf, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`No se pudo cargar la plantilla: ${rutaPdf}`);
    return await res.arrayBuffer();
  };

  const quiereEpicrisis = datosSppat.incluirEpicrisis !== undefined ? Boolean(datosSppat.incluirEpicrisis) : true;
  const datosEpicrisis = quiereEpicrisis ? construirDatosEpicrisisDesdeSppat(datosSppat) : null;

  const [acta, form024, reclamacion, form008, form012a, epicrisisDoc] = await Promise.all([
    cargarBytes('./plantillas_sppat/acta_y_autorizacion.pdf'),
    cargarBytes('./plantillas_sppat/form_024_consentimiento.pdf'),
    cargarBytes('./plantillas_sppat/reclamacion_sppat.pdf'),
    cargarBytes('./plantillas_sppat/form_008_emergencia.pdf'),
    datosSppat.incluir012a ? cargarBytes('./plantillas_sppat/form_012a_imagenologia.pdf') : Promise.resolve(null),
    quiereEpicrisis ? generarEpicrisisPdfDoc(datosEpicrisis) : Promise.resolve(null)
  ]);

  const epicrisisBytes = epicrisisDoc ? await epicrisisDoc.save() : null;

  const masterDoc = await compilarExpedienteSppatDoc(
    PDFDocument,
    StandardFonts,
    { acta, form024, reclamacion, form008, epicrisis: epicrisisBytes, form012a },
    datosSppat,
    libPdf
  );

  const pdfBytes = await masterDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const fileName = `EXPEDIENTE_SPPAT_${(datosSppat.cedula || 'SN')}_${(datosSppat.primerApellido || 'PACIENTE')}.pdf`;

  return {
    blob,
    fileName,
    pageCount: masterDoc.getPageCount(),
    includes012a: Boolean(datosSppat.incluir012a),
    includesEpicrisis: Boolean(quiereEpicrisis && epicrisisBytes)
  };
}

/**
 * Genera únicamente el PDF oficial de Epicrisis (Form. 006) con los datos cargados dentro de SPPAT.
 */
export async function generarSoloEpicrisisDesdeSppatBlob(datosSppat) {
  const datosEpicrisis = construirDatosEpicrisisDesdeSppat(datosSppat);
  const epicrisisDoc = await generarEpicrisisPdfDoc(datosEpicrisis);
  const pdfBytes = await epicrisisDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const fileName = `EPICRISIS_SPPAT_${(datosSppat.cedula || 'SN')}_${(datosSppat.primerApellido || 'PACIENTE')}.pdf`;
  return {
    blob,
    fileName,
    pageCount: epicrisisDoc.getPageCount()
  };
}

/**
 * Compone únicamente el Formulario 008 (2 páginas) sobre su plantilla oficial.
 */
export async function compilarSolo008Doc(PDFDocument, StandardFonts, form008Bytes, d) {
  const masterDoc = await PDFDocument.create();
  const fontBold = await masterDoc.embedFont(StandardFonts.HelveticaBold);
  const doc008 = await PDFDocument.load(form008Bytes, { ignoreEncryption: true });
  const [page008_1, page008_2] = await masterDoc.copyPages(doc008, [0, 1]);
  masterDoc.addPage(page008_1);
  masterDoc.addPage(page008_2);
  estamparForm008(page008_1, page008_2, d, fontBold);
  return masterDoc;
}

/**
 * Genera el Blob PDF del módulo independiente Formulario 008 (Emergencia General, 2 páginas).
 */
export async function generarPdfSolo008Blob(datos008) {
  const { PDFDocument, StandardFonts } = await asegurarPdfLib();
  if (!PDFDocument) {
    throw new Error('La librería PDF-Lib no está cargada en el navegador.');
  }
  const res = await fetch('./plantillas_sppat/form_008_emergencia.pdf', { cache: 'no-cache' });
  if (!res.ok) throw new Error('No se pudo cargar la plantilla oficial del Formulario 008.');
  const form008Bytes = await res.arrayBuffer();

  const masterDoc = await compilarSolo008Doc(PDFDocument, StandardFonts, form008Bytes, datos008);
  const pdfBytes = await masterDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const fileName = `FORM_008_${(datos008.cedula || 'SN')}_${(datos008.primerApellido || 'PACIENTE')}.pdf`;

  return {
    blob,
    fileName,
    pageCount: masterDoc.getPageCount()
  };
}
