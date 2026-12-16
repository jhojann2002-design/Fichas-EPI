// js/rxCatalog.js — Catálogo de Estudios Imagenológicos (Tarifario IESS/MSP + LocalStorage + Nube Firestore)

export const RX_CATALOG_STORAGE_KEY = 'sppatRxCatalogoDB';
const CLOUD_COLLECTION = 'catalogos_compartidos';
const CLOUD_DOC_ID = 'rx_estudios';

/**
 * Estudios base frecuentes de emergencia SIN códigos numéricos prefijados erróneos.
 * El usuario puede seleccionar libremente o añadir/editar códigos por región y proyección.
 */
export const ESTUDIOS_RX_BASE = [
  { id: 'base_rx_pie_ap_lat', estudio: 'RX PIE AP Y LATERAL', codigo: '' },
  { id: 'base_rx_tobillo_ap_lat', estudio: 'RX TOBILLO AP Y LATERAL', codigo: '' },
  { id: 'base_rx_tibia_perone_ap_lat', estudio: 'RX TIBIA Y PERONE AP Y LATERAL', codigo: '' },
  { id: 'base_rx_rodilla_ap_lat', estudio: 'RX RODILLA AP Y LATERAL', codigo: '' },
  { id: 'base_rx_femur_ap_lat', estudio: 'RX FEMUR AP Y LATERAL', codigo: '' },
  { id: 'base_rx_pelvis_ap', estudio: 'RX PELVIS AP', codigo: '' },
  { id: 'base_rx_cadera_ap_lat_comp', estudio: 'RX CADERA AP Y LATERAL COMPARATIVAS', codigo: '' },
  { id: 'base_rx_antebrazo_ap_lat', estudio: 'RX ANTEBRAZO AP Y LATERAL', codigo: '' },
  { id: 'base_rx_mano_dos_pos', estudio: 'RX MANO DOS POSICIONES', codigo: '' },
  { id: 'base_rx_torax_ap_lat', estudio: 'RX TORAX AP Y LATERAL', codigo: '' },
  { id: 'base_rx_craneo_ap_lat', estudio: 'RX CRANEO AP Y LATERAL', codigo: '' }
];

let _memoryStore = null;
let _tarifarioItems = [];
let _tarifarioPromise = null;

export function normalizarTextoImagen(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function inferirCategoriaImagen(estudio = '', codigo = '', catExplicita = '') {
  const expl = String(catExplicita || '').trim().toUpperCase();
  if (expl === 'RX' || expl === 'TAC' || expl === 'ECO') return expl;
  const txt = normalizarTextoImagen(estudio);
  if (/\bTAC\b|TOMOGRAF|ANGIOTAC|ANGIO TAC/.test(txt)) return 'TAC';
  if (/\bECO|ULTRASON|DOPPLER|DUPLEX|ECOENCEF/.test(txt)) return 'ECO';
  if (/^710\d{3}$/.test(String(codigo || '').trim())) return 'TAC';
  if (/^810\d{3}$/.test(String(codigo || '').trim()) || /^76[5-9]\d{2}$/.test(String(codigo || '').trim())) return 'ECO';
  return 'RX';
}

export function establecerTarifarioImagen(items = []) {
  if (!Array.isArray(items)) return [];
  _tarifarioItems = items
    .map(raw => {
      const codigo = String(raw.codigo || raw.c || '').trim().toUpperCase();
      const estudio = String(raw.estudio || raw.d || '').trim().toUpperCase();
      const categoria = inferirCategoriaImagen(estudio, codigo, raw.categoria || raw.k);
      const sistema = String(raw.sistema || raw.s || '').trim().toUpperCase();
      if (!estudio) return null;
      return {
        id: `tarif_${codigo || normalizarRxId(estudio)}`,
        estudio,
        codigo,
        categoria,
        sistema,
        personalizado: false,
        usoCount: 0
      };
    })
    .filter(Boolean);
  return _tarifarioItems;
}

export async function asegurarTarifarioImagen() {
  if (_tarifarioItems.length > 0) return _tarifarioItems;
  if (_tarifarioPromise) return _tarifarioPromise;

  _tarifarioPromise = (async () => {
    try {
      if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
        const res = await fetch('./catalogo_imagen_iess.json');
        if (res.ok) {
          const data = await res.json();
          return establecerTarifarioImagen(data);
        }
      } else {
        const fs = await import('fs');
        const path = await import('path');
        const { fileURLToPath } = await import('url');
        const dir = path.dirname(fileURLToPath(import.meta.url));
        const p = path.resolve(dir, '../catalogo_imagen_iess.json');
        if (fs.existsSync(p)) {
          const data = JSON.parse(fs.readFileSync(p, 'utf8'));
          return establecerTarifarioImagen(data);
        }
      }
    } catch (e) {
      console.warn('No se pudo cargar catalogo_imagen_iess.json:', e?.message || e);
    }
    return _tarifarioItems;
  })();

  return _tarifarioPromise;
}

