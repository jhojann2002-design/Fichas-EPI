// js/capturaMovil.js - Vista rápida móvil para subir cédulas / SSC directo a la PC vía QR en vivo
import {
  cargarImagenSegura,
  detectarTarjetasEnCanvas
} from './derivacionScanner.js';
import {
  abrirEditorRecorte,
  enlazarEventosCanvasEditorPublic
} from './derivacionUi.js';
import { mostrarLoader, ocultarLoader } from './ui.js';
import { escapeHtml } from './epiUtils.js';

let _tokenActivo = '';
let _metaSala = null;
let _itemsSubidos = {};

function toastMovil(icon, title, text = '') {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      toast: true,
      position: 'top',
      icon,
      title,
      text,
      showConfirmButton: false,
      timer: icon === 'error' ? 3600 : 2100
    });
  }
}

function salirVistaCaptura() {
  const url = `${window.location.origin}${window.location.pathname}`;
  window.location.href = url;
}

function renderizarContenedorBase(html) {
  const cont = document.getElementById('vistaCapturaMovil');
  if (!cont) return;
  cont.innerHTML = html;
  cont.style.display = 'block';
}

function renderizarLoginRequerido() {
  renderizarContenedorBase(`
    <div class="qr-movil-shell">
      <div class="qr-movil-card text-center">
        <div class="qr-movil-badge mb-2">Subida rápida por QR</div>
        <h4 class="fw-bold mb-2">Inicia sesión con tu cédula</h4>
        <p class="small text-muted mb-4">
          Para proteger los documentos del paciente, las fotos se envían únicamente entre sesiones autenticadas.
        </p>
        <button type="button" class="btn-apple w-100 py-3 fw-bold mb-3" onclick="window.toggleLogin && window.toggleLogin()">
          Iniciar sesión
        </button>
        <button type="button" class="drv-btn-subtle w-100 py-2" onclick="window.salirVistaCapturaMovil()">
          Volver a la app completa
        </button>
      </div>
    </div>
  `);
}

function renderizarSalaNoDisponible(mensaje) {
  renderizarContenedorBase(`
    <div class="qr-movil-shell">
      <div class="qr-movil-card text-center">
        <div class="mb-2" style="font-size: 2rem;">⏱</div>
        <h5 class="fw-bold mb-2">Sesión QR no disponible</h5>
        <p class="small text-muted mb-4">${escapeHtml(mensaje)}</p>
        <button type="button" class="btn-apple w-100 py-2" onclick="window.salirVistaCapturaMovil()">
          Ir a la app completa
        </button>
      </div>
    </div>
  `);
}

function obtenerEnviadosPorLado(lado) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const k = `ced_${i}_${lado}`;
    if (_itemsSubidos[k]?.dataUrl) out.push({ idx: i, key: k, ..._itemsSubidos[k] });
  }
  return out;
}

