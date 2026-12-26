// js/epiUtils.js
// Utilidades compartidas y caché en memoria de plantillas para exportación EPI (PDF y Excel)

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parsearFechaISOEstricta(fechaStr) {
  if (!fechaStr) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fechaStr).trim());
  if (!m) return null;
  const ano = parseInt(m[1], 10);
  const mes = parseInt(m[2], 10);
  const dia = parseInt(m[3], 10);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const date = new Date(ano, mes - 1, dia);
  if (isNaN(date.getTime()) || date.getFullYear() !== ano || date.getMonth() !== mes - 1 || date.getDate() !== dia) {
    return null;
  }
  return { ano, mes, dia, date };
}

export function obtenerFechaLocalISO(d = new Date()) {
  const fecha = d instanceof Date ? d : new Date(d);
  if (isNaN(fecha.getTime())) return '';
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const day = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function calcularSemanaEpidemiologica(fechaStr) {
  const parsed = parsearFechaISOEstricta(fechaStr);
  if (!parsed) return '';
  const ano = parsed.ano;
  const mes = parsed.mes - 1;
  const dia = parsed.dia;
  const fecha = parsed.date;

  // Norma CDC / OPS / MSP Ecuador (Semana Epidemiológica):
  // La semana corre de domingo a sábado.
  // La SE 1 es la primera semana del año que contiene al menos 4 días del año (contiene el 4 de enero).
  const dow = fecha.getDay(); // 0: domingo, ..., 6: sábado
  const startOfWeek = new Date(ano, mes, dia - dow); // domingo de esta semana
  const wednesday = new Date(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate() + 3);
  const epiYear = wednesday.getFullYear();

  // Semana 1 del año epidemiológico: domingo de la semana que contiene el 4 de enero
  const jan4 = new Date(epiYear, 0, 4);
  const jan4Dow = jan4.getDay();
  const startOfEpiYear = new Date(epiYear, 0, 4 - jan4Dow);

  const diffDays = Math.round((startOfWeek.getTime() - startOfEpiYear.getTime()) / (24 * 60 * 60 * 1000));
  const weekNum = Math.floor(diffDays / 7) + 1;
  return weekNum > 0 ? String(weekNum) : '1';
}

export function splitDireccion(dir, maxChars = 45) {
  if (!dir) return { l1: '', l2: '' };
  const str = String(dir).trim();
  if (str.length <= maxChars) return { l1: str, l2: '' };
  // Para direcciones muy largas (>1.8x), equilibrar ambas líneas para evitar texto diminuto en línea 2
  const targetBreak = str.length > maxChars * 1.8 ? Math.ceil(str.length / 2) : maxChars;
  let breakPoint = str.lastIndexOf(' ', targetBreak);
  if (breakPoint <= 0 || breakPoint < targetBreak * 0.4) {
    breakPoint = str.indexOf(' ', targetBreak);
    if (breakPoint === -1) breakPoint = targetBreak;
  }
  const l1 = str.substring(0, breakPoint).trim();
  const l2 = str.substring(breakPoint).trim();
  return { l1, l2 };
}

export function sanitizePdfText(val) {
  return String(val ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function calcularEdadExacta(fechaNacStr, fechaRefStr) {
  const nacP = parsearFechaISOEstricta(fechaNacStr);
  if (!nacP) return { anos: '', meses: '', dias: '' };
  const refStr = String(fechaRefStr || '').trim() || obtenerFechaLocalISO();
  const refP = parsearFechaISOEstricta(refStr);
  if (!refP) return { anos: '', meses: '', dias: '' };
  const nac = nacP.date;
  const ref = refP.date;
  if (ref < nac) {
    return { anos: '', meses: '', dias: '' };
  }
  let a = ref.getFullYear() - nac.getFullYear();
  let m = ref.getMonth() - nac.getMonth();
  let d = ref.getDate() - nac.getDate();
  if (d < 0) {
    m--;
    d += new Date(ref.getFullYear(), ref.getMonth(), 0).getDate();
  }
  if (m < 0) { a--; m += 12; }
  return {
    anos: String(Math.max(0, a)),
    meses: String(Math.max(0, m)),
    dias: String(Math.max(0, d))
  };
}

export function dividirTextoPorPalabras(texto, numLineas, maxCharsPorLinea) {
  const limpio = String(texto || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!limpio) return [];
  const palabras = limpio.split(' ');
  const lineas = [];
  let actual = '';

  for (let i = 0; i < palabras.length; i++) {
    const pal = palabras[i];
    const candidato = actual ? `${actual} ${pal}` : pal;
    if (candidato.length <= maxCharsPorLinea || !actual) {
      actual = candidato.slice(0, maxCharsPorLinea);
    } else {
      lineas.push(actual);
      if (lineas.length >= numLineas) return lineas.slice(0, numLineas);
      actual = pal.slice(0, maxCharsPorLinea);
    }
  }
  if (actual && lineas.length < numLineas) lineas.push(actual);
  return lineas.slice(0, numLineas);
}

let _cacheEpiPdfBytes = null;
let _cacheEpiGeneralPdfBytes = null;
let _cacheEpiXlsxBytes = null;
let _cacheEpiGeneralXlsxBytes = null;
let _cacheTbPdfBytes = null;

export function esFormatoRodriguezZambrano(establecimiento) {
  const norm = String(establecimiento || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  return norm.includes('RODRIGUEZ ZAMBRANO');
}

export async function obtenerBytesPlantilla(url, tipoCache) {
  if (tipoCache === 'epi_pdf' && _cacheEpiPdfBytes) return _cacheEpiPdfBytes;
  if (tipoCache === 'epi_general_pdf' && _cacheEpiGeneralPdfBytes) return _cacheEpiGeneralPdfBytes;
  if (tipoCache === 'epi_xlsx' && _cacheEpiXlsxBytes) return _cacheEpiXlsxBytes;
  if (tipoCache === 'epi_general_xlsx' && _cacheEpiGeneralXlsxBytes) return _cacheEpiGeneralXlsxBytes;
  if (tipoCache === 'tb_pdf' && _cacheTbPdfBytes) return _cacheTbPdfBytes;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`No se encontró la plantilla (${url}) en el servidor.`);
  }
  const buf = await res.arrayBuffer();
  if (tipoCache === 'epi_pdf') _cacheEpiPdfBytes = buf;
  if (tipoCache === 'epi_general_pdf') _cacheEpiGeneralPdfBytes = buf;
  if (tipoCache === 'epi_xlsx') _cacheEpiXlsxBytes = buf;
  if (tipoCache === 'epi_general_xlsx') _cacheEpiGeneralXlsxBytes = buf;
  if (tipoCache === 'tb_pdf') _cacheTbPdfBytes = buf;
  return buf;
}

const DISTRITOS_MANABI = {
  'PORTOVIEJO': '13D01', 'MANTA': '13D02', 'MONTECRISTI': '13D02', 'JARAMIJO': '13D02',
  'JIPIJAPA': '13D03', 'PUERTO LOPEZ': '13D03', 'PAJAN': '13D09',
  'SANTA ANA': '13D04', '24 DE MAYO': '13D04', 'OLMEDO': '13D04',
  'EL CARMEN': '13D05', 'BOLIVAR': '13D06', 'JUNIN': '13D06',
  'CHONE': '13D07', 'FLAVIO ALFARO': '13D07', 'PICHINCHA': '13D08',
  'PEDERNALES': '13D10', 'JAMA': '13D10', 'SUCRE': '13D11', 'SAN VICENTE': '13D11',
  'ROCAFUERTE': '13D12', 'TOSAGUA': '13D12'
};

const ZONAS_POR_PROVINCIA = {
  'CARCHI': 'ZONA 1', 'ESMERALDAS': 'ZONA 1', 'IMBABURA': 'ZONA 1', 'SUCUMBIOS': 'ZONA 1',
  'NAPO': 'ZONA 2', 'ORELLANA': 'ZONA 2',
  'CHIMBORAZO': 'ZONA 3', 'COTOPAXI': 'ZONA 3', 'PASTAZA': 'ZONA 3', 'TUNGURAHUA': 'ZONA 3',
  'MANABI': 'ZONA 4', 'SANTO DOMINGO DE LOS TSACHILAS': 'ZONA 4',
  'BOLIVAR': 'ZONA 5', 'GALAPAGOS': 'ZONA 5', 'LOS RIOS': 'ZONA 5', 'SANTA ELENA': 'ZONA 5',
  'AZUAY': 'ZONA 6', 'CANAR': 'ZONA 6', 'MORONA SANTIAGO': 'ZONA 6',
  'EL ORO': 'ZONA 7', 'LOJA': 'ZONA 7', 'ZAMORA CHINCHIPE': 'ZONA 7'
};

function normSinTildes(val) {
  return String(val || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
}

export function obtenerZonaDistritoPorUbicacion(provincia, canton) {
  const prov = normSinTildes(provincia);
  const cant = normSinTildes(canton);
  if (!prov) return { zona: '', distrito: '' };

  if (prov === 'MANABI') {
    return { zona: 'ZONA 4', distrito: DISTRITOS_MANABI[cant] || '' };
  }
  if (prov === 'SANTO DOMINGO DE LOS TSACHILAS') {
    return { zona: 'ZONA 4', distrito: cant === 'LA CONCORDIA' ? '23D03' : '23D01 / 23D02' };
  }
  if (prov === 'SANTA ELENA') {
    return { zona: 'ZONA 5', distrito: '24D01 / 24D02' };
  }
  if (prov === 'PICHINCHA') {
    return { zona: cant === 'QUITO' ? 'ZONA 9' : 'ZONA 2', distrito: '' };
  }
  if (prov === 'GUAYAS') {
    const esZona8 = cant === 'GUAYAQUIL' || cant === 'SAMBORONDON' || cant === 'DURAN';
    return { zona: esZona8 ? 'ZONA 8' : 'ZONA 5', distrito: '' };
  }
  return { zona: ZONAS_POR_PROVINCIA[prov] || '', distrito: '' };
}

const PARTICULAS_NOMBRE_COMPUESTO = new Set([
  'DE', 'DEL', 'LA', 'LAS', 'LOS', 'SAN', 'SANTA', 'SANTO',
  'MC', 'MAC', 'VON', 'VAN', 'DA', 'DAS', 'DO', 'DOS', 'DI', 'EL', 'AL'
]);

export function dividirNombreEnCuatro(nombreCompleto) {
  const words = String(nombreCompleto || '').trim().toUpperCase().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  if (words.length === 0) return { ape1: '', ape2: '', nom1: '', nom2: '' };

  const grupos = [];
  let buf = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    buf.push(w);
    if (PARTICULAS_NOMBRE_COMPUESTO.has(w) && i < words.length - 1) {
      continue;
    }
    grupos.push(buf.join(' '));
    buf = [];
  }
  if (buf.length > 0) grupos.push(buf.join(' '));

  if (grupos.length === 1) return { ape1: grupos[0], ape2: '', nom1: '', nom2: '' };
  if (grupos.length === 2) return { ape1: grupos[0], ape2: '', nom1: grupos[1], nom2: '' };
  if (grupos.length === 3) return { ape1: grupos[0], ape2: grupos[1], nom1: grupos[2], nom2: '' };
  return { ape1: grupos[0], ape2: grupos[1], nom1: grupos[2], nom2: grupos.slice(3).join(' ') };
}

/**
 * Extrae datos demográficos del bloque copiado desde AS400 (ej. pantalla IRME90).
 */
export function parsearBloquePacienteAS400(textoRaw = '') {
  const txt = String(textoRaw || '')
    .replace(/[\u00A0\t]+/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  if (!txt.trim()) return null;

  const tieneMarcador = /\b(?:Paciente\.*\s*:|H\.?\s*C\.?\s*:|F\.?\s*Nac|G[eé]nero\s*:|M[eé]dico\.*\s*:)/i.test(txt);
  if (!tieneMarcador) return null;

  let cedula = '';
  let nombreCompleto = '';
  const mPac = txt.match(/Paciente\.?\s*:\s*(?:[A-Z]\s+)?(\d{9,13})?\s*([A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ\s.'-]{2,}?)(?=\s+H\.?\s*C\.?\s*:|\n|$)/i);
  if (mPac) {
    cedula = (mPac[1] || '').trim();
    nombreCompleto = (mPac[2] || '').replace(/\s+/g, ' ').trim().toUpperCase();
  }
  if (!cedula) {
    const mCed = txt.match(/(?:Paciente\.?\s*:\s*(?:[A-Z]\s+)?|C[eé]dula\s*:?\s*)(\d{10})\b/i);
    if (mCed) cedula = mCed[1];
  }

  let historiaClinica = '';
  const mHc = txt.match(/H\.?\s*C\.?\s*:\s*(\d{3,12})/i);
  if (mHc) historiaClinica = mHc[1].trim();

  let sexo = '';
  const mSex = txt.match(/(?:G[eé]nero|Sexo)\s*:\s*([MF]|MUJER|HOMBRE|FEMENINO|MASCULINO)\b/i);
  if (mSex) {
    const rawSex = mSex[1].toUpperCase();
    if (rawSex === 'F' || rawSex === 'MUJER' || rawSex === 'FEMENINO') sexo = 'FEMENINO';
    else if (rawSex === 'M' || rawSex === 'HOMBRE' || rawSex === 'MASCULINO') sexo = 'MASCULINO';
  }

  let fechaNacimiento = '';
  const mFnIso = txt.match(/F\.?\s*Nac\.?\s*:?\s*(\d{4})[\/\-](\d{2})[\/\-](\d{2})/i);
  const mFnLat = txt.match(/F\.?\s*Nac\.?\s*:?\s*(\d{2})[\/\-](\d{2})[\/\-](\d{4})/i);
  if (mFnIso) {
    fechaNacimiento = `${mFnIso[1]}-${mFnIso[2]}-${mFnIso[3]}`;
  } else if (mFnLat) {
    fechaNacimiento = `${mFnLat[3]}-${mFnLat[2]}-${mFnLat[1]}`;
  }

  let fechaAtencion = '';
  let horaAtencion = '';
  const mAt = txt.match(/\bF\s*:\s*(\d{4})[\/\-](\d{2})[\/\-](\d{2})(?:\s+(\d{1,2}:\d{2}))?/i);
  if (mAt) {
    fechaAtencion = `${mAt[1]}-${mAt[2]}-${mAt[3]}`;
    if (mAt[4]) {
      const [hh, mm] = mAt[4].split(':');
      horaAtencion = `${hh.padStart(2, '0')}:${mm}`;
    }
  }

  let edad = '';
  let condicionEdad = '';
  const mEdad = txt.match(/Edad\s*:\s*(\d+)\s*(años?|a\b|mes(?:es)?|m\b|d[ií]as?|d\b|horas?|h\b)?/i);
  if (mEdad) {
    edad = mEdad[1];
    const u = (mEdad[2] || 'A').toUpperCase();
    if (u.startsWith('H')) condicionEdad = 'H';
    else if (u.startsWith('D')) condicionEdad = 'D';
    else if (u.startsWith('M')) condicionEdad = 'M';
    else condicionEdad = 'A';
  }

  let medicoCodigoMt = '';
  let medicoCedula = '';
  let medicoNombre = '';
  const mMed = txt.match(/M[eé]dico\.*\s*:\s*(?:([A-Z]{2,3}\d[A-Z0-9]*)\s+)?(?:(\d{6,13})\s+)?([A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ\s.'-]{2,}?)(?=\s+F\s*:|\n|$)/i);
  if (mMed) {
    medicoCodigoMt = (mMed[1] || '').trim().toUpperCase();
    medicoCedula = (mMed[2] || '').trim();
    medicoNombre = (mMed[3] || '').replace(/\s+/g, ' ').trim().toUpperCase();
  }
  const medPartes = medicoNombre ? dividirNombreEnCuatro(medicoNombre) : { ape1: '', ape2: '', nom1: '', nom2: '' };

  const partes = dividirNombreEnCuatro(nombreCompleto);
  if (!cedula && !historiaClinica && !nombreCompleto && !fechaNacimiento && !sexo && !medicoNombre && !fechaAtencion) {
    return null;
  }

  return {
    cedula,
    historiaClinica,
    nombreCompleto,
    primerApellido: partes.ape1,
    segundoApellido: partes.ape2,
    primerNombre: partes.nom1,
    segundoNombre: partes.nom2,
    sexo,
    fechaNacimiento,
    fechaAtencion,
    horaAtencion,
    edad,
    condicionEdad,
    medicoCodigoMt,
    medicoCedula,
    medicoNombre,
    medicoPrimerApellido: medPartes.ape1,
    medicoSegundoApellido: medPartes.ape2,
    medicoPrimerNombre: medPartes.nom1,
    medicoSegundoNombre: medPartes.nom2
  };
}

export function resumirVacunasMarcadas(datosObj) {
  const tabla = [
    ['bcg', 'BCG'], ['hb', 'HB'], ['rota', 'ROTA'], ['opv', 'OPV'],
    ['penta', 'PENTA'], ['influenza', 'INFLUENZA'], ['neumococo_conj', 'NEUMOCOCO CONJ.'],
    ['sr', 'SR'], ['fa', 'FA'], ['dt', 'DT'], ['dpt', 'DPT'],
    ['dt_adulto', 'd-T'], ['srp', 'SRP'], ['varicela', 'VARICELA'],
    ['neumococo_poli', 'NEUMOCOCO POLI.']
  ];
  const seleccionadas = [];
  tabla.forEach(([k, label]) => {
    if (datosObj[k]) seleccionadas.push(label);
  });
  const otras = String(datosObj.otras_vacunas || '').trim().toUpperCase();
  if (otras) seleccionadas.push(otras);
  return seleccionadas.join(', ');
}

export function resumirFactoresHepatitis(datosObj) {
  const factores = [
    ['hep_fr_madre_vhb', 'HIJO MADRE VHB'],
    ['hep_fr_transfusiones', 'TRANSFUSIONES'],
    ['hep_fr_hemodialisis', 'HEMODIÁLISIS'],
    ['hep_fr_trasplante', 'TRASPLANTE ÓRGANOS'],
    ['hep_fr_drogas', 'DROGAS IV'],
    ['hep_fr_tatuajes', 'TATUAJES/PIERCING'],
    ['hep_fr_sexo_hombres', 'SEXO CON HOMBRES'],
    ['hep_fr_sexo_mujeres', 'SEXO CON MUJERES'],
    ['hep_fr_sexo_hm', 'SEXO H Y M'],
    ['hep_fr_pinchazos', 'PINCHAZOS/CORTE'],
    ['hep_fr_cepillos', 'CEPILLOS/AFEITADORAS'],
    ['hep_fr_madre_vhc', 'HIJO MADRE VHC'],
    ['hep_fr_cirugias', 'CIRUGÍAS'],
    ['hep_fr_dentales', 'PROC. DENTALES'],
    ['hep_mt_materno', 'TRANS. MATERNO-INFANTIL'],
    ['hep_mt_horizontal', 'TRANS. HORIZONTAL'],
    ['hep_mt_sexual', 'TRANS. SEXUAL'],
    ['hep_mt_transfusiones', 'TRANS. TRANSFUSIONES'],
    ['hep_mt_percutanea', 'TRANS. PERCUTÁNEA'],
    ['hep_mt_nosocomial', 'TRANS. NOSOCOMIAL']
  ];
  const marcados = [];
  factores.forEach(([k, lbl]) => {
    if (datosObj[k]) marcados.push(lbl);
  });
  const txt = String(datosObj.hep_otros_txt || '').trim().toUpperCase();
  if (txt) marcados.push(txt);
  return marcados.join(', ');
}

export function envolverLineasEstricto(texto, maxLineas, maxCharsPorLinea) {
  const limpio = String(texto || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!limpio) return [];
  const palabras = limpio.split(' ');
  const lineas = [];
  let actual = '';
  for (let i = 0; i < palabras.length; i++) {
    let pal = palabras[i];
    if (pal.length > maxCharsPorLinea) {
      if (actual) {
        lineas.push(actual);
        actual = '';
        if (lineas.length >= maxLineas) break;
      }
      while (pal.length > maxCharsPorLinea && lineas.length < maxLineas) {
        lineas.push(pal.slice(0, maxCharsPorLinea));
        pal = pal.slice(maxCharsPorLinea);
      }
      actual = pal;
      continue;
    }
    const cand = actual ? `${actual} ${pal}` : pal;
    if (cand.length <= maxCharsPorLinea) {
      actual = cand;
    } else {
      lineas.push(actual);
      actual = pal;
      if (lineas.length >= maxLineas) {
        actual = '';
        break;
      }
    }
  }
  if (actual && lineas.length < maxLineas) lineas.push(actual);
  return lineas.slice(0, maxLineas);
}

export function prepararContextoEpiGeneral(datosObj) {
  const up = (v) => String(v || '').trim().toUpperCase();
  const splitDate = (dStr) => {
    const p = parsearFechaISOEstricta(dStr);
    if (!p) return { dia: '', mes: '', ano: '', diaPad: '', mesPad: '' };
    return {
      dia: String(p.dia),
      mes: String(p.mes),
      ano: String(p.ano),
      diaPad: String(p.dia).padStart(2, '0'),
      mesPad: String(p.mes).padStart(2, '0')
    };
  };

  const { anos: edadAnos, meses: edadMeses, dias: edadDias } = calcularEdadExacta(datosObj.fecha_nacimiento, datosObj.fecha_atencion);

  const instUp = up(datosObj.institucion);
  const estabUp = up(datosObj.establecimiento);
  const provEstUp = up(datosObj.prov_establecimiento);
  const cantEstUp = up(datosObj.canton_establecimiento);
  const parrEstUp = up(datosObj.parroquia_establecimiento);

  const zdFallback = obtenerZonaDistritoPorUbicacion(provEstUp, cantEstUp);
  const zonaRaw = up(datosObj.tb_zona) || up(zdFallback.zona);
  const zonaNum = zonaRaw.replace(/^ZONA\s*/i, '').trim();
  const distrito = up(datosObj.tb_distrito) || up(zdFallback.distrito);

  const sexoUp = up(datosObj.sexo);
  const embUp = sexoUp === 'MASCULINO' ? 'NO' : up(datosObj.embarazada);
  const semGest = (sexoUp !== 'MASCULINO' && embUp === 'SI') ? String(datosObj.semanas_gestacion || '').trim() : '';

  const todosContactos = [...(datosObj.contactos || []), ...(datosObj.contactos_12_14 || [])].slice(0, 12);
  let totalSintomaticos = 0;
  todosContactos.forEach(c => { if (up(c?.enfermo) === 'SI') totalSintomaticos++; });

  const provRes = up(datosObj.prov_residencia);
  const cantRes = up(datosObj.canton_residencia);
  const parrRes = up(datosObj.parroquia_residencia);
  const dirRes = up(datosObj.direccion);
  const paisRes = (provRes || cantRes || parrRes || dirRes) ? 'ECUADOR' : '';

  const viajeSi = up(datosObj.realizo_viaje) === 'SI';
  const lugarViajeUp = up(datosObj.lugar_viaje);
  const modoProb = up(datosObj.lugar_probable_modo || 'AUTO');
  let paisProb = '';
  let provProb = '';
  let cantProb = '';
  let parrProb = '';
  let dirProb = '';
  if (modoProb === 'MANUAL') {
    provProb = up(datosObj.prov_probable);
    cantProb = up(datosObj.canton_probable);
    parrProb = up(datosObj.parroquia_probable);
    const dirProbBase = up(datosObj.dir_probable);
    paisProb = up(datosObj.pais_probable) || ((provProb || cantProb || parrProb || dirProbBase) ? 'ECUADOR' : '');
    dirProb = [dirProbBase, parrProb].filter(Boolean).join(' - ');
  } else if (modoProb === 'DOMICILIO' || (modoProb === 'AUTO' && !viajeSi)) {
    paisProb = paisRes;
    provProb = provRes;
    cantProb = cantRes;
    parrProb = parrRes;
    dirProb = [dirRes, parrRes].filter(Boolean).join(' - ');
  }

  const condEgUp = up(datosObj.condicion_egreso);
  const esFallecido = condEgUp === 'FALLECIDO' || condEgUp === 'MUERTO';
  const hepFactoresResumen = resumirFactoresHepatitis(datosObj);

  const repNomSeparado = {
    ape1: up(datosObj.rep_primer_apellido),
    ape2: up(datosObj.rep_segundo_apellido),
    nom1: up(datosObj.rep_primer_nombre),
    nom2: up(datosObj.rep_segundo_nombre)
  };
  const tieneRepSeparado = Boolean(repNomSeparado.ape1 || repNomSeparado.ape2 || repNomSeparado.nom1 || repNomSeparado.nom2);
  const repNomParts = tieneRepSeparado ? repNomSeparado : dividirNombreEnCuatro(datosObj.nombre_madre);
  const repNombreCompleto = tieneRepSeparado
    ? [repNomParts.ape1, repNomParts.ape2, repNomParts.nom1, repNomParts.nom2].filter(Boolean).join(' ')
    : up(datosObj.nombre_madre);
  const hospUp = up(datosObj.hospitalizado);
  const hcEfectiva = hospUp === 'SI' ? (up(datosObj.hc_hosp) || up(datosObj.historia_clinica)) : '';

  return {
    up,
    ced: String(datosObj.cedula || '').trim(),
    cedRep: String(datosObj.cedula_representante || '').trim(),
    hc: String(datosObj.historia_clinica || '').trim(),
    ape1: up(datosObj.primer_apellido),
    ape2: up(datosObj.segundo_apellido),
    nom1: up(datosObj.primer_nombre),
    nom2: up(datosObj.segundo_nombre),
    repNomParts,
    repNombreCompleto,
    hcEfectiva,
    fn: splitDate(datosObj.fecha_nacimiento),
    fa: splitDate(datosObj.fecha_atencion),
    fs: splitDate(datosObj.fecha_inicio_sintomas),
    fr: splitDate(datosObj.fecha_sintoma_relevante),
    fh: splitDate(datosObj.fecha_hosp),
    ff: splitDate(datosObj.fecha_fallecimiento),
    fv: splitDate(datosObj.fecha_ultima_dosis),
    fvd: splitDate(datosObj.fecha_desde),
    fvh: splitDate(datosObj.fecha_hasta),
    fc: splitDate(datosObj.fecha_contacto),
    fm: splitDate(datosObj.fecha_muestra),
    edadAnos,
    edadMeses,
    edadDias,
    semanaEpi: calcularSemanaEpidemiologica(datosObj.fecha_inicio_sintomas || datosObj.fecha_atencion),
    instUp,
    estabUp,
    provEstUp,
    cantEstUp,
    parrEstUp,
    zonaNum,
    distrito,
    medicoNombre: up(datosObj.medico_tratante),
    medicoCargo: up(datosObj.medico_cargo || 'MEDICO'),
    sexoUp,
    embUp,
    semGest,
    paisRes,
    provRes,
    cantRes,
    parrRes,
    dirRes,
    dirCompletaRes: [dirRes, parrRes].filter(Boolean).join(' - '),
    paisProb,
    provProb,
    cantProb,
    parrProb,
    dirProb,
    viajeSi,
    lugarViajeUp,
    condEgUp,
    esFallecido,
    hospUp,
    uciUp: up(datosObj.ingreso_uci),
    redPrivUp: up(datosObj.hospital_red_privada),
    muestraSi: up(datosObj.muestra) === 'SI',
    resUp: up(datosObj.resultado),
    confUp: up(datosObj.confirmado_por),
    tipoCasoUp: normSinTildes(datosObj.tipo_caso),
    tipoBroteUp: up(datosObj.tipo_caso_brote),
    expNinguno: Boolean(datosObj.exp_ninguno),
    procAguaVal: datosObj.procedencia_agua === 'Otro' ? up(datosObj.procedencia_agua_otro) : up(datosObj.procedencia_agua),
    tipoExpVal: datosObj.tipo_exposicion === 'Otras' ? up(datosObj.tipo_exposicion_otro) : up(datosObj.tipo_exposicion),
    vacunasLista: resumirVacunasMarcadas(datosObj),
    esaviAplica: up(datosObj.esavi_aplica) === 'SI' || (up(datosObj.esavi_aplica) !== 'NO' && Boolean(datosObj.esavi_grave || datosObj.esavi_clasificacion)),
    esaviGraveUp: up(datosObj.esavi_grave),
    esaviClasifUp: normSinTildes(datosObj.esavi_clasificacion),
    hepAplica: up(datosObj.hep_aplica) === 'SI' || (up(datosObj.hep_aplica) !== 'NO' && Boolean(datosObj.hep_exposicion_riesgo || hepFactoresResumen)),
    hepExpoUp: normSinTildes(datosObj.hep_exposicion_riesgo),
    hepFactoresResumen,
    todosContactos,
    totalSintomaticos
  };
}

/**
 * Extrae signos vitales copiados desde AS400 (soporta códigos 001..013 y nombres con mojibake).
 */
export function parsearSignosVitalesAS400(textoRaw = '') {
  const txt = String(textoRaw || '')
    .replace(/Â°/g, '°')
    .replace(/Ã³/g, 'ó').replace(/Ã¡/g, 'á').replace(/Ã©/g, 'é').replace(/Ã­/g, 'í').replace(/Ãº/g, 'ú')
    .replace(/Ã“/g, 'Ó').replace(/Ã\u0081/g, 'Á').replace(/Ã‰/g, 'É').replace(/Ã\u008d/g, 'Í').replace(/Ãš/g, 'Ú')
    .replace(/[\u00A0\t]+/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  if (!txt.trim()) return null;

  const res = {
    temperatura: '',
    pa: '',
    pulso: '',
    fr: '',
    peso: '',
    talla: '',
    spo2: ''
  };

  for (const lineaRaw of txt.split('\n')) {
    const linea = lineaRaw.trim();
    if (!linea) continue;
    const norm = linea.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    // Ignorar cambio de peso (010)
    if (/^010\b/.test(norm) || norm.includes('CAMBIO DE PESO')) continue;

    // Presión / Tensión Arterial (ej. 132/92)
    if (/^002\b/.test(norm) || norm.includes('TENSION ARTERIAL') || norm.includes('PRESION ARTERIAL') || /\(TA\)/.test(norm) || /\bPA\b/.test(norm)) {
      const m = linea.match(/(\d{2,3}\s*\/\s*\d{2,3})/);
      if (m) res.pa = m[1].replace(/\s+/g, '');
      continue;
    }

    // Temperatura (ej. 36.5 o 38.40)
    if (/^001\b/.test(norm) || norm.includes('TEMPERATURA')) {
      const m = linea.match(/(\d{2}(?:[.,]\d{1,2})?)\s*(?:°\s*C|\bC\b|$)/i) || linea.match(/(\d{2}(?:[.,]\d{1,2})?)/);
      if (m) res.temperatura = m[1].replace(',', '.');
      continue;
    }

    // Pulso / FC
    if (/^003\b/.test(norm) || norm.includes('PULSO') || norm.includes('FRECUENCIA CARDIACA') || /\(FC\)/.test(norm)) {
      const m = linea.replace(/^003\b/, '').match(/(\d{2,3})/);
      if (m) res.pulso = m[1];
      continue;
    }

    // Frecuencia respiratoria
    if (/^004\b/.test(norm) || norm.includes('FRECUENCIA RESPIRATORIA') || /\bFR\b/.test(norm)) {
      const m = linea.replace(/^004\b/, '').match(/(\d{1,2})/);
      if (m) res.fr = m[1];
      continue;
    }

    // Peso
    if (/^005\b/.test(norm) || (norm.includes('PESO') && !norm.includes('CAMBIO'))) {
      const m = linea.replace(/^005\b/, '').match(/(\d{1,3}(?:[.,]\d{1,2})?)/);
      if (m) res.peso = m[1].replace(',', '.');
      continue;
    }

    // Talla / Estatura
    if (/^006\b/.test(norm) || norm.includes('TALLA') || norm.includes('ESTATURA')) {
      const m = linea.replace(/^006\b/, '').match(/(\d{1,3}(?:[.,]\d{1,2})?)/);
      if (m) res.talla = m[1].replace(',', '.');
      continue;
    }

    // Saturación Oxígeno / SpO2
    if (/^013\b/.test(norm) || norm.includes('SATURACION') || norm.includes('SPO2') || norm.includes('SAT O2') || norm.includes('OXIMETRIA')) {
      const m = linea.replace(/^013\b/, '').match(/(\d{2,3})/);
      if (m) res.spo2 = m[1];
      continue;
    }
  }

  const hayAlgo = Object.values(res).some(Boolean);
  return hayAlgo ? res : null;
}
