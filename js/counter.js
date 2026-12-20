// js/counter.js - Sistema de Conteo y Estadísticas (Local, Offline y Nube Apps Script)
import { API_URL } from './constants.js';

const STORAGE_KEY_STATS = 'fichas_contador_stats';
let _syncEnCurso = false;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizarInstitucion(raw) {
  const val = String(raw || '').trim().toUpperCase();
  if (!val) return 'IESS';
  if (val.includes('IESS')) return 'IESS';
  if (val.includes('MSP') || val.includes('MINISTERIO')) return 'MSP';
  if (val.includes('ISSFA')) return 'ISSFA';
  if (val.includes('ISSPOL')) return 'ISSPOL';
  if (val.includes('PRIV') || val.includes('OTR')) return 'PRIVADO / OTROS';
  return val;
}

function getFechaHoyISO() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getFechaHoraFormateada() {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function obtenerEstadisticasLocales() {
  const hoyISO = getFechaHoyISO();
  let stats = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY_STATS);
      if (raw) stats = JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Error leyendo estadísticas locales:', e);
  }

  if (!stats || typeof stats !== 'object') {
    stats = {
      total: 0,
      hoy: { fecha: hoyISO, cantidad: 0 },
      porModo: { epi: 0, sppat: 0, f008: 0, epicrisis: 0 },
      porSubtipo: { epi: 0, tb: 0 },
      porFormato: { pdf: 0, excel: 0 },
      porInstitucion: {},
      porEstablecimiento: {},
      porEstablecimientoDetalle: {},
      historial: [],
      pendientesSync: []
    };
  }

  // Normalización y retrocompatibilidad de datos
  if (typeof stats.total !== 'number') stats.total = 0;
  if (!stats.hoy || typeof stats.hoy !== 'object') stats.hoy = { fecha: hoyISO, cantidad: 0 };
  if (stats.hoy.fecha !== hoyISO) {
    stats.hoy.fecha = hoyISO;
    stats.hoy.cantidad = 0;
  }
  if (!stats.porModo || typeof stats.porModo !== 'object') stats.porModo = { epi: 0, sppat: 0, f008: 0, epicrisis: 0 };
  stats.porModo.epi = stats.porModo.epi || 0;
  stats.porModo.sppat = stats.porModo.sppat || 0;
  stats.porModo.f008 = stats.porModo.f008 || 0;
  stats.porModo.epicrisis = stats.porModo.epicrisis || 0;

  if (!stats.porSubtipo || typeof stats.porSubtipo !== 'object') stats.porSubtipo = { epi: stats.porModo.epi, tb: 0 };
  stats.porSubtipo.epi = stats.porSubtipo.epi || 0;
  stats.porSubtipo.tb = stats.porSubtipo.tb || 0;

  if (!stats.porFormato || typeof stats.porFormato !== 'object') stats.porFormato = { pdf: 0, excel: 0 };
  stats.porFormato.pdf = stats.porFormato.pdf || 0;
  stats.porFormato.excel = stats.porFormato.excel || 0;

  if (!stats.porInstitucion || typeof stats.porInstitucion !== 'object') {
    stats.porInstitucion = {};
  }
  if (!stats.porEstablecimiento || typeof stats.porEstablecimiento !== 'object') {
    stats.porEstablecimiento = {};
  }
  if (!stats.porEstablecimientoDetalle || typeof stats.porEstablecimientoDetalle !== 'object') {
    stats.porEstablecimientoDetalle = {};
  }
  if (!Array.isArray(stats.historial)) stats.historial = [];
  if (!Array.isArray(stats.pendientesSync)) stats.pendientesSync = [];

  return stats;
}

export function guardarEstadisticasLocales(stats) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(stats));
    }
  } catch (e) {
    console.warn('Error guardando estadísticas locales:', e);
  }
}

