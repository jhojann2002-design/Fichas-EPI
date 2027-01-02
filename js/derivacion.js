// js/derivacion.js - Motor puro de Derivación Hospitalaria (parsers, fusión, checklist, membretes y correo)
// Sin dependencias del DOM para poder probarse íntegramente en Node.js.

export const PORTAL_IESS_CALIFICACION_URL =
  'https://app.iess.gob.ec/gestion-calificacion-derecho-web/public/formulariosContacto.jsf';

export const TIPOS_ADJUNTO_OFICIAL = [
  'REFERENCIA',
  'EPICRISIS',
  'PRELACION',
  'CEDULAS',
  'RX',
  'EKG',
  'IMAGEN'
];

// Encabezados EXACTOS (24 columnas) usados en la tabla institucional de derivación.
// Nota: se conservan los errores tipográficos originales ("INCIO", "PERTENCE") para compatibilidad con el Excel del hospital.
// Anchos exactos (px) tomados del correo real de derivación (suma = 4200px)
const ANCHOS_TABLA_DERIVACION = [
  90, 350, 100, 250, 50, 60, 100, 300, 250, 100, 100, 200,
  250, 100, 250, 150, 150, 150, 200, 90, 200, 80, 250, 350
];

export const HEADERS_TABLA_DERIVACION = [
  'CODIGO DE PROCEDIMIENTOS',
  'NOMBRES DE PROCEDIMIENTO',
  'CEDULA DEL PACIENTE',
  'NOMBRE DEL PACIENTE',
  'EDAD',
  'GENERO',
  'CEDULA DEL AFILIADO',
  'APELLIDOS Y NOMBRES DEL AFILIADO',
  'UNIDAD QUE LO DERIVA',
  'FECHA DE INCIO DE GESTION (053)',
  'FECHA DE GESTION',
  'ESPECIALIDAD QUE SOLICITA LA REFERENCIA DERIVACION',
  'MEDICO QUE SOLICITA',
  'SUBSISTEMA QUE PERTENCE',
  'MOTIVO DE LA DERIVACION',
  'REQUERIMIENTO SOLICITADO',
  'TIPO DE REQUERIMIENTO',
  'AREA QUE SOLICITA',
  'ESPECIALIDAD SOLICITADA',
  'CODIGO CIE-10',
  'TIPO DE SEGURO',
  'NIVEL DE ATENCION',
  'PROFESIONAL QUE VALIDA LA DERIVACION',
  'DESCRIPCION DEL DIAGNOSTICO'
];

export const MOTIVOS_053 = {
  '1': 'LIMITADA CAPACIDAD RESOLUTIVA.',
  '2': 'FALTA DE ESPECIALISTA.',
  '3': 'FALTA DE INFRAESTRUCTURA.',
  '4': 'FALTA DE EQUIPAMIENTO.',
  '5': 'FALTA DE INSUMOS / MEDICAMENTOS.',
  '6': 'FALTA DE CAMAS / CUPO.',
  '7': 'CONTINUIDAD DE ATENCION.',
  '8': 'EMERGENCIA / RIESGO VITAL.',
  '9': 'AUSENCIA DE LA PRESTACIÓN EN LA CARTERA DE SERVICIOS DE SALUD.'
};

function limpio(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

function up(v) {
  return limpio(v).toUpperCase();
}

function sinAcentos(v) {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export function normalizarCie10(codigo) {
  return up(codigo).replace(/[^A-Z0-9]/g, '');
}

export function normalizarCedula(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 9) return '0' + digits;
  return digits.slice(0, 13);
}

export function formatearFechaDMY(fechaStr, separador = '/') {
  const s = limpio(fechaStr);
  if (!s) return '';
  let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m) {
    return `${m[3].padStart(2, '0')}${separador}${m[2].padStart(2, '0')}${separador}${m[1]}`;
  }
  m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (m) {
    return `${m[1].padStart(2, '0')}${separador}${m[2].padStart(2, '0')}${separador}${m[3]}`;
  }
  return s;
}

