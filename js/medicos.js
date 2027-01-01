// js/medicos.js — Base de Datos Colaborativa por Establecimiento, Validación Anti-Basura y Autocompletado Universal

export const MEDICOS_STORAGE_KEY = 'epiMedicosDB';
export const MEDICOS_PREFS_KEY = 'epiMedicosPrefsDB';
const CLOUD_COLLECTION = 'catalogos_compartidos';

// Médicos precargados iniciales (Hospital General Portoviejo)
export const MEDICOS_INICIALES = [
  {
    id: '1311851735',
    nombreCompleto: 'DR. YANDRY ALBERTO SALTOS MEZA',
    primerNombre: 'YANDRY',
    segundoNombre: 'ALBERTO',
    primerApellido: 'SALTOS',
    segundoApellido: 'MEZA',
    cedula: '1311851735',
    registroMsp: '1311851735',
    especialidad: 'MEDICO RESIDENTE',
    institucion: 'INSTITUTO ECUATORIANO DE SEGURIDAD SOCIAL',
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO',
    verificadoCi: true,
    alcance: 'nube',
    usoCount: 5,
    reportes: 0,
    updatedAt: 1700000000000,
    eliminado: false
  },
  {
    id: '1312124991',
    nombreCompleto: 'DRA. MAYRA ALEJANDRA CEDEÑO MERA',
    primerNombre: 'MAYRA',
    segundoNombre: 'ALEJANDRA',
    primerApellido: 'CEDEÑO',
    segundoApellido: 'MERA',
    cedula: '1312124991',
    registroMsp: '1312124991',
    especialidad: 'MEDICO RESIDENTE',
    institucion: 'INSTITUTO ECUATORIANO DE SEGURIDAD SOCIAL',
    establecimiento: 'HOSPITAL GENERAL PORTOVIEJO',
    verificadoCi: true,
    alcance: 'nube',
    usoCount: 5,
    reportes: 0,
    updatedAt: 1700000000000,
    eliminado: false
  }
];

const PALABRAS_BASURA_MEDICO = new Set([
  'PRUEBA', 'PRUEBAS', 'TEST', 'TESTING', 'NINGUNO', 'NINGUNA', 'NA', 'SN',
  'APLICA', 'PENDIENTE', 'DESCONOCE', 'DESCONOCIDO', 'TURNO', 'GUARDIA',
  'MEDICO', 'MEDICA', 'RESIDENTE', 'INTERNO', 'INTERNA', 'TRATANTE',
  'URGENCIA', 'EMERGENCIA', 'HOSPITAL', 'DOCTOR', 'DOCTORA', 'OTRO', 'OTRA',
  'EJEMPLO', 'ADMIN', 'USUARIO', 'USER', 'XXX', 'XXXX', 'ASDF', 'ASDFG',
  'QWER', 'QWERTY', 'ZXCV', 'FAKE', 'RANDOM', 'FALSO', 'BORRAR', 'ELIMINAR',
  'REFIERE', 'DATO', 'DATOS', 'NOMBRE', 'APELLIDO'
]);

const FRASES_BASURA_MEDICO = [
  'NO APLICA', 'NO REFIERE', 'SIN NOMBRE', 'SIN DATOS', 'SIN DATO',
  'MEDICO RESIDENTE', 'MEDICO DE TURNO', 'MEDICO TURNO', 'MEDICO GUARDIA',
  'MEDICO TRATANTE', 'S N', 'N A'
];

let _memoryMedicos = null;
let _memoryPrefs = null;
const _cloudStatusBySlug = {};
const _sugeridosRegistros = new Map();

function getStorageSafe() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (e) {}
  return null;
}