export function registrarFichaGenerada(datos = {}) {
  const stats = obtenerEstadisticasLocales();
  const modo = (datos.modo || 'epi').toLowerCase();
  const subtipoRaw = (datos.subtipo || '').toLowerCase();
  const esTb = modo === 'tb' || (modo === 'epi' && subtipoRaw === 'tb');
  const formato = (datos.formato || 'pdf').toLowerCase();
  const est = (datos.establecimiento || 'HOSPITAL GENERAL PORTOVIEJO').trim().toUpperCase();
  const paciente = (datos.paciente || 'PACIENTE').trim().toUpperCase();
  const cedula = (datos.cedula || '').trim();
  const diagnostico = (datos.diagnostico || '').trim();
  const institucion = normalizarInstitucion(datos.institucion || 'IESS');
  const medico = (datos.medico || '').trim();

  // 1. Incrementar conteo total y del día
  stats.total = (stats.total || 0) + 1;
  stats.hoy.cantidad = (stats.hoy.cantidad || 0) + 1;

  // 2. Desglose por modo y subtipo (EPI vs TB vs SPPAT vs Form. 008 vs Epicrisis)
  if (modo === 'sppat') {
    stats.porModo.sppat = (stats.porModo.sppat || 0) + 1;
  } else if (modo === 'f008') {
    stats.porModo.f008 = (stats.porModo.f008 || 0) + 1;
  } else if (modo === 'epicrisis') {
    stats.porModo.epicrisis = (stats.porModo.epicrisis || 0) + 1;
  } else {
    stats.porModo.epi = (stats.porModo.epi || 0) + 1;
    if (esTb) stats.porSubtipo.tb = (stats.porSubtipo.tb || 0) + 1;
    else stats.porSubtipo.epi = (stats.porSubtipo.epi || 0) + 1;
  }

  // 3. Desglose por formato
  if (formato === 'excel' || formato === 'xlsx') {
    stats.porFormato.excel = (stats.porFormato.excel || 0) + 1;
  } else {
    stats.porFormato.pdf = (stats.porFormato.pdf || 0) + 1;
  }

  // 4. Desglose por institución y establecimiento (con detalle por tipo de ficha)
  stats.porInstitucion[institucion] = (stats.porInstitucion[institucion] || 0) + 1;
  stats.porEstablecimiento[est] = (stats.porEstablecimiento[est] || 0) + 1;

  const det = stats.porEstablecimientoDetalle[est] || { total: 0, epi: 0, tb: 0, sppat: 0, f008: 0, epicrisis: 0, institucion };
  det.total = (det.total || 0) + 1;
  if (!det.institucion) det.institucion = institucion;
  if (modo === 'sppat') det.sppat = (det.sppat || 0) + 1;
  else if (modo === 'f008') det.f008 = (det.f008 || 0) + 1;
  else if (modo === 'epicrisis') det.epicrisis = (det.epicrisis || 0) + 1;
  else if (esTb) det.tb = (det.tb || 0) + 1;
  else det.epi = (det.epi || 0) + 1;
  stats.porEstablecimientoDetalle[est] = det;

  // 5. Historial reciente (máximo 50 entradas)
  const entry = {
    id: Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    timestamp: new Date().toISOString(),
    fechaStr: getFechaHoraFormateada(),
    modo: esTb ? 'tb' : modo,
    subtipo: esTb ? 'tb' : modo,
    institucion,
    formato: (formato === 'excel' || formato === 'xlsx') ? 'Excel' : 'PDF',
    paciente: paciente || 'PACIENTE',
    cedula: cedula || 'S/N',
    establecimiento: est,
    diagnostico: diagnostico || 'NO ESPECIFICADO'
  };

  stats.historial.unshift(entry);
  if (stats.historial.length > 50) {
    stats.historial = stats.historial.slice(0, 50);
  }

  // 6. Guardar localmente
  guardarEstadisticasLocales(stats);
  actualizarBadgesContador();

  // 7. Disparar evento para componentes UI reactivos
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('fichas-counter-updated', { detail: { stats, ultimaFicha: entry } }));
    } catch (e) {}
  }

  // 8. Preparar datos de telemetría para Google Apps Script
  const partesNom = paciente.split(' ');
  const payloadSync = {
    requestId: `stat_${entry.id}`,
    cedula: cedula,
    primer_apellido: datos.primer_apellido || partesNom[0] || '',
    segundo_apellido: datos.segundo_apellido || (partesNom.length > 2 ? partesNom[1] : ''),
    primer_nombre: datos.primer_nombre || (partesNom.length > 2 ? partesNom[2] : (partesNom[1] || '')),
    diagnostico_cie10: diagnostico,
    establecimiento: est,
    institucion: institucion,
    medico_tratante: medico,
    tipoDocumento: esTb ? 'tb' : modo,
    subtipo: esTb ? 'tb' : modo,
    formato: formato,
    soloRegistroEstadistico: true
  };

  // Enviar asíncronamente a Apps Script (fire-and-forget)
  enviarTelemetriaAppsScript(payloadSync, stats);

  return stats;
}