export function normalizarFechaISO(fechaStr) {
  const s = limpio(fechaStr);
  if (!s) return '';
  let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatearEdadTexto(edad, condicion) {
  const e = limpio(edad);
  if (!e) return '';
  const n = Number(e);
  const c = up(condicion || 'A').slice(0, 1);
  if (c === 'H') return `${e} ${n === 1 ? 'HORA' : 'HORAS'}`;
  if (c === 'D') return `${e} ${n === 1 ? 'DIA' : 'DIAS'}`;
  if (c === 'M') return `${e} ${n === 1 ? 'MES' : 'MESES'}`;
  return `${e} ${n === 1 ? 'AÑO' : 'AÑOS'}`;
}

export function extraerCodigosProcedimiento(texto) {
  const src = up(texto);
  if (!src) return [];
  const encontrados = new Set();

  // 1. Códigos tipo VAL001 / VAL 001 / VAL002
  const reVal = /\bVAL\s*[-_]?\s*(\d{2,4})\b/g;
  let m;
  while ((m = reVal.exec(src)) !== null) {
    encontrados.add(`VAL${m[1]}`);
  }

  // 2. Códigos CPT / Tarifario junto a etiqueta explícita (ej. "COD: 261010", "CPT 99285", "TARIFARIO: 310201")
  const reEtiqueta = /\b(?:COD(?:IGO|\.)?|CPT|TARIFARIO|PROC(?:EDIMIENTO)?)\s*[:#\-]?\s*([A-Z]{0,3}\d{4,6})\b/g;
  while ((m = reEtiqueta.exec(src)) !== null) {
    const code = m[1];
    // Evitar confundir con años (1900..2099) o cédulas/teléfonos
    if (/^(19|20)\d{2}$/.test(code)) continue;
    encontrados.add(code);
  }

  return Array.from(encontrados);
}

/**
 * Parsea el texto extraído de un Form. 053 digital del HCAM / HGP (SNS-MSP / HCU-form.053 / 2021).
 * Prioriza las secciones oficiales A, B, C, D, E (tabla de cabecera del paciente, diagnósticos "DESC CIE X",
 * fecha/hora + médico y motivo marcado con X) y mantiene respaldo tolerante para variantes de formato.
 */
export function parsearTexto053(textoRaw) {
  const raw = String(textoRaw ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const flat = limpio(raw);
  const lineas = raw.split('\n').map(limpio).filter(Boolean);

  const res = {
    establecimientoOrigen: '',
    archivo: '',
    cedula: '',
    nombrePaciente: '',
    sexo: '',
    fechaNacimiento: '',
    edad: '',
    condicionEdad: '',
    telefono: '',
    residencia: '',
    fecha053: '',
    hora053: '',
    motivoCodigo: '',
    motivoDescripcion: '',
    servicioSolicita: '',
    especialidadSolicitada: '',
    diagnosticos: [],
    codigosProcedimiento: [],
    codigoProcedimiento: '',
    medicoSolicita: '',
    medicoCedula: '',
    observaciones: ''
  };

  if (!flat) return res;

  // Establecimiento origen
  const mEstab = flat.match(/HOSPITAL\s+GENERAL\s*[-–]?\s*[A-ZÁÉÍÓÚÑ\s]{3,35}?(?=\s+(?:IESS|MSP|FORM|ARCHIVO|SUBSISTEMA|HISTORIA|SERVICIO|UNIDAD|FECHA|A\.|13|\d)|$)/i);
  if (mEstab) {
    res.establecimientoOrigen = up(mEstab[0]).replace(/\s{2,}/g, ' ');
  }

  // Número de archivo / HCU
  const mArch = raw.match(/(?:ARCHIVO|N[°º.]?\s*ARCHIVO)\s*[:.]?\s*(\d{4,10})/i);
  if (mArch) res.archivo = mArch[1];

  // --- SECCIÓN A OFICIAL: Fila real "APELLIDO1 APELLIDO2 NOMBRE1 NOMBRE2 M/F DD-MM-YYYY EDAD X" ---
  const mFilaPx = raw.match(
    /^([A-ZÁÉÍÓÚÑ]{2,}(?:[ \t]+[A-ZÁÉÍÓÚÑ]{2,}){1,6})[ \t]+([MF])[ \t]+(\d{2}[-\/]\d{2}[-\/]\d{4}|\d{4}[-\/]\d{2}[-\/]\d{2})[ \t]+(\d{1,3})\b/im
  );
  if (mFilaPx) {
    res.nombrePaciente = up(mFilaPx[1]);
    res.sexo = up(mFilaPx[2]);
    res.fechaNacimiento = normalizarFechaISO(mFilaPx[3]);
    res.edad = mFilaPx[4];
    res.condicionEdad = 'A';
  }

  // Cédula (10 dígitos explícitos cerca de etiqueta o primer bloque válido 01-24/30)
  const mCedLabel = raw.match(/(?:C[ÉE]DULA|IDENTIFICACI[ÓO]N|CI|H\.?C\.?U\.?)\s*[:.]?\s*(\d{10})\b/i);
  if (mCedLabel) {
    res.cedula = mCedLabel[1];
  } else {
    const todasCed = flat.match(/\b(?:0[1-9]|1[0-9]|2[0-4]|30)\d{8}\b/g) || [];
    if (todasCed.length > 0) res.cedula = todasCed[0];
  }

  // Respaldo para Número de Archivo en tabla oficial 053 (fila justo debajo de la cédula: "1152232 1075135")
  if (!res.archivo && res.cedula) {
    const idxCed = lineas.findIndex(l => l.includes(res.cedula));
    if (idxCed >= 0 && lineas[idxCed + 1]) {
      const nums = lineas[idxCed + 1].match(/\b\d{5,9}\b/g) || [];
      if (nums.length >= 2) res.archivo = nums[nums.length - 1];
      else if (nums.length === 1) res.archivo = nums[0];
    }
  }

  // Respaldo de nombre del paciente (EXCLUYENDO expresamente "PACIENTE MASCULINO/FEMENINO DE ..." de la Sección C!)
  if (!res.nombrePaciente) {
    const palabrasClinicas = /^(?:MASCULIN[OA]|FEMENIN[OA]|DE|DEL|CON|EN|QUE|ACUDE|INGRESA|PRESENTA|REFIERE|PREESCOLAR|ESCOLAR|LACTANTE|NEONATO|ADULT[OA]|PEDIATRIC[OA]|AÑOS?|MESES|DIAS?|EDAD|SIN)\b/i;
    for (let i = 0; i < lineas.length; i++) {
      const ln = lineas[i];
      // Evitar la narrativa clínica (Sección C)
      if (/RESUMEN\s+DEL\s+CUADRO/i.test(ln)) break;
      const mNom = ln.match(/(?:APELLIDOS?\s+Y\s+NOMBRES?|NOMBRE(?:\s+DEL)?\s+PACIENTE|PACIENTE)\s*[:.]\s*([A-ZÁÉÍÓÚÑ ]{6,80})/i);
      if (mNom) {
        const cand = up(mNom[1])
          .replace(/\b(CEDULA|C\.?I\.?|HCU|ARCHIVO|SEXO|GENERO|EDAD|FECHA|NAC|TELF|TELEFONO|DIRECCION|MANABI)\b.*$/i, '')
          .trim();
        if (cand.split(' ').length >= 2 && !palabrasClinicas.test(cand) && !/DEL\s+PACIENTE|MEDICO|PROFESIONAL|RESUMEN/i.test(cand)) {
          res.nombrePaciente = cand;
          break;
        }
      }
    }
  }
  if (!res.nombrePaciente && res.cedula) {
    const mNear = flat.match(new RegExp(`${res.cedula}\\s+([A-ZÁÉÍÓÚÑ]+(?:\\s+[A-ZÁÉÍÓÚÑ]+){1,5})`, 'i'));
    if (mNear) {
      const cand = up(mNear[1]).replace(/\b(SEXO|GENERO|EDAD|FECHA|F|M|ARCHIVO|HCU|MANABI|TEL|TELEFONO)\b.*$/i, '').trim();
      if (cand.split(' ').length >= 2 && !/^(?:MASCULIN|FEMENIN|CON|DE|SIN|QUE|EN)\b/i.test(cand)) {
        res.nombrePaciente = cand;
      }
    }
  }

  // Sexo / Género (respaldo)
  if (!res.sexo) {
    const mSexo = raw.match(/(?:SEXO|G[ÉE]NERO)\s*[:.]?\s*(FEMENINO|MASCULINO|MUJER|HOMBRE|\bF\b|\bM\b)/i);
    if (mSexo) {
      const s = up(mSexo[1]);
      res.sexo = (s.startsWith('F') || s === 'MUJER') ? 'F' : 'M';
    }
  }

  // Fecha nacimiento (respaldo)
  if (!res.fechaNacimiento) {
    const mFnac = raw.match(/(?:F\.?\s*NAC(?:IMIENTO)?|FECHA\s+(?:DE\s+)?NACIMIENTO)\s*[:.]?\s*(\d{2,4}[-\/]\d{1,2}[-\/]\d{2,4})/i);
    if (mFnac) res.fechaNacimiento = normalizarFechaISO(mFnac[1]);
  }

  // Edad y condición (respaldo)
  if (!res.edad) {
    const mEdad = raw.match(/(?:EDAD)\s*[:.]?\s*(\d{1,3})\s*(AÑOS|AÑO|ANOS|MESES|MES|D[ÍI]AS|D[ÍI]A|HORAS|HORA|[AMDH])\b/i);
    if (mEdad) {
      res.edad = mEdad[1];
      const u = sinAcentos(mEdad[2]).slice(0, 1);
      res.condicionEdad = ['A', 'M', 'D', 'H'].includes(u) ? u : 'A';
    }
  }

  // Teléfono (formato oficial: "No. TELÉFONO (CELULAR O CONVENCIONAL)\n963743265")
  // Captura también valores basura/cortos (0, 9999, 0999999999, S/N) sin salirse de la línea siguiente ni tomar "LUGAR DE RESIDENCIA".
  const idxTelLbl = lineas.findIndex(l => /TEL[ÉE]FONO(?:\s*\([^)]*\))?|CELULAR|TELF\.?/i.test(l));
  if (idxTelLbl >= 0) {
    const mismaLinea = lineas[idxTelLbl].match(/(?:TEL[ÉE]FONO(?:\s*\([^)]*\))?|CELULAR|TELF\.?)\s*[:.]?\s*(0?\d{1,12}|S\/?N|S\/?D|N\/?A|NO\s+TIENE|SIN\s+TELEFONO)\s*$/i);
    if (mismaLinea) {
      res.telefono = up(mismaLinea[1]);
    } else if (lineas[idxTelLbl + 1]) {
      const sig = lineas[idxTelLbl + 1];
      if (!/LUGAR\s+DE\s+RESIDENCIA|PROVINCIA|REFERENCIA|DERIVACI|MOTIVO/i.test(sig)) {
        res.telefono = up(sig);
      }
    }
  }

  // Residencia: fila(s) debajo de "PROVINCIA CANTÓN PARROQUIA" hasta "REFERENCIA / DERIVACIÓN / MOTIVO"
  // (evita tomar "REFERENCIA DERIVACIÓN X" como dirección cuando el paciente no tiene dirección registrada!)
  const idxResLbl = lineas.findIndex(l => /PROVINCIA\s+CANT[ÓO]N\s+PARROQUIA/i.test(l));
  if (idxResLbl >= 0) {
    const partesDir = [];
    for (let k = idxResLbl + 1; k < Math.min(lineas.length, idxResLbl + 4); k++) {
      const lnDir = lineas[k];
      if (/^(?:REFERENCIA|DERIVACI[ÓO]N|MOTIVO|B\.\s*DATOS)\b|^[1-9]\.\s*/i.test(lnDir)) break;
      if (/\bREFERENCIA\b.*\bDERIVACI[ÓO]N\b/i.test(lnDir)) break;
      partesDir.push(lnDir);
    }
    if (partesDir.length > 0) {
      res.residencia = up(partesDir.join(' '));
    }
  } else {
    const mRes = flat.match(/\b([A-ZÁÉÍÓÚÑ\s]{3,20}\/[A-ZÁÉÍÓÚÑ\s]{3,25}\/[A-ZÁÉÍÓÚÑ0-9\s]{2,30})\b/);
    if (mRes && !/^\d/.test(mRes[1])) res.residencia = up(mRes[1]);
  }

  // --- BLOQUE FIRMA OFICIAL (debajo de E. DIAGNÓSTICO): "2026-12-27 02:12 JIMENEZ CEDEÑO FATIMA ISABEL" + cédula en línea siguiente ---
  const mFirmaOficial = raw.match(
    /^(\d{4}[-\/]\d{2}[-\/]\d{2})\s+(\d{1,2}:\d{2})(?::\d{2})?\s+([A-ZÁÉÍÓÚÑ]{2,}(?:[ \t]+[A-ZÁÉÍÓÚÑ]{2,}){1,5})\s*$/im
  );
  if (mFirmaOficial) {
    res.fecha053 = normalizarFechaISO(mFirmaOficial[1]);
    const [hh, mm] = mFirmaOficial[2].split(':');
    res.hora053 = `${hh.padStart(2, '0')}:${mm}`;
    res.medicoSolicita = up(mFirmaOficial[3]);
    const idxMed = lineas.findIndex(l => l.includes(mFirmaOficial[1]) && l.includes(mFirmaOficial[2]));
    for (let k = idxMed + 1; k < Math.min(lineas.length, idxMed + 6); k++) {
      const mCedM = lineas[k].match(/^\s*(\d{10})\s*$/);
      if (mCedM && mCedM[1] !== res.cedula) {
        res.medicoCedula = mCedM[1];
        break;
      }
    }
  }

  // Respaldo fecha y hora 053
  if (!res.fecha053) {
    const fechasTodas = [...raw.matchAll(/\b(\d{4}[-\/]\d{2}[-\/]\d{2}|\d{2}[-\/]\d{2}[-\/]\d{4})(?:\s+(\d{1,2}:\d{2})(?::\d{2})?)?\b/g)];
    for (const fm of fechasTodas) {
      const iso = normalizarFechaISO(fm[1]);
      if (!iso || iso === res.fechaNacimiento) continue;
      const yr = parseInt(iso.slice(0, 4), 10);
      if (yr >= 2020) {
        res.fecha053 = iso;
        if (fm[2]) {
          const [hh, mm] = fm[2].split(':');
          res.hora053 = `${hh.padStart(2, '0')}:${mm}`;
        }
        break;
      }
    }
  }
  if (res.fecha053 && !res.hora053) {
    const mHora = raw.match(/(?:HORA)\s*[:.]?\s*(\d{1,2}:\d{2})/i);
    if (mHora) {
      const [hh, mm] = mHora[1].split(':');
      res.hora053 = `${hh.padStart(2, '0')}:${mm}`;
    }
  }

  // Servicio y Especialidad solicitada (Sección B)
  const mEspParen = raw.match(/([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ \t\/\-]{3,45}[ \t]*\([ \t]*(?:HO|EM|CE|UC|QU|UI|HD)[ \t]*\))/i);
  if (mEspParen) {
    res.especialidadSolicitada = up(mEspParen[1])
      .replace(/^(?:EMERGENCIAS?|HOSPITALIZACI[ÓO]N|CONSULTA\s+EXTERNA)\s+/i, '')
      .replace(/\(\s*/g, '(')
      .replace(/\s*\)/g, ')');
  } else {
    const mEspLbl = raw.match(/(?:ESPECIALIDAD\s+(?:SOLICITADA|DESTINO|A\s+DERIVAR)|SERVICIO\s+SOLICITADO)\s*[:.]?\s*([A-ZÁÉÍÓÚÑ0-9\s\-\(\)]{4,55})/i);
    if (mEspLbl) res.especialidadSolicitada = up(mEspLbl[1]);
  }

  if (/\(EM\)/i.test(res.especialidadSolicitada)) {
    res.servicioSolicita = 'EMERGENCIAS';
  } else if (/\(HO\)/i.test(res.especialidadSolicitada)) {
    res.servicioSolicita = 'HOSPITALIZACION';
  } else if (/\(CE\)/i.test(res.especialidadSolicitada)) {
    res.servicioSolicita = 'CONSULTA EXTERNA';
  } else {
    // Solo revisar encabezado/sección B (evita falsos positivos dentro del relato clínico)
    const idxSecC = raw.search(/\bC\.\s*RESUMEN\s+DEL\s+CUADRO\b/i);
    const cabecera053 = idxSecC > 0 ? raw.slice(0, idxSecC) : raw.slice(0, 900);
    if (/\b(?:SERVICIO|AREA)\s*[:.]?\s*EMERGENCIAS?\b|\bEMERGENCIAS?\s*-\s*[A-ZÁÉÍÓÚÑ]/i.test(cabecera053)) {
      res.servicioSolicita = 'EMERGENCIAS';
    } else if (/\b(?:SERVICIO|AREA)\s*[:.]?\s*HOSPITALIZACI[ÓO]N\b|\bHOSPITALIZACI[ÓO]N\s*-\s*[A-ZÁÉÍÓÚÑ]/i.test(cabecera053)) {
      res.servicioSolicita = 'HOSPITALIZACION';
    } else if (/\b(?:SERVICIO|AREA)\s*[:.]?\s*CONSULTA\s+EXTERNA\b|\bCONSULTA\s+EXTERNA\s*-\s*[A-ZÁÉÍÓÚÑ]/i.test(cabecera053)) {
      res.servicioSolicita = 'CONSULTA EXTERNA';
    }
  }

  // --- SECCIÓN E OFICIAL: Diagnósticos en formato "DESCRIPCIÓN CIE10 X" O "CIE10 DESCRIPCIÓN" ---
  const dxVistos = new Set();
  const idxSecE = lineas.findIndex(l => /^E\.\s*DIAGN[ÓO]STICO\b/i.test(l));
  if (idxSecE >= 0) {
    for (let i = idxSecE + 1; i < lineas.length && res.diagnosticos.length < 3; i++) {
      const ln = lineas[i];
      if (/^(?:FECHA\b|HORA\b|REFERENCIA\s+JUSTIFICADA|CONTRAREFERENCIA|\d{4}[-\/]\d{2}[-\/]\d{2})/i.test(ln)) break;
      const mTrail = ln.match(/^([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9,.\- ]{4,120}?)\s+([A-TV-Z][0-9]{2}(?:\.?[0-9A-Z]{1,2})?)(?:\s+[X\u2713\u2714])?\s*$/i);
      if (mTrail) {
        const codeNorm = normalizarCie10(mTrail[2]);
        const desc = up(mTrail[1]).replace(/[.,;:]+$/, '').trim();
        if (/^[A-TV-Z]\d{2}[0-9A-Z]{0,2}$/.test(codeNorm) && desc.length >= 4 && !dxVistos.has(codeNorm)) {
          dxVistos.add(codeNorm);
          res.diagnosticos.push({ cie: codeNorm, descripcion: desc });
        }
      }
    }
  }

  // Respaldo genérico "CIE10 DESCRIPCIÓN"
  if (res.diagnosticos.length === 0) {
    const reDx = /\b([A-TV-Z][0-9]{2}(?:\.?[0-9A-Z]{1,2})?)[ \t]+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9,.\- \t]{4,110}?)(?=[ \t]+(?:[A-TV-Z][0-9]{2}\.?[0-9A-Z]?[ \t]+[A-Z]|PRESUNTIVO|DEFINITIVO|CIE\b|OBSERVACIONES|MOTIVO|PRE\b|DEF\b|X\b)|\n|$)/gi;
    let dm;
    const excluirPalabrasDx = /^(?:NO|SI|EN|DE|LA|EL|LOS|LAS|DEL|AL|POR|CON|PARA|QUE|HO|EM|CE|VAL|MANABI|PORTOVIEJO|HOSPITAL|PACIENTE|ARCHIVO|CEDULA|FECHA|HORA|EMERGENCIA|HOSPITALIZACION|PEDIATRIA|CARDIOLOGIA|URGENCIAS)$/i;
    while ((dm = reDx.exec(raw)) !== null) {
      const codeNorm = normalizarCie10(dm[1]);
      if (!/^[A-TV-Z]\d{2}[0-9A-Z]{0,2}$/.test(codeNorm)) continue;
      const desc = up(dm[2]).replace(/[.,;:]+$/, '').trim();
      if (desc.length < 4 || excluirPalabrasDx.test(desc.split(' ')[0])) continue;
      if (/^(?:AÑOS|MESES|DIAS|HORAS|DE\s+LA|DE\s+EDAD|DE\s+OCTUBRE|DE\s+MAYO|DE\s+MARZO|DE\s+ABRIL|DE\s+JUNIO|DE\s+JULIO|DE\s+AGOSTO|DE\s+DICIEMBRE)\b/i.test(desc)) continue;
      if (dxVistos.has(codeNorm)) continue;
      dxVistos.add(codeNorm);
      res.diagnosticos.push({ cie: codeNorm, descripcion: desc });
      if (res.diagnosticos.length >= 3) break;
    }
  }

  // Motivo de derivación (Sección A tiene 2 columnas: 1-5 izquierda, 6-9 derecha).
  // Separar cada ítem "[1-9]." y elegir EXCLUSIVAMENTE el segmento que contiene la "X" marcada.
  const idxMotStart = raw.search(/\bMOTIVO\b/i);
  const idxMotEnd = raw.search(/\bB\.\s*DATOS\s+DEL\s+ESTABLECIMIENTO\b/i);
  const bloqueMotivo = (idxMotStart >= 0 && idxMotEnd > idxMotStart)
    ? raw.slice(idxMotStart, idxMotEnd)
    : raw;
  const segmentosMotivo = bloqueMotivo
    .split(/(?=\b[1-9]\.\s*[A-Za-zÁÉÍÓÚÑáéíóúñ])/g)
    .filter(seg => /^\s*[1-9]\./.test(seg));

  let motivoDetectado = '';
  for (const seg of segmentosMotivo) {
    const primeraLinea = seg.split('\n')[0] || '';
    if (/(?:\s|\.|\[|\()X(?:\s|\]|\)|$)/i.test(primeraLinea)) {
      const mNum = primeraLinea.match(/^\s*([1-9])\./);
      if (mNum) {
        motivoDetectado = mNum[1];
        break;
      }
    }
  }
  if (!motivoDetectado) {
    const mMotivoEtiqueta = bloqueMotivo.match(/MOTIVO(?:\s+DE\s+(?:LA\s+)?(?:REFERENCIA|DERIVACI[ÓO]N))?\s*[:.]?\s+([1-9])\b/i);
    if (mMotivoEtiqueta) motivoDetectado = mMotivoEtiqueta[1];
  }
  if (motivoDetectado) {
    res.motivoCodigo = motivoDetectado;
    res.motivoDescripcion = MOTIVOS_053[motivoDetectado] || '';
  }

  // Observaciones (soporta salto de línea tras "Observaciones:") y códigos CPT genéricos (NO asumir VAL001)
  const mObs = raw.match(/OBSERVACIONES\s*[:.]?\s*\n?([\s\S]{3,350}?)(?=\n(?:REFERENCIA|SNS-MSP|\*\s*Reporte)|$)/i);
  if (mObs) res.observaciones = up(mObs[1]);
  res.codigosProcedimiento = extraerCodigosProcedimiento(raw);
  res.codigoProcedimiento = res.codigosProcedimiento.join(', ');

  // Médico que solicita (respaldo estricto: solo dentro de la etiqueta de firma, nunca "cualquier cédula" del texto)
  if (!res.medicoSolicita) {
    const mMedBlock = raw.match(/(?:M[ÉE]DICO(?:\s+QUE\s+(?:SOLICITA|DERIVA|REMITE))?|PROFESIONAL\s+(?:QUE\s+(?:SOLICITA|DERIVA|REMITE)|RESPONSABLE))\s*[:.]?\s*([A-ZÁÉÍÓÚÑ\s]{6,60}?)(?:\s+(\d{10}))?(?=\n|$|\s+C[ÉE]DULA|\s+FECHA|\s+FIRMA)/i);
    if (mMedBlock) {
      res.medicoSolicita = up(mMedBlock[1]);
      if (mMedBlock[2] && mMedBlock[2] !== res.cedula) res.medicoCedula = mMedBlock[2];
    }
  }

  // Inferir condición de edad real (A/M/D) usando fecha de nacimiento vs fecha 053 si el paciente es menor de 1 año
  if (res.fechaNacimiento && res.fecha053 && res.edad) {
    const fNacD = new Date(`${res.fechaNacimiento}T12:00:00`);
    const fRefD = new Date(`${res.fecha053}T12:00:00`);
    if (!isNaN(fNacD.getTime()) && !isNaN(fRefD.getTime()) && fRefD >= fNacD) {
      const diffDias = Math.floor((fRefD - fNacD) / 86400000);
      if (diffDias < 31) res.condicionEdad = 'D';
      else if (diffDias < 365) res.condicionEdad = 'M';
      else res.condicionEdad = 'A';
    }
  }

  res.alertaAdmision = evaluarActualizacionDatosAdmision053(res);
  return res;
}