export function normalizarTextoSinTildes(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function limpiarPrefijoMedico(nombre = '') {
  return String(nombre || '')
    .toUpperCase()
    .replace(/^((DR|DRA|MED|MD|LIC)\.?\s+)+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtmlMed(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizarEstablecimientoSlug(establecimiento = '') {
  const norm = normalizarTextoSinTildes(establecimiento);
  if (!norm) return '';
  return norm.replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function obtenerEstablecimientoActivo() {
  if (typeof document === 'undefined') return '';
  return String(document.getElementById('establecimiento')?.value || '').trim().toUpperCase();
}

export function obtenerInstitucionActiva() {
  if (typeof document === 'undefined') return '';
  return String(document.getElementById('institucion')?.value || '').trim().toUpperCase();
}

/**
 * Valida formato de cédula de paciente ecuatoriano across todas las provincias (01–24 y 30 exterior).
 * Evita falsos negativos en cédulas reales de provincias (ej. 09...) o series históricas/especiales.
 */
export function validarFormatoCedulaPaciente(cedula = '') {
  const c = String(cedula || '').trim();
  if (!/^\d{10}$/.test(c)) return false;
  if (/^(\d)\1{9}$/.test(c) || c === '1234567890' || c === '0123456789') return false;
  const prov = Number(c.slice(0, 2));
  return (prov >= 1 && prov <= 24) || prov === 30;
}

/**
 * Valida cédula ecuatoriana de 10 dígitos usando provincia (01–24 y 30) y algoritmo Módulo 10.
 */
export function validarCedulaEcuatoriana(cedula = '') {
  if (!validarFormatoCedulaPaciente(cedula)) return false;
  const c = String(cedula || '').trim();

  const coefs = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let val = Number(c[i]) * coefs[i];
    if (val >= 10) val -= 9;
    suma += val;
  }
  const digitoVerificador = (10 - (suma % 10)) % 10;
  return digitoVerificador === Number(c[9]);
}

/**
 * Desglosa un nombre médico en 4 bloques sin depender del DOM ni módulos circulares.
 */
export function desglosarNombreMedicoCompleto(nombreCompleto = '') {
  const limpio = limpiarPrefijoMedico(nombreCompleto);
  if (!limpio) {
    return { primerNombre: '', segundoNombre: '', primerApellido: '', segundoApellido: '' };
  }
  const partes = limpio.split(/\s+/).filter(Boolean);
  if (partes.length >= 4) {
    return {
      primerNombre: partes[0],
      segundoNombre: partes[1],
      primerApellido: partes[2],
      segundoApellido: partes.slice(3).join(' ')
    };
  }
  if (partes.length === 3) {
    return {
      primerNombre: partes[0],
      segundoNombre: '',
      primerApellido: partes[1],
      segundoApellido: partes[2]
    };
  }
  if (partes.length === 2) {
    return {
      primerNombre: partes[0],
      segundoNombre: '',
      primerApellido: partes[1],
      segundoApellido: ''
    };
  }
  return { primerNombre: partes[0] || '', segundoNombre: '', primerApellido: '', segundoApellido: '' };
}

/**
 * Filtro anti-basura de nombres aleatorios, de prueba o genéricos antes de subir a la nube compartida.
 */
export function esNombreMedicoValidoParaNube(nombreCompleto = '') {
  const raw = String(nombreCompleto || '').trim().toUpperCase();
  if (!raw) return { valido: false, motivo: 'Nombre vacío' };
  if (/\d/.test(raw)) return { valido: false, motivo: 'El nombre no debe contener números' };

  const sinPrefijo = normalizarTextoSinTildes(limpiarPrefijoMedico(raw))
    .replace(/[^A-ZÑ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!sinPrefijo || sinPrefijo.replace(/\s+/g, '').length < 6) {
    return { valido: false, motivo: 'Nombre demasiado corto' };
  }

  for (const frase of FRASES_BASURA_MEDICO) {
    if (sinPrefijo === frase || sinPrefijo.includes(` ${frase} `) || sinPrefijo.startsWith(`${frase} `) || sinPrefijo.endsWith(` ${frase}`)) {
      return { valido: false, motivo: `Texto genérico bloqueado (${frase})` };
    }
  }

  const tokens = sinPrefijo.split(/\s+/).filter(Boolean);
  const tokensSignificativos = tokens.filter(t => t.length >= 2);
  if (tokensSignificativos.length < 2) {
    return { valido: false, motivo: 'Debe incluir al menos nombre y apellido' };
  }
  if (!tokensSignificativos.some(t => t.length >= 3)) {
    return { valido: false, motivo: 'Se requieren palabras reales de nombre/apellido' };
  }

  for (const t of tokens) {
    if (PALABRAS_BASURA_MEDICO.has(t)) {
      return { valido: false, motivo: `Palabra genérica o de prueba bloqueada (${t})` };
    }
    if (/(.)\1{2,}/.test(t)) {
      return { valido: false, motivo: `Caracteres repetidos inválidos (${t})` };
    }
    if (t.length >= 4 && !/[AEIOU]/.test(t)) {
      return { valido: false, motivo: `Token sin vocales (${t})` };
    }
  }

  const soloLetras = sinPrefijo.replace(/\s+/g, '');
  const numVocales = (soloLetras.match(/[AEIOU]/g) || []).length;
  if (soloLetras.length >= 8 && numVocales / soloLetras.length < 0.22) {
    return { valido: false, motivo: 'Patrón de letras inválido' };
  }

  return { valido: true, motivo: 'OK' };
}

/**
 * Regla de Oro para nube compartida: requiere establecimiento + C.I. ecuatoriana válida + nombre real válido.
 */
export function prepararMedicoParaNube(medico = {}) {
  const estab = String(medico.establecimiento || '').trim().toUpperCase();
  const slug = normalizarEstablecimientoSlug(estab);
  if (!slug) {
    return { elegible: false, motivo: 'Sin establecimiento seleccionado', docId: '', medKey: '' };
  }

  const cedula = String(medico.cedula || '').trim();
  if (!validarCedulaEcuatoriana(cedula)) {
    return { elegible: false, motivo: 'Requiere Cédula ecuatoriana válida de 10 dígitos para subir a la nube', docId: '', medKey: '' };
  }

  const resNombre = esNombreMedicoValidoParaNube(medico.nombreCompleto || '');
  if (!resNombre.valido) {
    return { elegible: false, motivo: resNombre.motivo, docId: '', medKey: '' };
  }

  return {
    elegible: true,
    motivo: 'OK',
    docId: `medicos__${slug}`,
    medKey: cedula
  };
}

function readPrefs() {
  const st = getStorageSafe();
  try {
    const raw = st ? st.getItem(MEDICOS_PREFS_KEY) : _memoryPrefs;
    if (!raw) return { favoritos: [], ocultos: [] };
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return {
      favoritos: Array.isArray(parsed?.favoritos) ? parsed.favoritos : [],
      ocultos: Array.isArray(parsed?.ocultos) ? parsed.ocultos : []
    };
  } catch (e) {
    return { favoritos: [], ocultos: [] };
  }
}

function writePrefs(prefs) {
  const clean = {
    favoritos: Array.from(new Set(prefs?.favoritos || [])),
    ocultos: Array.from(new Set(prefs?.ocultos || []))
  };
  const serialized = JSON.stringify(clean);
  _memoryPrefs = serialized;
  const st = getStorageSafe();
  if (st) {
    try {
      st.setItem(MEDICOS_PREFS_KEY, serialized);
    } catch (e) {}
  }
}

export function esMedicoFavorito(medicoOrId) {
  const prefs = readPrefs();
  const key = typeof medicoOrId === 'string'
    ? medicoOrId
    : (medicoOrId?.cedula || medicoOrId?.id || '');
  const alt = typeof medicoOrId === 'object' ? (medicoOrId?.id || '') : '';
  return Boolean((key && prefs.favoritos.includes(key)) || (alt && prefs.favoritos.includes(alt)));
}

export function alternarFavoritoMedico(medicoOrId) {
  const key = typeof medicoOrId === 'string'
    ? medicoOrId
    : (medicoOrId?.cedula || medicoOrId?.id || '');
  if (!key) return false;
  const prefs = readPrefs();
  const idx = prefs.favoritos.indexOf(key);
  let estado = false;
  if (idx >= 0) {
    prefs.favoritos.splice(idx, 1);
  } else {
    prefs.favoritos.push(key);
    estado = true;
  }
  writePrefs(prefs);
  refrescarUiMedicosActivos();
  return estado;
}

function normalizarRegistroMedico(raw = {}) {
  const ced = String(raw.cedula || (validarCedulaEcuatoriana(raw.id) ? raw.id : '') || '').trim();
  const pNom = String(raw.primerNombre || '').trim().toUpperCase();
  const sNom = String(raw.segundoNombre || '').trim().toUpperCase();
  const pApe = String(raw.primerApellido || '').trim().toUpperCase();
  const sApe = String(raw.segundoApellido || '').trim().toUpperCase();
  const desdeBloques = [pNom, sNom, pApe, sApe].filter(Boolean).join(' ');

  let nombreCompleto = String(raw.nombreCompleto || desdeBloques || '').trim().toUpperCase();
  if (!nombreCompleto && ced) nombreCompleto = `DR. ${ced}`;

  const desg = desglosarNombreMedicoCompleto(nombreCompleto);
  const verificadoCi = validarCedulaEcuatoriana(ced);
  const estab = String(raw.establecimiento || 'HOSPITAL GENERAL PORTOVIEJO').trim().toUpperCase();

  return {
    id: String(raw.id || ced || `med_${normalizarTextoSinTildes(nombreCompleto).replace(/[^A-Z0-9]+/g, '_')}`).trim(),
    nombreCompleto,
    primerNombre: pNom || desg.primerNombre,
    segundoNombre: sNom || desg.segundoNombre,
    primerApellido: pApe || desg.primerApellido,
    segundoApellido: sApe || desg.segundoApellido,
    cedula: ced,
    registroMsp: String(raw.registroMsp || ced || '').trim(),
    especialidad: String(raw.especialidad || raw.cargo || 'MEDICO').trim().toUpperCase() || 'MEDICO',
    institucion: String(raw.institucion || 'INSTITUTO ECUATORIANO DE SEGURIDAD SOCIAL').trim().toUpperCase(),
    establecimiento: estab,
    verificadoCi,
    alcance: raw.alcance || (verificadoCi && esNombreMedicoValidoParaNube(nombreCompleto).valido ? 'nube' : 'local'),
    usoCount: Number(raw.usoCount) || 0,
    reportes: Number(raw.reportes) || 0,
    updatedAt: Number(raw.updatedAt) || Date.now(),
    eliminado: Boolean(raw.eliminado),
    deletedAt: Number(raw.deletedAt) || 0
  };
}

function readAllMedicosRaw() {
  const st = getStorageSafe();
  try {
    const raw = st ? st.getItem(MEDICOS_STORAGE_KEY) : _memoryMedicos;
    if (!raw) {
      const seed = MEDICOS_INICIALES.map(normalizarRegistroMedico);
      writeAllMedicosRaw(seed);
      return seed;
    }
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return MEDICOS_INICIALES.map(normalizarRegistroMedico);
    return parsed.map(normalizarRegistroMedico);
  } catch (e) {
    return MEDICOS_INICIALES.map(normalizarRegistroMedico);
  }
}

function writeAllMedicosRaw(lista) {
  const clean = (Array.isArray(lista) ? lista : []).map(normalizarRegistroMedico);
  const serialized = JSON.stringify(clean);
  _memoryMedicos = serialized;
  const st = getStorageSafe();
  if (st) {
    try {
      st.setItem(MEDICOS_STORAGE_KEY, serialized);
    } catch (e) {
      console.error('Error guardando médicos:', e);
    }
  }
}

export function guardarMedicos(lista) {
  writeAllMedicosRaw(lista);
}

/**
 * Obtiene médicos filtrados opcionalmente por establecimiento, sin ocultos/eliminados y ordenados por favoritos y frecuencia.
 */
export function obtenerMedicos(establecimiento = null, opciones = {}) {
  const todos = readAllMedicosRaw();
  const prefs = readPrefs();
  const ocultosSet = new Set(prefs.ocultos || []);
  const favoritosSet = new Set(prefs.favoritos || []);

  const estabFiltroSlug = (establecimiento !== null && establecimiento !== undefined && !opciones.incluirOtros)
    ? normalizarEstablecimientoSlug(establecimiento)
    : '';

  const filtrarEliminados = opciones.incluirEliminados !== true;

  const filtrados = todos.filter(m => {
    if (filtrarEliminados && m.eliminado) return false;
    if (!opciones.incluirOcultos && (ocultosSet.has(m.id) || (m.cedula && ocultosSet.has(m.cedula)))) return false;
    if (!opciones.incluirReportados && (m.reportes || 0) >= 2 && (m.usoCount || 0) < 5) return false;

    if (estabFiltroSlug) {
      const mSlug = normalizarEstablecimientoSlug(m.establecimiento);
      if (mSlug !== estabFiltroSlug) return false;
    }
    return true;
  });

  filtrados.sort((a, b) => {
    const favA = favoritosSet.has(a.cedula || a.id) || favoritosSet.has(a.id) ? 1 : 0;
    const favB = favoritosSet.has(b.cedula || b.id) || favoritosSet.has(b.id) ? 1 : 0;
    if (favA !== favB) return favB - favA;

    const verA = a.verificadoCi ? 1 : 0;
    const verB = b.verificadoCi ? 1 : 0;
    if (verA !== verB) return verB - verA;

    const uA = a.usoCount || 0;
    const uB = b.usoCount || 0;
    if (uA !== uB) return uB - uA;

    return (a.nombreCompleto || '').localeCompare(b.nombreCompleto || '');
  });

  return filtrados;
}

function contarPartesNombre(m) {
  return [m.primerNombre, m.segundoNombre, m.primerApellido, m.segundoApellido].filter(Boolean).length;
}

function generarKeyNombreNormalizado(nombreCompleto = '') {
  return normalizarTextoSinTildes(limpiarPrefijoMedico(nombreCompleto));
}

/**
 * Registra o actualiza un médico localmente y lo publica a la nube del establecimiento si cumple las 5 capas anti-basura.
 */
export function registrarOActualizarMedico(medico, opciones = {}) {
  if (!medico) return null;
  const esEdicionManual = Boolean(medico._editingKey || opciones.esEdicionManual);
  const cedula = String(medico.cedula || '').trim();
  const pNomInput = String(medico.primerNombre || '').trim().toUpperCase();
  const sNomInput = String(medico.segundoNombre || '').trim().toUpperCase();
  const pApeInput = String(medico.primerApellido || '').trim().toUpperCase();
  const sApeInput = String(medico.segundoApellido || '').trim().toUpperCase();
  const nomDesdePartes = [pNomInput, sNomInput, pApeInput, sApeInput].filter(Boolean).join(' ');
  const nombreRaw = String(medico.nombreCompleto || nomDesdePartes || '').trim().toUpperCase();

  if (!cedula && !nombreRaw) return null;

  // Bloquear basura obvia incluso en local cuando viene de auto-aprendizaje silencioso
  if (!esEdicionManual && !validarCedulaEcuatoriana(cedula)) {
    const checkNom = esNombreMedicoValidoParaNube(nombreRaw);
    if (!checkNom.valido && (checkNom.motivo.includes('genérica') || checkNom.motivo.includes('corto') || checkNom.motivo.includes('Repetidos'))) {
      return null;
    }
  }

  const estabFinal = String(medico.establecimiento || obtenerEstablecimientoActivo() || 'HOSPITAL GENERAL PORTOVIEJO').trim().toUpperCase();
  const instFinal = String(medico.institucion || obtenerInstitucionActiva() || 'INSTITUTO ECUATORIANO DE SEGURIDAD SOCIAL').trim().toUpperCase();
  const estabSlug = normalizarEstablecimientoSlug(estabFinal);

  const lista = readAllMedicosRaw();
  const nomKeyBuscado = generarKeyNombreNormalizado(nombreRaw);

  let index = -1;
  if (medico._editingKey) {
    index = lista.findIndex(m => m.id === medico._editingKey || (m.cedula && m.cedula === medico._editingKey));
  }
  if (index < 0 && cedula) {
    index = lista.findIndex(m =>
      m.cedula === cedula && (!estabSlug || normalizarEstablecimientoSlug(m.establecimiento) === estabSlug)
    );
  }
  if (index < 0 && nomKeyBuscado) {
    index = lista.findIndex(m =>
      generarKeyNombreNormalizado(m.nombreCompleto) === nomKeyBuscado &&
      (!estabSlug || normalizarEstablecimientoSlug(m.establecimiento) === estabSlug)
    );
  }

  const previo = index >= 0 ? lista[index] : {};
  const cedFinal = cedula || (esEdicionManual ? '' : (previo.cedula || ''));
  const regFinal = String(medico.registroMsp || cedFinal || previo.registroMsp || '').trim();
  const espProvided = String(medico.especialidad || medico.cargo || '').trim().toUpperCase();
  const scopedCedId = cedFinal ? (estabSlug ? `${estabSlug}__${cedFinal}` : cedFinal) : '';

  const candidato = normalizarRegistroMedico({
    ...previo,
    id: previo.id || scopedCedId || `med_${estabSlug || 'GEN'}_${nomKeyBuscado.replace(/[^A-Z0-9]+/g, '_') || Date.now()}`,
    nombreCompleto: nombreRaw || previo.nombreCompleto,
    primerNombre: pNomInput || (esEdicionManual ? '' : previo.primerNombre),
    segundoNombre: sNomInput || (esEdicionManual ? '' : previo.segundoNombre),
    primerApellido: pApeInput || (esEdicionManual ? '' : previo.primerApellido),
    segundoApellido: sApeInput || (esEdicionManual ? '' : previo.segundoApellido),
    cedula: cedFinal,
    registroMsp: regFinal,
    especialidad: espProvided || previo.especialidad || 'MEDICO',
    institucion: instFinal || previo.institucion,
    establecimiento: estabFinal || previo.establecimiento,
    usoCount: (previo.usoCount || 0) + (opciones.incrementarUso ? 1 : 0),
    updatedAt: Date.now(),
    eliminado: false,
    deletedAt: 0
  });

  // En auto-aprendizaje (no edición manual), conservar la variante de nombre más completa (4 partes vs 2)
  if (!esEdicionManual && index >= 0 && previo.nombreCompleto && !previo.eliminado) {
    if (contarPartesNombre(previo) > contarPartesNombre(candidato)) {
      candidato.nombreCompleto = previo.nombreCompleto;
      candidato.primerNombre = previo.primerNombre;
      candidato.segundoNombre = previo.segundoNombre;
      candidato.primerApellido = previo.primerApellido;
      candidato.segundoApellido = previo.segundoApellido;
    }
  }

  const resNube = prepararMedicoParaNube(candidato);
  candidato.verificadoCi = validarCedulaEcuatoriana(candidato.cedula);
  candidato.alcance = resNube.elegible && opciones.permitirNube !== false
    ? 'nube'
    : 'local';

  // Limpiar bandera de oculto si el usuario lo vuelve a registrar manualmente
  if (esEdicionManual) {
    const prefs = readPrefs();
    prefs.ocultos = prefs.ocultos.filter(k => k !== candidato.id && k !== candidato.cedula);
    writePrefs(prefs);
  }

  if (medico.favorito !== undefined) {
    const favKey = candidato.cedula || candidato.id;
    const prefs = readPrefs();
    const tieneFav = prefs.favoritos.includes(favKey);
    if (medico.favorito && !tieneFav) prefs.favoritos.push(favKey);
    if (!medico.favorito && tieneFav) prefs.favoritos = prefs.favoritos.filter(x => x !== favKey);
    writePrefs(prefs);
  }

  if (index >= 0) {
    lista[index] = candidato;
  } else {
    lista.unshift(candidato);
  }

  writeAllMedicosRaw(lista);
  refrescarUiMedicosActivos();

  if (resNube.elegible && opciones.permitirNube !== false && opciones.sincronizarNube !== false) {
    publicarMedicoNube(candidato).catch(() => {});
  }

  return candidato;
}

/**
 * Llamar únicamente al exportar (PDF/Excel) un formulario para sumar frecuencia o publicar si cumple validación.
 */
export function registrarMedicoAlExportar(medico, opts = {}) {
  const cedulaTrim = String(medico?.cedula || '').replace(/\D/g, '');
  if (cedulaTrim && !validarCedulaEcuatoriana(cedulaTrim)) {
    return null;
  }
  return registrarOActualizarMedico(medico, {
    ...opts,
    incrementarUso: true,
    esEdicionManual: false
  });
}

export function eliminarMedico(idOCedula, opciones = {}) {
  if (!idOCedula) return false;
  const lista = readAllMedicosRaw();
  const estabSlug = normalizarEstablecimientoSlug(opciones.establecimiento || obtenerEstablecimientoActivo() || '');
  let idx = lista.findIndex(m => m.id === idOCedula);
  if (idx < 0) {
    idx = lista.findIndex(m =>
      m.cedula && m.cedula === idOCedula && (!estabSlug || normalizarEstablecimientoSlug(m.establecimiento) === estabSlug)
    );
  }
  if (idx < 0) {
    idx = lista.findIndex(m => m.cedula && m.cedula === idOCedula);
  }
  if (idx < 0) return false;

  const target = lista[idx];
  const now = Date.now();
  const resNube = prepararMedicoParaNube(target);

  if (resNube.elegible && opciones.reportarEnNube) {
    target.reportes = (target.reportes || 0) + 1;
    if (target.reportes >= 2 && (target.usoCount || 0) < 5) {
      target.eliminado = true;
      target.deletedAt = now;
    }
    target.updatedAt = now;
    lista[idx] = target;
    writeAllMedicosRaw(lista);

    const prefs = readPrefs();
    prefs.ocultos.push(target.id);
    if (target.cedula) prefs.ocultos.push(target.cedula);
    writePrefs(prefs);

    publicarMedicoNube(target).catch(() => {});
  } else {
    target.eliminado = true;
    target.deletedAt = now;
    target.updatedAt = now;
    lista[idx] = target;
    writeAllMedicosRaw(lista);
    if (resNube.elegible && opciones.sincronizarNube !== false && (target.usoCount || 0) <= 1) {
      publicarMedicoNube(target).catch(() => {});
    }
  }

  refrescarUiMedicosActivos();
  return true;
}

async function getCloudHelpersSafe() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  try {
    return await import('./cloud.js');
  } catch (e) {
    return null;
  }
}

export async function publicarMedicoNube(medico) {
  const prep = prepararMedicoParaNube(medico);
  if (!prep.elegible && !medico?.eliminado) return false;
  const estabSlug = normalizarEstablecimientoSlug(medico.establecimiento);
  if (!estabSlug || !medico.cedula) return false;
  const docId = `medicos__${estabSlug}`;

  const cloud = await getCloudHelpersSafe();
  if (!cloud?.guardarDocumentoCompartido) return false;

  const payloadMedico = {
    id: medico.cedula,
    nombreCompleto: medico.nombreCompleto,
    primerNombre: medico.primerNombre || '',
    segundoNombre: medico.segundoNombre || '',
    primerApellido: medico.primerApellido || '',
    segundoApellido: medico.segundoApellido || '',
    cedula: medico.cedula,
    registroMsp: medico.registroMsp || medico.cedula,
    especialidad: medico.especialidad || 'MEDICO',
    institucion: medico.institucion || '',
    establecimiento: medico.establecimiento,
    verificadoCi: true,
    alcance: 'nube',
    usoCount: Number(medico.usoCount) || 1,
    reportes: Number(medico.reportes) || 0,
    updatedAt: Number(medico.updatedAt) || Date.now(),
    eliminado: Boolean(medico.eliminado),
    deletedAt: Number(medico.deletedAt) || 0
  };

  try {
    await cloud.guardarDocumentoCompartido(CLOUD_COLLECTION, docId, {
      establecimiento: medico.establecimiento,
      institucion: medico.institucion || '',
      actualizadoEn: Date.now(),
      items: {
        [medico.cedula]: payloadMedico
      }
    }, { merge: true });
    _cloudStatusBySlug[estabSlug] = 'sincronizado';
    return true;
  } catch (e) {
    _cloudStatusBySlug[estabSlug] = 'local';
    console.warn('Médicos en modo local (nube no disponible):', e?.message || e);
    return false;
  }
}

export async function sincronizarMedicosNube(establecimiento = null, institucion = null) {
  const estab = String(establecimiento || obtenerEstablecimientoActivo() || 'HOSPITAL GENERAL PORTOVIEJO').trim().toUpperCase();
  const slug = normalizarEstablecimientoSlug(estab);
  if (!slug) return obtenerMedicos(estab);

  const docId = `medicos__${slug}`;
  const cloud = await getCloudHelpersSafe();
  if (!cloud?.leerDocumentoCompartido) {
    _cloudStatusBySlug[slug] = 'local';
    return obtenerMedicos(estab);
  }

  _cloudStatusBySlug[slug] = 'cargando';
  try {
    const remote = await cloud.leerDocumentoCompartido(CLOUD_COLLECTION, docId);
    const remoteItems = remote?.items && typeof remote.items === 'object'
      ? Object.values(remote.items)
      : [];

    const listaLocal = readAllMedicosRaw();
    let huboCambios = false;

    remoteItems.forEach(rawRem => {
      if (!rawRem) return;
      const rem = normalizarRegistroMedico({
        ...rawRem,
        establecimiento: rawRem.establecimiento || estab,
        institucion: rawRem.institucion || institucion || ''
      });

      // Defensa en profundidad contra basura externa
      if (!rem.eliminado) {
        if (!validarCedulaEcuatoriana(rem.cedula) || !esNombreMedicoValidoParaNube(rem.nombreCompleto).valido) {
          return;
        }
      }

      const idx = listaLocal.findIndex(l =>
        (rem.cedula && l.cedula === rem.cedula && normalizarEstablecimientoSlug(l.establecimiento) === slug) ||
        (l.id === rem.id && normalizarEstablecimientoSlug(l.establecimiento) === slug)
      );

      if (idx < 0) {
        listaLocal.push({ ...rem, alcance: 'nube' });
        huboCambios = true;
      } else {
        const loc = listaLocal[idx];
        const remTs = Math.max(rem.updatedAt || 0, rem.deletedAt || 0);
        const locTs = Math.max(loc.updatedAt || 0, loc.deletedAt || 0);
        if (remTs > locTs) {
          listaLocal[idx] = {
            ...rem,
            usoCount: Math.max(loc.usoCount || 0, rem.usoCount || 0),
            reportes: Math.max(loc.reportes || 0, rem.reportes || 0),
            alcance: 'nube'
          };
          huboCambios = true;
        }
      }
    });

    if (huboCambios) {
      writeAllMedicosRaw(listaLocal);
    }
    _cloudStatusBySlug[slug] = 'sincronizado';
  } catch (e) {
    _cloudStatusBySlug[slug] = 'local';
    console.warn('Error sincronizando médicos de nube:', e?.message || e);
  }

  refrescarUiMedicosActivos();
  return obtenerMedicos(estab);
}

export function actualizarDatalistMedicos(establecimiento = null) {
  if (typeof document === 'undefined') return;
  let datalist = document.getElementById('listaMedicosDatalist');
  if (!datalist) {
    datalist = document.createElement('datalist');
    datalist.id = 'listaMedicosDatalist';
    document.body.appendChild(datalist);
  }

  const estab = establecimiento !== null ? establecimiento : (obtenerEstablecimientoActivo() || null);
  const medicos = obtenerMedicos(estab);
  datalist.innerHTML = medicos.map(m => {
    const safeNombre = escapeHtmlMed(m.nombreCompleto || '');
    const safeCed = escapeHtmlMed(m.cedula || '');
    const safeEsp = escapeHtmlMed(m.especialidad || 'MÉDICO');
    const label = `${safeNombre} - C.I: ${safeCed || 'S/N'} (${safeEsp})`;
    return `<option value="${safeNombre}" data-cedula="${safeCed}" data-esp="${safeEsp}">${label}</option>`;
  }).join('');
}

export function formatearChipMedicoCorto(medico) {
  const ape = [medico.primerApellido, medico.segundoApellido].filter(Boolean).join(' ').trim();
  const nom = (medico.primerNombre || '').trim();
  const raw = ape && nom ? `${nom.charAt(0)}. ${ape}` : (medico.nombreCompleto || '').replace(/^(DR\.|DRA\.|MED\.)\s+/i, '');
  const pref = /^DRA\./i.test(medico.nombreCompleto || '') ? 'Dra.' : 'Dr.';
  const limpio = raw.length > 22 ? raw.slice(0, 21) + '…' : raw;
  return `${pref} ${limpio}`;
}

/**
 * Registra un contenedor de pills rápidos para que siempre muestre los médicos frecuentes del establecimiento activo.
 */
export function registrarBarraSugeridosMedicos(containerId, opciones = {}) {
  _sugeridosRegistros.set(containerId, opciones);
  renderizarSugeridosMedicos(containerId);
}

export function renderizarSugeridosMedicos(containerId) {
  if (typeof document === 'undefined') return;
  const container = document.getElementById(containerId);
  const opts = _sugeridosRegistros.get(containerId);
  if (!container || !opts) return;

  const estab = typeof opts.getEstablecimiento === 'function'
    ? opts.getEstablecimiento()
    : obtenerEstablecimientoActivo();
  const medicos = obtenerMedicos(estab || null).slice(0, opts.maxChips || 4);

  container.innerHTML = '';

  const label = document.createElement('span');
  label.className = 'medicos-sugeridos-label';
  const estabCorto = estab ? (estab.length > 26 ? estab.slice(0, 25) + '…' : estab) : 'Frecuentes';
  label.textContent = `Sugeridos (${estabCorto}):`;
  container.appendChild(label);

  if (medicos.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'text-muted';
    empty.style.fontSize = '0.73rem';
    empty.textContent = 'Sin médicos guardados en este establecimiento.';
    container.appendChild(empty);
  } else {
    medicos.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm medico-chip-sugerido d-inline-flex align-items-center gap-1';
      if (esMedicoFavorito(m)) {
        btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg><span>${escapeHtml(formatearChipMedicoCorto(m))}</span>`;
      } else {
        btn.textContent = formatearChipMedicoCorto(m);
      }
      btn.title = `${m.nombreCompleto}\nC.I: ${m.cedula || 'Local'}\nCargo: ${m.especialidad || 'MEDICO'}`;
      btn.addEventListener('click', () => {
        if (typeof opts.onSelect === 'function') opts.onSelect(m);
      });
      container.appendChild(btn);
    });
  }

  const btnGest = document.createElement('button');
  btnGest.type = 'button';
  btnGest.className = 'btn btn-sm medico-chip-gestionar';
  btnGest.textContent = '+ Gestionar';
  btnGest.addEventListener('click', () => {
    abrirGestionMedicos({
      onUsarMedico: typeof opts.onSelect === 'function' ? opts.onSelect : null,
      establecimiento: estab
    });
  });
  container.appendChild(btnGest);
}

export function refrescarUiMedicosActivos() {
  if (typeof document === 'undefined') return;
  actualizarDatalistMedicos();
  _sugeridosRegistros.forEach((_, cid) => renderizarSugeridosMedicos(cid));
}

/**
 * Autocompletado flotante moderno (reemplaza dependencia en datalist nativo) con apertura inmediata al enfocar.
 */
export function configurarAutocompletadoMedicos(inputId, opciones = {}) {
  if (typeof document === 'undefined') return;
  const input = document.getElementById(inputId);
  if (!input) return;

  if (opciones.mantenerDatalist === true) {
    actualizarDatalistMedicos();
    input.setAttribute('list', 'listaMedicosDatalist');
  } else {
    input.removeAttribute('list');
  }

  const container = input.parentElement;
  if (!container) return;
  if (getComputedStyle(container).position === 'static') {
    container.style.position = 'relative';
  }

  let menu = container.querySelector(`.medicos-autocomplete-menu[data-for="${inputId}"]`);
  if (!menu) {
    menu = document.createElement('div');
    menu.className = 'cie10-autocomplete-menu medicos-autocomplete-menu';
    menu.dataset.for = inputId;
    container.appendChild(menu);
  }

  let indiceActivo = -1;
  let suppressFocusOnce = false;

  const getEstab = () => typeof opciones.getEstablecimiento === 'function'
    ? opciones.getEstablecimiento()
    : (obtenerEstablecimientoActivo() || null);

  function cerrarMenu() {
    menu.style.display = 'none';
    menu.innerHTML = '';
    indiceActivo = -1;
  }

  function seleccionar(medico) {
    suppressFocusOnce = true;
    cerrarMenu();
    if (opciones.autoRellenarInput !== false) {
      input.value = opciones.valorInput ? opciones.valorInput(medico) : medico.nombreCompleto;
    }
    if (typeof opciones.onSelect === 'function') {
      opciones.onSelect(medico);
    }
    setTimeout(() => { suppressFocusOnce = false; }, 120);
  }

  function filtrarMedicos(query) {
    const lista = obtenerMedicos(getEstab());
    const qNorm = normalizarTextoSinTildes(query);
    if (!qNorm) return lista.slice(0, 12);
    const tokens = qNorm.split(/\s+/).filter(Boolean);
    return lista.filter(m => {
      const hay = normalizarTextoSinTildes(`${m.nombreCompleto} ${m.cedula} ${m.especialidad}`);
      return tokens.every(t => hay.includes(t));
    }).slice(0, 15);
  }

  function renderLista(resultados) {
    document.querySelectorAll('.medicos-autocomplete-menu, .cie10-autocomplete-menu').forEach(el => {
      if (el !== menu) el.style.display = 'none';
    });
    menu.innerHTML = '';
    indiceActivo = -1;

    if (resultados.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'cie10-no-results';
      empty.textContent = 'Sin médicos coincidentes en este establecimiento';
      menu.appendChild(empty);
    } else {
      resultados.forEach((m, idx) => {
        const row = document.createElement('div');
        row.className = 'cie10-autocomplete-item';
        row.dataset.index = String(idx);

        const badge = document.createElement('span');
        badge.className = 'cie10-code-badge';
        badge.textContent = m.cedula ? m.cedula : 'LOCAL';

        const desc = document.createElement('span');
        desc.className = 'cie10-desc-text d-inline-flex align-items-center gap-1';
        if (esMedicoFavorito(m)) {
          desc.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="#f59e0b" stroke="#f59e0b" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg><span>${escapeHtml(m.nombreCompleto)} · ${escapeHtml(m.especialidad || 'MEDICO')}</span>`;
        } else {
          desc.textContent = `${m.nombreCompleto} · ${m.especialidad || 'MEDICO'}`;
        }

        row.appendChild(badge);
        row.appendChild(desc);

        row.addEventListener('mousedown', (e) => {
          e.preventDefault();
          seleccionar(m);
        });
        menu.appendChild(row);
      });
    }

    const footer = document.createElement('div');
    footer.className = 'cie10-autocomplete-item medicos-menu-footer';
    footer.innerHTML = `<span class="fw-semibold text-primary" style="font-size: 0.78rem;">+ Abrir / Agregar en Médicos Frecuentes...</span>`;
    footer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      cerrarMenu();
      abrirGestionMedicos({
        establecimiento: getEstab(),
        onUsarMedico: typeof opciones.onSelect === 'function' ? opciones.onSelect : null
      });
    });
    menu.appendChild(footer);

    // Posicionar justo bajo el input cuando hay label encima
    menu.style.top = `${input.offsetTop + input.offsetHeight + 4}px`;
    menu.style.left = `${input.offsetLeft}px`;
    menu.style.right = 'auto';
    menu.style.width = `${Math.max(input.offsetWidth, 260)}px`;
    menu.style.display = 'block';
  }

  function actualizarHighlight() {
    const rows = Array.from(menu.querySelectorAll('.cie10-autocomplete-item:not(.medicos-menu-footer)'));
    rows.forEach((r, i) => r.classList.toggle('active', i === indiceActivo));
    if (rows[indiceActivo]) rows[indiceActivo].scrollIntoView({ block: 'nearest' });
  }

  if (input.dataset.medicoAcBound === '1') return;
  input.dataset.medicoAcBound = '1';

  input.addEventListener('focus', () => {
    if (suppressFocusOnce || input.dataset.suppressMedAc === '1') return;
    renderLista(filtrarMedicos(input.value));
  });

  input.addEventListener('input', () => {
    if (input.dataset.suppressMedAc === '1') {
      cerrarMenu();
      return;
    }
    renderLista(filtrarMedicos(input.value));
  });

  input.addEventListener('keydown', (e) => {
    if (menu.style.display !== 'block') return;
    const rows = menu.querySelectorAll('.cie10-autocomplete-item:not(.medicos-menu-footer)');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      indiceActivo = Math.min(indiceActivo + 1, rows.length - 1);
      actualizarHighlight();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      indiceActivo = Math.max(indiceActivo - 1, 0);
      actualizarHighlight();
    } else if (e.key === 'Enter' && indiceActivo >= 0 && rows[indiceActivo]) {
      e.preventDefault();
      const resultados = filtrarMedicos(input.value);
      if (resultados[indiceActivo]) seleccionar(resultados[indiceActivo]);
    } else if (e.key === 'Escape') {
      cerrarMenu();
    }
  });

  input.addEventListener('change', () => {
    const val = input.value.trim().toUpperCase();
    if (!val) return;
    const medicos = obtenerMedicos(getEstab());
    const exacto = medicos.find(m =>
      m.nombreCompleto.toUpperCase() === val ||
      (m.cedula && m.cedula === val)
    );
    if (exacto) {
      seleccionar(exacto);
    }
  });

  input.addEventListener('blur', () => {
    setTimeout(() => cerrarMenu(), 170);
  });
}

