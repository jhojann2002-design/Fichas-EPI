// js/rxCatalog.js — Catálogo de Estudios Imagenológicos (Form. 012A) con LocalStorage + Nube Firestore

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
  return {
    id,
    estudio,
    codigo,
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

/**
 * Retorna el catálogo unificado para mostrar como chips:
 * primero los estudios personalizados guardados (con código/región propios)
 * y luego los base que no colisionen exactamente en texto formateado.
 */
export function obtenerCatalogoRxCompleto() {
  const custom = obtenerEstudiosRxGuardados().sort((a, b) => (b.usoCount - a.usoCount) || a.estudio.localeCompare(b.estudio));
  const vistos = new Set(custom.map(c => formatearEstudioRx(c)));
  const bases = ESTUDIOS_RX_BASE
    .map(b => ({ ...b, personalizado: false, usoCount: 0 }))
    .filter(b => !vistos.has(formatearEstudioRx(b)));
  return [...custom, ...bases];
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

export function guardarEstudioRxPersonalizado({ id = '', estudio = '', codigo = '' } = {}, opciones = {}) {
  const estUp = String(estudio || '').trim().toUpperCase();
  const codUp = String(codigo || '').trim().toUpperCase();
  if (!estUp) return null;

  const lista = readRawCustom().map(normalizarItemRx);
  const nuevoId = id ? String(id).trim() : normalizarRxId(estUp, codUp);
  const idx = lista.findIndex(it =>
    it.id === nuevoId ||
    (!it.eliminado && it.estudio === estUp && (it.codigo || '') === codUp)
  );

  const registro = normalizarItemRx({
    id: idx >= 0 ? lista[idx].id : nuevoId,
    estudio: estUp,
    codigo: codUp,
    personalizado: true,
    usoCount: (idx >= 0 ? lista[idx].usoCount : 0) + (opciones.incrementarUso ? 1 : 0),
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

  if (opciones.sincronizarNube !== false) {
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

export function toggleEstudioRxEnTexto(textoActual = '', estudioFormateado = '') {
  const item = String(estudioFormateado || '').trim().toUpperCase();
  if (!item) return String(textoActual || '').trim().toUpperCase();

  const actuales = String(textoActual || '')
    .split(/[\n,;]+/)
    .map(s => s.trim().toUpperCase())
    .filter(Boolean);

  const idx = actuales.indexOf(item);
  if (idx >= 0) {
    actuales.splice(idx, 1);
  } else {
    actuales.push(item);
  }
  return actuales.join(', ');
}