/**
 * Detecta si la Form. 053 carece de dirección/teléfono o tiene valores basura/repetidos
 * (ej. 0000000000, 0999999999, 1234567890, S/N, SIN DATO) que exigen actualizar datos en Admisión.
 */
export function evaluarActualizacionDatosAdmision053(parsed053 = {}) {
  const motivos = [];
  const dirRaw = up(parsed053?.residencia || '');
  const telRaw = up(parsed053?.telefono || '');

  // 1. Evaluar dirección / residencia
  const dirPlaceholder = /^(?:|[-_.*\/]+|0+|S\/?D|S\/?N|N\/?A|SIN\s+DATO[S]?|SIN\s+DIRECCI[ÓO]N|NO\s+REGISTRA|NO\s+REFIERE|NO\s+TIENE|DESCONOCID[OA]|NINGUN[OA]|X)$/;
  const dirClean = sinAcentos(dirRaw).replace(/\s+/g, ' ').trim();
  const dirLetras = (dirClean.match(/[A-Z]/g) || []).length;
  if (!dirClean || dirPlaceholder.test(dirClean) || dirLetras < 4 || /\bREFERENCIA\b.*\bDERIVACION\b/.test(dirClean)) {
    motivos.push(dirRaw && !/\bREFERENCIA\b.*\bDERIVACION\b/.test(dirClean) ? `Dirección inválida o incompleta (${dirRaw})` : 'Dirección faltante en la 053');
  }

  // 2. Evaluar teléfono
  const telPlaceholder = /^(?:|[-_.*\/]+|S\/?N|S\/?D|N\/?A|NO\s+TIENE|SIN\s+TELEFONO|NO\s+REGISTRA|NINGUN[OA])$/;
  const digits = telRaw.replace(/\D/g, '');
  if (!telRaw || telPlaceholder.test(sinAcentos(telRaw))) {
    motivos.push('Teléfono faltante en la 053');
  } else if (digits.length < 7) {
    motivos.push(`Teléfono incompleto (${telRaw})`);
  } else if (/^(\d)\1+$/.test(digits) || /(\d)\1{5,}/.test(digits)) {
    motivos.push(`Teléfono con dígitos repetidos (${telRaw})`);
  } else if (/(?:0123456|1234567|2345678|3456789|9876543|8765432|7654321)/.test(digits)) {
    motivos.push(`Teléfono secuencial de relleno (${telRaw})`);
  }

  return {
    requiereActualizacion: motivos.length > 0,
    motivos
  };
}

