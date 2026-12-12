// js/driveNube.js — "Mi Nube" de Archivos e Impresión con Google Drive (Apps Script)
import { obtenerCedulaSesionActual, toggleLogin } from './cloud.js';
import { mostrarLoader, ocultarLoader } from './ui.js';

// Pega aquí tu URL de Google Apps Script (/exec) cuando la publiques para dejarla fija para todos los equipos:
export const DRIVE_NUBE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw1KRfc-AmlXwfVk2FczbeyPQjidY6lwNIz-mZTXQK9OBmZ4iW1tVISXcXLvE3e3n2gag/exec';
export const MAX_NUBE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const SHARE_INBOX_CACHE = 'fichas-epi-share-inbox-v1';

const STORAGE_URL_KEY = 'driveNubeScriptUrl';

export function obtenerUrlDriveNube() {
  if (DRIVE_NUBE_SCRIPT_URL) return DRIVE_NUBE_SCRIPT_URL.trim();
  try {
    return (localStorage.getItem(STORAGE_URL_KEY) || '').trim();
  } catch (_) {
    return '';
  }
}

export function guardarUrlDriveNube(url) {
  try {
    localStorage.setItem(STORAGE_URL_KEY, String(url || '').trim());
  } catch (_) {}
}

export function formatearTamanoBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function obtenerIconoArchivoNube(mimeType = '', fileName = '') {
  const m = String(mimeType).toLowerCase();
  const ext = String(fileName).split('.').pop()?.toLowerCase() || '';
  if (m.includes('pdf') || ext === 'pdf') return '📕';
  if (m.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) return '🖼️';
  if (m.includes('sheet') || m.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext)) return '📗';
  if (m.includes('word') || ['doc', 'docx'].includes(ext)) return '📘';
  return '📄';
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

function base64ToBlob(base64, mimeType) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

async function llamarDriveApi(payload) {
  const url = obtenerUrlDriveNube();
  if (!url) throw new Error('Falta configurar la URL de Google Apps Script.');

  // text/plain evita CORS preflight OPTIONS que Google Apps Script no responde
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

async function imprimirArchivoNube(fileId, fileName, mimeType, viewUrl) {
  const cedula = obtenerCedulaSesionActual();
  if (!cedula) return;

  mostrarLoader(`Preparando "${fileName}" para imprimir...`);
  try {
    const data = await llamarDriveApi({ action: 'get', cedula, fileId });
    const blob = base64ToBlob(data.base64, data.mimeType || mimeType);
    const blobUrl = URL.createObjectURL(blob);
    ocultarLoader();

    const isImg = (data.mimeType || mimeType || '').startsWith('image/');
    if (isImg) {
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(`<!doctype html><html><head><title>${escapeHtml(fileName)}</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff;}img{max-width:100%;max-height:100vh;object-fit:contain;}</style></head><body><img src="${blobUrl}" onload="setTimeout(()=>window.print(),250)"></body></html>`);
        win.document.close();
        return;
      }
    }

    const win = window.open(blobUrl, '_blank');
    if (win) {
      win.addEventListener('load', () => {
        setTimeout(() => { try { win.print(); } catch (_) {} }, 400);
      });
    } else {
      window.open(viewUrl, '_blank');
    }
  } catch (err) {
    ocultarLoader();
    if (viewUrl) window.open(viewUrl, '_blank');
    else Swal.fire('Error', err.message, 'error');
  }
}

async function descargarArchivoNube(fileId, fileName, mimeType, downloadUrl) {
  const cedula = obtenerCedulaSesionActual();
  if (!cedula) return;
  mostrarLoader(`Descargando "${fileName}"...`);
  try {
    const data = await llamarDriveApi({ action: 'get', cedula, fileId });
    const blob = base64ToBlob(data.base64, data.mimeType || mimeType);
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = data.name || fileName || 'archivo';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    ocultarLoader();
  } catch (err) {
    ocultarLoader();
    if (downloadUrl) window.open(downloadUrl, '_blank');
    else Swal.fire('Error', err.message, 'error');
  }
}