function escapeHtml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Modal renovado para gestionar Médicos Frecuentes:
 * - Panel Agregar / Editar fijo en la parte superior (sin perderse bajo el scroll).
 * - Filtrado por establecimiento activo (con opción de ver otros hospitales).
 * - Botón Guardar inline sin cerrar la ventana + Favoritos + Usar en formulario + Reportar/Ocultar.
 */
/**
 * Busca el mejor médico guardado para un bloque AS400.
 * Tolera:
 *  - Cédula truncada a 8 dígitos (o con cero inicial omitido).
 *  - Orden invertido de nombres ("APELLIDOS NOMBRES" vs "NOMBRES APELLIDOS").
 *  - Último nombre/apellido truncado por el AS400 (ej: "CARLOS ENRIQU" -> "CARLOS ENRIQUE").
 * Prioriza siempre registros con cédula ecuatoriana válida (10 dígitos) y especialidad.
 */
export function buscarMejorMedicoAs400(listaMeds = [], { medicoNombre = '', medicoCedula = '' } = {}) {
  if (!Array.isArray(listaMeds) || listaMeds.length === 0) return { match: null, matchValido: null };
  const normTokens = (s) => normalizarTextoSinTildes(s)
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t && t !== 'DR' && t !== 'DRA' && t !== 'MD' && t !== 'MED');

  const cedRaw = String(medicoCedula || '').replace(/\D/g, '');
  const cedNoZero = cedRaw.replace(/^0+/, '');
  const qTokens = normTokens(medicoNombre);

  const evaluar = (m) => {
    if (!m || m.eliminado) return 0;
    const mCed = String(m.cedula || m.registroMsp || '').replace(/\D/g, '');
    const mCedNoZero = mCed.replace(/^0+/, '');
    const esCedValida = validarCedulaEcuatoriana(mCed);
    const tieneEsp = Boolean(String(m.especialidad || m.cargo || '').trim());

    let cedScore = 0;
    if (cedRaw && mCed) {
      if (mCed === cedRaw) cedScore = 100;
      else if (cedRaw.length >= 6 && (mCed.startsWith(cedRaw) || mCed.endsWith(cedRaw) || cedRaw.endsWith(mCed))) cedScore = 88;
      else if (cedNoZero.length >= 6 && mCedNoZero && (mCedNoZero.startsWith(cedNoZero) || mCedNoZero.endsWith(cedNoZero))) cedScore = 82;
    }

    let nomScore = 0;
    const mFull = m.nombreCompleto || [m.primerNombre, m.segundoNombre, m.primerApellido, m.segundoApellido].filter(Boolean).join(' ');
    const mTokens = normTokens(mFull);
    if (qTokens.length > 0 && mTokens.length > 0) {
      // Emparejar tokens sin importar el orden; permitir prefijo >= 4 chars para nombres truncados por AS400
      const usados = new Set();
      let exactos = 0;
      let prefijos = 0;
      for (let qi = 0; qi < qTokens.length; qi++) {
        const qt = qTokens[qi];
        const esUltimo = qi === qTokens.length - 1;
        let idx = mTokens.findIndex((mt, mi) => !usados.has(mi) && mt === qt);
        if (idx >= 0) {
          usados.add(idx);
          exactos++;
          continue;
        }
        if ((esUltimo && qt.length >= 4) || qt.length >= 5) {
          idx = mTokens.findIndex((mt, mi) => !usados.has(mi) && (mt.startsWith(qt) || (qt.startsWith(mt) && mt.length >= 4)));
          if (idx >= 0) {
            usados.add(idx);
            prefijos++;
          }
        }
      }
      const matched = exactos + prefijos;
      const ratio = matched / qTokens.length;
      if (matched === qTokens.length && qTokens.length >= 2) {
        nomScore = exactos === qTokens.length ? 90 : 80;
      } else if (qTokens.length >= 3 && matched >= qTokens.length - 1 && exactos >= 2) {
        nomScore = 62;
      } else if (qTokens.length === 1 && exactos === 1 && qTokens[0].length >= 10) {
        nomScore = 50;
      } else if (ratio >= 0.75 && exactos >= 2) {
        nomScore = 55;
      }
    }

    const base = Math.max(cedScore, nomScore);
    if (base <= 0) return 0;
    const bonusCompleto = (esCedValida ? 200 : 0) + (tieneEsp ? 40 : 0) + (cedScore > 0 && nomScore > 0 ? 20 : 0);
    return bonusCompleto + base;
  };

  let best = null;
  let bestScore = 0;
  let bestValido = null;
  let bestValidoScore = 0;

  for (const m of listaMeds) {
    const score = evaluar(m);
    if (score <= 0) continue;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
    const mCed = String(m.cedula || m.registroMsp || '').replace(/\D/g, '');
    if (validarCedulaEcuatoriana(mCed) && score > bestValidoScore) {
      bestValidoScore = score;
      bestValido = m;
    }
  }

  return { match: best, matchValido: bestValido };
}

