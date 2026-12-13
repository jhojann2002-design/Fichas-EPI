// js/driveNube.js — "Mi Nube" de Archivos e Impresión con Google Drive (Apps Script)
import { obtenerCedulaSesionActual, toggleLogin } from './cloud.js';
import { mostrarLoader, ocultarLoader } from './ui.js';

export const DRIVE_NUBE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw1KRfc-AmlXwfVk2FczbeyPQjidY6lwNIz-mZTXQK9OBmZ4iW1tVISXcXLvE3e3n2gag/exec';
export const MAX_NUBE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const SHARE_INBOX_CACHE = 'fichas-epi-share-inbox-v1';

export function obtenerUrlDriveNube() {
  return String(DRIVE_NUBE_SCRIPT_URL || '').trim();
}

export function formatearTamanoBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

const SVG_NUBE_CLOUD = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"></path></svg>`;
const SVG_NUBE_UPLOAD = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="color: var(--apple-blue);"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>`;
const SVG_NUBE_PRINT = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>`;
const SVG_NUBE_DL = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
const SVG_NUBE_TRASH = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;

export function obtenerIconoArchivoNube(mimeType = '', fileName = '') {
  const m = String(mimeType).toLowerCase();
  const ext = String(fileName).split('.').pop()?.toLowerCase() || '';
  if (m.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="color:#0a84ff;"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`;
  }
  const color = (m.includes('pdf') || ext === 'pdf')
    ? '#ff453a'
    : ((m.includes('sheet') || m.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext))
      ? '#30d158'
      : ((m.includes('word') || ['doc', 'docx'].includes(ext)) ? '#0a84ff' : 'var(--apple-text-muted)'));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>`;
}

export function obtenerMiniaturaDriveUrl(fileId) {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w200`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

async function llamarDriveApi(payload) {
  const url = obtenerUrlDriveNube();
  if (!url) throw new Error('Servicio de nube no configurado.');

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    throw new Error(`Error HTTP ${res.status} al conectar con Drive.`);
  }
  const data = await res.json();
  if (!data || data.ok === false) {
    throw new Error(data?.error || 'Respuesta inválida de Google Drive.');
  }
  return data;
}

export async function subirArchivoADriveNube(file, cedula) {
  if (!file) throw new Error('Archivo inválido.');
  if (file.size > MAX_NUBE_FILE_BYTES) {
    throw new Error(`"${file.name}" supera el máximo de 25 MB.`);
  }
  const base64 = await fileToBase64(file);
  return llamarDriveApi({
    action: 'upload',
    cedula,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    base64
  });
}

const _blobCache = new Map();
const MAX_BLOB_CACHE_ENTRIES = 5;

function guardarBlobEnCache(fileId, blob) {
  if (_blobCache.has(fileId)) _blobCache.delete(fileId);
  while (_blobCache.size >= MAX_BLOB_CACHE_ENTRIES) {
    const oldestKey = _blobCache.keys().next().value;
    if (oldestKey === undefined) break;
    _blobCache.delete(oldestKey);
  }
  _blobCache.set(fileId, blob);
}

function base64ToBlob(base64, mimeType) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

async function imprimirArchivoNube(fileId, fileName, mimeType, viewUrl) {
  const cedula = obtenerCedulaSesionActual();
  const isImg = String(mimeType || '').toLowerCase().startsWith('image/');
  if (isImg) {
    const imgUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w2000`;
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(`<!doctype html><html><head><title>${escapeHtml(fileName)}</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff;}img{max-width:100%;max-height:100vh;object-fit:contain;}</style></head><body><img src="${imgUrl}" onload="setTimeout(()=>window.print(),300)"></body></html>`);
      win.document.close();
      return;
    }
  }

  // Para PDFs y documentos: cargar el Blob real para que el visor nativo imprima todas las páginas (no el wrapper /preview de Drive)
  if (!cedula) {
    window.open(viewUrl || `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`, '_blank', 'noopener');
    return;
  }

  // Abrir pestaña síncronamente para evitar bloqueo de popups
  const printWin = window.open('', '_blank');
  if (printWin) {
    printWin.document.write(`<!doctype html><html><head><title>Cargando ${escapeHtml(fileName)}...</title><style>body{font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;color:#444;}</style></head><body><div>Preparando documento para imprimir...</div></body></html>`);
  }

  try {
    let blob = _blobCache.get(fileId);
    if (!blob) {
      const data = await llamarDriveApi({ action: 'get', cedula, fileId });
      blob = base64ToBlob(data.base64, data.mimeType || mimeType || 'application/pdf');
    }
    guardarBlobEnCache(fileId, blob);
    const blobUrl = URL.createObjectURL(blob);
    setTimeout(() => {
      try { URL.revokeObjectURL(blobUrl); } catch (_) {}
    }, 60000);
    if (printWin) {
      printWin.location.href = blobUrl;
      setTimeout(() => {
        try { printWin.focus(); printWin.print(); } catch (_) {}
      }, 700);
    } else {
      window.open(blobUrl, '_blank');
    }
  } catch (err) {
    if (printWin) {
      printWin.location.href = viewUrl || `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
    } else {
      Swal.fire('Error', err.message, 'error');
    }
  }
}

function verVistaPreviaNube(fileId, viewUrl) {
  window.open(viewUrl || `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`, '_blank', 'noopener');
}

function descargarArchivoNube(fileId, fileName, downloadUrl) {
  const url = downloadUrl || `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  if (fileName) a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function leerCacheNube(cedula) {
  try {
    const raw = sessionStorage.getItem(`nubeCache_${cedula}`);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function guardarCacheNube(cedula, files) {
  try {
    sessionStorage.setItem(`nubeCache_${cedula}`, JSON.stringify(files || []));
  } catch (_) {}
}

export async function abrirMiNubeDrive(archivoCompartido = null, onSharedUploaded = null) {
  if (typeof Swal === 'undefined') return;

  const menuEl = document.getElementById('menuOpciones');
  if (menuEl && menuEl.classList.contains('show')) {
    const bsOff = typeof bootstrap !== 'undefined' && bootstrap.Offcanvas
      ? bootstrap.Offcanvas.getInstance(menuEl)
      : null;
    if (bsOff) bsOff.hide();
    await new Promise(r => setTimeout(r, 250));
  }

  const cedula = obtenerCedulaSesionActual();
  if (!cedula) {
    const res = await Swal.fire({
      icon: 'info',
      title: 'Inicia sesión con tu cédula',
      text: 'Para ver y subir archivos a tu nube personal entre tu celular y otras PCs, accede primero con tu número de cédula.',
      showCancelButton: true,
      confirmButtonText: 'Iniciar sesión',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--apple-blue)'
    });
    if (res.isConfirmed) {
      await toggleLogin();
      if (obtenerCedulaSesionActual()) {
        return abrirMiNubeDrive(archivoCompartido);
      }
    }
    return;
  }

  if (!obtenerUrlDriveNube()) {
    return Swal.fire('Error', 'Servicio de nube no configurado.', 'error');
  }

  let archivos = leerCacheNube(cedula) || [];

  if (archivoCompartido) {
    mostrarLoader(`Subiendo "${archivoCompartido.name}" a Mi Nube...`);
    try {
      const upRes = await subirArchivoADriveNube(archivoCompartido, cedula);
      if (upRes?.file) {
        archivos = [upRes.file, ...archivos.filter(x => x.id !== upRes.file.id)];
        guardarCacheNube(cedula, archivos);
      }
      if (typeof onSharedUploaded === 'function') {
        try { await onSharedUploaded(); } catch (_) {}
      }
      ocultarLoader();
      Swal.fire({ icon: 'success', title: '¡Subido a tu Nube!', text: archivoCompartido.name, timer: 1400, showConfirmButton: false });
    } catch (err) {
      ocultarLoader();
      Swal.fire('Error al subir', err.message, 'error');
    }
  }

  let filtro = '';
  let pollTimer = null;
  let listRequestSeq = 0;
  let ultimaFirma = JSON.stringify(archivos.map(a => `${a.id}:${a.updatedAt}`));

  const html = `
    <div id="miNubeWrap" class="text-start">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <span class="badge bg-primary-subtle text-primary border border-primary-subtle d-inline-flex align-items-center gap-1" style="font-size:0.75rem;">
          ${SVG_NUBE_CLOUD} Carpeta Drive · C.I: ${escapeHtml(cedula)}
        </span>
      </div>

      <div id="nubeDropzone" class="nube-dropzone mb-3" tabindex="0">
        <input type="file" id="nubeFileInput" multiple hidden>
        <div class="mb-1">${SVG_NUBE_UPLOAD}</div>
        <div class="fw-semibold" style="font-size:0.9rem;">Arrastra archivos aquí o toca para subir</div>
        <small class="text-muted" style="font-size:0.76rem;">PDFs, imágenes, Word, Excel (máx. 25 MB c/u)</small>
      </div>

      <div class="mb-2">
        <input type="search" id="nubeSearchInput" class="form-control form-control-sm" placeholder="Buscar archivo en tu nube...">
      </div>

      <div id="nubeListaArchivos" class="list-group" style="max-height: 330px; overflow-y: auto;">
        <div class="text-center text-muted py-4 small">Cargando archivos...</div>
      </div>
    </div>
  `;

  Swal.fire({
    title: 'Mi Nube (Cola de Impresión)',
    html,
    width: '700px',
    focusConfirm: false,
    showCancelButton: false,
    confirmButtonText: 'Cerrar',
    confirmButtonColor: 'var(--apple-blue)',
    willClose: () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    },
    didOpen: () => {
      const dropzone = document.getElementById('nubeDropzone');
      const fileInput = document.getElementById('nubeFileInput');
      const listaEl = document.getElementById('nubeListaArchivos');
      const searchEl = document.getElementById('nubeSearchInput');

      const renderLista = () => {
        if (!listaEl) return;
        const q = filtro.toLowerCase().trim();
        const items = q
          ? archivos.filter(f => String(f.name || '').toLowerCase().includes(q))
          : archivos;

        if (items.length === 0) {
          listaEl.innerHTML = `<div class="text-center text-muted py-4 small">${archivos.length === 0 ? 'Tu carpeta está vacía. Arrastra un archivo arriba para enviarlo a otra PC.' : 'Sin coincidencias.'}</div>`;
          return;
        }

        listaEl.innerHTML = items.map(f => {
          const ico = obtenerIconoArchivoNube(f.mimeType, f.name);
          const thumbUrl = obtenerMiniaturaDriveUrl(f.id);
          const tam = formatearTamanoBytes(f.size);
          const fecha = f.updatedAt ? new Date(f.updatedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '';
          return `
            <div class="list-group-item nube-file-item d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3 mb-2">
              <div class="d-flex align-items-center gap-2" style="min-width: 190px; flex: 1 1 240px;">
                <div class="nube-thumb-wrap" data-id="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" data-mime="${escapeHtml(f.mimeType || '')}" data-view="${escapeHtml(f.viewUrl || '')}" title="Ver vista previa">
                  <img src="${thumbUrl}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
                  <span class="nube-thumb-fallback" style="display:none;">${ico}</span>
                </div>
                <div style="min-width: 0; flex: 1;">
                  <div class="fw-semibold text-truncate" style="font-size:0.88rem; max-width:300px;" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</div>
                  <small class="text-muted" style="font-size:0.74rem;">${tam}${fecha ? ' · ' + fecha : ''}</small>
                </div>
              </div>
              <div class="d-flex align-items-center gap-1">
                <button type="button" class="btn btn-sm btn-primary py-1 px-2 d-inline-flex align-items-center gap-1 btn-nube-print" data-id="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" data-mime="${escapeHtml(f.mimeType || '')}" data-view="${escapeHtml(f.viewUrl || '')}" title="Ver / Imprimir">${SVG_NUBE_PRINT}<span>Imprimir</span></button>
                <button type="button" class="btn btn-sm btn-outline-secondary py-1 px-2 d-inline-flex align-items-center btn-nube-dl" data-id="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" data-dl="${escapeHtml(f.downloadUrl || '')}" title="Descargar">${SVG_NUBE_DL}</button>
                <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2 d-inline-flex align-items-center btn-nube-del" data-id="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" title="Eliminar">${SVG_NUBE_TRASH}</button>
              </div>
            </div>
          `;
        }).join('');

        listaEl.querySelectorAll('.nube-thumb-wrap').forEach(el => {
          el.addEventListener('click', () => verVistaPreviaNube(el.dataset.id, el.dataset.view));
        });
        listaEl.querySelectorAll('.btn-nube-print').forEach(el => {
          el.addEventListener('click', () => imprimirArchivoNube(el.dataset.id, el.dataset.name, el.dataset.mime, el.dataset.view));
        });
        listaEl.querySelectorAll('.btn-nube-dl').forEach(b => {
          b.addEventListener('click', () => descargarArchivoNube(b.dataset.id, b.dataset.name, b.dataset.dl));
        });
        listaEl.querySelectorAll('.btn-nube-del').forEach(b => {
          b.addEventListener('click', async () => {
            if (!confirm(`¿Eliminar "${b.dataset.name}" de tu nube?`)) return;
            const idDel = b.dataset.id;
            listRequestSeq++;
            archivos = archivos.filter(x => x.id !== idDel);
            guardarCacheNube(cedula, archivos);
            renderLista();
            try {
              await llamarDriveApi({ action: 'delete', cedula, fileId: idDel });
            } catch (err) {
              alert('No se pudo eliminar: ' + err.message);
              cargarLista(true);
            }
          });
        });
      };

      const cargarLista = async (silencioso = false) => {
        if (!document.getElementById('miNubeWrap')) return;
        const reqSeq = ++listRequestSeq;
        if (!silencioso && archivos.length === 0 && listaEl) {
          listaEl.innerHTML = '<div class="text-center text-muted py-4 small">Cargando archivos...</div>';
        }
        try {
          const res = await llamarDriveApi({ action: 'list', cedula });
          if (reqSeq !== listRequestSeq || !document.getElementById('miNubeWrap')) return;
          const nuevos = Array.isArray(res.files) ? res.files : [];
          const nuevaFirma = JSON.stringify(nuevos.map(a => `${a.id}:${a.updatedAt}`));
          archivos = nuevos;
          guardarCacheNube(cedula, archivos);
          if (nuevaFirma !== ultimaFirma || !silencioso) {
            ultimaFirma = nuevaFirma;
            renderLista();
          }
        } catch (err) {
          if (reqSeq !== listRequestSeq) return;
          if (!silencioso && archivos.length === 0 && listaEl) {
            listaEl.innerHTML = `<div class="text-center text-danger py-3 small">Error: ${escapeHtml(err.message)}</div>`;
          }
        }
      };

      const manejarSubida = async (fileList) => {
        const filesArr = Array.from(fileList || []);
        if (filesArr.length === 0) return;
        listRequestSeq++;
        if (listaEl && archivos.length === 0) {
          listaEl.innerHTML = `<div class="text-center text-primary py-4 small fw-semibold">Subiendo ${filesArr.length} archivo(s)...</div>`;
        }

        const resultados = await Promise.allSettled(
          filesArr.map(f => subirArchivoADriveNube(f, cedula))
        );

        listRequestSeq++;

        let errores = [];
        resultados.forEach((r, idx) => {
          if (r.status === 'fulfilled' && r.value?.file) {
            archivos = [r.value.file, ...archivos.filter(x => x.id !== r.value.file.id)];
          } else if (r.status === 'rejected') {
            errores.push(`${filesArr[idx].name}: ${r.reason?.message || 'Error'}`);
          }
        });

        guardarCacheNube(cedula, archivos);
        ultimaFirma = JSON.stringify(archivos.map(a => `${a.id}:${a.updatedAt}`));
        renderLista();
        if (errores.length > 0) alert(errores.join('\n'));
      };

      dropzone?.addEventListener('click', () => fileInput?.click());
      fileInput?.addEventListener('change', (e) => {
        manejarSubida(e.target.files);
        e.target.value = '';
      });

      dropzone?.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
      dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone?.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        manejarSubida(e.dataTransfer?.files);
      });

      searchEl?.addEventListener('input', (e) => {
        filtro = e.target.value || '';
        renderLista();
      });

      // Mostrar caché al instante (0ms) y sincronizar en segundo plano cada 5s
      if (archivos.length > 0) renderLista();
      cargarLista(archivos.length > 0);
      pollTimer = setInterval(() => cargarLista(true), 5000);
    }
  });
}

export async function verificarArchivoCompartidoPWA() {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  const params = new URLSearchParams(window.location.search);
  if (params.get('shared') !== '1') return;

  try {
    const cache = await caches.open(SHARE_INBOX_CACHE);
    const reqs = await cache.keys();
    if (reqs.length === 0) return;

    const firstReq = reqs[0];
    const resp = await cache.match(firstReq);
    if (!resp) return;

    const blob = await resp.blob();
    const rawName = resp.headers.get('X-Shared-File-Name') || 'archivo_compartido';
    const fileName = decodeURIComponent(rawName);
    const file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' });

    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, document.title, cleanUrl);

    // Esperar brevemente a que Firebase Auth restaure la sesión tras el redireccionamiento PWA
    for (let i = 0; i < 10 && !obtenerCedulaSesionActual(); i++) {
      await new Promise(r => setTimeout(r, 150));
    }

    const eliminarDelInbox = () => cache.delete(firstReq);
    setTimeout(() => abrirMiNubeDrive(file, eliminarDelInbox), 150);
  } catch (err) {
    console.warn('Error leyendo archivo compartido PWA:', err);
  }
}

window.abrirMiNubeDrive = abrirMiNubeDrive;