async function enviarTelemetriaAppsScript(payload, statsRef) {
  if (!API_URL || API_URL.includes('PEGA_AQUI')) return;

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    encolarPendiente(payload, statsRef);
    return;
  }

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      encolarPendiente(payload, statsRef);
    }
  } catch (err) {
    encolarPendiente(payload, statsRef);
  }
}

function encolarPendiente(payload, statsRef) {
  try {
    const stats = statsRef || obtenerEstadisticasLocales();
    if (!Array.isArray(stats.pendientesSync)) stats.pendientesSync = [];
    if (stats.pendientesSync.length < 100) {
      stats.pendientesSync.push(payload);
      guardarEstadisticasLocales(stats);
    }
  } catch (e) {}
}

export async function sincronizarFichasPendientes() {
  if (_syncEnCurso) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (!API_URL || API_URL.includes('PEGA_AQUI')) return;

  const stats = obtenerEstadisticasLocales();
  if (!stats.pendientesSync || stats.pendientesSync.length === 0) return;

  _syncEnCurso = true;
  const pendientes = [...stats.pendientesSync];
  stats.pendientesSync = [];
  guardarEstadisticasLocales(stats);

  try {
    for (let i = 0; i < pendientes.length; i++) {
      try {
        const res = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(pendientes[i])
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (e) {
        // Re-leer estadísticas frescas para no perder registros generados durante la sincronización
        const restantes = pendientes.slice(i);
        const freshStats = obtenerEstadisticasLocales();
        if (!Array.isArray(freshStats.pendientesSync)) freshStats.pendientesSync = [];
        freshStats.pendientesSync.push(...restantes);
        if (freshStats.pendientesSync.length > 100) {
          freshStats.pendientesSync = freshStats.pendientesSync.slice(-100);
        }
        guardarEstadisticasLocales(freshStats);
        break;
      }
    }
  } finally {
    _syncEnCurso = false;
  }
}

export function actualizarBadgesContador() {
  if (typeof document === 'undefined') return;
  const stats = obtenerEstadisticasLocales();
  const total = stats.total || 0;

  // 1. Badge superior en el Header
  const badgeHeader = document.getElementById('badgeTotalFichas');
  if (badgeHeader) {
    badgeHeader.textContent = total > 999 ? (total / 1000).toFixed(1) + 'k' : total.toLocaleString();
    badgeHeader.title = `${total.toLocaleString()} fichas generadas en total`;
  }

  // 2. Etiqueta en el footer de firma
  const lblFooter = document.getElementById('lblConteoFooter');
  if (lblFooter) {
    const txt = total === 1 ? '1 ficha generada' : `${total.toLocaleString()} fichas generadas`;
    lblFooter.textContent = txt;
  }

  // 3. Etiqueta en el menú lateral
  const lblMenu = document.getElementById('lblConteoMenu');
  if (lblMenu) {
    const txt = total === 1 ? '1 ficha' : `${total.toLocaleString()} fichas`;
    lblMenu.textContent = txt;
  }
}

function renderizarListaEstablecimientos(porEstDetalle, porEstConteo) {
  const mapa = {};
  if (porEstConteo && typeof porEstConteo === 'object') {
    Object.entries(porEstConteo).forEach(([k, v]) => {
      const key = String(k || '').trim().toUpperCase() || 'NO ESPECIFICADO';
      mapa[key] = { total: Number(v) || 0, epi: 0, tb: 0, sppat: 0, f008: 0, epicrisis: 0, institucion: '' };
    });
  }
  if (porEstDetalle && typeof porEstDetalle === 'object') {
    Object.entries(porEstDetalle).forEach(([k, det]) => {
      const key = String(k || '').trim().toUpperCase() || 'NO ESPECIFICADO';
      if (!det || typeof det !== 'object') return;
      mapa[key] = {
        total: Number(det.total) || ((mapa[key] && mapa[key].total) || 0),
        epi: Number(det.epi) || 0,
        tb: Number(det.tb) || 0,
        sppat: Number(det.sppat) || 0,
        f008: Number(det.f008) || 0,
        epicrisis: Number(det.epicrisis) || 0,
        institucion: det.institucion ? normalizarInstitucion(det.institucion) : ((mapa[key] && mapa[key].institucion) || '')
      };
    });
  }
  const entries = Object.entries(mapa).sort((a, b) => (b[1].total || 0) - (a[1].total || 0));
  if (entries.length === 0) {
    return `<div style="text-align: center; color: var(--apple-text-muted); padding: 12px; font-size: 0.82rem;">Aún no hay registros detallados por establecimiento.</div>`;
  }
  return entries.map(([nombre, info]) => {
    const safeNombre = escapeHtml(nombre);
    const chips = [];
    if (info.institucion) chips.push(`<span style="background: rgba(175, 82, 222, 0.14); color: #af52de; padding: 1px 6px; border-radius: 999px; font-size: 0.68rem; font-weight: 700;">${escapeHtml(info.institucion)}</span>`);
    if (info.epi > 0) chips.push(`<span style="font-size: 0.7rem; color: var(--apple-blue); font-weight: 600;">EPI: ${info.epi}</span>`);
    if (info.tb > 0) chips.push(`<span style="font-size: 0.7rem; color: #0ea5e9; font-weight: 600;">TB: ${info.tb}</span>`);
    if (info.sppat > 0) chips.push(`<span style="font-size: 0.7rem; color: #ff3b30; font-weight: 600;">SPPAT: ${info.sppat}</span>`);
    if (info.f008 > 0) chips.push(`<span style="font-size: 0.7rem; color: #6f42c1; font-weight: 600;">008: ${info.f008}</span>`);
    if (info.epicrisis > 0) chips.push(`<span style="font-size: 0.7rem; color: #34c759; font-weight: 600;">006: ${info.epicrisis}</span>`);
    const subHtml = chips.length > 0 ? `<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 3px;">${chips.join('')}</div>` : '';
    return `
      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; padding: 7px 10px; border-bottom: 1px solid var(--apple-border); font-size: 0.82rem;">
        <div style="min-width: 0; flex: 1;">
          <div class="d-flex align-items-center gap-1" style="color: var(--apple-text); text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${safeNombre}"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--apple-blue)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M12 6v4"/><path d="M14 14h-4"/><path d="M14 18h-4"/><path d="M14 8h-4"/><path d="M18 12h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2"/><path d="M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18"/></svg> ${safeNombre}</div>
          ${subHtml}
        </div>
        <span style="font-weight: 700; color: var(--apple-blue); white-space: nowrap;">${Number(info.total || 0).toLocaleString()}</span>
      </div>
    `;
  }).join('');
}

function renderizarListaInstituciones(porInstitucion) {
  const entries = Object.entries(porInstitucion || {}).sort((a, b) => Number(b[1]) - Number(a[1]));
  if (entries.length === 0) {
    return `<div style="font-size: 0.78rem; color: var(--apple-text-muted);">Sin registros por institución aún.</div>`;
  }
  return entries.map(([inst, cant]) => `
    <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 3px;">
      <span style="color: var(--apple-text);">${escapeHtml(inst)}</span>
      <b style="color: var(--apple-text);">${Number(cant || 0).toLocaleString()}</b>
    </div>
  `).join('');
}

export function mostrarModalEstadisticas() {
  const stats = obtenerEstadisticasLocales();
  const estaOnline = typeof navigator !== 'undefined' ? navigator.onLine : false;

  const estabHtml = renderizarListaEstablecimientos(stats.porEstablecimientoDetalle, stats.porEstablecimiento);
  const instHtml = renderizarListaInstituciones(stats.porInstitucion);
  const epiIndCount = (stats.porSubtipo && (stats.porSubtipo.epi || stats.porSubtipo.tb))
    ? (stats.porSubtipo.epi || 0)
    : (stats.porModo.epi || 0);
  const tbCount = stats.porSubtipo ? (stats.porSubtipo.tb || 0) : 0;

  // Renderizar historial reciente
  let historialHtml = '';
  if (stats.historial && stats.historial.length > 0) {
    historialHtml = stats.historial.slice(0, 10).map(h => {
      const modoLower = (h.modo || 'epi').toLowerCase();
      const badgeClass = modoLower === 'epicrisis'
        ? 'bg-success'
        : (modoLower === 'sppat' ? 'bg-danger' : (modoLower === 'f008' ? '' : (modoLower === 'tb' ? 'bg-info' : 'bg-primary')));
      const badgeStyleExtra = modoLower === 'f008' ? 'background-color:#6f42c1;' : '';
      const badgeModo = modoLower === 'epicrisis'
        ? 'EPICRISIS'
        : (modoLower === 'sppat' ? 'SPPAT' : (modoLower === 'f008' ? '008' : (modoLower === 'tb' ? 'TB' : 'EPI')));
      const safePac = escapeHtml(h.paciente || 'PACIENTE');
      const safeCed = escapeHtml(h.cedula || 'S/N');
      const safeFecha = escapeHtml(h.fechaStr || '');
      const safeFmt = escapeHtml(h.formato || 'PDF');
      return `
        <tr style="border-bottom: 1px solid var(--apple-border); font-size: 0.8rem;">
          <td style="padding: 6px 8px; white-space: nowrap; color: var(--apple-text-muted);">${safeFecha}</td>
          <td style="padding: 6px 8px; text-align: center;">
            <span class="badge ${badgeClass} text-white" style="font-size: 0.68rem; padding: 3px 6px; ${badgeStyleExtra}">${badgeModo}</span>
            <span class="badge bg-secondary text-white ms-1" style="font-size: 0.65rem; padding: 3px 5px;">${safeFmt}</span>
          </td>
          <td style="padding: 6px 8px; text-align: left; font-weight: 600; color: var(--apple-text); max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${safePac}">
            ${safePac}
            <div style="font-weight: normal; font-size: 0.72rem; color: var(--apple-text-muted);">C.I. ${safeCed}</div>
          </td>
        </tr>
      `;
    }).join('');
  } else {
    historialHtml = `<tr><td colspan="3" style="text-align: center; padding: 14px; color: var(--apple-text-muted); font-size: 0.82rem;">No hay documentos registrados aún en este dispositivo.</td></tr>`;
  }

  const numPendientes = stats.pendientesSync ? stats.pendientesSync.length : 0;
  const statusConexion = estaOnline 
    ? `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.76rem; color: #34c759; font-weight: 600;">● Online (Sincronizado)</span>` 
    : `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.76rem; color: #ff9500; font-weight: 600;">● Modo Offline Local</span>`;

  const bannerPendientes = numPendientes > 0
    ? `<div style="background: rgba(255, 149, 0, 0.1); border: 1px solid rgba(255, 149, 0, 0.3); border-radius: 8px; padding: 6px 12px; margin-bottom: 12px; font-size: 0.8rem; color: #d97706; display: flex; justify-content: space-between; align-items: center;">
         <span class="d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg> Hay <b>${numPendientes}</b> ficha(s) pendientes de sincronizar con Google Sheets.</span>
         <button type="button" class="btn btn-sm btn-outline-warning py-0 px-2" style="font-size: 0.72rem;" onclick="window.sincronizarFichasPendientes().then(() => Swal.close())">Sincronizar</button>
       </div>`
    : '';

  const modalHtml = `
    <style>
      .stats-summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 14px; }
      .stats-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
      @media (max-width: 520px) {
        .stats-summary-grid { grid-template-columns: 1fr; }
        .stats-two-col { grid-template-columns: 1fr; }
      }
    </style>
    <div style="text-align: left; color: var(--apple-text); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      ${bannerPendientes}

      <!-- TARJETAS PRINCIPALES DE RESUMEN -->
      <div class="stats-summary-grid">
        <div style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border); border-radius: 12px; padding: 12px 10px; text-align: center;">
          <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--apple-text-muted); font-weight: 700;">Total Local</div>
          <div style="font-size: 1.6rem; font-weight: 800; color: var(--apple-blue); line-height: 1.1; margin-top: 4px;">${stats.total.toLocaleString()}</div>
          <div style="font-size: 0.7rem; color: var(--apple-text-muted); margin-top: 2px;">En este equipo</div>
        </div>

        <div style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border); border-radius: 12px; padding: 12px 10px; text-align: center;">
          <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--apple-text-muted); font-weight: 700;">Hoy</div>
          <div style="font-size: 1.6rem; font-weight: 800; color: #34c759; line-height: 1.1; margin-top: 4px;">${stats.hoy.cantidad.toLocaleString()}</div>
          <div style="font-size: 0.7rem; color: var(--apple-text-muted); margin-top: 2px;">Fichas hoy</div>
        </div>

        <div style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border); border-radius: 12px; padding: 12px 10px; text-align: center;">
          <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--apple-text-muted); font-weight: 700;">Global Nube</div>
          <div id="lblStatsGlobalNube" style="font-size: 1.6rem; font-weight: 800; color: #af52de; line-height: 1.1; margin-top: 4px;">
            ${estaOnline ? '<span class="spinner-border spinner-border-sm" style="width: 1.2rem; height: 1.2rem;" role="status"></span>' : 'Local'}
          </div>
          <div style="font-size: 0.7rem; color: var(--apple-text-muted); margin-top: 2px;">Todas las unidades</div>
        </div>
      </div>

      <!-- DESGLOSE LOCAL POR MODOS, INSTITUCIONES Y FORMATOS -->
      <div class="stats-two-col">
        <div style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border); border-radius: 10px; padding: 10px 12px;">
          <div style="font-size: 0.75rem; font-weight: 700; color: var(--apple-text-muted); text-transform: uppercase; margin-bottom: 6px;">Por Formulario (Local)</div>
          <div style="display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 3px;">
            <span class="d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--apple-blue)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> Fichas EPI Individual:</span>
            <b style="color: var(--apple-blue);">${epiIndCount}</b>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 3px;">
            <span class="d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> Tuberculosis (TB):</span>
            <b style="color: #0ea5e9;">${tbCount}</b>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 3px;">
            <span class="d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ff3b30" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/></svg> Expediente SPPAT:</span>
            <b style="color: #ff3b30;">${stats.porModo.sppat}</b>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 3px;">
            <span class="d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#6f42c1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg> Formulario 008:</span>
            <b style="color: #6f42c1;">${stats.porModo.f008 || 0}</b>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.82rem;">
            <span class="d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#34c759" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg> Epicrisis (006):</span>
            <b style="color: #34c759;">${stats.porModo.epicrisis}</b>
          </div>
        </div>

        <div style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border); border-radius: 10px; padding: 10px 12px;">
          <div style="font-size: 0.75rem; font-weight: 700; color: var(--apple-text-muted); text-transform: uppercase; margin-bottom: 6px;">Por Institución y Formato</div>
          ${instHtml}
          <div style="border-top: 1px dashed var(--apple-border); margin-top: 6px; padding-top: 5px; display: flex; justify-content: space-between; font-size: 0.78rem; color: var(--apple-text-muted);">
            <span class="d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> PDF: <b style="color: var(--apple-text);">${stats.porFormato.pdf}</b></span>
            <span class="d-inline-flex align-items-center gap-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg> Excel: <b style="color: var(--apple-text);">${stats.porFormato.excel}</b></span>
          </div>
        </div>
      </div>

      <!-- DESGLOSE GLOBAL DE LA NUBE (TODAS LAS UNIDADES) -->
      <div style="margin-bottom: 14px;">
        <div class="d-flex align-items-center gap-1" style="font-size: 0.78rem; font-weight: 700; color: #af52de; text-transform: uppercase; margin-bottom: 6px; letter-spacing: 0.5px;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> Desglose Global (Hospitales e Instituciones)</div>
        <div id="statsGlobalPanel" style="max-height: 170px; overflow-y: auto; background: var(--apple-subcard-bg); border-radius: 10px; border: 1px solid var(--apple-border); padding: 8px 10px;">
          <div style="font-size: 0.8rem; color: var(--apple-text-muted); text-align: center; padding: 6px;">
            ${estaOnline ? 'Consultando datos globales de Google Sheets...' : 'Conéctate a internet para ver el desglose global de todas las unidades.'}
          </div>
        </div>
      </div>

      <!-- DESGLOSE LOCAL POR ESTABLECIMIENTO -->
      <div style="margin-bottom: 14px;">
        <div style="font-size: 0.78rem; font-weight: 700; color: var(--apple-text-muted); text-transform: uppercase; margin-bottom: 6px; letter-spacing: 0.5px;">Establecimientos en este Equipo</div>
        <div style="max-height: 140px; overflow-y: auto; background: var(--apple-subcard-bg); border-radius: 10px; border: 1px solid var(--apple-border);">
          ${estabHtml}
        </div>
      </div>

      <!-- HISTORIAL RECIENTE -->
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 0.78rem; font-weight: 700; color: var(--apple-text-muted); text-transform: uppercase; letter-spacing: 0.5px;">Últimas Fichas Generadas</span>
          ${statusConexion}
        </div>
        <div style="max-height: 170px; overflow-y: auto; background: var(--apple-subcard-bg); border-radius: 10px; border: 1px solid var(--apple-border);">
          <table style="width: 100%; border-collapse: collapse;">
            <tbody>
              ${historialHtml}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (typeof Swal !== 'undefined') {
    Swal.fire({
      title: 'Estadísticas de Fichas',
      html: modalHtml,
      width: '660px',
      showCloseButton: true,
      confirmButtonText: 'Entendido',
      confirmButtonColor: 'var(--apple-blue)',
      didOpen: () => {
        // Consultar estadísticas globales de Apps Script en segundo plano si está online
        if (estaOnline && API_URL && !API_URL.includes('PEGA_AQUI')) {
          fetch(API_URL + '?action=stats')
            .then(res => res.json())
            .then(data => {
              const el = document.getElementById('lblStatsGlobalNube');
              if (el) {
                const totalG = data.totalGlobal !== undefined ? data.totalGlobal : stats.total;
                el.textContent = Number(totalG || 0).toLocaleString();
              }
              const panel = document.getElementById('statsGlobalPanel');
              if (panel && data && typeof data === 'object') {
                const bloques = [];
                if (data.porModo && typeof data.porModo === 'object') {
                  const m = data.porModo;
                  bloques.push(`
                    <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid var(--apple-border); font-size: 0.78rem;">
                      <span><b>EPI:</b> ${Number(m.epi || 0).toLocaleString()}</span>
                      <span><b>TB:</b> ${Number(m.tb || 0).toLocaleString()}</span>
                      <span><b>SPPAT:</b> ${Number(m.sppat || 0).toLocaleString()}</span>
                      <span><b>008:</b> ${Number(m.f008 || 0).toLocaleString()}</span>
                      <span><b>Epicrisis:</b> ${Number(m.epicrisis || 0).toLocaleString()}</span>
                    </div>
                  `);
                }
                if (data.porInstitucion && typeof data.porInstitucion === 'object' && Object.keys(data.porInstitucion).length > 0) {
                  const instBadges = Object.entries(data.porInstitucion)
                    .sort((a, b) => Number(b[1]) - Number(a[1]))
                    .map(([inst, cant]) => `<span style="background: rgba(175, 82, 222, 0.14); color: #af52de; padding: 2px 8px; border-radius: 999px; font-size: 0.74rem; font-weight: 700;">${escapeHtml(inst)}: ${Number(cant || 0).toLocaleString()}</span>`)
                    .join('');
                  bloques.push(`<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px;">${instBadges}</div>`);
                }
                if ((data.porEstablecimientoDetalle && Object.keys(data.porEstablecimientoDetalle).length > 0) ||
                    (data.porEstablecimiento && Object.keys(data.porEstablecimiento).length > 0)) {
                  bloques.push(renderizarListaEstablecimientos(data.porEstablecimientoDetalle, data.porEstablecimiento));
                }
                if (bloques.length > 0) {
                  panel.innerHTML = bloques.join('');
                } else {
                  panel.innerHTML = `<div style="font-size: 0.78rem; color: var(--apple-text-muted); text-align: center;">Sin desglose global disponible en Google Sheets aún.</div>`;
                }
              }
            })
            .catch(() => {
              const el = document.getElementById('lblStatsGlobalNube');
              if (el) el.textContent = 'Local';
              const panel = document.getElementById('statsGlobalPanel');
              if (panel) panel.innerHTML = `<div style="font-size: 0.78rem; color: var(--apple-text-muted); text-align: center;">No se pudo conectar con Google Sheets en este momento.</div>`;
            });
        }
      }
    });
  }
}

export function inicializarContador() {
  actualizarBadgesContador();

  // Escuchar cuando el usuario recupere la conexión a internet para sincronizar pendientes
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      sincronizarFichasPendientes();
    });
  }

  // Exponer globalmente para fácil acceso desde HTML
  if (typeof window !== 'undefined') {
    window.mostrarModalEstadisticas = mostrarModalEstadisticas;
    window.registrarFichaGenerada = registrarFichaGenerada;
    window.obtenerEstadisticasLocales = obtenerEstadisticasLocales;
    window.sincronizarFichasPendientes = sincronizarFichasPendientes;
  }
}
