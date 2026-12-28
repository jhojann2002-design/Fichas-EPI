// js/derivacionStore.js - Persistencia temporal local (IndexedDB) para fotos y PDFs de Derivación
// Permite sobrevivir a recargas, saltos al Paso 1 (Epicrisis) o suspensión de pestaña al abrir la cámara en celular.

const DB_NAME = 'angelGuardiaDerivacionDB';
const DB_VERSION = 1;
const STORE_NAME = 'archivos';

let _dbPromise = null;

function abrirDb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
  return _dbPromise;
}

export async function guardarArchivoDerivacion(clave, valor) {
  const db = await abrirDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (valor === null || valor === undefined) {
        store.delete(clave);
      } else {
        store.put(valor, clave);
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (_) {
      resolve(false);
    }
  });
}

export async function obtenerArchivoDerivacion(clave) {
  const db = await abrirDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(clave);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
}

export async function eliminarArchivoDerivacion(clave) {
  return guardarArchivoDerivacion(clave, null);
}

export async function listarClavesDerivacion() {
  const db = await abrirDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch (_) {
      resolve([]);
    }
  });
}

export async function limpiarStoreDerivacion() {
  const db = await abrirDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (_) {
      resolve(false);
    }
  });
}