function getStorageSafe() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (e) {}
  return null;
}

function readRawCustom() {
  const st = getStorageSafe();
  try {
    const raw = st ? st.getItem(RX_CATALOG_STORAGE_KEY) : _memoryStore;
    if (!raw) return [];
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function writeRawCustom(lista) {
  const clean = Array.isArray(lista) ? lista : [];
  const serialized = JSON.stringify(clean);
  _memoryStore = serialized;
  const st = getStorageSafe();
  if (st) {
    try {
      st.setItem(RX_CATALOG_STORAGE_KEY, serialized);
    } catch (e) {
      console.warn('No se pudo persistir catálogo Rx en localStorage:', e);
    }
  }
}

export function formatearEstudioRx(item) {
  if (!item) return '';
  if (typeof item === 'string') return item.trim().toUpperCase();
  const est = String(item.estudio || '').trim().toUpperCase();
  const cod = String(item.codigo || '').trim().toUpperCase();
  if (!est && !cod) return '';
  return cod ? `${cod} - ${est}` : est;
}

function normalizarRxId(estudio, codigo = '') {
  const raw = `${codigo ? codigo + '_' : ''}${estudio || ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return raw ? `rx_${raw}` : `rx_${Date.now()}`;
}

function normalizarItemRx(raw = {}) {
  const estudio = String(raw.estudio || '').trim().toUpperCase();
  const codigo = String(raw.codigo || '').trim().toUpperCase();
  const id = String(raw.id || normalizarRxId(estudio, codigo)).trim();
  const categoria = inferirCategoriaImagen(estudio, codigo, raw.categoria || raw.k);
  return {
    id,
    estudio,
    codigo,
    categoria,
    sistema: String(raw.sistema || raw.s || '').trim().toUpperCase(),
    personalizado: raw.personalizado !== false,
    usoCount: Number(raw.usoCount) || 0,
    updatedAt: Number(raw.updatedAt) || Date.now(),
    eliminado: Boolean(raw.eliminado),
    deletedAt: Number(raw.deletedAt) || 0
  };
}

/**
 * Retorna solo estudios personalizados guardados activos (excluyendo eliminados).
 */
export function obtenerEstudiosRxGuardados() {
  return readRawCustom()
    .map(normalizarItemRx)
    .filter(it => !it.eliminado && Boolean(it.estudio));
}

function crearClaveCatalogoRx(item) {
  const cod = String(item.codigo || '').trim().toUpperCase();
  const norm = normalizarTextoImagen(item.estudio || '');
  return `${cod}__${norm}`;
}

/**
 * Retorna el catálogo unificado (Personalizados/Nube + Tarifario IESS/MSP + Base de emergencia).
 * Todos los estudios guardados en Firestore se conservan aunque no figuren en el tarifario.
 */
export function obtenerCatalogoRxCompleto() {
  const custom = obtenerEstudiosRxGuardados().sort((a, b) => (b.usoCount - a.usoCount) || a.estudio.localeCompare(b.estudio));
  const vistos = new Map();
  const resultado = [];

  for (const c of custom) {
    const k = crearClaveCatalogoRx(c);
    if (!vistos.has(k)) {
      vistos.set(k, resultado.length);
      resultado.push(c);
    }
  }

  for (const t of _tarifarioItems) {
    const k = crearClaveCatalogoRx(t);
    if (vistos.has(k)) {
      const idx = vistos.get(k);
      if (!resultado[idx].sistema && t.sistema) resultado[idx].sistema = t.sistema;
      if (!resultado[idx].categoria && t.categoria) resultado[idx].categoria = t.categoria;
    } else {
      vistos.set(k, resultado.length);
      resultado.push(t);
    }
  }

  for (const b of ESTUDIOS_RX_BASE) {
    const baseItem = {
      ...b,
      categoria: inferirCategoriaImagen(b.estudio, b.codigo),
      sistema: '',
      personalizado: false,
      usoCount: 0
    };
    const k = crearClaveCatalogoRx(baseItem);
    if (!vistos.has(k)) {
      vistos.set(k, resultado.length);
      resultado.push(baseItem);
    }
  }

  return resultado;
}

/**
 * Retorna hasta `limite` chips rápidos frecuentes para no saturar la UI.
 */
export function obtenerChipsRapidosRx(limite = 10) {
  const custom = obtenerEstudiosRxGuardados().sort((a, b) => (b.usoCount - a.usoCount) || a.estudio.localeCompare(b.estudio));
  const seleccionados = [];
  const vistosFmt = new Set();

  for (const c of custom) {
    if (seleccionados.length >= limite) break;
    const fmt = formatearEstudioRx(c);
    if (!fmt || vistosFmt.has(fmt)) continue;
    vistosFmt.add(fmt);
    seleccionados.push(c);
  }

  for (const b of ESTUDIOS_RX_BASE) {
    if (seleccionados.length >= limite) break;
    const item = {
      ...b,
      categoria: inferirCategoriaImagen(b.estudio, b.codigo),
      personalizado: false,
      usoCount: 0
    };
    const fmt = formatearEstudioRx(item);
    if (!fmt || vistosFmt.has(fmt)) continue;
    vistosFmt.add(fmt);
    seleccionados.push(item);
  }

  return seleccionados.slice(0, limite);
}

/**
 * Buscador en tiempo real por código (5 o 6 dígitos) o palabras clave del estudio.
 */
export function buscarEstudiosImagen(query = '', limite = 25) {
  const catalogo = obtenerCatalogoRxCompleto();
  const qNorm = normalizarTextoImagen(query);
  if (!qNorm) {
    return catalogo.slice(0, limite);
  }

  const tokens = qNorm.split(' ').filter(Boolean);
  const resultados = [];

  for (const item of catalogo) {
    const codNorm = normalizarTextoImagen(item.codigo);
    const estNorm = normalizarTextoImagen(item.estudio);
    const catNorm = normalizarTextoImagen(item.categoria || '');
    const haystack = `${codNorm} ${estNorm} ${catNorm}`.trim();

    let coincide = true;
    for (const t of tokens) {
      if (!haystack.includes(t)) {
        coincide = false;
        break;
      }
    }
    if (!coincide) continue;

    let score = 0;
    if (codNorm && codNorm === qNorm) score += 1000;
    else if (codNorm && codNorm.startsWith(qNorm)) score += 650;
    else if (codNorm && tokens.some(t => codNorm.startsWith(t))) score += 350;

    if (item.personalizado) score += 140 + Math.min(item.usoCount || 0, 50);
    if (estNorm.startsWith(qNorm)) score += 120;
    else if (tokens.every(t => estNorm.includes(t))) score += 60;
    if (!item.codigo) score -= 5;
    score -= Math.min(estNorm.length, 160) * 0.1;

    resultados.push({ item, score });
  }

  resultados.sort((a, b) => b.score - a.score || (a.item.estudio.length - b.item.estudio.length));
  return resultados.slice(0, limite).map(r => r.item);
}

async function getCloudHelpersSafe() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  try {
    return await import('./cloud.js');
  } catch (e) {
    return null;
  }
}

export async function publicarCatalogoRxNube(itemOrList = null) {
  const cloud = await getCloudHelpersSafe();
  if (!cloud?.guardarDocumentoCompartido) return false;
  const items = Array.isArray(itemOrList)
    ? itemOrList
    : (itemOrList ? [itemOrList] : readRawCustom().map(normalizarItemRx));
  if (items.length === 0) return false;

  const mapItems = {};
  items.forEach(it => {
    const norm = normalizarItemRx(it);
    if (norm.id) {
      mapItems[norm.id] = norm;
    }
  });

  try {
    await cloud.guardarDocumentoCompartido(CLOUD_COLLECTION, CLOUD_DOC_ID, {
      actualizadoEn: Date.now(),
      items: mapItems
    }, { merge: true });
    return true;
  } catch (e) {
    console.warn('Catálogo Rx en modo local (nube no disponible o sin permisos):', e?.message || e);
    return false;
  }
}

export async function sincronizarCatalogoRxNube() {
  const cloud = await getCloudHelpersSafe();
  if (!cloud?.leerDocumentoCompartido) return obtenerCatalogoRxCompleto();

  try {
    const remote = await cloud.leerDocumentoCompartido(CLOUD_COLLECTION, CLOUD_DOC_ID);
    const remoteItems = remote?.items && typeof remote.items === 'object'
      ? Object.values(remote.items)
      : [];

    const localRaw = readRawCustom().map(normalizarItemRx);
    const mergedMap = new Map();
    localRaw.forEach(it => mergedMap.set(it.id, it));

    let huboCambios = false;
    remoteItems.forEach(rawRem => {
      const rem = normalizarItemRx(rawRem);
      if (!rem.id || (!rem.estudio && !rem.eliminado)) return;
      const loc = mergedMap.get(rem.id);
      if (!loc) {
        mergedMap.set(rem.id, rem);
        huboCambios = true;
      } else {
        const remTs = Math.max(rem.updatedAt || 0, rem.deletedAt || 0);
        const locTs = Math.max(loc.updatedAt || 0, loc.deletedAt || 0);
        if (remTs > locTs) {
          mergedMap.set(rem.id, {
            ...rem,
            usoCount: Math.max(loc.usoCount || 0, rem.usoCount || 0)
          });
          huboCambios = true;
        }
      }
    });

    if (huboCambios) {
      writeRawCustom(Array.from(mergedMap.values()));
    }
  } catch (e) {
    console.warn('No se pudo sincronizar catálogo Rx con Firestore (usando local):', e?.message || e);
  }
  return obtenerCatalogoRxCompleto();
}

export function guardarEstudioRxPersonalizado({ id = '', estudio = '', codigo = '', categoria = '' } = {}, opciones = {}) {
  const estUp = String(estudio || '').trim().toUpperCase();
  const codUp = String(codigo || '').trim().toUpperCase();
  if (!estUp) return null;

  const lista = readRawCustom().map(normalizarItemRx);
  const nuevoId = id ? String(id).trim() : normalizarRxId(estUp, codUp);
  const estNorm = normalizarTextoImagen(estUp);
  const idx = lista.findIndex(it =>
    it.id === nuevoId ||
    (!it.eliminado && normalizarTextoImagen(it.estudio) === estNorm && (it.codigo || '') === codUp)
  );

  // Si ya existe exacto en el tarifario y no lo personalizó el usuario con algo distinto,
  // igualmente lo guardamos como personalizado/usado si viene de alta manual para que quede priorizado y en la nube si no estaba.
  const registro = normalizarItemRx({
    id: idx >= 0 ? lista[idx].id : nuevoId,
    estudio: estUp,
    codigo: codUp,
    categoria: categoria || inferirCategoriaImagen(estUp, codUp),
    personalizado: true,
    usoCount: (idx >= 0 ? lista[idx].usoCount : 0) + (opciones.incrementarUso !== false ? 1 : 0),
    updatedAt: Date.now(),
    eliminado: false,
    deletedAt: 0
  });

  if (idx >= 0) {
    lista[idx] = registro;
  } else {
    lista.unshift(registro);
  }
  writeRawCustom(lista);

  const yaEnTarifario = _tarifarioItems.some(t =>
    (t.codigo || '') === codUp && normalizarTextoImagen(t.estudio) === estNorm
  );
  if (opciones.sincronizarNube !== false && (!yaEnTarifario || opciones.forzarNube)) {
    publicarCatalogoRxNube(registro).catch(() => {});
  }
  return registro;
}

export function eliminarEstudioRxPersonalizado(id, opciones = {}) {
  if (!id) return false;
  const lista = readRawCustom().map(normalizarItemRx);
  const idx = lista.findIndex(it => it.id === id);
  if (idx < 0) return false;

  const now = Date.now();
  lista[idx] = {
    ...lista[idx],
    eliminado: true,
    deletedAt: now,
    updatedAt: now
  };
  writeRawCustom(lista);

  if (opciones.sincronizarNube !== false) {
    publicarCatalogoRxNube(lista[idx]).catch(() => {});
  }
  return true;
}