function renderizarSlotsMovil() {
  const meta = _metaSala || {};
  const rawSlots = Array.isArray(meta.slotsMeta) ? meta.slotsMeta : [];
  const sscSlots = rawSlots.filter(s => String(s.key || '').startsWith('ssc_'));
  const moduloLabel = meta.modulo === 'sppat' ? 'SPPAT' : 'DERIVACIÓN';
  const ciTxt = meta.cedula ? `C.I. ${escapeHtml(meta.cedula)}` : 'Paciente actual';

  const anvs = obtenerEnviadosPorLado('anv');
  const revs = obtenerEnviadosPorLado('rev');
  const totalEnviados = anvs.length + revs.length + sscSlots.filter(s => Boolean(_itemsSubidos[s.key]?.dataUrl)).length;

  const renderBloqueLado = (lado, titulo, lista) => {
    const ok = lista.length > 0;
    const thumbsHtml = ok
      ? `<div class="d-flex flex-wrap gap-2 justify-content-center mb-2">
          ${lista.map((it, i) => `
            <div style="width: ${lista.length === 1 ? '100%' : '47%'};">
              <div class="qr-movil-thumb-wrap">
                <img src="${it.dataUrl}" alt="${escapeHtml(titulo)} ${i + 1}" class="qr-movil-thumb">
              </div>
              <div class="small text-muted mt-1 text-center">${lado === 'anv' ? 'Anverso' : 'Reverso'} ${i + 1} ✓</div>
            </div>
          `).join('')}
        </div>`
      : '';
    const canAdd = ok && lista.length < 3;
    return `
      <div class="qr-movil-slot ${ok ? 'is-ok' : ''}">
        <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
          <div class="fw-bold">${escapeHtml(titulo)}</div>
          <span class="drv-status-pill ${ok ? 'is-ok' : ''}">${ok ? `${lista.length} enviada${lista.length === 1 ? '' : 's'} ✓` : 'Pendiente'}</span>
        </div>
        ${thumbsHtml}
        <div class="d-grid gap-2">
          <label class="drv-btn-accent w-100 py-2 mb-0 fw-semibold">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
            ${ok ? 'Reemplazar foto(s)' : 'Tomar / elegir foto (1–3 cédulas)'}
            <input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.capturarFotoAutoQrMovil('${lado}', this.files?.[0], false); this.value='';">
          </label>
          ${canAdd ? `
            <label class="drv-btn-subtle w-100 py-2 mb-0 small fw-semibold">
              + Agregar otra foto (otra cédula)
              <input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.capturarFotoAutoQrMovil('${lado}', this.files?.[0], true); this.value='';">
            </label>
          ` : ''}
        </div>
      </div>
    `;
  };

  const sscHtml = sscSlots.length > 0
    ? `
      <div class="mb-3">
        <div class="qr-movil-group-lbl mb-2">Seguro Social Campesino</div>
        <div class="qr-movil-grid">
          ${sscSlots.map(s => {
            const item = _itemsSubidos[s.key];
            const ok = Boolean(item?.dataUrl);
            const safeKey = escapeHtml(String(s.key).replace(/['"\\]/g, ''));
            return `
              <div class="qr-movil-slot ${ok ? 'is-ok' : ''}">
                <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
                  <div class="fw-bold small">${escapeHtml(s.label || s.key)}</div>
                  <span class="drv-status-pill ${ok ? 'is-ok' : ''}">${ok ? '✓ Enviado' : 'Pendiente'}</span>
                </div>
                ${ok ? `<div class="qr-movil-thumb-wrap mb-2"><img src="${item.dataUrl}" alt="${escapeHtml(s.label || s.key)}" class="qr-movil-thumb"></div>` : ''}
                <label class="drv-btn-accent w-100 py-2 mb-0 fw-semibold">
                  ${ok ? 'Repetir foto' : 'Tomar / elegir foto'}
                  <input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.capturarFotoQrMovil('${safeKey}', this.files?.[0]); this.value='';">
                </label>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `
    : '';

  renderizarContenedorBase(`
    <div class="qr-movil-shell">
      <div class="qr-movil-topbar mb-3">
        <div>
          <div class="qr-movil-badge">${escapeHtml(moduloLabel)} · ${ciTxt}</div>
          <h5 class="fw-bold mb-0 mt-1">Subir fotos a la PC</h5>
        </div>
        <div class="text-end">
          <div class="fw-bold" style="color: #0891b2; font-size: 1.05rem;">${totalEnviados}</div>
          <small class="text-muted">enviadas</small>
        </div>
      </div>

      <div class="qr-movil-hint mb-3">
        Sube <strong>1 cédula o 2–3 juntas</strong> en una sola foto: se recortan solas y aparecen <strong>al instante en la PC</strong>.
      </div>

      <div class="mb-3">
        <div class="qr-movil-group-lbl mb-2">Cédulas (detección automática)</div>
        <div class="qr-movil-grid">
          ${renderBloqueLado('anv', '1. ANVERSO(S)', anvs)}
          ${renderBloqueLado('rev', '2. REVERSO(S)', revs)}
        </div>
      </div>

      ${sscHtml}

      <div class="d-grid gap-2 mt-4 mb-5">
        <button type="button" class="drv-btn-subtle py-2" onclick="window.salirVistaCapturaMovil()">
          Listo · Ir a la app completa
        </button>
      </div>
    </div>
  `);
}

export async function capturarFotoAutoQrMovil(lado, file, append = false) {
  if (!file || !_metaSala) return;
  const esAnv = lado === 'anv';
  const lblBase = esAnv ? 'Anverso' : 'Reverso';
  mostrarLoader('Detectando cédula(s)...', 'Analizando bordes automáticamente.');
  try {
    const canvas = await cargarImagenSegura(file, 1600);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'grupal', maxTarjetas: 3, tipo: 'cedula' });
    enlazarEventosCanvasEditorPublic();
    abrirEditorRecorte({
      destino: {
        scope: 'qr',
        tipo: 'auto_cedula',
        lado,
        append: Boolean(append),
        onApply: async (procs, filtro) => {
          const lista = Array.isArray(procs) ? procs : [procs];
          const prevCount = append ? obtenerEnviadosPorLado(lado).length : 0;
          const startIdx = Math.min(2, prevCount);
          let enviados = 0;
          for (let i = 0; i < lista.length; i++) {
            const targetIdx = startIdx + i;
            if (targetIdx >= 3) break;
            const proc = lista[i];
            const slotKey = `ced_${targetIdx}_${lado}`;
            const label = `${lblBase} ${targetIdx + 1}`;
            await window.subirItemCapturaMovil(_tokenActivo, slotKey, {
              dataUrl: proc.dataUrl,
              width: proc.width,
              height: proc.height,
              filtro: filtro || 'color',
              label
            });
            _itemsSubidos[slotKey] = {
              dataUrl: proc.dataUrl,
              width: proc.width,
              height: proc.height,
              filtro: filtro || 'color',
              label
            };
            enviados++;
          }
          renderizarSlotsMovil();
          toastMovil('success', `${enviados} foto${enviados === 1 ? '' : 's'} enviada${enviados === 1 ? '' : 's'} a la PC`, lblBase);
        }
      },
      canvas,
      tarjetas,
      titulo: `Recortar ${esAnv ? 'ANVERSO(S)' : 'REVERSO(S)'} (${tarjetas.length} detectada${tarjetas.length === 1 ? '' : 's'})`
    });
  } catch (err) {
    console.error('[capturaMovil]', err);
    toastMovil('error', 'No se pudo procesar la foto', err?.message || '');
  } finally {
    ocultarLoader();
  }
}

export async function capturarFotoQrMovil(slotKey, file) {
  if (!file || !_metaSala) return;
  const slot = (_metaSala.slotsMeta || []).find(s => s.key === slotKey);
  if (!slot) return;
  mostrarLoader('Detectando bordes...', slot.label || 'Procesando imagen');
  try {
    const tipo = slot.tipo === 'carnet' ? 'carnet' : (slot.tipo === 'libre' ? 'libre' : 'cedula');
    const canvas = await cargarImagenSegura(file, 1600);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'individual', maxTarjetas: 1, tipo });
    enlazarEventosCanvasEditorPublic();
    abrirEditorRecorte({
      destino: {
        scope: 'qr',
        slotKey,
        tipo,
        label: slot.label || slotKey,
        onApply: async (proc, filtro) => {
          await window.subirItemCapturaMovil(_tokenActivo, slotKey, {
            dataUrl: proc.dataUrl,
            width: proc.width,
            height: proc.height,
            filtro: filtro || 'color',
            label: slot.label || slotKey
          });
          _itemsSubidos[slotKey] = {
            dataUrl: proc.dataUrl,
            width: proc.width,
            height: proc.height,
            filtro: filtro || 'color',
            label: slot.label || slotKey
          };
          renderizarSlotsMovil();
          toastMovil('success', '¡Enviada a la PC!', slot.label || '');
        }
      },
      canvas,
      tarjetas,
      titulo: `Recortar · ${slot.label || slotKey}`
    });
  } catch (err) {
    console.error('[capturaMovil]', err);
    toastMovil('error', 'No se pudo procesar la foto', err?.message || '');
  } finally {
    ocultarLoader();
  }
}

async function cargarSala() {
  mostrarLoader('Abriendo sesión QR...', 'Conectando con tu PC');
  try {
    if (typeof window.esperarAuthInicialCloud === 'function') {
      await window.esperarAuthInicialCloud(2500);
    }
    if (!window.usuarioCloudAutenticado?.()) {
      ocultarLoader();
      renderizarLoginRequerido();
      return;
    }
    const res = await window.obtenerSesionCapturaMovil(_tokenActivo);
    ocultarLoader();
    if (!res) {
      renderizarSalaNoDisponible('Esta sala QR no existe o ya fue cerrada desde la PC.');
      return;
    }
    if (res.expirada) {
      renderizarSalaNoDisponible('Este código QR expiró (duración máxima 2 horas). Genera uno nuevo en la PC.');
      return;
    }
    _metaSala = res.meta || {};
    _itemsSubidos = res.items || {};
    renderizarSlotsMovil();
  } catch (err) {
    ocultarLoader();
    const code = err?.code || '';
    if (code === 'permission-denied') {
      renderizarSalaNoDisponible('Firestore rechazó el acceso a la sala QR. Verifica que las reglas para capturas_sesion estén publicadas.');
    } else {
      renderizarSalaNoDisponible(err?.message || 'Error al cargar la sesión QR.');
    }
  }
}

export async function iniciarVistaCapturaMovil(token) {
  _tokenActivo = String(token || '').trim();
  if (!_tokenActivo) {
    salirVistaCaptura();
    return;
  }
  document.body.classList.add('modo-captura-movil');
  const appEl = document.querySelector('.app-container');
  if (appEl) appEl.style.display = 'none';
  document.querySelectorAll('#navidadBanner, .navidad-banner, .snow-container').forEach(el => {
    el.style.display = 'none';
  });

  window.addEventListener('cloud-auth-changed', (ev) => {
    if (ev?.detail?.user && !_metaSala) {
      cargarSala();
    }
  });

  await cargarSala();
}

if (typeof window !== 'undefined') {
  window.capturarFotoAutoQrMovil = capturarFotoAutoQrMovil;
  window.capturarFotoQrMovil = capturarFotoQrMovil;
  window.salirVistaCapturaMovil = salirVistaCaptura;
}