/**
 * Parsea el texto del Certificado de Calificación de Atención IESS.
 * Calibrado con los 3 formatos reales:
 *  - Seguro General Titular (Afiliado Seguro General Tiempo Completo / Cédula Encontrada en Archivo HL)
 *  - SSC Dependiente (Afiliado Seguro Campesino + tabla Nro | C.I. Acreditador | Nombres | Tipo, deduplicada)
 *  - SSC Titular (Afiliado Seguro Campesino / Jefe de Familia del SSC)
 */
export function parsearTextoCertificadoIess(textoRaw) {
  const raw = String(textoRaw ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const flat = limpio(raw);
  const upFlat = sinAcentos(flat);

  const res = {
    valido: false,
    conCobertura: null,
    fecha: '',
    contingencia: '',
    fechaConsulta: '',
    cedula: '',
    nombre: '',
    tipoAfiliacion: '',
    observacion: '',
    esCampesino: false,
    esDependiente: false,
    esJefeFamiliaSsc: false,
    tipoCoberturaCorreo: '',
    acreditadores: [],
    afiliadoCedula: '',
    afiliadoNombre: '',
    afiliadoTipo: ''
  };

  if (!flat) return res;

  if (/\bSIN\s+COBERTURA\b|\bNO\s+TIENE\s+(?:COBERTURA|DERECHO)\b|\bCESANTE\b/i.test(upFlat)) {
    res.conCobertura = false;
    res.valido = true;
  } else if (/\bCON\s+COBERTURA\s+IESS\b|\bREGISTRADA\s+CON\s+DERECHO\b|\bENCONTRADA\s+EN\s+ARCHIVO\b/i.test(upFlat)) {
    res.conCobertura = true;
    res.valido = true;
  }

  const extraerCampo = (etiquetas) => {
    for (const et of etiquetas) {
      const re = new RegExp(`(?:${et})\\s*[:\\n]+\\s*([^\\n]+)`, 'i');
      const m = raw.match(re);
      if (m && limpio(m[1])) return limpio(m[1]);
    }
    return '';
  };

  res.fecha = normalizarFechaISO(extraerCampo(['Fecha'])) || '';
  res.contingencia = up(extraerCampo(['Contingencia']));
  res.fechaConsulta = up(extraerCampo(['Fecha\\s+de\\s+Consulta']));
  res.cedula = normalizarCedula(extraerCampo(['Identificaci[óo]n\\s+del\\s+Asegurado', 'C[ée]dula']));
  res.nombre = up(extraerCampo(['Apellidos\\s+y\\s+Nombres']));
  res.tipoAfiliacion = up(extraerCampo(['Tipo\\s+de\\s+Afiliaci[óo]n']));
  res.observacion = up(extraerCampo(['Observaci[óo]n']));

  if (res.cedula || res.tipoAfiliacion || res.observacion) {
    res.valido = true;
  }

  // Extraer filas de tabla de Acreditadores y deduplicar por cédula
  const acreditadoresMap = new Map();
  const reAcredLinea = /^\s*\d+\s+(\d{9,10})\s+([A-ZÁÉÍÓÚÑ\s]{5,70}?)\s{2,}(.+?)\s*$/gim;
  const reAcredTab = /^\s*\d+\t+(\d{9,10})\t+([^\t]+)\t+([^\n\t]+)/gim;

  const agregarAcred = (ci, nom, tipo) => {
    const cedNorm = normalizarCedula(ci);
    if (!cedNorm) return;
    if (acreditadoresMap.has(cedNorm)) return;
    acreditadoresMap.set(cedNorm, {
      cedula: cedNorm,
      nombre: up(nom),
      tipo: up(tipo)
    });
  };

  let am;
  while ((am = reAcredTab.exec(raw)) !== null) {
    agregarAcred(am[1], am[2], am[3]);
  }
  if (acreditadoresMap.size === 0) {
    // Fallback tolerante con espacios simples tras "Tipo de Afiliación Acreditador"
    const reAcredSimple = /^\s*\d+\s+(\d{9,10})\s+([A-ZÁÉÍÓÚÑ ]+?)\s+(Jefe\s+de\s+Familia.*|Afiliado.*|Titular.*|Pensionista.*|Jubilado.*)$/gim;
    while ((am = reAcredSimple.exec(raw)) !== null) {
      agregarAcred(am[1], am[2], am[3]);
    }
  }
  if (acreditadoresMap.size === 0) {
    while ((am = reAcredLinea.exec(raw)) !== null) {
      agregarAcred(am[1], am[2], am[3]);
    }
  }

  res.acreditadores = Array.from(acreditadoresMap.values());

  const textoComb = sinAcentos(`${res.tipoAfiliacion} ${res.observacion} ${res.acreditadores.map(a => a.tipo).join(' ')}`);
  res.esCampesino = /\bCAMPESIN|\bSSC\b|SEGURO\s+SOCIAL\s+CAMPESINO/.test(textoComb);
  res.esJefeFamiliaSsc = /JEFE\s+DE\s+FAMILIA/.test(sinAcentos(res.observacion)) || /JEFE\s+DE\s+FAMILIA/.test(sinAcentos(res.tipoAfiliacion));

  const acredDistinto = res.acreditadores.find(a => !res.cedula || a.cedula !== res.cedula);
  const mencionaDependiente = /\bDEPENDIENTE\b|\bHIJ[OA]\b|\bCONYUGE\b|\bC[ÓO]NYUGE\b|\bMENOR\s+DE\s+18\b/.test(textoComb);
  res.esDependiente = Boolean(acredDistinto) || (mencionaDependiente && !res.esJefeFamiliaSsc);

  if (acredDistinto) {
    res.afiliadoCedula = acredDistinto.cedula;
    res.afiliadoNombre = acredDistinto.nombre;
    res.afiliadoTipo = acredDistinto.tipo;
  } else if (!res.esDependiente && res.cedula) {
    res.afiliadoCedula = res.cedula;
    res.afiliadoNombre = res.nombre;
    res.afiliadoTipo = res.tipoAfiliacion;
  }

  // Tipo de cobertura sugerido para el correo (sin asumir "MENOR DE 18 AÑOS" si es dependiente adulto)
  if (res.esCampesino && res.esDependiente) {
    res.tipoCoberturaCorreo = 'DEPENDIENTE DE SEGURO SOCIAL CAMPESINO';
  } else if (res.esCampesino) {
    res.tipoCoberturaCorreo = res.esJefeFamiliaSsc ? 'JEFE DE FAMILIA DEL SSC' : (res.tipoAfiliacion || 'AFILIADO SEGURO CAMPESINO');
  } else if (res.esDependiente) {
    const mencionaMenor = /MENOR\s+DE\s+18/.test(textoComb);
    res.tipoCoberturaCorreo = mencionaMenor ? 'DEPENDIENTE MENOR DE 18 AÑOS' : 'DEPENDIENTE';
  } else if (res.tipoAfiliacion) {
    res.tipoCoberturaCorreo = res.tipoAfiliacion;
  }

  return res;
}

/**
 * Calcula qué documentos debe subir el usuario en el Paso 3 según el resultado del certificado IESS.
 */
export function generarChecklistDocumentos({ esCampesino = false, esDependiente = false, esMenor = false } = {}) {
  const items = [
    {
      id: 'cedula_px',
      titulo: 'Cédula del paciente (anverso y reverso)',
      obligatorio: true,
      grupo: 'cedulas'
    }
  ];

  if (esDependiente || esMenor) {
    items.push({
      id: 'cedula_afiliado',
      titulo: esMenor
        ? 'Cédula del afiliado / padre y madre (anverso y reverso)'
        : 'Cédula del afiliado / acreditador (anverso y reverso)',
      obligatorio: true,
      grupo: 'cedulas'
    });
  }

  if (esCampesino) {
    items.push(
      {
        id: 'carnet_ssc',
        titulo: 'Carnet de Seguro Social Campesino (anverso y reverso)',
        obligatorio: true,
        grupo: 'ssc'
      },
      {
        id: 'comprobante_ssc',
        titulo: 'Último comprobante / factura de pago SSC',
        obligatorio: true,
        grupo: 'ssc'
      }
    );
  }

  return {
    filasCedulasSugeridas: esMenor && esDependiente ? 3 : (esDependiente ? 2 : 1),
    requiereSsc: Boolean(esCampesino),
    items
  };
}

/**
 * Extrae datos desde un objeto guardado en epicrisisFormData (o directamente desde un diccionario id -> valor).
 */
export function extraerDatosDesdeEpicrisis(data = {}) {
  const g = (k) => limpio(data?.[k]);

  const nombrePaciente = up([
    g('primer_apellido'),
    g('segundo_apellido'),
    g('primer_nombre'),
    g('segundo_nombre')
  ].filter(Boolean).join(' '));

  const medNombre = up([
    g('epicrisis_med1_primer_nombre'),
    g('epicrisis_med1_segundo_nombre'),
    g('epicrisis_med1_primer_ape'),
    g('epicrisis_med1_segundo_ape')
  ].filter(Boolean).join(' ')) || up(g('epicrisis_med1_nombre'));

  const sexoRaw = up(g('sexo'));
  const sexo = sexoRaw ? (sexoRaw.startsWith('F') || sexoRaw === 'MUJER' ? 'F' : 'M') : '';

  const diagnosticos = [
    { cie: normalizarCie10(g('epicrisis_cie_principal')), descripcion: up(g('epicrisis_diag_principal')) },
    { cie: normalizarCie10(g('epicrisis_cie_sec_1')), descripcion: up(g('epicrisis_diag_sec_1')) },
    { cie: normalizarCie10(g('epicrisis_cie_sec_2')), descripcion: up(g('epicrisis_diag_sec_2')) }
  ].filter(d => d.cie || d.descripcion);

  return {
    establecimientoOrigen: up(g('establecimiento')),
    subsistema: up(g('institucion')).includes('SEGURIDAD SOCIAL') ? 'IESS' : (up(g('institucion')) || ''),
    // Nunca usar el número de Historia Clínica (H.C.) como cédula del paciente
    cedula: normalizarCedula(g('cedula')),
    hcu: up(g('historia_clinica') || g('epicrisis_hcu')),
    nombrePaciente,
    sexo,
    edad: g('edad_epicrisis') || g('edad'),
    condicionEdad: up(g('condicion_edad_epicrisis') || g('condicion_edad') || 'A').slice(0, 1),
    fechaNacimiento: normalizarFechaISO(g('fecha_nacimiento')),
    fechaAtencion: normalizarFechaISO(g('fecha_atencion') || g('epicrisis_resp_fecha')),
    diagnosticos,
    medicoSolicita: medNombre,
    medicoCedula: normalizarCedula(g('epicrisis_med1_doc')),
    medicoEspecialidad: up(g('epicrisis_med1_esp'))
  };
}

/**
 * Fusiona datos dando prioridad a Epicrisis y completando con 053 + Certificado IESS.
 * Reporta conflictos reales sin sobrescribir silenciosamente (normaliza CIE-10: J18.9 === J189).
 */
export function fusionarDatosDerivacion({ epicrisis = {}, form053 = {}, certIess = {} } = {}) {
  const conflictos = [];
  const comparar = (campo, label, valEpi, val053, normFn = up) => {
    const a = normFn(valEpi);
    const b = normFn(val053);
    if (a && b && a !== b) {
      conflictos.push({ campo, label, valorEpicrisis: valEpi, valor053: val053 });
    }
    return valEpi || val053 || '';
  };

  const dxEpi = Array.isArray(epicrisis.diagnosticos) ? epicrisis.diagnosticos : [];
  const dx053 = Array.isArray(form053.diagnosticos) ? form053.diagnosticos : [];
  const dxPrincipalCie = comparar(
    'ciePrincipal',
    'CIE-10 principal',
    dxEpi[0]?.cie || '',
    dx053[0]?.cie || '',
    normalizarCie10
  );
  const dxPrincipalDesc = dxEpi[0]?.descripcion || dx053[0]?.descripcion || '';
  const dxSec1 = dxEpi[1] || dx053[1] || { cie: '', descripcion: '' };
  const dxSec2 = dxEpi[2] || dx053[2] || { cie: '', descripcion: '' };

  const cedula = comparar('cedula', 'Cédula del paciente', epicrisis.cedula, form053.cedula, normalizarCedula);
  const nombrePaciente = comparar('nombrePaciente', 'Nombre del paciente', epicrisis.nombrePaciente, form053.nombrePaciente, sinAcentos);
  const sexo = comparar('sexo', 'Género', epicrisis.sexo, form053.sexo, (v) => up(v).slice(0, 1));
  const edad = epicrisis.edad || form053.edad || '';
  const condicionEdad = epicrisis.edad ? (epicrisis.condicionEdad || 'A') : (form053.condicionEdad || 'A');

  const fecha053 = form053.fecha053 || epicrisis.fechaAtencion || '';
  const fechaGestion = epicrisis.fechaAtencion || form053.fecha053 || '';

  return {
    datos: {
      cedula,
      nombrePaciente,
      sexo,
      edad,
      condicionEdad,
      fechaNacimiento: epicrisis.fechaNacimiento || form053.fechaNacimiento || '',
      telefono: form053.telefono || '',
      residencia: form053.residencia || '',
      unidadDeriva: epicrisis.establecimientoOrigen || form053.establecimientoOrigen || '',
      subsistema: epicrisis.subsistema || 'IESS',
      fechaInicio053: fecha053,
      hora053: form053.hora053 || '',
      fechaGestion,
      especialidadSolicitada: form053.especialidadSolicitada || '',
      areaSolicita: form053.servicioSolicita || '',
      motivoDerivacion: form053.motivoDescripcion || '',
      codigoProcedimiento: form053.codigoProcedimiento || '',
      // El médico del correo es el que firma el Form. 053 (solo usa Epicrisis como respaldo si la 053 no lo trae)
      medicoSolicita: form053.medicoSolicita || epicrisis.medicoSolicita || '',
      medicoEspecialidad: form053.medicoEspecialidad || epicrisis.medicoEspecialidad || '',
      medicoCedula: form053.medicoCedula || epicrisis.medicoCedula || '',
      diagnosticoPrincipalCie: normalizarCie10(dxPrincipalCie),
      diagnosticoPrincipalDesc: up(dxPrincipalDesc),
      diagnosticoSec1Cie: normalizarCie10(dxSec1.cie),
      diagnosticoSec1Desc: up(dxSec1.descripcion),
      diagnosticoSec2Cie: normalizarCie10(dxSec2.cie),
      diagnosticoSec2Desc: up(dxSec2.descripcion),
      esCampesino: Boolean(certIess.esCampesino),
      esDependiente: Boolean(certIess.esDependiente),
      tipoCobertura: certIess.tipoCoberturaCorreo || '',
      afiliadoCedula: certIess.afiliadoCedula || '',
      afiliadoNombre: certIess.afiliadoNombre || ''
    },
    conflictos
  };
}

/**
 * Construye el nombre/membrete oficial de adjunto:
 *   "APELLIDOS Y NOMBRES – TIPO – DD-MM-YYYY"
 */
export function construirMembreteDerivacion(nombrePx, tipoDoc, fechaIso) {
  const nom = up(nombrePx || 'PACIENTE');
  const tipo = up(tipoDoc || 'REFERENCIA');
  const f = formatearFechaDMY(fechaIso, '-') || formatearFechaDMY(new Date().toISOString().slice(0, 10), '-');
  return `${nom} \u2013 ${tipo} \u2013 ${f}`;
}

export function construirNombreAdjuntoDerivacion(nombrePx, tipoDoc, fechaIso, extension = 'pdf') {
  const base = construirMembreteDerivacion(nombrePx, tipoDoc, fechaIso)
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const ext = String(extension || 'pdf').replace(/^\./, '').toLowerCase();
  return `${base}.${ext}`;
}

export function normalizarSexoAfiliado(sexoRaw) {
  const s = up(sexoRaw);
  if (!s) return '';
  if (s === 'M' || s === 'HOMBRE' || s === 'MASCULINO') return 'MASCULINO';
  if (s === 'F' || s === 'MUJER' || s === 'FEMENINO') return 'FEMENINO';
  return s;
}

/**
 * Construye asunto exacto, fila de 24 columnas, TSV, cuerpo numerado 1..27 y HTML con bordes inline.
 */
export function construirCorreoDerivacion(d = {}) {
  const val = (k) => (d[k] === null || d[k] === undefined ? '' : up(d[k]));
  const area = val('areaSolicita') || 'HOSPITALIZACION';
  const cedulaPx = val('cedula');
  const nombrePx = val('nombrePaciente');
  const edadNum = limpio(d.edad);
  const edadTx = formatearEdadTexto(edadNum, d.condicionEdad || 'A');
  const espSolicitada = val('especialidadSolicitada');
  const espSolicitadaSinParen = espSolicitada.replace(/\s*\([^)]*\)\s*$/g, '').trim();

  const fecha053Dmy = formatearFechaDMY(d.fechaInicio053, '/');
  const fechaGestDmy = formatearFechaDMY(d.fechaGestion || d.fechaInicio053, '/');

  const codProc = val('codigoProcedimiento');
  const nomProc = val('nombreProcedimiento');
  const genero = val('sexo');
  const cedulaAfilRaw = val('afiliadoCedula');
  const nombreAfilRaw = val('afiliadoNombre');
  const afilSexoRaw = val('afiliadoSexo');
  const afilEdadRaw = val('afiliadoEdad');
  const afilRelacionRaw = val('afiliadoRelacion');
  const esMismoPaciente = Boolean(
    (cedulaPx && cedulaAfilRaw && cedulaPx === cedulaAfilRaw) ||
    (d.esDependiente === false && cedulaPx && !cedulaAfilRaw)
  );
  const cedulaAfil = esMismoPaciente ? (cedulaAfilRaw || cedulaPx) : cedulaAfilRaw;
  const nombreAfil = esMismoPaciente ? (nombreAfilRaw || nombrePx) : nombreAfilRaw;
  const unidadDeriva = val('unidadDeriva');
  const espQueSolicita = val('especialidadQueSolicita');
  const medicoSolicita = val('medicoSolicita');
  const medicoEsp = val('medicoEspecialidad');
  const medProfesionalTexto = [medicoSolicita, medicoEsp].filter(Boolean).join(' - ');
  const subsistema = val('subsistema') || 'IESS';
  const motivo = val('motivoDerivacion');
  const requerimiento = val('requerimientoSolicitado') || nomProc;
  const tipoReq = val('tipoRequerimiento') || area;
  const cie1 = normalizarCie10(d.diagnosticoPrincipalCie);
  const desc1 = val('diagnosticoPrincipalDesc');
  const cie2 = normalizarCie10(d.diagnosticoSec1Cie);
  const desc2 = val('diagnosticoSec1Desc');
  const cie3 = normalizarCie10(d.diagnosticoSec2Cie);
  const desc3 = val('diagnosticoSec2Desc');
  const tipoSeguro = val('tipoCobertura');
  const nivelAtencion = val('nivelAtencion') || 'III';
  const valida = val('profesionalValida') || medicoSolicita;
  const afilSexo = esMismoPaciente ? (afilSexoRaw || normalizarSexoAfiliado(genero)) : afilSexoRaw;
  const afilEdad = esMismoPaciente ? (afilEdadRaw || edadTx) : afilEdadRaw;
  const afilRelacion = esMismoPaciente ? (afilRelacionRaw || 'EL O ELLA MISMO') : afilRelacionRaw;
  const jefeServicio = val('jefeServicio');

  const condEdad = up(d.condicionEdad || 'A').slice(0, 1);
  // En tabla y cuerpo: si es menor de 1 año (M/D/H), mostrar SIEMPRE la unidad para evitar confundir 8 meses con 8 años
  const edadTablaYCuerpo = edadNum ? (condEdad !== 'A' ? edadTx : edadNum) : '';

  const asunto = `${area} ++++++++++++++++++++++++++++++++++${cedulaPx} ${nombrePx} ${edadTx} QUE REQUIERE DE MANEJO POR ${espSolicitadaSinParen || espSolicitada}`.replace(/\s{2,}/g, ' ').trim();

  const filaTabla = [
    codProc,
    nomProc,
    cedulaPx,
    nombrePx,
    edadTablaYCuerpo,
    genero,
    cedulaAfil,
    nombreAfil,
    unidadDeriva,
    fecha053Dmy,
    fechaGestDmy,
    espQueSolicita,
    medicoSolicita,
    subsistema,
    motivo,
    requerimiento,
    tipoReq,
    area,
    espSolicitadaSinParen || espSolicitada,
    cie1,
    tipoSeguro,
    nivelAtencion,
    valida,
    desc1
  ].map(v => String(v ?? '').trim().toUpperCase());

  const tsvSafe = (s) => String(s ?? '').replace(/[\t\r\n]+/g, ' ').trim().toUpperCase();
  const tablaTsv = [
    HEADERS_TABLA_DERIVACION.map(tsvSafe).join('\t'),
    filaTabla.map(tsvSafe).join('\t')
  ].join('\n');

  const servicioCpt = [
    codProc ? `COD: ${codProc}` : '',
    espSolicitadaSinParen || '',
    nomProc ? `\n${nomProc}` : ''
  ].filter(Boolean).join(' ').trim();

  const dxLinea = (cie, desc) => [cie, desc].filter(Boolean).join(' ').trim();

  const lineasCuerpo = [
    'Cordial saludo.',
    'Por medio del presente solicito autorización para:',
    'Paciente:',
    `1 Apellidos y Nombres del/ la paciente: ${nombrePx}`,
    `2 Cédula de identidad del/ la paciente: ${cedulaPx}`,
    `3 Tipo de Cobertura: ${tipoSeguro}`,
    `4 Genero: ${genero}`,
    `5 Edad: ${edadTablaYCuerpo}`,
    `6 Diagnóstico Principal y código CIE 10: ${dxLinea(cie1, desc1)}`,
    `7 Diagnostico secundario y código CIE 10: ${dxLinea(cie2, desc2)}`,
    `8 Diagnóstico terciario y código CIE 10: ${dxLinea(cie3, desc3)}`,
    `9 Especialidad solicitada: ${espSolicitada}`,
    `10 Servicio(s) solicitado(s) con su respectivo código CPT: ${servicioCpt}`,
    `11 Area que solicita: ${area}`,
    `12 Motivo de derivacion: ${motivo}`,
    `13 Requerimiento Solicitado: ${requerimiento}`,
    `14 Tipo de Requerimiento: ${tipoReq}`,
    `15 Institución que deriva/remite: ${unidadDeriva}`,
    `16 Profesional que deriva/Especialidad: ${medProfesionalTexto}`,
    `17 Subsistema que pertence el paciente: ${subsistema}`,
    `18 Profesional que valida la derivacion: ${valida}`,
    `19 Fecha de inicio de gestion (053): ${fecha053Dmy}`,
    '21 AFILIADO:',
    `22 Apellidos y Nombres: ${nombreAfil}`,
    `23 Cédula de identidad: ${cedulaAfil}`,
    `24 Sexo: ${afilSexo}`,
    `25 Edad: ${afilEdad}`,
    `26 Relación con el paciente: ${afilRelacion}`,
    `27 Profesional Jefe de servicio: ${jefeServicio}`
  ];

  const cuerpoTexto = lineasCuerpo.join('\n');

  const thBase = 'border:1px solid black;padding:5px;text-align:center;vertical-align:middle;background-color:rgb(242,242,242);color:#000000;font-family:Arial,sans-serif;font-weight:bold;font-size:11px;';
  const tdBase = 'border:1px solid black;padding:5px;vertical-align:top;background-color:#FFFFFF;color:#000000;font-family:Arial,sans-serif;font-size:11px;';
  const tablaHtml = `<table border="1" cellspacing="0" cellpadding="5" style="border-collapse:collapse;width:4200px;table-layout:fixed;font-family:Arial,sans-serif;font-size:11px;color:#000000;background-color:#FFFFFF;margin-bottom:14px;">` +
    `<thead><tr>${HEADERS_TABLA_DERIVACION.map((h, i) => `<th bgcolor="#F2F2F2" align="center" valign="middle" style="${thBase}width:${ANCHOS_TABLA_DERIVACION[i] || 150}px;">${escapeHtml(h.toUpperCase())}</th>`).join('')}</tr></thead>` +
    `<tbody><tr>${filaTabla.map(v => `<td bgcolor="#FFFFFF" valign="top" style="${tdBase}">${escapeHtml(String(v ?? '').toUpperCase())}</td>`).join('')}</tr></tbody>` +
    `</table>`;

  const cuerpoHtmlLines = lineasCuerpo.map(l => escapeHtml(l)).join('<br>');
  const cuerpoHtml = `${tablaHtml}<div style="font-family:Arial,sans-serif;font-size:13px;line-height:1.45;color:#000000;">${cuerpoHtmlLines}</div>`;

  return {
    asunto,
    headersTabla: HEADERS_TABLA_DERIVACION.slice(),
    filaTabla,
    tablaTsv,
    tablaHtml,
    cuerpoTexto,
    cuerpoHtml
  };
}