export function abrirGestionMedicos(opciones = {}) {
  if (typeof Swal === 'undefined' || typeof document === 'undefined') return;

  const offcanvasEl = document.getElementById('menuOpciones');
  if (offcanvasEl && offcanvasEl.classList.contains('show') && !opciones._desdeOffcanvasCerrado) {
    const inst = typeof bootstrap !== 'undefined' && bootstrap.Offcanvas
      ? bootstrap.Offcanvas.getOrCreateInstance(offcanvasEl)
      : null;
    if (inst) {
      let abierto = false;
      const lanzar = () => {
        if (abierto) return;
        abierto = true;
        abrirGestionMedicos({ ...opciones, _desdeOffcanvasCerrado: true });
      };
      offcanvasEl.addEventListener('hidden.bs.offcanvas', lanzar, { once: true });
      setTimeout(lanzar, 350);
      inst.hide();
      return;
    }
  }

  const estabActivo = String(opciones.establecimiento || obtenerEstablecimientoActivo() || 'HOSPITAL GENERAL PORTOVIEJO').trim().toUpperCase();
  const instActiva = String(opciones.institucion || obtenerInstitucionActiva() || '').trim().toUpperCase();
  let verTodosEstab = false;
  let filtroTexto = '';
  let editingKey = '';

  const svgHospital = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"></path><path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"></path><path d="M9 21v-4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v4"></path></svg>`;
  const svgSync = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>`;
  const svgPlus = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
  const svgStar = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" style="color:#f59e0b;"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
  const svgSave = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>`;
  const svgCloud = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"></path></svg>`;
  const svgEdit = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`;
  const svgTrash = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;

  const html = `
    <div id="modalMedicosWrap" class="text-start medicos-modal-wrap">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2 pb-2 border-bottom" style="border-color: var(--apple-border) !important;">
        <div>
          <span class="badge bg-primary-subtle text-primary border border-primary-subtle d-inline-flex align-items-center gap-1" style="font-size: 0.74rem;">${svgHospital} ${escapeHtml(estabActivo)}</span>
          <span id="med_modal_cloud_badge" class="ms-1 small text-muted" style="font-size: 0.73rem;"></span>
        </div>
        <div class="d-flex align-items-center gap-2">
          <button type="button" id="btnSyncMedicosModal" class="btn btn-sm btn-outline-primary py-0 px-2 d-inline-flex align-items-center gap-1" style="font-size: 0.74rem; border-radius: 999px;">${svgSync} Sincronizar</button>
          <label class="form-check-label d-flex align-items-center gap-1 small mb-0" style="font-size: 0.74rem; cursor: pointer;">
            <input type="checkbox" id="chkMedVerTodos" class="med-chk-inline">
            <span>Ver otros</span>
          </label>
        </div>
      </div>

      <!-- Formulario fijo superior Agregar / Editar -->
      <div class="p-2 mb-2 rounded-3" style="background: var(--apple-subcard-bg, rgba(120,120,128,0.08)); border: 1px solid var(--apple-border);">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <strong id="titulo_form_medico_modal" class="d-inline-flex align-items-center gap-1" style="font-size: 0.82rem;">${svgPlus} Agregar nuevo médico</strong>
          <button type="button" id="btnCancelarEdicionMedico" class="btn btn-sm btn-link text-secondary p-0" style="font-size: 0.74rem; display: none;">Cancelar edición</button>
        </div>
        <div class="row g-1">
          <div class="col-6 col-sm-3"><input type="text" id="nuevo_med_pnom" class="form-control form-control-sm" placeholder="1er Nombre"></div>
          <div class="col-6 col-sm-3"><input type="text" id="nuevo_med_snom" class="form-control form-control-sm" placeholder="2do Nombre"></div>
          <div class="col-6 col-sm-3"><input type="text" id="nuevo_med_pape" class="form-control form-control-sm" placeholder="1er Apellido"></div>
          <div class="col-6 col-sm-3"><input type="text" id="nuevo_med_sape" class="form-control form-control-sm" placeholder="2do Apellido"></div>
          <div class="col-12">
            <input type="text" id="nuevo_med_nombre" class="form-control form-control-sm" placeholder="O pegue nombre completo (Ej: DR. YANDRY ALBERTO SALTOS MEZA)">
          </div>
          <div class="col-12 col-sm-5">
            <input type="text" id="nuevo_med_cedula" class="form-control form-control-sm" placeholder="Cédula 10 dígitos (requerida p/ nube)" maxlength="13">
          </div>
          <div class="col-12 col-sm-7">
            <input type="text" id="nuevo_med_esp" class="form-control form-control-sm" placeholder="Cargo / Especialidad (Ej: MEDICO RESIDENTE)">
          </div>
          <div class="col-12 col-sm-7">
            <input type="text" id="nuevo_med_estab" class="form-control form-control-sm" value="${escapeHtml(estabActivo)}" placeholder="Establecimiento de salud">
          </div>
          <div class="col-12 col-sm-5 d-flex align-items-center justify-content-between gap-2">
            <label class="d-flex align-items-center gap-1 small mb-0" style="font-size: 0.74rem; cursor: pointer;">
              <input type="checkbox" id="nuevo_med_fav" class="med-chk-inline">
              <span class="d-inline-flex align-items-center gap-1">${svgStar} Favorito</span>
            </label>
            <button type="button" id="btnGuardarMedicoModal" class="btn btn-sm btn-primary fw-semibold px-3 py-1 d-inline-flex align-items-center gap-1" style="font-size: 0.78rem;">${svgSave} Guardar</button>
          </div>
          <div class="col-12">
            <div id="nuevo_med_status_ci" class="small" style="font-size: 0.72rem; min-height: 16px;"></div>
          </div>
        </div>
      </div>

      <!-- Buscador + Lista desplazable -->
      <div class="mb-2">
        <input type="search" id="buscarMedicoModal" class="form-control form-control-sm" placeholder="Filtrar por nombre, apellido, cédula o cargo...">
      </div>
      <div id="listaMedicosModalContenedor" class="list-group" style="max-height: 250px; overflow-y: auto;"></div>
    </div>
  `;

  Swal.fire({
    title: 'Médicos Frecuentes',
    html,
    width: '680px',
    focusConfirm: false,
    showCancelButton: false,
    confirmButtonText: 'Listo / Cerrar',
    confirmButtonColor: 'var(--apple-blue)',
    didOpen: () => {
      const iPnom = document.getElementById('nuevo_med_pnom');
      setTimeout(() => iPnom?.focus(), 30);
      const iSnom = document.getElementById('nuevo_med_snom');
      const iPape = document.getElementById('nuevo_med_pape');
      const iSape = document.getElementById('nuevo_med_sape');
      const iNom = document.getElementById('nuevo_med_nombre');
      const iCed = document.getElementById('nuevo_med_cedula');
      const iEsp = document.getElementById('nuevo_med_esp');
      const iEstab = document.getElementById('nuevo_med_estab');
      const iFav = document.getElementById('nuevo_med_fav');
      const statusCi = document.getElementById('nuevo_med_status_ci');
      const tit = document.getElementById('titulo_form_medico_modal');
      const btnCancel = document.getElementById('btnCancelarEdicionMedico');
      const listaEl = document.getElementById('listaMedicosModalContenedor');
      const cloudBadge = document.getElementById('med_modal_cloud_badge');

      const actualizarBadgeEstado = () => {
        const slug = normalizarEstablecimientoSlug(estabActivo);
        const st = _cloudStatusBySlug[slug] || 'local';
        if (cloudBadge) {
          cloudBadge.textContent = st === 'sincronizado' ? 'Nube activa' : (st === 'cargando' ? 'Sincronizando...' : 'Local / Nube');
        }
      };

      const construirNombreDesdeModal = () => {
        const partes = [iPnom?.value, iSnom?.value, iPape?.value, iSape?.value]
          .map(v => String(v || '').trim().toUpperCase())
          .filter(Boolean);
        const completo = String(iNom?.value || '').trim().toUpperCase();
        if (partes.length > 0) {
          const pref = /^(DRA?\.|MED\.)\s+/i.exec(completo)?.[0] || '';
          return (pref + partes.join(' ')).trim().toUpperCase();
        }
        return completo;
      };

      const actualizarValidacionVivo = () => {
        const nom = construirNombreDesdeModal();
        const ced = (iCed?.value || '').trim();
        const ciOk = validarCedulaEcuatoriana(ced);
        const nomRes = esNombreMedicoValidoParaNube(nom);
        if (!nom && !ced) {
          if (statusCi) statusCi.innerHTML = '<span class="text-muted">Con C.I. ecuatoriana válida (10 dígitos) se compartirá con tu hospital en la nube.</span>';
          return;
        }
        if (ciOk && nomRes.valido) {
          if (statusCi) statusCi.innerHTML = '<span class="text-success fw-semibold d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> C.I. y nombre válidos · Se guardará en nube del establecimiento y local.</span>';
        } else if (!ciOk) {
          if (statusCi) statusCi.innerHTML = `<span class="text-warning-emphasis">${ced ? 'Cédula inválida' : 'Sin cédula'}: se guardará solo en este dispositivo (no sube a la nube).</span>`;
        } else {
          if (statusCi) statusCi.innerHTML = `<span class="text-warning-emphasis">${escapeHtml(nomRes.motivo)}: se guardará solo en local.</span>`;
        }
      };

      const limpiarFormularioModal = () => {
        editingKey = '';
        [iPnom, iSnom, iPape, iSape, iNom, iCed, iEsp].forEach(el => { if (el) el.value = ''; });
        if (iEstab) iEstab.value = estabActivo;
        if (iFav) iFav.checked = false;
        if (tit) tit.innerHTML = `${svgPlus} Agregar nuevo médico`;
        if (btnCancel) btnCancel.style.display = 'none';
        actualizarValidacionVivo();
      };

      let _syncModalBloques = false;
      [iPnom, iSnom, iPape, iSape].forEach(el => {
        if (!el) return;
        el.addEventListener('input', () => {
          if (_syncModalBloques) return;
          _syncModalBloques = true;
          const pref = /^(DRA?\.|MED\.)\s+/i.exec(iNom?.value || '')?.[0]?.toUpperCase() || '';
          const j = [iPnom.value, iSnom.value, iPape.value, iSape.value].map(v => v.trim().toUpperCase()).filter(Boolean).join(' ');
          if (iNom) iNom.value = (pref + j).trim();
          _syncModalBloques = false;
          actualizarValidacionVivo();
        });
      });

      if (iNom) {
        iNom.addEventListener('input', () => {
          if (_syncModalBloques) return;
          _syncModalBloques = true;
          const d = desglosarNombreMedicoCompleto(iNom.value);
          if (iPnom) iPnom.value = d.primerNombre;
          if (iSnom) iSnom.value = d.segundoNombre;
          if (iPape) iPape.value = d.primerApellido;
          if (iSape) iSape.value = d.segundoApellido;
          _syncModalBloques = false;
          actualizarValidacionVivo();
        });
      }
      if (iCed) iCed.addEventListener('input', actualizarValidacionVivo);

      const cargarParaEditar = (m) => {
        editingKey = m.id || m.cedula;
        if (iPnom) iPnom.value = m.primerNombre || '';
        if (iSnom) iSnom.value = m.segundoNombre || '';
        if (iPape) iPape.value = m.primerApellido || '';
        if (iSape) iSape.value = m.segundoApellido || '';
        if (iNom) iNom.value = m.nombreCompleto || '';
        if (iCed) iCed.value = m.cedula || '';
        if (iEsp) iEsp.value = m.especialidad || 'MEDICO';
        if (iEstab) iEstab.value = m.establecimiento || estabActivo;
        if (iFav) iFav.checked = esMedicoFavorito(m);
        if (tit) tit.innerHTML = `${svgEdit} Editando: ${escapeHtml(m.nombreCompleto)}`;
        if (btnCancel) btnCancel.style.display = 'inline-block';
        actualizarValidacionVivo();
        iPnom?.focus();
      };

      const renderListaModal = () => {
        if (!listaEl) return;
        const medicos = obtenerMedicos(verTodosEstab ? null : estabActivo, { incluirOtros: verTodosEstab })
          .filter(m => {
            if (!filtroTexto) return true;
            const hay = normalizarTextoSinTildes(`${m.nombreCompleto} ${m.cedula} ${m.especialidad} ${m.establecimiento}`);
            return hay.includes(normalizarTextoSinTildes(filtroTexto));
          });

        if (medicos.length === 0) {
          listaEl.innerHTML = '<div class="p-3 text-center text-muted small">No hay médicos registrados para este criterio.</div>';
          return;
        }

        listaEl.innerHTML = medicos.map(m => {
          const fav = esMedicoFavorito(m);
          const badgeScope = m.verificadoCi && m.alcance === 'nube'
            ? `<span class="badge bg-success-subtle text-success border border-success-subtle d-inline-flex align-items-center gap-1" style="font-size:0.68rem;">${svgCloud} Nube</span>`
            : `<span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle" style="font-size:0.68rem;">Local</span>`;
          const estabBadge = verTodosEstab ? `<span class="badge bg-light text-dark border ms-1" style="font-size:0.67rem;">${escapeHtml(m.establecimiento)}</span>` : '';
          const btnUsar = typeof opciones.onUsarMedico === 'function'
            ? `<button type="button" class="btn btn-sm btn-outline-success py-0 px-2 btn-usar-medico" data-id="${escapeHtml(m.id)}" title="Usar en formulario" style="font-size:0.74rem;">Usar</button>`
            : '';

          return `
            <div class="list-group-item d-flex justify-content-between align-items-center gap-2 py-2" style="background: var(--apple-card); color: var(--apple-text); border-color: var(--apple-border);">
              <div style="min-width:0;">
                <div class="d-flex align-items-center flex-wrap gap-1">
                  <strong class="d-inline-flex align-items-center gap-1" style="font-size:0.84rem;">${fav ? svgStar : ''}${escapeHtml(m.nombreCompleto)}</strong>
                  ${badgeScope}${estabBadge}
                </div>
                <small class="text-muted d-block" style="font-size:0.74rem;">C.I: ${escapeHtml(m.cedula || 'Sin C.I.')} · ${escapeHtml(m.especialidad || 'MEDICO')} · ${m.usoCount || 0} usos</small>
              </div>
              <div class="d-flex align-items-center gap-1 flex-shrink-0">
                ${btnUsar}
                <button type="button" class="btn btn-sm ${fav ? 'btn-warning' : 'btn-outline-secondary'} py-0 px-2 d-inline-flex align-items-center btn-fav-medico" data-id="${escapeHtml(m.id)}" title="Favorito" style="font-size:0.74rem;">${svgStar}</button>
                <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2 d-inline-flex align-items-center btn-editar-medico" data-id="${escapeHtml(m.id)}" title="Editar médico">${svgEdit}</button>
                <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 d-inline-flex align-items-center btn-borrar-medico" data-id="${escapeHtml(m.id)}" title="Ocultar / Eliminar">${svgTrash}</button>
              </div>
            </div>
          `;
        }).join('');

        listaEl.querySelectorAll('.btn-usar-medico').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-id');
            const m = readAllMedicosRaw().find(it => it.id === id);
            if (m && typeof opciones.onUsarMedico === 'function') {
              opciones.onUsarMedico(m);
              Swal.close();
            }
          });
        });

        listaEl.querySelectorAll('.btn-fav-medico').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-id');
            const m = readAllMedicosRaw().find(it => it.id === id);
            if (m) alternarFavoritoMedico(m);
            renderListaModal();
          });
        });

        listaEl.querySelectorAll('.btn-editar-medico').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-id');
            const m = readAllMedicosRaw().find(it => it.id === id || it.cedula === id);
            if (m) cargarParaEditar(m);
          });
        });

        listaEl.querySelectorAll('.btn-borrar-medico').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-id');
            const m = readAllMedicosRaw().find(it => it.id === id || it.cedula === id);
            const esNube = m && m.alcance === 'nube';
            eliminarMedico(id, { reportarEnNube: esNube });
            if (editingKey === id) limpiarFormularioModal();
            renderListaModal();
          });
        });
      };

      const guardarDesdeModal = () => {
        const nom = construirNombreDesdeModal();
        const ced = (iCed?.value || '').trim();
        const esp = (iEsp?.value || '').trim().toUpperCase() || 'MEDICO';
        const estab = (iEstab?.value || estabActivo).trim().toUpperCase();
        if (!nom && !ced) {
          Swal.showValidationMessage('Ingresa al menos el nombre o la cédula del médico.');
          return null;
        }
        Swal.resetValidationMessage();
        const guardado = registrarOActualizarMedico({
          _editingKey: editingKey || undefined,
          nombreCompleto: nom,
          primerNombre: iPnom?.value?.trim().toUpperCase() || '',
          segundoNombre: iSnom?.value?.trim().toUpperCase() || '',
          primerApellido: iPape?.value?.trim().toUpperCase() || '',
          segundoApellido: iSape?.value?.trim().toUpperCase() || '',
          cedula: ced,
          registroMsp: ced,
          especialidad: esp,
          institucion: instActiva,
          establecimiento: estab,
          favorito: Boolean(iFav?.checked)
        }, { esEdicionManual: true });

        limpiarFormularioModal();
        renderListaModal();
        actualizarBadgeEstado();
        return guardado;
      };

      document.getElementById('btnGuardarMedicoModal')?.addEventListener('click', guardarDesdeModal);
      btnCancel?.addEventListener('click', limpiarFormularioModal);
      document.getElementById('chkMedVerTodos')?.addEventListener('change', (e) => {
        verTodosEstab = Boolean(e.target.checked);
        renderListaModal();
      });
      document.getElementById('buscarMedicoModal')?.addEventListener('input', (e) => {
        filtroTexto = e.target.value || '';
        renderListaModal();
      });
      document.getElementById('btnSyncMedicosModal')?.addEventListener('click', async () => {
        await sincronizarMedicosNube(estabActivo, instActiva);
        actualizarBadgeEstado();
        renderListaModal();
      });

      limpiarFormularioModal();
      renderListaModal();
      actualizarBadgeEstado();

      sincronizarMedicosNube(estabActivo, instActiva).then(() => {
        actualizarBadgeEstado();
        renderListaModal();
      }).catch(() => {});
    },
    preConfirm: () => {
      // Si el usuario dejó datos escritos en el panel superior y pulsó Cerrar, guardarlos también
      const pNom = document.getElementById('nuevo_med_pnom')?.value.trim();
      const nom = document.getElementById('nuevo_med_nombre')?.value.trim();
      const ced = document.getElementById('nuevo_med_cedula')?.value.trim();
      if (pNom || nom || ced) {
        document.getElementById('btnGuardarMedicoModal')?.click();
      }
      return true;
    }
  });
}