export async function configurarUrlDriveModal() {
  const actual = obtenerUrlDriveNube();
  const { value: nuevaUrl } = await Swal.fire({
    title: 'Conectar Google Drive (5TB)',
    html: `
      <div class="text-start small mb-2">
        Pega la URL de tu <b>Google Apps Script Web App</b> (termina en <code>/exec</code>).<br>
        <span class="text-muted">Archivo guía en el proyecto: <code>scripts/drive_nube_apps_script.gs</code></span>
      </div>
    `,
    input: 'url',
    inputValue: actual,
    inputPlaceholder: 'https://script.google.com/macros/s/.../exec',
    showCancelButton: true,
    confirmButtonText: 'Guardar URL',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--apple-blue)'
  });

  if (nuevaUrl) {
    guardarUrlDriveNube(nuevaUrl);
    Swal.fire({ icon: 'success', title: 'URL guardada', timer: 1300, showConfirmButton: false })
      .then(() => abrirMiNubeDrive());
  }
}

export async function abrirMiNubeDrive(archivoCompartido = null) {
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

  const scriptUrl = obtenerUrlDriveNube();
  if (!scriptUrl) {
    return configurarUrlDriveModal();
  }

  if (archivoCompartido) {
    mostrarLoader(`Subiendo "${archivoCompartido.name}" a Mi Nube...`);
    try {
      await subirArchivoADriveNube(archivoCompartido, cedula);
      ocultarLoader();
      Swal.fire({ icon: 'success', title: '¡Subido a tu Nube!', text: archivoCompartido.name, timer: 1600, showConfirmButton: false });
    } catch (err) {
      ocultarLoader();
      Swal.fire('Error al subir', err.message, 'error');
    }
  }

  let archivos = [];
  let filtro = '';

  const html = `
    <div id="miNubeWrap" class="text-start">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <span class="badge bg-primary-subtle text-primary border border-primary-subtle" style="font-size:0.75rem;">
          ☁️ Carpeta Drive · C.I: ${escapeHtml(cedula)}
        </span>
        <div class="d-flex gap-2">
          <button type="button" id="btnRefrescarNube" class="btn btn-sm btn-outline-primary py-0 px-2" style="font-size:0.75rem; border-radius:999px;">🔄 Actualizar</button>
          <button type="button" id="btnConfigUrlNube" class="btn btn-sm btn-outline-secondary py-0 px-2" style="font-size:0.75rem; border-radius:999px;">⚙️ URL</button>
        </div>
      </div>

      <div id="nubeDropzone" class="nube-dropzone mb-3" tabindex="0">
        <input type="file" id="nubeFileInput" multiple hidden>
        <div style="font-size:1.6rem;">📤</div>
        <div class="fw-semibold" style="font-size:0.9rem;">Arrastra archivos aquí o toca para subir</div>
        <small class="text-muted" style="font-size:0.76rem;">PDFs, imágenes, Word, Excel (máx. 25 MB c/u)</small>
      </div>

      <div class="mb-2">
        <input type="search" id="nubeSearchInput" class="form-control form-control-sm" placeholder="🔍 Buscar archivo en tu nube...">
      </div>

      <div id="nubeListaArchivos" class="list-group" style="max-height: 310px; overflow-y: auto;">
        <div class="text-center text-muted py-4 small">Cargando archivos de Google Drive...</div>
      </div>
    </div>
  `;

  Swal.fire({
    title: '☁️ Mi Nube (Cola de Impresión)',
    html,
    width: '680px',
    focusConfirm: false,
    showCancelButton: false,
    confirmButtonText: 'Cerrar',
    confirmButtonColor: 'var(--apple-blue)',
    didOpen: () => {
      const dropzone = document.getElementById('nubeDropzone');
      const fileInput = document.getElementById('nubeFileInput');
      const listaEl = document.getElementById('nubeListaArchivos');
      const searchEl = document.getElementById('nubeSearchInput');
      const btnRef = document.getElementById('btnRefrescarNube');
      const btnCfg = document.getElementById('btnConfigUrlNube');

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
          const tam = formatearTamanoBytes(f.size);
          const fecha = f.updatedAt ? new Date(f.updatedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '';
          return `
            <div class="list-group-item nube-file-item d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3 mb-2">
              <div style="min-width: 180px; flex: 1 1 220px;">
                <div class="fw-semibold text-truncate" style="font-size:0.88rem; max-width:340px;" title="${escapeHtml(f.name)}">${ico} ${escapeHtml(f.name)}</div>
                <small class="text-muted" style="font-size:0.74rem;">${tam}${fecha ? ' · ' + fecha : ''}</small>
              </div>
              <div class="d-flex align-items-center gap-1">
                <button type="button" class="btn btn-sm btn-primary py-1 px-2 btn-nube-print" data-id="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" data-mime="${escapeHtml(f.mimeType || '')}" data-view="${escapeHtml(f.viewUrl || '')}" title="Ver / Imprimir">🖨️ Imprimir</button>
                <button type="button" class="btn btn-sm btn-outline-secondary py-1 px-2 btn-nube-dl" data-id="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" data-mime="${escapeHtml(f.mimeType || '')}" data-dl="${escapeHtml(f.downloadUrl || '')}" title="Descargar">⬇️</button>
                <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2 btn-nube-del" data-id="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" title="Eliminar">🗑️</button>
              </div>
            </div>
          `;
        }).join('');

        listaEl.querySelectorAll('.btn-nube-print').forEach(b => {
          b.addEventListener('click', () => imprimirArchivoNube(b.dataset.id, b.dataset.name, b.dataset.mime, b.dataset.view));
        });
        listaEl.querySelectorAll('.btn-nube-dl').forEach(b => {
          b.addEventListener('click', () => descargarArchivoNube(b.dataset.id, b.dataset.name, b.dataset.mime, b.dataset.dl));
        });
        listaEl.querySelectorAll('.btn-nube-del').forEach(b => {
          b.addEventListener('click', async () => {
            if (!confirm(`¿Eliminar "${b.dataset.name}" de tu nube?`)) return;
            try {
              b.disabled = true;
              await llamarDriveApi({ action: 'delete', cedula, fileId: b.dataset.id });
              await cargarLista();
            } catch (err) {
              b.disabled = false;
              alert('No se pudo eliminar: ' + err.message);
            }
          });
        });
      };

      const cargarLista = async () => {
        if (listaEl) listaEl.innerHTML = '<div class="text-center text-muted py-4 small">Cargando archivos...</div>';
        try {
          const res = await llamarDriveApi({ action: 'list', cedula });
          archivos = Array.isArray(res.files) ? res.files : [];
          renderLista();
        } catch (err) {
          if (listaEl) {
            listaEl.innerHTML = `<div class="text-center text-danger py-3 small">Error: ${escapeHtml(err.message)}</div>`;
          }
        }
      };

      const manejarSubida = async (fileList) => {
        const filesArr = Array.from(fileList || []);
        if (filesArr.length === 0) return;
        if (listaEl) listaEl.innerHTML = `<div class="text-center text-primary py-4 small fw-semibold">Subiendo ${filesArr.length} archivo(s)...</div>`;
        for (const f of filesArr) {
          try {
            await subirArchivoADriveNube(f, cedula);
          } catch (err) {
            alert(`Error subiendo ${f.name}: ${err.message}`);
          }
        }
        await cargarLista();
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

      btnRef?.addEventListener('click', cargarLista);
      btnCfg?.addEventListener('click', () => {
        Swal.close();
        configurarUrlDriveModal();
      });

      cargarLista();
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

    await cache.delete(firstReq);
    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, document.title, cleanUrl);

    setTimeout(() => abrirMiNubeDrive(file), 350);
  } catch (err) {
    console.warn('Error leyendo archivo compartido PWA:', err);
  }
}

window.abrirMiNubeDrive = abrirMiNubeDrive;
