// js/derivacionUi.js - Controlador interactivo del asistente de 4 pasos de Derivación Hospitalaria
import {
  PORTAL_IESS_CALIFICACION_URL,
  parsearTexto053,
  evaluarActualizacionDatosAdmision053,
  parsearTextoCertificadoIess,
  generarChecklistDocumentos,
  extraerDatosDesdeEpicrisis,
  fusionarDatosDerivacion,
  construirNombreAdjuntoDerivacion,
  construirMembreteDerivacion,
  construirCorreoDerivacion,
  normalizarFechaISO,
  formatearFechaDMY,
  formatearEdadTexto,
  normalizarSexoAfiliado
} from './derivacion.js';
import {
  guardarArchivoDerivacion,
  obtenerArchivoDerivacion,
  eliminarArchivoDerivacion
} from './derivacionStore.js';
import {
  extraerTextoPdfOrdenado,
  renderizarMiniaturasPdf,
  cargarImagenSegura,
  rotarCanvas90,
  esquinasPorDefecto,
  ordenarEsquinas,
  detectarTarjetasEnCanvas,
  ajustarEsquinaABorde,
  recortarYProcesarTarjeta,
  obtenerUltimoMotorDeteccion,
  etiquetaMotorDeteccion
} from './derivacionScanner.js';
import { precalentarMotoresVision } from './visionEngine.js';
import { compilarPdfDerivacion } from './derivacionPdf.js';
import { asegurarPdfLib, recopilarDatosEpicrisis, generarEpicrisisPdfDoc } from './epicrisis.js';
import { mostrarLoader, ocultarLoader, abrirVisorPdf, debeUsarVisorPdf } from './ui.js';
import { registrarFichaGenerada } from './counter.js';
import { saveFormData, loadFormData, resetearCamposBaseEnDOM } from './storage.js';
import { escapeHtml } from './epiUtils.js';

const STORAGE_FORM_KEY = 'derivacionFormData';
const STORAGE_DEFAULTS_KEY = 'derivacionDefaultsServicio';

const CAMPOS_TEXTO_DERIV = [
  'drv_cedula', 'drv_nombre_px', 'drv_edad', 'drv_cond_edad', 'drv_sexo',
  'drv_fecha_053', 'drv_fecha_gestion', 'drv_fecha_actualizacion',
  'drv_fecha_membrete_053', 'drv_fecha_membrete_epicrisis',
  'drv_area', 'drv_especialidad_sol', 'drv_codigo_proc', 'drv_nombre_proc',
  'drv_motivo', 'drv_requerimiento', 'drv_tipo_req',
  'drv_cie_1', 'drv_desc_1', 'drv_cie_2', 'drv_desc_2', 'drv_cie_3', 'drv_desc_3',
  'drv_esp_que_solicita', 'drv_medico_solicita', 'drv_medico_esp', 'drv_prof_valida',
  'drv_tipo_cobertura', 'drv_afil_cedula', 'drv_afil_nombre', 'drv_afil_sexo',
  'drv_afil_edad', 'drv_afil_relacion',
  'drv_unidad_deriva', 'drv_subsistema', 'drv_nivel', 'drv_jefe_servicio',
  'drv_iess_texto'
];

const CAMPOS_FIJOS_SERVICIO = [
  'drv_unidad_deriva', 'drv_subsistema', 'drv_nivel', 'drv_jefe_servicio'
];

// Estado en memoria (respaldado en IndexedDB para resistir recargas y cámara en celular)
let _pasoActual = 1;
let _epicrisisCache = {};
let _ultimoPacienteEpiKey = '';
let _ultimaCedulaDerivNubeCheck = '';
let _derivNubeTimer = null;
let _form053Cache = {};
let _form053Nombre = '';
let _certIessCache = {};
let _conflictosActivos = [];
let _modoSubidaCedulas = 'individual'; // 'individual' | 'grupal'
let _filasCedulasCount = 1;
let _iniciado = false;
let _initPromise = null;

// Archivos binarios / imágenes procesadas
let _modoSubidaFirmados = 'pdf_unico'; // 'imprimir' | 'pdf_unico' | 'separado'
let _ultimoSubModoFirmado = 'pdf_unico'; // recuerda 'pdf_unico' | 'separado' al volver a la tarjeta "Ya firmados"
let _ordenPdfFirmado = '053-epi'; // '053-epi' (default: orden oficial) | 'epi-053'
let _pdfUnicoFirmado = null; // { bytes, name }
let _thumbCache = {
  referencia053: { sig: '', thumbs: [] },
  form053Digital: { sig: '', thumbs: [] },
  epicrisis: { sig: '', thumbs: [] },
  calificacionIess: { sig: '', thumbs: [] }
};
let _archivos = {
  cedulas: [
    { anverso: null, reverso: null },
    { anverso: null, reverso: null },
    { anverso: null, reverso: null }
  ],
  grupal: {
    anversos: [], // [{ dataUrl, width, height, origIdx? }]
    reversos: [],
    srcAnversos: null,
    srcReversos: null,
    tarjetasAnversos: null,
    tarjetasReversos: null,
    filtroAnversos: 'color',
    filtroReversos: 'color'
  },
  ssc: {
    carnetAnverso: null,
    carnetReverso: null,
    comprobantePago: null
  },
  calificacionIess: null, // { tipo: 'pdf'|'img', bytes?, dataUrl?, mime, name }
  form053Digital: null,   // PDF digital del Paso 2 (para modo "Para imprimir sin escanear" y nube)
  referencia053: null,
  epicrisis: null // PDF, img o { tipo: 'imgs', pages: [p1, p2], name }
};

// Estado del editor modal de recorte 4 esquinas / multi-tarjeta
let _editor = {
  destino: null, // { tipo: 'cedula', fila, lado } | { tipo: 'ssc', slot } | { tipo: 'grupal', lado }
  canvas: null,
  tarjetas: [], // Array de 4 esquinas [[{x,y}x4], ...]
  indiceActivo: 0,
  filtro: 'color',
  dragCorner: -1,
  viewScale: 1,
  offsetX: 0,
  offsetY: 0,
  modalInst: null
};

function val(id) {
  return (document.getElementById(id)?.value || '').trim();
}

function setVal(id, v) {
  const el = document.getElementById(id);
  if (el) el.value = v ?? '';
}

function toast(icon, title, text = '') {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon,
      title,
      text: text || undefined,
      timer: text ? 3200 : 2000,
      showConfirmButton: false
    });
  }
}

function descargarBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try { document.body.removeChild(a); } catch (_) {}
    URL.revokeObjectURL(url);
  }, 1000);
}

function mostrarPdfResultado(blob, fileName) {
  if (!blob) return;
  if (debeUsarVisorPdf()) {
    abrirVisorPdf(blob, fileName);
  } else {
    descargarBlob(blob, fileName);
  }
}

function guardarCamposTexto() {
  const data = {
    _pasoActual,
    _modoSubidaCedulas,
    _modoSubidaFirmados,
    _ordenPdfFirmado,
    _filasCedulasCount,
    _form053Cache,
    _form053Nombre,
    drv_es_campesino: Boolean(document.getElementById('drv_es_campesino')?.checked),
    drv_es_dependiente: Boolean(document.getElementById('drv_es_dependiente')?.checked),
    drv_membretar: document.getElementById('drv_membretar')?.checked !== false,
    drv_subir_correo: Boolean(document.getElementById('drv_subir_correo')?.checked),
    drv_etiquetas_cedulas: Boolean(document.getElementById('drv_etiquetas_cedulas')?.checked),
    drv_inc_cedulas: document.getElementById('drv_inc_cedulas')?.checked !== false,
    drv_inc_calificacion: document.getElementById('drv_inc_calificacion')?.checked !== false,
    drv_inc_ssc: document.getElementById('drv_inc_ssc')?.checked !== false,
    drv_inc_053: document.getElementById('drv_inc_053')?.checked !== false,
    drv_inc_epicrisis: document.getElementById('drv_inc_epicrisis')?.checked !== false
  };
  CAMPOS_TEXTO_DERIV.forEach(id => { data[id] = val(id); });
  try { localStorage.setItem(STORAGE_FORM_KEY, JSON.stringify(data)); } catch (_) {}

  // Guardar defaults fijos del servicio (jefe de servicio, unidad, subsistema, nivel)
  const defs = {};
  CAMPOS_FIJOS_SERVICIO.forEach(id => {
    const v = val(id);
    if (v) defs[id] = v;
  });
  try {
    const prev = JSON.parse(localStorage.getItem(STORAGE_DEFAULTS_KEY) || '{}');
    localStorage.setItem(STORAGE_DEFAULTS_KEY, JSON.stringify({ ...prev, ...defs }));
  } catch (_) {}
}

function restaurarCamposTexto() {
  let saved = null;
  let defs = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_FORM_KEY) || 'null'); } catch (_) {}
  try { defs = JSON.parse(localStorage.getItem(STORAGE_DEFAULTS_KEY) || '{}') || {}; } catch (_) {}

  const hoy = new Date().toISOString().slice(0, 10);
  if (saved) {
    CAMPOS_TEXTO_DERIV.forEach(id => {
      if (saved[id] !== undefined) setVal(id, saved[id]);
    });
    const setChk = (id, b) => {
      const el = document.getElementById(id);
      if (el && typeof b === 'boolean') el.checked = b;
    };
    setChk('drv_es_campesino', saved.drv_es_campesino);
    setChk('drv_es_dependiente', saved.drv_es_dependiente);
    setChk('drv_membretar', saved.drv_membretar);
    setChk('drv_subir_correo', saved.drv_subir_correo);
    aplicarVisibilidadSeccionCorreo(Boolean(saved.drv_subir_correo));
    setChk('drv_etiquetas_cedulas', saved.drv_etiquetas_cedulas);
    setChk('drv_inc_cedulas', saved.drv_inc_cedulas);
    setChk('drv_inc_calificacion', saved.drv_inc_calificacion);
    setChk('drv_inc_ssc', saved.drv_inc_ssc);
    setChk('drv_inc_053', saved.drv_inc_053);
    setChk('drv_inc_epicrisis', saved.drv_inc_epicrisis);
    if (saved._pasoActual) _pasoActual = Math.min(4, Math.max(1, Number(saved._pasoActual) || 1));
    if (saved._modoSubidaCedulas === 'grupal' || saved._modoSubidaCedulas === 'individual') {
      _modoSubidaCedulas = saved._modoSubidaCedulas;
    }
    if (saved._modoSubidaFirmados === 'separado' || saved._modoSubidaFirmados === 'pdf_unico' || saved._modoSubidaFirmados === 'imprimir') {
      _modoSubidaFirmados = saved._modoSubidaFirmados;
      if (_modoSubidaFirmados === 'separado' || _modoSubidaFirmados === 'pdf_unico') {
        _ultimoSubModoFirmado = _modoSubidaFirmados;
      }
    }
    if (saved._ordenPdfFirmado === 'epi-053' || saved._ordenPdfFirmado === '053-epi') {
      _ordenPdfFirmado = saved._ordenPdfFirmado;
    }
    if (saved._filasCedulasCount) _filasCedulasCount = Math.min(3, Math.max(1, Number(saved._filasCedulasCount) || 1));
    if (saved._form053Cache && typeof saved._form053Cache === 'object') _form053Cache = saved._form053Cache;
    if (typeof saved._form053Nombre === 'string') _form053Nombre = saved._form053Nombre;
  }

  // Aplicar defaults fijos del servicio donde esté vacío
  CAMPOS_FIJOS_SERVICIO.forEach(id => {
    if (!val(id) && defs[id]) setVal(id, defs[id]);
  });
  if (!val('drv_subsistema')) setVal('drv_subsistema', 'IESS');
  if (!val('drv_nivel')) setVal('drv_nivel', 'III');
  if (!val('drv_unidad_deriva')) setVal('drv_unidad_deriva', 'HOSPITAL GENERAL - PORTOVIEJO');
  if (!val('drv_area')) setVal('drv_area', 'HOSPITALIZACION');
  if (!val('drv_fecha_actualizacion')) setVal('drv_fecha_actualizacion', hoy);
}

async function persistirArchivos() {
  // Guardar cada slot por separado en IndexedDB para evitar fallos por tamaño o buffers transferidos
  try {
    await Promise.all([
      guardarArchivoDerivacion('slot_cedulas', _archivos.cedulas),
      guardarArchivoDerivacion('slot_grupal', _archivos.grupal),
      guardarArchivoDerivacion('slot_ssc', _archivos.ssc),
      guardarArchivoDerivacion('slot_calificacionIess', _archivos.calificacionIess),
      guardarArchivoDerivacion('slot_form053Digital', _archivos.form053Digital),
      guardarArchivoDerivacion('slot_referencia053', _archivos.referencia053),
      guardarArchivoDerivacion('slot_epicrisis', _archivos.epicrisis)
    ]);
  } catch (err) {
    console.warn('No se pudieron persistir los archivos de Derivación:', err);
  }
}

async function restaurarArchivos() {
  try {
    const [cedulas, grupal, ssc, calif, f053Dig, ref053, epi, legacy] = await Promise.all([
      obtenerArchivoDerivacion('slot_cedulas'),
      obtenerArchivoDerivacion('slot_grupal'),
      obtenerArchivoDerivacion('slot_ssc'),
      obtenerArchivoDerivacion('slot_calificacionIess'),
      obtenerArchivoDerivacion('slot_form053Digital'),
      obtenerArchivoDerivacion('slot_referencia053'),
      obtenerArchivoDerivacion('slot_epicrisis'),
      obtenerArchivoDerivacion('estado_archivos')
    ]);

    const srcCed = Array.isArray(cedulas) ? cedulas : (Array.isArray(legacy?.cedulas) ? legacy.cedulas : null);
    if (srcCed) {
      for (let i = 0; i < 3; i++) {
        _archivos.cedulas[i] = srcCed[i] || { anverso: null, reverso: null };
      }
    }
    const srcGrp = grupal || legacy?.grupal;
    if (srcGrp && typeof srcGrp === 'object') {
      _archivos.grupal.anversos = Array.isArray(srcGrp.anversos) ? srcGrp.anversos : [];
      _archivos.grupal.reversos = Array.isArray(srcGrp.reversos) ? srcGrp.reversos : [];
      _archivos.grupal.srcAnversos = srcGrp.srcAnversos || null;
      _archivos.grupal.srcReversos = srcGrp.srcReversos || null;
      _archivos.grupal.tarjetasAnversos = Array.isArray(srcGrp.tarjetasAnversos) ? srcGrp.tarjetasAnversos : null;
      _archivos.grupal.tarjetasReversos = Array.isArray(srcGrp.tarjetasReversos) ? srcGrp.tarjetasReversos : null;
      _archivos.grupal.filtroAnversos = srcGrp.filtroAnversos || 'color';
      _archivos.grupal.filtroReversos = srcGrp.filtroReversos || 'color';
    }
    const srcSsc = ssc || legacy?.ssc;
    if (srcSsc && typeof srcSsc === 'object') {
      _archivos.ssc.carnetAnverso = srcSsc.carnetAnverso || null;
      _archivos.ssc.carnetReverso = srcSsc.carnetReverso || null;
      _archivos.ssc.comprobantePago = srcSsc.comprobantePago || null;
    }
    const mapa = {
      calificacionIess: calif ?? legacy?.calificacionIess ?? null,
      form053Digital: f053Dig ?? null,
      referencia053: ref053 ?? legacy?.referencia053 ?? null,
      epicrisis: epi ?? legacy?.epicrisis ?? null
    };
    Object.entries(mapa).forEach(([k, v]) => {
      if (v) _archivos[k] = v;
    });
  } catch (err) {
    console.warn('Error restaurando archivos de Derivación:', err);
  }
}

function renderizarResumen053() {
  const res053 = document.getElementById('drvResumen053');
  if (!res053) return;
  const p = _form053Cache;
  if (!p || (!p.nombrePaciente && !p.cedula && !p.especialidadSolicitada && !_form053Nombre)) {
    res053.innerHTML = '';
    return;
  }
  const dxStr = (Array.isArray(p.diagnosticos) ? p.diagnosticos : []).map(d => `${escapeHtml(d.cie)} ${escapeHtml(d.descripcion)}`).join(' | ') || 'No detectado';
  const alertaAdm = p.alertaAdmision || ((p.nombrePaciente || p.cedula || _form053Nombre) ? evaluarActualizacionDatosAdmision053(p) : { requiereActualizacion: false, motivos: [] });
  const alertaHtml = alertaAdm.requiereActualizacion
    ? `
      <div class="p-2 rounded-3 mt-2" style="background: rgba(245, 158, 11, 0.14); border: 1.5px solid rgba(245, 158, 11, 0.55); font-size: 0.81rem;">
        <div class="fw-bold mb-1" style="color: #d97706;">⚠ Actualizar datos del paciente en Admisión</div>
        <div class="mb-1">La Form. 053 presenta contacto faltante o de relleno:</div>
        <ul class="mb-0 ps-3">${alertaAdm.motivos.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul>
      </div>
    `
    : '';
  res053.innerHTML = `
    <div class="p-2 rounded-3 mt-2" style="background: var(--apple-card); border: 1px solid var(--apple-border); font-size: 0.82rem;">
      <div class="fw-bold text-info mb-1">053 guardado: ${escapeHtml(_form053Nombre || 'Form. 053')}</div>
      <div><strong>Paciente:</strong> ${escapeHtml(p.nombrePaciente || '—')} · <strong>C.I.:</strong> ${escapeHtml(p.cedula || '—')}</div>
      <div><strong>Especialidad solicitada:</strong> ${escapeHtml(p.especialidadSolicitada || '—')} · <strong>CPT:</strong> ${p.codigoProcedimiento ? escapeHtml(p.codigoProcedimiento) : '<em>(vacío — edita si aplica)</em>'}</div>
      <div><strong>Diagnósticos:</strong> ${dxStr}</div>
      <div><strong>Médico 053:</strong> ${escapeHtml(p.medicoSolicita || '—')} · <strong>Fecha:</strong> ${escapeHtml(p.fecha053 || '—')} ${escapeHtml(p.hora053 || '')}</div>
      <div><strong>Contacto 053:</strong> Tel: ${escapeHtml(p.telefono || 'Sin dato')} · Dir: ${escapeHtml(p.residencia || 'Sin dato')}</div>
    </div>
    ${alertaHtml}
  `;
}

// =====================================================================
// NAVEGACIÓN DE PASOS (1 -> 4)
// =====================================================================
export function irAPasoDerivacion(paso) {
  const prevPaso = _pasoActual;
  const n = Math.min(4, Math.max(1, Number(paso) || 1));

  // Al salir del Paso 1, guardar la Epicrisis embebida y sincronizar sus datos automáticamente
  if (prevPaso === 1 && n !== 1 && typeof window !== 'undefined' && window.modoAppActual === 'derivacion') {
    try { saveFormData('epicrisis'); } catch (_) {}
    sincronizarDesdeEpicrisisActual(false);
  }

  _pasoActual = n;
  if (typeof document !== 'undefined' && document.body) {
    document.body.setAttribute('data-drv-paso', String(n));
  }
  const fill = document.getElementById('drvStepperFill');
  if (fill) {
    fill.style.width = `${((n - 1) / 3) * 100}%`;
  }
  for (let i = 1; i <= 4; i++) {
    const panel = document.getElementById(`drvPasoPanel${i}`);
    const btn = document.getElementById(`drvStepBtn${i}`);
    const numEl = btn?.querySelector('.drv-step-num');
    if (panel) {
      if (i === n) {
        panel.style.display = 'block';
        panel.classList.remove('drv-panel-anim');
        void panel.offsetWidth;
        panel.classList.add('drv-panel-anim');
      } else {
        panel.style.display = 'none';
      }
    }
    if (btn) {
      btn.classList.toggle('active', i === n);
      btn.classList.toggle('completed', i < n);
      btn.setAttribute('aria-current', i === n ? 'step' : 'false');
    }
    if (numEl) {
      numEl.innerHTML = i < n
        ? '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
        : String(i);
    }
  }
  if (n === 2) {
    sincronizarCedulaEnPaso2B();
    renderizarPreviewCalificacionIess();
  }
  if (n === 3) {
    precalentarMotoresVision();
    renderizarSlotsPaso3();
  }
  if (n === 4) {
    autocompletarAfiliadoSiMismoPaciente({ forzar: false });
    renderizarResumenAdjuntosPaso4();
    actualizarVistaPreviaCorreo();
  }
  guardarCamposTexto();
}

function enlazarDropzonesDerivacion() {
  document.querySelectorAll('[data-drv-drop]').forEach((zone) => {
    if (zone.dataset.dropBound === '1') return;
    zone.dataset.dropBound = '1';
    const tipo = zone.dataset.drvDrop;
    ['dragenter', 'dragover'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove('is-dragover');
      });
    });
    zone.addEventListener('drop', (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (tipo === '053') manejarSubida053Digital(file);
      else if (tipo === 'iess') manejarSubidaCalificacionIess(file);
      else if (tipo === 'firmadoUnico') manejarSubidaPdfFirmadoUnico(file);
      else manejarSubidaAdjuntoFirmado(tipo, file);
    });
  });
}

// =====================================================================
// PASO 1: EPICRISIS (FUENTE PRINCIPAL)
// =====================================================================
function leerEpicrisisGuardada() {
  try {
    const raw = localStorage.getItem('epicrisisFormData');
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

function obtenerFechasPorTipoDerivacion() {
  const hoy = new Date().toISOString().slice(0, 10);
  const fPrel = normalizarFechaISO(val('drv_fecha_actualizacion')) || normalizarFechaISO(_certIessCache?.fecha) || hoy;
  const f053 = normalizarFechaISO(val('drv_fecha_membrete_053'))
    || normalizarFechaISO(_form053Cache?.fecha053)
    || normalizarFechaISO(val('drv_fecha_053'))
    || fPrel;
  const fEpi = normalizarFechaISO(val('drv_fecha_membrete_epicrisis'))
    || normalizarFechaISO(_epicrisisCache?.fechaAtencion)
    || fPrel;
  return {
    REFERENCIA: f053,
    EPICRISIS: fEpi,
    PRELACION: fPrel
  };
}

async function detectarFechaDesdePdfBytes(bytes) {
  if (!bytes || !bytes.length) return '';
  try {
    const ab = bytes instanceof Uint8Array ? bytes.slice(0).buffer : bytes.slice(0);
    const txt = await extraerTextoPdfOrdenado(ab);
    if (!txt || !txt.trim()) return '';
    // Preferir fechas ISO YYYY-MM-DD / YYYY/MM/DD o DD/MM/YYYY / DD-MM-YYYY recientes (>= 2020)
    const candidatas = [];
    const reIso = /\b(20[2-3]\d)[-\/](0[1-9]|1[0-2])[-\/](0[1-9]|[12]\d|3[01])\b/g;
    const reDmy = /\b(0[1-9]|[12]\d|3[01])[-\/](0[1-9]|1[0-2])[-\/](20[2-3]\d)\b/g;
    let m;
    while ((m = reIso.exec(txt)) !== null) {
      candidatas.push(`${m[1]}-${m[2]}-${m[3]}`);
    }
    while ((m = reDmy.exec(txt)) !== null) {
      candidatas.push(`${m[3]}-${m[2]}-${m[1]}`);
    }
    if (!candidatas.length) return '';
    // Tomar la fecha válida más reciente (ej. fecha de egreso/emisión, no fecha de nacimiento)
    const hoy = new Date().toISOString().slice(0, 10);
    const validas = [...new Set(candidatas)].filter(f => f <= hoy).sort();
    return validas.length ? validas[validas.length - 1] : candidatas[candidatas.length - 1];
  } catch (_) {
    return '';
  }
}

function programarChequeoDerivacionNube(cedulaRaw) {
  const ced = String(cedulaRaw || '').trim();
  if (!/^\d{10}$/.test(ced) || ced === _ultimaCedulaDerivNubeCheck) return;
  if (typeof window === 'undefined' || typeof window.obtenerResumenDerivacionCompartida !== 'function') return;
  clearTimeout(_derivNubeTimer);
  _derivNubeTimer = setTimeout(async () => {
    if (window.modoAppActual !== 'derivacion') return;
    _ultimaCedulaDerivNubeCheck = ced;
    const res = await window.obtenerResumenDerivacionCompartida(ced);
    if (res && typeof window.cargarDerivacionCompartida === 'function') {
      await window.cargarDerivacionCompartida(ced, { confirmar: true });
    }
  }, 480);
}

export async function buscarDerivacionPorCedulaNube(cedulaOpcional = '') {
  if (typeof window === 'undefined' || typeof window.cargarDerivacionCompartida !== 'function') {
    toast('warning', 'Módulo de nube no disponible');
    return;
  }
  let ced = String(cedulaOpcional || val('drv_cedula') || document.getElementById('cedula')?.value || '').trim();
  if (!/^\d{10}$/.test(ced) && typeof Swal !== 'undefined') {
    const { value } = await Swal.fire({
      title: 'Cargar derivación compartida',
      input: 'text',
      inputAttributes: { inputmode: 'numeric', maxlength: '10' },
      inputLabel: 'Ingresa la cédula del paciente (10 dígitos)',
      inputPlaceholder: 'Ej: 1354669713',
      showCancelButton: true,
      confirmButtonText: 'Buscar en la nube',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#0891b2'
    });
    ced = String(value || '').trim();
  }
  if (!/^\d{10}$/.test(ced)) return;
  _ultimaCedulaDerivNubeCheck = ced;
  await window.cargarDerivacionCompartida(ced, { confirmar: false });
}

export function sincronizarDesdeEpicrisisActual(mostrarToast = false, forzar = false) {
  const prevKey = _ultimoPacienteEpiKey;
  const prevCed = (prevKey || '').split('|')[0] || '';
  const raw = leerEpicrisisGuardada();
  _epicrisisCache = extraerDatosDesdeEpicrisis(raw);
  const newCed = _epicrisisCache.cedula || '';
  const newKey = `${newCed}|${_epicrisisCache.nombrePaciente || ''}`;
  const cambioCedulaReal = Boolean(/^\d{10}$/.test(prevCed) && /^\d{10}$/.test(newCed) && prevCed !== newCed);
  const cambioPaciente = Boolean((prevKey && newKey && prevKey !== newKey) || forzar);
  if (newKey !== '|') _ultimoPacienteEpiKey = newKey;

  // Si cambió la cédula real del paciente en Epicrisis, limpiar datos residuales de 053/IESS/afiliado del paciente anterior
  if (cambioCedulaReal) {
    _form053Cache = {};
    _form053Nombre = '';
    _certIessCache = {};
    _conflictosActivos = [];
    [
      'drv_afil_cedula', 'drv_afil_nombre', 'drv_afil_sexo', 'drv_afil_edad', 'drv_afil_relacion',
      'drv_tipo_cobertura', 'drv_especialidad_sol', 'drv_codigo_proc', 'drv_nombre_proc',
      'drv_motivo', 'drv_requerimiento', 'drv_tipo_req', 'drv_esp_que_solicita',
      'drv_medico_solicita', 'drv_medico_esp', 'drv_prof_valida', 'drv_iess_texto',
      'drv_fecha_053', 'drv_fecha_membrete_053', 'drv_fecha_gestion', 'drv_fecha_membrete_epicrisis'
    ].forEach(id => setVal(id, ''));
    const chkC = document.getElementById('drv_es_campesino');
    const chkD = document.getElementById('drv_es_dependiente');
    if (chkC) chkC.checked = false;
    if (chkD) chkD.checked = false;
    _filasCedulasCount = 1;
    _modoSubidaCedulas = 'individual';
    renderizarResumen053();
    const rIess = document.getElementById('drvResumenIess');
    if (rIess) rIess.innerHTML = '';
    const pIess = document.getElementById('drvPreviewIessBox');
    if (pIess) pIess.innerHTML = '';
  }

  if (_epicrisisCache.fechaAtencion && (forzar || cambioCedulaReal || !val('drv_fecha_membrete_epicrisis'))) {
    setVal('drv_fecha_membrete_epicrisis', _epicrisisCache.fechaAtencion);
  }

  const resEl = document.getElementById('drvResumenEpicrisis');
  if (resEl) {
    if (_epicrisisCache.nombrePaciente || _epicrisisCache.cedula) {
      const dx1 = _epicrisisCache.diagnosticos[0];
      resEl.innerHTML = `
        <div class="d-flex flex-wrap gap-2 align-items-center">
          <span class="badge bg-success-subtle text-success-emphasis rounded-pill">Epicrisis detectada</span>
          <strong>${escapeHtml(_epicrisisCache.nombrePaciente || 'Sin nombre')}</strong>
          <span class="text-muted">C.I.: ${escapeHtml(_epicrisisCache.cedula || '—')}</span>
          ${_epicrisisCache.edad ? `<span class="text-muted">Edad: ${escapeHtml(_epicrisisCache.edad)} ${escapeHtml(_epicrisisCache.condicionEdad || 'A')}</span>` : ''}
          ${dx1 ? `<span class="badge bg-primary-subtle text-primary-emphasis">${escapeHtml(dx1.cie || '')} ${escapeHtml(dx1.descripcion || '')}</span>` : ''}
        </div>
      `;
    } else {
      resEl.innerHTML = `<small class="text-muted">Aún no hay una Epicrisis guardada. Puedes llenarla primero o continuar con el PDF 053.</small>`;
    }
  }
  aplicarFusionEnFormulario(cambioPaciente);
  if (mostrarToast) {
    if (_epicrisisCache.nombrePaciente || _epicrisisCache.cedula) {
      toast('success', 'Datos actualizados desde Epicrisis');
    } else {
      toast('info', 'No hay datos en Epicrisis todavía');
    }
  }
}

function aplicarFusionEnFormulario(sobrescribirPaciente = false) {
  const { datos, conflictos } = fusionarDatosDerivacion({
    epicrisis: _epicrisisCache,
    form053: _form053Cache,
    certIess: _certIessCache
  });
  _conflictosActivos = conflictos;

  const setIfPresent = (id, v) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      setVal(id, String(v).trim());
    }
  };
  const setIfEmpty = (id, v) => {
    if ((sobrescribirPaciente || !val(id)) && v !== undefined && v !== null && String(v).trim() !== '') {
      setVal(id, String(v).trim());
    }
  };

  setIfEmpty('drv_cedula', datos.cedula);
  setIfEmpty('drv_nombre_px', datos.nombrePaciente);
  setIfEmpty('drv_sexo', datos.sexo);
  setIfEmpty('drv_edad', datos.edad);
  if (datos.condicionEdad && (sobrescribirPaciente || !val('drv_cond_edad'))) setVal('drv_cond_edad', datos.condicionEdad);
  setIfEmpty('drv_unidad_deriva', datos.unidadDeriva);
  setIfEmpty('drv_subsistema', datos.subsistema);
  setIfEmpty('drv_fecha_053', datos.fechaInicio053);
  setIfEmpty('drv_fecha_gestion', datos.fechaGestion);
  if (datos.fechaInicio053 && !val('drv_fecha_membrete_053')) setVal('drv_fecha_membrete_053', datos.fechaInicio053);
  if (_epicrisisCache.fechaAtencion && (sobrescribirPaciente || !val('drv_fecha_membrete_epicrisis'))) {
    setVal('drv_fecha_membrete_epicrisis', _epicrisisCache.fechaAtencion);
  }
  setIfEmpty('drv_area', datos.areaSolicita);
  setIfEmpty('drv_especialidad_sol', datos.especialidadSolicitada);
  setIfEmpty('drv_motivo', datos.motivoDerivacion);
  setIfEmpty('drv_codigo_proc', datos.codigoProcedimiento);
  setIfEmpty('drv_medico_solicita', datos.medicoSolicita);
  setIfEmpty('drv_medico_esp', datos.medicoEspecialidad);
  if ((sobrescribirPaciente || !val('drv_prof_valida')) && datos.medicoSolicita) setVal('drv_prof_valida', datos.medicoSolicita);
  setIfEmpty('drv_cie_1', datos.diagnosticoPrincipalCie);
  setIfEmpty('drv_desc_1', datos.diagnosticoPrincipalDesc);
  setIfEmpty('drv_cie_2', datos.diagnosticoSec1Cie);
  setIfEmpty('drv_desc_2', datos.diagnosticoSec1Desc);
  setIfEmpty('drv_cie_3', datos.diagnosticoSec2Cie);
  setIfEmpty('drv_desc_3', datos.diagnosticoSec2Desc);
  if (datos.tipoCobertura) setIfPresent('drv_tipo_cobertura', datos.tipoCobertura);
  if (datos.afiliadoCedula) setIfPresent('drv_afil_cedula', datos.afiliadoCedula);
  if (datos.afiliadoNombre) setIfPresent('drv_afil_nombre', datos.afiliadoNombre);

  renderizarAlertasConflictos();
  actualizarChecklistUI();
  actualizarVistaPreviaCorreo();
  guardarCamposTexto();
}

function renderizarAlertasConflictos() {
  const cont = document.getElementById('drvConflictosBox');
  if (!cont) return;
  if (!_conflictosActivos.length) {
    cont.style.display = 'none';
    cont.innerHTML = '';
    return;
  }
  const mapaId = {
    ciePrincipal: 'drv_cie_1',
    cedula: 'drv_cedula',
    nombrePaciente: 'drv_nombre_px',
    sexo: 'drv_sexo'
  };
  cont.style.display = 'block';
  cont.innerHTML = `
    <div class="fw-bold mb-2" style="font-size: 0.84rem;">Diferencias detectadas entre Epicrisis y Form. 053 (elige cuál conservar):</div>
    <div class="d-flex flex-column gap-2">
      ${_conflictosActivos.map((c, idx) => {
        const veAttr = escapeHtml(String(c.valorEpicrisis).replace(/'/g, "\\'"));
        const v053Attr = escapeHtml(String(c.valor053).replace(/'/g, "\\'"));
        return `
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 rounded-3" style="background: rgba(255,193,7,0.12); border: 1px solid rgba(255,193,7,0.35);">
          <div style="font-size: 0.82rem;"><strong>${escapeHtml(c.label)}:</strong> Epicrisis = <code>${escapeHtml(c.valorEpicrisis)}</code> · 053 = <code>${escapeHtml(c.valor053)}</code></div>
          <div class="d-flex gap-1">
            <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" onclick="window.resolverConflictoDerivacion('${mapaId[c.campo] || ''}', '${veAttr}', ${idx})">Usar Epicrisis</button>
            <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" onclick="window.resolverConflictoDerivacion('${mapaId[c.campo] || ''}', '${v053Attr}', ${idx})">Usar 053</button>
          </div>
        </div>
      `;
      }).join('')}
    </div>
  `;
}

export function resolverConflictoDerivacion(inputId, valor, idx) {
  if (inputId) setVal(inputId, valor);
  _conflictosActivos.splice(idx, 1);
  renderizarAlertasConflictos();
  actualizarVistaPreviaCorreo();
  guardarCamposTexto();
}

// =====================================================================
// PASO 2: PDF 053 DIGITAL + CALIFICACIÓN IESS + CHECKLIST
// =====================================================================
export async function manejarSubida053Digital(file) {
  if (!file) return;
  mostrarLoader('Leyendo Form. 053 digital...', 'Extrayendo datos con PDF.js local.');
  try {
    const ab = await file.arrayBuffer();
    const bytesCopy = new Uint8Array(ab.slice(0));
    const texto = await extraerTextoPdfOrdenado(ab);
    const parsed = parsearTexto053(texto);
    _form053Cache = parsed;
    _form053Nombre = file.name;
    // Conservar PDF digital del Paso 2 para "Para imprimir (sin escanear)" y sincronización en la nube
    _archivos.form053Digital = {
      tipo: 'pdf',
      bytes: bytesCopy,
      mime: 'application/pdf',
      name: file.name || 'form053_digital.pdf',
      pageCount: null
    };
    _thumbCache.form053Digital = { sig: '', thumbs: [] };
    await persistirArchivos();
    renderizarResumenAdjuntosPaso4();

    // Rellenar campos propios del 053 si están presentes
    const forzarSi = (id, v) => { if (v) setVal(id, v); };
    forzarSi('drv_fecha_053', parsed.fecha053);
    forzarSi('drv_fecha_membrete_053', parsed.fecha053);
    forzarSi('drv_area', parsed.servicioSolicita);
    forzarSi('drv_especialidad_sol', parsed.especialidadSolicitada);
    forzarSi('drv_motivo', parsed.motivoDescripcion);
    // El médico del correo es el que elabora el Form. 053 (no la Epicrisis)
    forzarSi('drv_medico_solicita', parsed.medicoSolicita);
    forzarSi('drv_prof_valida', parsed.medicoSolicita);
    if (parsed.codigoProcedimiento) setVal('drv_codigo_proc', parsed.codigoProcedimiento);

    // Completar el resto sin sobrescribir Epicrisis en silencio
    aplicarFusionEnFormulario();
    renderizarResumen053();
    guardarCamposTexto();
    if (parsed.alertaAdmision?.requiereActualizacion && typeof Swal !== 'undefined') {
      Swal.fire({
        icon: 'warning',
        title: 'Actualizar datos en Admisión',
        html: `Esta Form. 053 tiene datos de contacto faltantes o repetidos:<br><ul style="text-align:left;margin-top:8px;">${parsed.alertaAdmision.motivos.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul><small class="text-muted">Pide al paciente/familiar actualizar dirección y teléfono en Admisión.</small>`,
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#d97706'
      });
    } else {
      toast('success', 'Form. 053 leído correctamente');
    }
  } catch (err) {
    console.error('Error leyendo 053:', err);
    toast('error', 'No se pudo leer el 053', 'Asegúrate de que sea el PDF digital del HCAM (no escaneado).');
  } finally {
    ocultarLoader();
  }
}

let _extIessDisponible = false;
let _extIessListenerBound = false;

function actualizarEstadoExtIess(texto, tipo = 'info') {
  const el = document.getElementById('drvIessExtEstado');
  if (!el) return;
  if (!texto) {
    el.style.display = 'none';
    el.textContent = '';
    return;
  }
  el.style.display = 'block';
  el.textContent = texto;
  if (tipo === 'error') el.style.color = '#dc2626';
  else if (tipo === 'success') el.style.color = '#16a34a';
  else if (tipo === 'warning') el.style.color = '#d97706';
  else el.style.color = 'var(--apple-muted, #6e6e73)';
}

function sincronizarCedulaEnPaso2B() {
  const inpPaso2 = document.getElementById('drv_iess_cedula');
  if (!inpPaso2) return;
  const cedActual = String(val('drv_cedula') || document.getElementById('cedula')?.value || '').trim();
  if (cedActual && inpPaso2.value !== cedActual) {
    inpPaso2.value = cedActual;
  }
}

function base64AFilePdf(base64, filename, mimeType = 'application/pdf') {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mimeType || 'application/pdf' });
}

function actualizarIndicadorExtensionIess(instalada) {
  const badge = document.getElementById('drvExtIessBadge');
  const card = document.getElementById('drvIessQuickCard');
  const installBox = document.getElementById('drvExtInstallBox');
  const manualWrap = document.getElementById('drvIessManualWrap');
  const details = document.getElementById('drvExtInstallDetails');

  if (badge) {
    badge.classList.toggle('is-ready', instalada);
    badge.textContent = instalada ? 'Extensión activa' : 'Sin extensión';
  }
  if (card) {
    card.classList.toggle('is-ready', instalada);
  }
  if (installBox) {
    installBox.style.display = instalada ? 'none' : 'block';
  }
  if (manualWrap) {
    // Si la extensión ya está instalada, ocultamos el botón manual de ir al portal
    manualWrap.style.display = instalada ? 'none' : 'block';
  }
  if (details && instalada) {
    details.open = false;
  }
}

export async function renderizarPreviewCalificacionIess() {
  const box = document.getElementById('drvPreviewIessBox');
  if (!box) return;
  const adj = _archivos.calificacionIess;
  if (!adj) {
    box.innerHTML = '';
    return;
  }

  const nombreSeguro = escapeHtml(adj.name || 'Calificación IESS');
  const esPdf = adj.tipo === 'pdf' || String(adj.mime || '').includes('pdf');
  const tipoLbl = esPdf ? 'PDF' : 'Imagen';

  let thumbHtml = '<div class="d-flex align-items-center justify-content-center rounded-2 text-muted small" style="width:68px;height:86px;background:var(--apple-bg,#f5f5f7);border:1px solid var(--apple-border,#e5e5ea);">' + tipoLbl + '</div>';
  try {
    const thumbs = await obtenerMiniaturasAdjunto('calificacionIess', 1);
    if (thumbs && thumbs.length > 0 && thumbs[0].url) {
      thumbHtml = `<button type="button" class="p-0 border-0 bg-transparent flex-shrink-0" style="cursor:pointer;" title="Ampliar vista previa" onclick="window.verVistaPreviaCalificacionIess()"><img src="${thumbs[0].url}" alt="Vista previa Calificación IESS" style="width:68px;height:86px;object-fit:cover;border-radius:8px;border:1px solid var(--apple-border,#d2d2d7);box-shadow:0 2px 8px rgba(0,0,0,0.08);"></button>`;
    }
  } catch (_) {}

  // Si se eliminó mientras se generaba la miniatura, no volvemos a pintar
  if (_archivos.calificacionIess !== adj) return;

  box.innerHTML = `
    <div class="d-flex align-items-center gap-3 p-2 rounded-3 mt-2" style="background: var(--apple-card, #fff); border: 1px solid var(--apple-border, #e5e5ea);">
      ${thumbHtml}
      <div class="flex-grow-1" style="min-width: 0;">
        <div class="fw-semibold small text-truncate">${nombreSeguro}</div>
        <div class="text-muted" style="font-size: 0.74rem;">${tipoLbl} adjuntado · Revisa que el certificado esté correcto</div>
        <div class="d-flex flex-wrap gap-2 mt-2">
          <button type="button" class="btn btn-sm btn-outline-primary rounded-pill px-3 py-1" style="font-size: 0.78rem;" onclick="window.verVistaPreviaCalificacionIess()">
            Vista previa
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger rounded-pill px-3 py-1" style="font-size: 0.78rem;" onclick="window.eliminarCalificacionIess()">
            Eliminar
          </button>
        </div>
      </div>
    </div>
  `;
}

export async function verVistaPreviaCalificacionIess() {
  const adj = _archivos.calificacionIess;
  if (!adj) {
    toast('info', 'No hay certificado cargado para previsualizar.');
    return;
  }
  const titulo = `Calificación IESS · ${adj.name || 'Certificado'}`;
  if (adj.tipo !== 'pdf' && adj.dataUrl) {
    verImagenDocDerivacion(titulo, adj.dataUrl);
    return;
  }
  if (adj.bytes) {
    mostrarLoader('Generando vista previa...', 'Renderizando PDF localmente.');
    try {
      const urls = await renderizarMiniaturasPdf(adj.bytes, { maxPages: 2, maxWidth: 1100 });
      ocultarLoader();
      if (urls && urls.length === 1) {
        verImagenDocDerivacion(titulo, urls[0]);
        return;
      }
      if (urls && urls.length > 1 && typeof Swal !== 'undefined') {
        Swal.fire({
          title: titulo,
          html: urls.map((u, i) => `<div class="mb-2"><div class="small text-muted mb-1">Página ${i + 1}</div><img src="${u}" alt="Página ${i + 1}" style="max-width:100%;border-radius:8px;border:1px solid #d2d2d7;"></div>`).join(''),
          width: 'min(94vw, 820px)',
          showConfirmButton: false,
          showCloseButton: true,
          background: 'var(--apple-card)',
          color: 'var(--apple-text)'
        });
        return;
      }
    } catch (_) {
      ocultarLoader();
    }
  }
  toast('warning', 'No se pudo generar la vista previa de este PDF.');
}

export async function copiarUrlChromeExtensions(btnEl) {
  const url = 'chrome://extensions/';
  let copiado = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      copiado = true;
    }
  } catch (_) {}
  if (!copiado) {
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      copiado = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (_) {}
  }
  if (btnEl) {
    const orig = btnEl.dataset.origHtml || btnEl.innerHTML;
    btnEl.dataset.origHtml = orig;
    btnEl.textContent = '¡Copiado! Pégalo en una pestaña nueva';
    clearTimeout(btnEl._copyTimer);
    btnEl._copyTimer = setTimeout(() => { btnEl.innerHTML = orig; }, 2400);
  }
  toast(
    copiado ? 'success' : 'info',
    copiado ? 'Copiado: chrome://extensions/' : 'Abre chrome://extensions/',
    'Pégalo en la barra de direcciones de Chrome (por seguridad, Chrome no permite abrirlo directo desde una web).'
  );
}

export async function eliminarCalificacionIess() {
  _archivos.calificacionIess = null;
  _thumbCache.calificacionIess = { sig: '', thumbs: [] };
  _certIessCache = null;
  setVal('drv_iess_texto', '');
  const rIess = document.getElementById('drvResumenIess');
  if (rIess) rIess.innerHTML = '';
  const box = document.getElementById('drvPreviewIessBox');
  if (box) box.innerHTML = '';
  actualizarEstadoExtIess('', 'info');
  await persistirArchivos();
  guardarCamposTexto();
  actualizarChecklistUI();
  renderizarResumenAdjuntosPaso4();
  actualizarVistaPreviaCorreo();
  toast('success', 'Certificado IESS eliminado');
}

function enlazarExtensionIessBridge() {
  if (typeof window === 'undefined' || _extIessListenerBound) return;
  _extIessListenerBound = true;

  const inpPaso2 = document.getElementById('drv_iess_cedula');
  if (inpPaso2 && inpPaso2.dataset.drvIessBound !== '1') {
    inpPaso2.dataset.drvIessBound = '1';
    inpPaso2.addEventListener('input', () => {
      const soloDig = inpPaso2.value.replace(/\D/g, '').slice(0, 10);
      if (inpPaso2.value !== soloDig) inpPaso2.value = soloDig;
      setVal('drv_cedula', soloDig);
      guardarCamposTexto();
    });
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const msg = event.data;
    if (!msg || typeof msg !== 'object' || msg.source !== 'IESS_CERT_EXT') return;

    if (msg.type === 'IESS_CERT_READY' || msg.type === 'IESS_CERT_PONG') {
      _extIessDisponible = true;
      actualizarIndicadorExtensionIess(true);
      return;
    }

    if (msg.type === 'IESS_CERT_STATUS') {
      actualizarEstadoExtIess(msg.message || 'Procesando en el portal IESS...', 'info');
      return;
    }

    if (msg.type === 'IESS_CERT_PDF' && msg.ok && msg.pdfBase64) {
      const nombre = msg.filename || 'calificacion_iess.pdf';
      try {
        const pdfFile = base64AFilePdf(msg.pdfBase64, nombre, msg.mimeType || 'application/pdf');
        actualizarEstadoExtIess(`Certificado recibido y cargado: ${nombre}`, 'success');
        await manejarSubidaCalificacionIess(pdfFile);
      } catch (_) {
        actualizarEstadoExtIess('Se recibió el PDF, pero no se pudo cargar en la ficha.', 'error');
        toast('error', 'Error cargando certificado IESS');
      }
      return;
    }

    if (msg.type === 'IESS_CERT_ERROR') {
      const texto = msg.message || 'No se pudo obtener la calificación del IESS.';
      const nivel = msg.code === 'VENTANA_CERRADA' || msg.code === 'FORMULARIO_VACIO'
        ? 'warning'
        : 'error';
      actualizarEstadoExtIess(texto, nivel);
      toast(nivel, 'Calificación IESS', texto);
    }
  });

  // Ping inicial por si la extensión cargó antes que este módulo
  window.postMessage(
    { source: 'IESS_CERT_PAGE', type: 'IESS_CERT_PING' },
    window.location.origin
  );
  // Si tras un breve tiempo no respondió, mostramos el estado "Requiere extensión"
  // con la guía de descarga e instalación desplegada.
  setTimeout(() => {
    if (!_extIessDisponible) actualizarIndicadorExtensionIess(false);
  }, 500);
}

export function solicitarCertificadoIessExtension() {
  if (typeof window === 'undefined') return;
  enlazarExtensionIessBridge();

  const inpPaso2 = document.getElementById('drv_iess_cedula');
  const cedulaRaw = String(
    inpPaso2?.value || val('drv_cedula') || document.getElementById('cedula')?.value || ''
  ).trim();
  const contingencia = String(document.getElementById('drv_iess_contingencia')?.value || '14').trim();

  if (inpPaso2 && cedulaRaw && !inpPaso2.value) inpPaso2.value = cedulaRaw;
  if (/^\d{10}$/.test(cedulaRaw)) {
    setVal('drv_cedula', cedulaRaw);
    guardarCamposTexto();
  }

  if (!_extIessDisponible) {
    // Reintento rápido de ping antes de avisar que no está instalada
    window.postMessage(
      { source: 'IESS_CERT_PAGE', type: 'IESS_CERT_PING' },
      window.location.origin
    );
    setTimeout(() => {
      if (_extIessDisponible) {
        actualizarEstadoExtIess('Abriendo portal del IESS...', 'info');
        window.postMessage(
          { source: 'IESS_CERT_PAGE', type: 'IESS_CERT_START', cedula: cedulaRaw, contingencia },
          window.location.origin
        );
      } else {
        const msg = 'Extensión no detectada. Instálala y recarga la página, o usa el botón "Abrir portal IESS" abajo.';
        actualizarEstadoExtIess(msg, 'warning');
        toast('warning', 'Extensión IESS no detectada', 'Usa el botón manual de abajo o verifica chrome://extensions/.');
      }
    }, 200);
    return;
  }

  actualizarEstadoExtIess('Solicitando certificado al portal del IESS...', 'info');
  window.postMessage(
    {
      source: 'IESS_CERT_PAGE',
      type: 'IESS_CERT_START',
      cedula: cedulaRaw,
      contingencia
    },
    window.location.origin
  );
}

export async function abrirPortalIessConCedula() {
  const cedula = val('drv_cedula');
  if (cedula && navigator.clipboard && navigator.clipboard.writeText) {
    try { await navigator.clipboard.writeText(cedula); } catch (_) {}
  }
  window.open(PORTAL_IESS_CALIFICACION_URL, '_blank', 'noopener,noreferrer');
  toast(
    'info',
    cedula ? `Cédula ${cedula} copiada` : 'Portal IESS abierto',
    'Completa el Altcha en el portal. Luego sube el PDF (Ctrl + P) o imagen.'
  );
}

function autocompletarAfiliadoSiMismoPaciente({ forzar = false } = {}) {
  const esDep = Boolean(document.getElementById('drv_es_dependiente')?.checked);
  const cedPx = val('drv_cedula').trim();
  const cedAfil = val('drv_afil_cedula').trim();
  const mismoPorCedula = Boolean(cedPx && cedAfil && cedPx === cedAfil);
  if (esDep && !mismoPorCedula) return;

  const setCampo = (id, nuevoVal) => {
    if (!nuevoVal) return;
    if (forzar || !val(id)) setVal(id, nuevoVal);
  };

  setCampo('drv_afil_cedula', cedPx);
  setCampo('drv_afil_nombre', val('drv_nombre_px'));
  setCampo('drv_afil_sexo', normalizarSexoAfiliado(val('drv_sexo')));
  setCampo('drv_afil_edad', formatearEdadTexto(val('drv_edad'), val('drv_cond_edad') || 'A'));
  setCampo('drv_afil_relacion', 'EL O ELLA MISMO');
}

export function procesarTextoCertificadoIess(texto, origen = 'texto', { soloVista = false } = {}) {
  const parsed = parsearTextoCertificadoIess(texto);
  _certIessCache = parsed;

  const chkCamp = document.getElementById('drv_es_campesino');
  const chkDep = document.getElementById('drv_es_dependiente');
  if (chkCamp) chkCamp.checked = Boolean(parsed.esCampesino);
  if (chkDep) chkDep.checked = Boolean(parsed.esDependiente);

  if (parsed.tipoCoberturaCorreo) {
    let cob = parsed.tipoCoberturaCorreo;
    // Ajustar etiqueta "MENOR DE 18 AÑOS" según la edad real del paciente cuando sea dependiente
    if (!parsed.esCampesino && parsed.esDependiente) {
      const edadChk = parseInt(val('drv_edad'), 10);
      const condChk = val('drv_cond_edad') || 'A';
      if (!isNaN(edadChk)) {
        const esMenorChk = condChk !== 'A' || edadChk < 18;
        cob = esMenorChk ? 'DEPENDIENTE MENOR DE 18 AÑOS' : 'DEPENDIENTE';
      }
    }
    setVal('drv_tipo_cobertura', cob);
  }
  if (parsed.fecha && (!soloVista || !val('drv_fecha_actualizacion'))) setVal('drv_fecha_actualizacion', parsed.fecha);
  if (parsed.cedula && !val('drv_cedula')) setVal('drv_cedula', parsed.cedula);
  if (parsed.nombre && !val('drv_nombre_px')) setVal('drv_nombre_px', parsed.nombre);
  if (parsed.afiliadoCedula) setVal('drv_afil_cedula', parsed.afiliadoCedula);
  if (parsed.afiliadoNombre) setVal('drv_afil_nombre', parsed.afiliadoNombre);
  if (!parsed.esDependiente) {
    autocompletarAfiliadoSiMismoPaciente({ forzar: !soloVista });
  }

  const badgeEl = document.getElementById('drvResumenIess');
  if (badgeEl) {
    const cobHtml = parsed.conCobertura === false
      ? '<span class="badge bg-danger rounded-pill">SIN COBERTURA IESS</span>'
      : (parsed.conCobertura === true
        ? '<span class="badge bg-success rounded-pill">CON COBERTURA IESS</span>'
        : '<span class="badge bg-secondary rounded-pill">REVISAR COBERTURA</span>');
    const tipoHtml = parsed.esCampesino
      ? '<span class="badge bg-warning text-dark rounded-pill">SEGURO CAMPESINO (SSC)</span>'
      : '<span class="badge bg-primary rounded-pill">SEGURO GENERAL</span>';
    const depHtml = parsed.esDependiente
      ? '<span class="badge bg-info text-dark rounded-pill">DEPENDIENTE / ACREDITADO</span>'
      : '<span class="badge bg-outline-secondary border rounded-pill">TITULAR</span>';
    badgeEl.innerHTML = `
      <div class="p-2 rounded-3 mt-2" style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border); font-size: 0.82rem;">
        <div class="d-flex flex-wrap gap-1 mb-1">${cobHtml} ${tipoHtml} ${depHtml}</div>
        <div><strong>Asegurado:</strong> ${escapeHtml(parsed.nombre || '—')} (${escapeHtml(parsed.cedula || '—')})</div>
        <div><strong>Afiliación:</strong> ${escapeHtml(parsed.tipoAfiliacion || '—')} · <strong>Obs.:</strong> ${escapeHtml(parsed.observacion || '—')}</div>
        ${parsed.acreditadores.length > 0 ? `<div class="mt-1"><strong>Acreditador(es):</strong> ${parsed.acreditadores.map(a => `${escapeHtml(a.nombre)} (${escapeHtml(a.cedula)}) - ${escapeHtml(a.tipo)}`).join(' | ')}</div>` : ''}
        <div class="text-muted mt-1" style="font-size:0.74rem;">Fuente: ${escapeHtml(origen)}</div>
      </div>
    `;
  }

  const edadNum = parseInt(val('drv_edad'), 10);
  const esMenor = !isNaN(edadNum) && (val('drv_cond_edad') !== 'A' || edadNum < 18);
  const checklist = generarChecklistDocumentos({
    esCampesino: Boolean(parsed.esCampesino),
    esDependiente: Boolean(parsed.esDependiente),
    esMenor
  });
  _filasCedulasCount = checklist.filasCedulasSugeridas;
  actualizarChecklistUI();
  actualizarVistaPreviaCorreo();
  guardarCamposTexto();
}

export async function manejarSubidaCalificacionIess(file) {
  if (!file) return;
  const esPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  mostrarLoader('Procesando Calificación IESS...', esPdf ? 'Leyendo PDF localmente.' : 'Preparando captura.');
  try {
    if (esPdf) {
      const ab = await file.arrayBuffer();
      const bytes = new Uint8Array(ab.slice(0));
      _archivos.calificacionIess = { tipo: 'pdf', bytes, mime: 'application/pdf', name: file.name };
      await persistirArchivos();
      const texto = await extraerTextoPdfOrdenado(ab.slice(0));
      if (texto.trim()) {
        setVal('drv_iess_texto', texto);
        procesarTextoCertificadoIess(texto, `PDF: ${file.name}`);
      } else {
        toast('info', 'PDF guardado', 'Parece ser un PDF imagen; confirma manualmente Seguro General / SSC y Titular / Dependiente.');
      }
    } else {
      const canvas = await cargarImagenSegura(file, 1800);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      _archivos.calificacionIess = { tipo: 'img', dataUrl, mime: 'image/jpeg', name: file.name };
      await persistirArchivos();
      toast('success', 'Captura IESS adjuntada', 'Confirma abajo si es Seguro General o Campesino y si es Titular o Dependiente.');
    }
    renderizarPreviewCalificacionIess();
    renderizarResumenAdjuntosPaso4();
  } catch (err) {
    console.error(err);
    toast('error', 'Error procesando Calificación IESS');
  } finally {
    ocultarLoader();
  }
}

export function actualizarChecklistUI() {
  const esCamp = Boolean(document.getElementById('drv_es_campesino')?.checked);
  const esDep = Boolean(document.getElementById('drv_es_dependiente')?.checked);
  const edadNum = parseInt(val('drv_edad'), 10);
  const condEdad = val('drv_cond_edad') || 'A';
  const esMenor = !isNaN(edadNum) && (condEdad !== 'A' || edadNum < 18);
  const chk = generarChecklistDocumentos({ esCampesino: esCamp, esDependiente: esDep, esMenor });

  const box = document.getElementById('drvChecklistBox');
  if (box) {
    box.innerHTML = `
      <div class="fw-bold mb-2" style="font-size: 0.9rem;">Qué necesitas subir en el Paso 3:</div>
      <ul class="mb-0 ps-3" style="font-size: 0.86rem;">
        ${chk.items.map(it => `<li class="mb-1"><strong>${it.titulo}</strong></li>`).join('')}
      </ul>
      ${esCamp ? '<div class="mt-2 badge bg-warning text-dark">Seguro Campesino: se habilitará la Hoja A4 SSC</div>' : ''}
    `;
  }

  const cardSsc = document.getElementById('drvCardSsc');
  const tituloP3 = document.getElementById('drvPaso3Titulo');
  if (tituloP3) {
    tituloP3.textContent = esCamp ? 'Paso 3 · Fotos de Cédulas y Carnet SSC' : 'Paso 3 · Fotos de Cédulas';
  }
  if (cardSsc) {
    cardSsc.style.display = esCamp ? 'block' : 'none';
    cardSsc.style.borderColor = esCamp ? '#f59e0b' : 'var(--apple-border)';
    const badgeSsc = document.getElementById('drvBadgeSsc');
    if (badgeSsc) {
      badgeSsc.textContent = esCamp ? 'Requerido (SSC)' : 'Solo si es Seguro Campesino';
      badgeSsc.className = esCamp ? 'badge bg-warning text-dark rounded-pill' : 'badge bg-secondary rounded-pill';
    }
  }

  // Actualiza indicador y modo de cédulas según si es titular (1) o dependiente/menor (2–3)
  const cfgCed = obtenerConfigCedulasPaso3();
  const swGrupal = document.getElementById('drvCedModoSwitch');
  if (swGrupal) swGrupal.style.display = cfgCed.requiereMultiples ? 'inline-flex' : 'none';
  if (!cfgCed.requiereMultiples && _modoSubidaCedulas === 'grupal') {
    _modoSubidaCedulas = 'individual';
  }
  renderizarSlotsPaso3();
}

function obtenerConfigCedulasPaso3() {
  const esDep = Boolean(document.getElementById('drv_es_dependiente')?.checked);
  const edadNum = parseInt(val('drv_edad'), 10);
  const condEdad = val('drv_cond_edad') || 'A';
  const esMenor = !isNaN(edadNum) && (condEdad !== 'A' || edadNum < 18);
  const requiereMultiples = esDep || esMenor || _filasCedulasCount > 1;
  const esperadas = esMenor && esDep ? 3 : (esDep || esMenor ? 2 : Math.max(1, _filasCedulasCount));
  const etiqueta = esperadas === 1
    ? '1 cédula (Paciente titular)'
    : (esperadas === 2 ? '2 cédulas (Paciente + Afiliado)' : '3 cédulas (Paciente + Padres)');
  return { esDep, esMenor, requiereMultiples, esperadas, etiqueta };
}

// =====================================================================
// PASO 3: FOTOS DE CÉDULAS (1x1 O GRUPAL) + HOJA SSC + EDITOR CANVAS
// =====================================================================
export function cambiarModoSubidaCedulas(modo) {
  const cfgCed = obtenerConfigCedulasPaso3();
  _modoSubidaCedulas = modo === 'grupal' ? 'grupal' : 'individual';
  if (!cfgCed.requiereMultiples) {
    _modoSubidaCedulas = 'individual';
  }

  renderizarSlotsPaso3();
  guardarCamposTexto();
}

export function setFilasCedulasCount(n) {
  _filasCedulasCount = Math.min(3, Math.max(1, Number(n) || 1));
  [1, 2, 3].forEach(k => {
    document.getElementById(`btnDrvFilas${k}`)?.classList.toggle('active', _filasCedulasCount === k);
  });
  renderizarSlotsPaso3();
  guardarCamposTexto();
}

const ETIQUETAS_FILAS = ['Paciente', 'Afiliado / Padre', 'Madre / 3ra Cédula'];

export function renderizarSlotsPaso3() {
  const cfgCed = obtenerConfigCedulasPaso3();
  const swGrupal = document.getElementById('drvCedModoSwitch');
  if (swGrupal) swGrupal.style.display = cfgCed.requiereMultiples ? 'inline-flex' : 'none';
  if (!cfgCed.requiereMultiples && _modoSubidaCedulas === 'grupal') {
    _modoSubidaCedulas = 'individual';
  }

  const badgeEsp = document.getElementById('drvCedEsperadasBadge');
  if (badgeEsp) {
    badgeEsp.textContent = cfgCed.etiqueta;
    if (cfgCed.requiereMultiples) {
      badgeEsp.style.background = 'rgba(245, 158, 11, 0.14)';
      badgeEsp.style.color = '#b45309';
    } else {
      badgeEsp.style.background = 'rgba(22, 163, 74, 0.12)';
      badgeEsp.style.color = '#15803d';
    }
  }

  const anvTitle = document.getElementById('drvCedAnvTitle');
  const revTitle = document.getElementById('drvCedRevTitle');
  const anvSub = document.getElementById('drvCedAnvSub');
  const revSub = document.getElementById('drvCedRevSub');
  if (!cfgCed.requiereMultiples) {
    if (anvTitle) anvTitle.textContent = '1. Subir ANVERSO';
    if (revTitle) revTitle.textContent = '2. Subir REVERSO';
    if (anvSub) anvSub.textContent = '1 cédula — recorte automático con IA';
    if (revSub) revSub.textContent = '1 cédula — recorte automático con IA';
  } else if (_modoSubidaCedulas === 'grupal') {
    if (anvTitle) anvTitle.textContent = '1. Subir ANVERSOS (juntos)';
    if (revTitle) revTitle.textContent = '2. Subir REVERSOS (juntos)';
    if (anvSub) anvSub.textContent = `Foto con las ${cfgCed.esperadas} cédulas juntas`;
    if (revSub) revSub.textContent = `Foto con los ${cfgCed.esperadas} reversos juntos`;
  } else {
    if (anvTitle) anvTitle.textContent = '1. Agregar ANVERSO (1 por foto)';
    if (revTitle) revTitle.textContent = '2. Agregar REVERSO (1 por foto)';
    if (anvSub) anvSub.textContent = `Se agregarán una por una (hasta ${cfgCed.esperadas})`;
    if (revSub) revSub.textContent = `Se agregarán una por una (hasta ${cfgCed.esperadas})`;
  }

  document.getElementById('btnDrvModoIndiv')?.classList.toggle('active', _modoSubidaCedulas === 'individual');
  document.getElementById('btnDrvModoGrupal')?.classList.toggle('active', _modoSubidaCedulas === 'grupal');
  const pInd = document.getElementById('drvPanelCedulasIndiv');
  const pGrp = document.getElementById('drvPanelCedulasGrupal');
  if (pInd) pInd.style.display = _modoSubidaCedulas === 'individual' ? 'block' : 'none';
  if (pGrp) pGrp.style.display = _modoSubidaCedulas === 'grupal' ? 'block' : 'none';
  [1, 2, 3].forEach(k => {
    document.getElementById(`btnDrvFilas${k}`)?.classList.toggle('active', _filasCedulasCount === k);
  });

  // 1) Render individual
  const contInd = document.getElementById('drvCedulasIndivGrid');
  if (contInd) {
    contInd.innerHTML = Array.from({ length: _filasCedulasCount }, (_, i) => {
      const f = _archivos.cedulas[i] || {};
      const renderSlot = (lado, lbl) => {
        const img = f[lado];
        return `
          <div class="col-6">
            <div class="drv-photo-slot ${img ? 'has-img' : ''}">
              <div class="drv-photo-slot-label">${lbl}</div>
              ${img ? `<button type="button" class="drv-img-edit-btn" title="Toca para editar el recorte" onclick="window.editarRecorteCedulaIndiv(${i}, '${lado}')"><img src="${img.dataUrl}" alt="${lbl}"><span class="drv-img-edit-hint">Editar recorte</span></button>` : '<div class="text-muted small py-3">Sin foto</div>'}
              <div class="d-flex gap-1 mt-2 justify-content-center flex-wrap">
                <label class="drv-btn-subtle py-0 px-2 mb-0" style="font-size:0.74rem; cursor:pointer;">
                  ${img ? 'Cambiar' : 'Subir'}
                  <input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.seleccionarFotoCedulaIndiv(${i}, '${lado}', this.files?.[0]); this.value='';">
                </label>
                ${img ? `<button type="button" class="drv-btn-danger-ghost py-0 px-2" style="font-size:0.74rem;" onclick="window.quitarFotoCedulaIndiv(${i}, '${lado}')">Quitar</button>` : ''}
              </div>
            </div>
          </div>
        `;
      };
      return `
        <div class="p-3 rounded-3 mb-2" style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border);">
          <div class="fw-bold mb-2" style="font-size: 0.85rem;">Fila ${i + 1}: ${ETIQUETAS_FILAS[i]}</div>
          <div class="row g-2">
            ${renderSlot('anverso', 'Anverso')}
            ${renderSlot('reverso', 'Reverso')}
          </div>
        </div>
      `;
    }).join('');
  }

  // 2) Render unificado automático (emparejamiento Anverso i <-> Reverso i + agregar foto extra + quitar)
  const contGrp = document.getElementById('drvCedulasGrupalPreview');
  if (contGrp) {
    // Migrar visualmente cédulas legadas (si existieran en IndexedDB/nube y aún no están en grupal)
    if (_archivos.grupal.anversos.length === 0 && _archivos.grupal.reversos.length === 0) {
      const legacy = _archivos.cedulas.filter(f => f?.anverso || f?.reverso);
      if (legacy.length > 0) {
        _archivos.grupal.anversos = legacy.map(f => f.anverso || null);
        _archivos.grupal.reversos = legacy.map(f => f.reverso || null);
        _modoSubidaCedulas = 'grupal';
      }
    }
    const anvs = _archivos.grupal.anversos;
    const revs = _archivos.grupal.reversos;
    const total = Math.max(anvs.filter(Boolean).length, revs.filter(Boolean).length, anvs.length, revs.length);
    const tb = document.getElementById('drvCedGrupalToolbar');
    if (tb) tb.style.display = total >= 2 ? 'flex' : 'none';

    if (total === 0) {
      const hint = !cfgCed.requiereMultiples
        ? 'Sube el anverso y el reverso de la cédula del paciente.'
        : (_modoSubidaCedulas === 'grupal'
          ? `Sube una foto con las ${cfgCed.esperadas} cédulas juntas (anversos y reversos).`
          : `Sube las ${cfgCed.esperadas} cédulas una por una (anverso y reverso).`);
      contGrp.innerHTML = `<div class="text-muted small text-center py-2">${hint}</div>`;
    } else {
      const rowsHtml = Array.from({ length: total }, (_, i) => {
        const a = anvs[i];
        const r = revs[i];
        const etq = ETIQUETAS_FILAS[i] || `Persona ${i + 1}`;
        return `
          <div class="p-2 p-md-3 mb-2 rounded-3" style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border);">
            <div class="small fw-bold mb-2 text-muted">Cédula ${i + 1} · ${etq}</div>
            <div class="row g-2 align-items-center">
              <div class="col-5 text-center">
                <div class="small fw-semibold mb-1">Anverso</div>
                ${a
                  ? `<button type="button" class="drv-img-edit-btn" title="Toca para editar el recorte" onclick="window.editarRecorteCedulaGrupal('anversos', ${i})"><img src="${a.dataUrl}" class="drv-thumb-sm" alt="Anverso ${i + 1}"><span class="drv-img-edit-hint">Editar</span></button>
                     <div class="mt-1"><button type="button" class="drv-btn-danger-ghost py-0 px-2" style="font-size:0.72rem;" onclick="window.quitarTarjetaCedulaAuto('derivacion', 'anversos', ${i})">Quitar</button></div>`
                  : '<span class="text-muted small d-block py-3">Sin foto</span>'}
              </div>
              <div class="col-2 text-center d-flex flex-column gap-1 align-items-center">
                ${total >= 2 ? `
                  <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" ${i === 0 ? 'disabled' : ''} onclick="window.moverGrupalReverso(${i}, -1)" title="Subir reverso">↑</button>
                  <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" ${i >= total - 1 ? 'disabled' : ''} onclick="window.moverGrupalReverso(${i}, 1)" title="Bajar reverso">↓</button>
                ` : '<span class="text-muted small">↔</span>'}
              </div>
              <div class="col-5 text-center">
                <div class="small fw-semibold mb-1">Reverso</div>
                ${r
                  ? `<button type="button" class="drv-img-edit-btn" title="Toca para editar el recorte" onclick="window.editarRecorteCedulaGrupal('reversos', ${i})"><img src="${r.dataUrl}" class="drv-thumb-sm" alt="Reverso ${i + 1}"><span class="drv-img-edit-hint">Editar</span></button>
                     <div class="mt-1"><button type="button" class="drv-btn-danger-ghost py-0 px-2" style="font-size:0.72rem;" onclick="window.quitarTarjetaCedulaAuto('derivacion', 'reversos', ${i})">Quitar</button></div>`
                  : '<span class="text-muted small d-block py-3">Sin foto</span>'}
              </div>
            </div>
          </div>
        `;
      }).join('');

      const maxPermitidas = cfgCed.requiereMultiples ? 3 : 1;
      const canAddAnv = anvs.filter(Boolean).length < maxPermitidas;
      const canAddRev = revs.filter(Boolean).length < maxPermitidas;
      const addBtns = (cfgCed.requiereMultiples && (canAddAnv || canAddRev))
        ? `<div class="d-flex flex-wrap justify-content-center gap-2 mt-2">
            ${canAddAnv ? `<label class="drv-btn-subtle py-1 px-3 mb-0" style="font-size:0.78rem; cursor:pointer;">+ Agregar otro anverso<input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.seleccionarFotoCedulaGrupal('anversos', this.files?.[0], true); this.value='';"></label>` : ''}
            ${canAddRev ? `<label class="drv-btn-subtle py-1 px-3 mb-0" style="font-size:0.78rem; cursor:pointer;">+ Agregar otro reverso<input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.seleccionarFotoCedulaGrupal('reversos', this.files?.[0], true); this.value='';"></label>` : ''}
          </div>`
        : '';
      contGrp.innerHTML = rowsHtml + addBtns;
    }
  }

  // 3) Render slots SSC
  const renderSsc = (slot, lbl, imgId) => {
    const el = document.getElementById(imgId);
    if (!el) return;
    const item = _archivos.ssc[slot];
    el.innerHTML = `
      <div class="drv-photo-slot-label">${lbl}</div>
      ${item ? `<button type="button" class="drv-img-edit-btn" title="Toca para editar el recorte" onclick="window.editarRecorteSsc('${slot}')"><img src="${item.dataUrl}" alt="${lbl}"><span class="drv-img-edit-hint">Editar recorte</span></button>` : '<div class="text-muted small py-3">Sin foto</div>'}
      <div class="d-flex gap-1 mt-2 justify-content-center flex-wrap">
        <label class="drv-btn-subtle py-0 px-2 mb-0" style="font-size:0.74rem; cursor:pointer;">
          ${item ? 'Cambiar' : 'Subir'}
          <input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.seleccionarFotoSsc('${slot}', this.files?.[0]); this.value='';">
        </label>
        ${item ? `<button type="button" class="drv-btn-danger-ghost py-0 px-2" style="font-size:0.74rem;" onclick="window.quitarFotoSsc('${slot}')">Quitar</button>` : ''}
      </div>
    `;
  };
  renderSsc('carnetAnverso', 'Carnet SSC Anverso', 'drvSlotSscAnv');
  renderSsc('carnetReverso', 'Carnet SSC Reverso', 'drvSlotSscRev');
  renderSsc('comprobantePago', 'Comprobante Último Pago SSC', 'drvSlotSscComp');
}

export async function seleccionarFotoCedulaIndiv(fila, lado, file) {
  if (!file) return;
  mostrarLoader('Preparando foto...', 'Detectando bordes de la cédula.');
  try {
    const canvas = await cargarImagenSegura(file, 1800);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'individual', maxTarjetas: 1 });
    abrirEditorRecorte({
      destino: { tipo: 'cedula', fila, lado },
      canvas,
      tarjetas,
      titulo: `Ajustar Cédula — ${ETIQUETAS_FILAS[fila]} (${lado.toUpperCase()})`
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo cargar la foto');
  } finally {
    ocultarLoader();
  }
}

export async function seleccionarFotoCedulaGrupal(lado, file, append = false) {
  if (!file) return;
  const cfgCed = obtenerConfigCedulasPaso3();
  const existentes = (_archivos.grupal[lado] || []).filter(Boolean).length;
  const usarIndividual = Boolean(append) || !cfgCed.requiereMultiples || _modoSubidaCedulas === 'individual';
  const modoDeteccion = usarIndividual ? 'individual' : 'grupal';
  const maxTarjetas = usarIndividual ? 1 : 3;
  // Si es dependiente y sube "Una por una", agregamos la siguiente cédula sin borrar la anterior
  const appendEff = Boolean(append) || (usarIndividual && cfgCed.requiereMultiples && existentes > 0 && existentes < 3);

  mostrarLoader(
    usarIndividual ? 'Detectando cédula...' : 'Detectando cédulas juntas...',
    usarIndividual ? 'Usando recorte individual de alta precisión.' : 'Separando y recortando bordes automáticamente.'
  );
  try {
    const canvas = await cargarImagenSegura(file, 1800);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: modoDeteccion, maxTarjetas });
    abrirEditorRecorte({
      destino: { tipo: 'grupal', lado, append: appendEff, modoDeteccion, maxTarjetas },
      canvas,
      tarjetas,
      titulo: usarIndividual
        ? `Recortar ${lado === 'anversos' ? 'ANVERSO' : 'REVERSO'} (1 cédula)`
        : `Recortar ${lado === 'anversos' ? 'ANVERSO(S)' : 'REVERSO(S)'} (${tarjetas.length} detectada${tarjetas.length === 1 ? '' : 's'})`
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo cargar la foto');
  } finally {
    ocultarLoader();
  }
}

export async function quitarTarjetaCedulaAuto(scope, lado, idx) {
  const grp = scope === 'sppat' ? _sppatCedulas.grupal : _archivos.grupal;
  if (Array.isArray(grp[lado])) {
    grp[lado].splice(idx, 1);
  }
  if (scope === 'sppat') {
    await persistirCedulasSppat();
    renderizarSlotsCedulasSppat();
  } else {
    await persistirArchivos();
    renderizarSlotsPaso3();
    renderizarResumenAdjuntosPaso4();
  }
}

export async function seleccionarFotoSsc(slot, file) {
  if (!file) return;
  mostrarLoader('Preparando documento SSC...', 'Detectando bordes.');
  try {
    const canvas = await cargarImagenSegura(file, 1800);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'individual', maxTarjetas: 1 });
    const nom = slot === 'comprobantePago' ? 'Comprobante de Pago SSC' : (slot === 'carnetAnverso' ? 'Carnet SSC Anverso' : 'Carnet SSC Reverso');
    abrirEditorRecorte({
      destino: { tipo: 'ssc', slot },
      canvas,
      tarjetas,
      titulo: `Ajustar ${nom}`
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo cargar la imagen SSC');
  } finally {
    ocultarLoader();
  }
}

export async function quitarFotoCedulaIndiv(fila, lado) {
  if (_archivos.cedulas[fila]) _archivos.cedulas[fila][lado] = null;
  await persistirArchivos();
  renderizarSlotsPaso3();
}

export async function quitarFotoSsc(slot) {
  _archivos.ssc[slot] = null;
  await persistirArchivos();
  renderizarSlotsPaso3();
}

export async function moverGrupalReverso(idx, dir) {
  const arr = _archivos.grupal.reversos;
  const target = idx + dir;
  if (idx < 0 || target < 0 || idx >= arr.length && target >= arr.length) return;
  const tmp = arr[idx] || null;
  arr[idx] = arr[target] || null;
  arr[target] = tmp;
  await persistirArchivos();
  renderizarSlotsPaso3();
}

export async function invertirOrdenReversosGrupales() {
  _archivos.grupal.reversos.reverse();
  await persistirArchivos();
  renderizarSlotsPaso3();
  toast('info', 'Orden de reversos invertido');
}

async function dataUrlToCanvas(dataUrl, maxDim = 1800) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * ratio));
      canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * ratio));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error('No se pudo cargar la imagen para editar.'));
    img.src = dataUrl;
  });
}

export async function editarRecorteCedulaIndiv(fila, lado) {
  const item = _archivos.cedulas[fila]?.[lado];
  if (!item?.dataUrl) return;
  mostrarLoader('Abriendo editor...', 'Cargando foto para ajustar bordes.');
  try {
    const src = item.srcDataUrl || item.dataUrl;
    const canvas = await dataUrlToCanvas(src, 1800);
    const tarjetas = (item.srcDataUrl && Array.isArray(item.corners) && item.corners.length === 4)
      ? [item.corners.map(p => ({ x: p.x, y: p.y }))]
      : [esquinasPorDefecto(canvas.width, canvas.height)];
    abrirEditorRecorte({
      destino: { tipo: 'cedula', fila, lado },
      canvas,
      tarjetas,
      titulo: `Editar Cédula — ${ETIQUETAS_FILAS[fila]} (${lado.toUpperCase()})`,
      filtroInicial: item.filtro || 'color'
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo abrir el editor');
  } finally {
    ocultarLoader();
  }
}

export async function editarRecorteCedulaGrupal(lado, idx = 0) {
  const lista = _archivos.grupal[lado] || [];
  const item = lista[idx];
  if (!item?.dataUrl) return;
  const esAnv = lado === 'anversos';
  const srcGrp = esAnv ? _archivos.grupal.srcAnversos : _archivos.grupal.srcReversos;
  const tarjetasGrp = esAnv ? _archivos.grupal.tarjetasAnversos : _archivos.grupal.tarjetasReversos;
  const filtroGrp = esAnv ? _archivos.grupal.filtroAnversos : _archivos.grupal.filtroReversos;

  mostrarLoader('Abriendo editor...', 'Cargando foto grupal para ajustar bordes.');
  try {
    if (srcGrp && Array.isArray(tarjetasGrp) && tarjetasGrp.length > 0) {
      const canvas = await dataUrlToCanvas(srcGrp, 1800);
      const tarjetas = tarjetasGrp.map(pts => pts.map(p => ({ x: p.x, y: p.y })));
      const origIdx = (typeof item.origIdx === 'number' && item.origIdx < tarjetas.length)
        ? item.origIdx
        : Math.min(idx, tarjetas.length - 1);
      abrirEditorRecorte({
        destino: { tipo: 'grupal', lado },
        canvas,
        tarjetas,
        titulo: `Editar ${esAnv ? 'ANVERSOS' : 'REVERSOS'} grupales (Cédula ${origIdx + 1})`,
        indiceInicial: origIdx,
        filtroInicial: filtroGrp || 'color'
      });
    } else {
      // Fallback para cédulas subidas antes de guardar la foto grupal original
      const canvas = await dataUrlToCanvas(item.dataUrl, 1800);
      abrirEditorRecorte({
        destino: { tipo: 'grupalSingle', lado, idx },
        canvas,
        tarjetas: [esquinasPorDefecto(canvas.width, canvas.height)],
        titulo: `Editar ${esAnv ? 'Anverso' : 'Reverso'} ${idx + 1}`,
        filtroInicial: item.filtro || 'color'
      });
    }
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo abrir el editor');
  } finally {
    ocultarLoader();
  }
}

export async function editarRecorteSsc(slot) {
  const item = _archivos.ssc[slot];
  if (!item?.dataUrl) return;
  mostrarLoader('Abriendo editor...', 'Cargando documento SSC.');
  try {
    const src = item.srcDataUrl || item.dataUrl;
    const canvas = await dataUrlToCanvas(src, 1800);
    const tarjetas = (item.srcDataUrl && Array.isArray(item.corners) && item.corners.length === 4)
      ? [item.corners.map(p => ({ x: p.x, y: p.y }))]
      : [esquinasPorDefecto(canvas.width, canvas.height)];
    const nom = slot === 'comprobantePago' ? 'Comprobante de Pago SSC' : (slot === 'carnetAnverso' ? 'Carnet SSC Anverso' : 'Carnet SSC Reverso');
    abrirEditorRecorte({
      destino: { tipo: 'ssc', slot },
      canvas,
      tarjetas,
      titulo: `Editar ${nom}`,
      filtroInicial: item.filtro || 'color'
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo abrir el editor');
  } finally {
    ocultarLoader();
  }
}

// ---------- Editor Modal Canvas (4 esquinas arrastrables + multi-recorte + filtros) ----------
export function abrirEditorRecorte({ destino, canvas, tarjetas, titulo, indiceInicial = 0, filtroInicial = null }) {
  _editor.destino = destino;
  _editor.canvas = canvas;
  _editor.tarjetas = (Array.isArray(tarjetas) && tarjetas.length > 0 ? tarjetas : [esquinasPorDefecto(canvas.width, canvas.height)]).map(ordenarEsquinas);
  _editor.indiceActivo = Math.max(0, Math.min(_editor.tarjetas.length - 1, indiceInicial || 0));
  _editor.dragCorner = -1;
  if (filtroInicial === 'color' || filtroInicial === 'bn' || filtroInicial === 'original') {
    setFiltroEditor(filtroInicial);
  }

  const tituloEl = document.getElementById('drvEditorTitulo');
  if (tituloEl) tituloEl.textContent = titulo || 'Ajustar Recorte';
  const motorBadge = document.getElementById('drvEditorMotorBadge');
  if (motorBadge) motorBadge.textContent = etiquetaMotorDeteccion(obtenerUltimoMotorDeteccion());
  const esMulti = destino.modoDeteccion
    ? destino.modoDeteccion === 'grupal'
    : (destino.tipo === 'grupal' || destino.tipo === 'auto_cedula');
  const btnIA = document.getElementById('btnDrvRedetectarIA');
  if (btnIA) btnIA.style.display = esMulti ? 'none' : 'inline-block';
  const grpControls = document.getElementById('drvEditorGrupalControls');
  if (grpControls) grpControls.style.display = esMulti ? 'flex' : 'none';
  renderizarChipsTarjetasEditor();

  const modalEl = document.getElementById('modalEditorCedula');
  if (modalEl && typeof bootstrap !== 'undefined') {
    if (modalEl.parentElement !== document.body) {
      document.body.appendChild(modalEl);
    }
    if (modalEl.dataset.shownBound !== '1') {
      modalEl.dataset.shownBound = '1';
      modalEl.addEventListener('shown.bs.modal', () => dibujarEditorCanvas());
    }
    _editor.modalInst = bootstrap.Modal.getOrCreateInstance(modalEl);
    _editor.modalInst.show();
    setTimeout(dibujarEditorCanvas, 80);
  }
}

const COLORES_TARJETA = [
  { stroke: '#0ea5e9', fill: 'rgba(14, 165, 233, 0.16)', pill: '#0284c7', cls: 'drv-chip-1' },
  { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.16)', pill: '#059669', cls: 'drv-chip-2' },
  { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.18)', pill: '#d97706', cls: 'drv-chip-3' }
];

function actualizarBotonAplicarEditor() {
  const btn = document.getElementById('btnDrvAplicarRecorte');
  if (!btn) return;
  const n = _editor.tarjetas.length;
  btn.textContent = _editor.destino?.tipo === 'grupal'
    ? `Aplicar recorte (${n} ${n === 1 ? 'cédula' : 'cédulas'})`
    : 'Aplicar recorte';
  const btnAdd = document.getElementById('btnDrvAgregarCedula');
  if (btnAdd) {
    btnAdd.style.display = n < 3 ? 'inline-block' : 'none';
    btnAdd.textContent = `+ Agregar Cédula ${n + 1}`;
  }
}

function renderizarChipsTarjetasEditor() {
  const cont = document.getElementById('drvEditorListaTarjetas');
  if (!cont) return;
  cont.innerHTML = _editor.tarjetas.map((_, i) => {
    const col = COLORES_TARJETA[i % COLORES_TARJETA.length];
    const activo = _editor.indiceActivo === i;
    return `<button type="button" class="btn btn-sm rounded-pill px-3 fw-bold ${activo ? 'text-white' : ''}" style="${activo ? `background:${col.pill};border-color:${col.pill};box-shadow:0 0 0 3px ${col.fill};` : `color:${col.pill};border-color:${col.stroke};background:var(--apple-card);`}" onclick="window.seleccionarTarjetaEditor(${i})">Cédula ${i + 1}</button>`;
  }).join('');
  actualizarBotonAplicarEditor();
}

export async function redetectarConMotorEditor(motor = 'opencv') {
  if (!_editor.canvas || !_editor.destino) return;
  const esGrupal = _editor.destino.modoDeteccion
    ? _editor.destino.modoDeteccion === 'grupal'
    : (_editor.destino.tipo === 'grupal' || _editor.destino.tipo === 'auto_cedula');
  const tipo = _editor.destino.tipo === 'ssc' ? 'carnet' : (_editor.destino.tipo === 'adjunto' ? 'libre' : 'cedula');
  mostrarLoader(motor === 'ia' ? 'Detectando con IA...' : 'Detectando con OpenCV...', 'Analizando bordes en tu navegador.');
  try {
    const nuevas = await detectarTarjetasEnCanvas(_editor.canvas, {
      modo: esGrupal ? 'grupal' : 'individual',
      maxTarjetas: esGrupal ? 3 : 1,
      tipo,
      motorForzado: motor,
      onStatus: (msg) => {
        const sub = document.querySelector('#loader .loader-subtext, #loadingOverlay small');
        if (sub) sub.textContent = msg;
      }
    });
    if (Array.isArray(nuevas) && nuevas.length > 0) {
      _editor.tarjetas = nuevas.map(ordenarEsquinas);
      _editor.indiceActivo = 0;
      const motorBadge = document.getElementById('drvEditorMotorBadge');
      if (motorBadge) motorBadge.textContent = etiquetaMotorDeteccion(obtenerUltimoMotorDeteccion());
      renderizarChipsTarjetasEditor();
      dibujarEditorCanvas();
      toast('success', `Detectado con ${etiquetaMotorDeteccion(obtenerUltimoMotorDeteccion())}`, `${nuevas.length} recuadro(s)`);
    }
  } catch (err) {
    console.error('[redetectar]', err);
    toast('error', 'No se pudo redetectar', err?.message || '');
  } finally {
    ocultarLoader();
  }
}

export function seleccionarTarjetaEditor(idx) {
  if (idx >= 0 && idx < _editor.tarjetas.length) {
    _editor.indiceActivo = idx;
    renderizarChipsTarjetasEditor();
    dibujarEditorCanvas();
  }
}

export function agregarTarjetaEditor() {
  if (!_editor.canvas || _editor.tarjetas.length >= 3) {
    toast('info', 'Máximo 3 tarjetas por foto');
    return;
  }
  const offset = _editor.tarjetas.length * 0.08;
  const w = _editor.canvas.width;
  const h = _editor.canvas.height;
  _editor.tarjetas.push([
    { x: w * (0.1 + offset), y: h * (0.1 + offset) },
    { x: w * (0.85 - offset * 0.2), y: h * (0.1 + offset) },
    { x: w * (0.85 - offset * 0.2), y: h * (0.45 + offset * 0.4) },
    { x: w * (0.1 + offset), y: h * (0.45 + offset * 0.4) }
  ]);
  _editor.indiceActivo = _editor.tarjetas.length - 1;
  renderizarChipsTarjetasEditor();
  dibujarEditorCanvas();
}

export function eliminarTarjetaActivaEditor() {
  if (_editor.tarjetas.length <= 1) {
    toast('info', 'Debe quedar al menos 1 recorte');
    return;
  }
  _editor.tarjetas.splice(_editor.indiceActivo, 1);
  _editor.indiceActivo = Math.max(0, _editor.indiceActivo - 1);
  renderizarChipsTarjetasEditor();
  dibujarEditorCanvas();
}

export function rotarEditorCanvas(dir) {
  if (!_editor.canvas) return;
  const wOld = _editor.canvas.width;
  const hOld = _editor.canvas.height;
  _editor.canvas = rotarCanvas90(_editor.canvas, dir);
  _editor.tarjetas = _editor.tarjetas.map(pts => ordenarEsquinas(
    pts.map(p => (dir >= 0 ? { x: hOld - p.y, y: p.x } : { x: p.y, y: wOld - p.x }))
  ));
  dibujarEditorCanvas();
}

export function setFiltroEditor(filtro) {
  _editor.filtro = filtro;
  ['color', 'bn', 'original'].forEach(f => {
    document.getElementById(`btnDrvFiltro_${f}`)?.classList.toggle('active', f === filtro);
  });
}

function dibujarEditorCanvas() {
  const view = document.getElementById('drvEditorCanvas');
  if (!view || !_editor.canvas) return;
  const rect = view.parentElement.getBoundingClientRect();
  const maxW = Math.max(280, rect.width - 12);
  const maxH = Math.min(560, Math.max(320, window.innerHeight * 0.58));
  const scale = Math.min(maxW / _editor.canvas.width, maxH / _editor.canvas.height);
  view.width = Math.round(_editor.canvas.width * scale);
  view.height = Math.round(_editor.canvas.height * scale);
  _editor.viewScale = scale;

  const ctx = view.getContext('2d');
  ctx.clearRect(0, 0, view.width, view.height);
  ctx.drawImage(_editor.canvas, 0, 0, view.width, view.height);

  _editor.tarjetas.forEach((pts, idx) => {
    const activo = idx === _editor.indiceActivo;
    const col = COLORES_TARJETA[idx % COLORES_TARJETA.length];
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, k) => {
      const px = p.x * scale;
      const py = p.y * scale;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = activo ? col.fill : 'rgba(15, 23, 42, 0.18)';
    ctx.fill();
    ctx.lineWidth = activo ? 3 : 2;
    ctx.strokeStyle = col.stroke;
    ctx.stroke();

    // Pastilla legible "Cédula N" en el centro de cada recuadro
    const cx = pts.reduce((a, p) => a + p.x, 0) / 4 * scale;
    const cy = pts.reduce((a, p) => a + p.y, 0) / 4 * scale;
    const etiqueta = _editor.destino?.tipo === 'grupal' ? `Cédula ${idx + 1}` : 'Documento';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
    const pillW = ctx.measureText(etiqueta).width + 18;
    const pillH = 24;
    ctx.fillStyle = activo ? col.pill : 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(cx - pillW / 2, cy - pillH / 2, pillW, pillH, 12);
    } else {
      ctx.rect(cx - pillW / 2, cy - pillH / 2, pillW, pillH);
    }
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(etiqueta, cx, cy);

    if (activo) {
      pts.forEach((p, cIdx) => {
        const px = p.x * scale;
        const py = p.y * scale;
        const esDrag = _editor.dragCorner === cIdx;
        ctx.beginPath();
        ctx.arc(px, py, esDrag ? 13 : 11, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = col.stroke;
        ctx.stroke();
      });
    }
    ctx.restore();
  });

  // Lupa con zoom 2.5x en tiempo real al arrastrar cualquiera de las 4 esquinas
  if (_editor.dragCorner >= 0 && _editor.tarjetas[_editor.indiceActivo]) {
    const pt = _editor.tarjetas[_editor.indiceActivo][_editor.dragCorner];
    const col = COLORES_TARJETA[_editor.indiceActivo % COLORES_TARJETA.length];
    const radius = Math.min(72, Math.max(52, Math.round(Math.min(view.width, view.height) * 0.16)));
    const zoom = 2.6;
    const srcR = radius / (scale * zoom);

    // Colocar la lupa en la esquina opuesta al punto arrastrado para no tapar el dedo/cursor
    const pViewX = pt.x * scale;
    const pViewY = pt.y * scale;
    const lx = pViewX < view.width / 2 ? view.width - radius - 14 : radius + 14;
    const ly = pViewY < view.height / 2 ? radius + 14 : radius + 14;

    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, radius, 0, Math.PI * 2);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.clip();

    ctx.drawImage(
      _editor.canvas,
      pt.x - srcR,
      pt.y - srcR,
      srcR * 2,
      srcR * 2,
      lx - radius,
      ly - radius,
      radius * 2,
      radius * 2
    );

    // Mira de precisión en el centro de la lupa
    ctx.shadowBlur = 0;
    ctx.strokeStyle = col.stroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx - 14, ly); ctx.lineTo(lx + 14, ly);
    ctx.moveTo(lx, ly - 14); ctx.lineTo(lx, ly + 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = col.stroke;
    ctx.stroke();
    ctx.restore();
  }
}

function enlazarEventosCanvasEditor() {
  const view = document.getElementById('drvEditorCanvas');
  if (!view || view.dataset.bound === '1') return;
  view.dataset.bound = '1';

  const getPos = (ev) => {
    const r = view.getBoundingClientRect();
    const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
    const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
    return {
      x: (clientX - r.left) / _editor.viewScale,
      y: (clientY - r.top) / _editor.viewScale
    };
  };

  const onDown = (ev) => {
    if (!_editor.canvas || !_editor.tarjetas.length) return;
    const p = getPos(ev);
    const hitR = 26 / _editor.viewScale;
    // Primero revisar esquinas de la tarjeta activa
    const activas = _editor.tarjetas[_editor.indiceActivo];
    let best = -1;
    let bestDist = hitR;
    activas.forEach((c, i) => {
      const dist = Math.hypot(c.x - p.x, c.y - p.y);
      if (dist < bestDist) { bestDist = dist; best = i; }
    });
    if (best >= 0) {
      _editor.dragCorner = best;
      dibujarEditorCanvas();
      ev.preventDefault();
      return;
    }
    // Si tocó cerca de otra tarjeta, activarla
    for (let t = 0; t < _editor.tarjetas.length; t++) {
      if (t === _editor.indiceActivo) continue;
      const pts = _editor.tarjetas[t];
      const cx = pts.reduce((a, q) => a + q.x, 0) / 4;
      const cy = pts.reduce((a, q) => a + q.y, 0) / 4;
      if (Math.hypot(cx - p.x, cy - p.y) < 55 / _editor.viewScale) {
        seleccionarTarjetaEditor(t);
        ev.preventDefault();
        return;
      }
    }
  };

  const onMove = (ev) => {
    if (_editor.dragCorner < 0 || !_editor.canvas) return;
    ev.preventDefault();
    const p = getPos(ev);
    const x = Math.max(0, Math.min(_editor.canvas.width, p.x));
    const y = Math.max(0, Math.min(_editor.canvas.height, p.y));
    _editor.tarjetas[_editor.indiceActivo][_editor.dragCorner] = { x, y };
    dibujarEditorCanvas();
  };

  const onUp = () => {
    if (_editor.dragCorner >= 0) {
      const idx = _editor.dragCorner;
      const useIman = document.getElementById('drvEditorIman')?.checked !== false;
      if (useIman && _editor.canvas && _editor.tarjetas[_editor.indiceActivo]?.[idx]) {
        const snapped = ajustarEsquinaABorde(_editor.canvas, _editor.tarjetas[_editor.indiceActivo][idx], 18);
        _editor.tarjetas[_editor.indiceActivo][idx] = {
          x: Math.max(0, Math.min(_editor.canvas.width, snapped.x)),
          y: Math.max(0, Math.min(_editor.canvas.height, snapped.y))
        };
      }
      _editor.dragCorner = -1;
      dibujarEditorCanvas();
    }
  };

  view.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  view.addEventListener('touchstart', onDown, { passive: false });
  view.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend', onUp);
}

export function enlazarEventosCanvasEditorPublic() {
  enlazarEventosCanvasEditor();
}

export async function aplicarRecorteEditor() {
  if (!_editor.canvas || !_editor.destino) return;
  mostrarLoader('Aplicando recorte y filtro...', 'Procesando imagen real en el navegador.');
  try {
    const dest = _editor.destino;
    if (dest.scope === 'qr' && typeof dest.onApply === 'function') {
      if (dest.tipo === 'auto_cedula') {
        const procs = [];
        for (let i = 0; i < Math.min(3, _editor.tarjetas.length); i++) {
          const cornersQr = _editor.tarjetas[i].map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }));
          const p = await recortarYProcesarTarjeta(_editor.canvas, cornersQr, { tipo: 'cedula', filtro: _editor.filtro });
          procs.push(p);
        }
        await dest.onApply(procs, _editor.filtro);
        if (_editor.modalInst) _editor.modalInst.hide();
        return;
      }
      const tipoQr = dest.tipo === 'carnet' ? 'carnet' : (dest.tipo === 'libre' ? 'libre' : 'cedula');
      const cornersQr = _editor.tarjetas[0].map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }));
      const procQr = await recortarYProcesarTarjeta(_editor.canvas, cornersQr, { tipo: tipoQr, filtro: _editor.filtro });
      await dest.onApply(procQr, _editor.filtro);
      if (_editor.modalInst) _editor.modalInst.hide();
      return;
    }
    const isSppatScope = dest.scope === 'sppat';
    const targetCedulas = isSppatScope ? _sppatCedulas.cedulas : _archivos.cedulas;
    const targetGrupal = isSppatScope ? _sppatCedulas.grupal : _archivos.grupal;
    const tipo = dest.tipo === 'ssc' ? 'carnet' : (dest.tipo === 'adjunto' ? 'libre' : 'cedula');
    const guardarSrc = dest.tipo === 'cedula' || dest.tipo === 'ssc' || dest.tipo === 'grupal' || dest.tipo === 'grupalSingle';
    const srcDataUrl = guardarSrc ? _editor.canvas.toDataURL('image/jpeg', 0.85) : null;
    if (dest.tipo === 'cedula') {
      const corners = _editor.tarjetas[0].map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }));
      const proc = await recortarYProcesarTarjeta(_editor.canvas, corners, { tipo, filtro: _editor.filtro });
      targetCedulas[dest.fila][dest.lado] = { ...proc, srcDataUrl, corners, filtro: _editor.filtro };
    } else if (dest.tipo === 'ssc') {
      const corners = _editor.tarjetas[0].map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }));
      const proc = await recortarYProcesarTarjeta(_editor.canvas, corners, { tipo, filtro: _editor.filtro });
      _archivos.ssc[dest.slot] = { ...proc, srcDataUrl, corners, filtro: _editor.filtro };
    } else if (dest.tipo === 'adjunto') {
      const proc = await recortarYProcesarTarjeta(_editor.canvas, _editor.tarjetas[0], { tipo: 'libre', filtro: _editor.filtro });
      _archivos[dest.slot] = { tipo: 'img', dataUrl: proc.dataUrl, mime: 'image/jpeg', name: dest.name || `${dest.slot}.jpg` };
      if (_thumbCache[dest.slot]) _thumbCache[dest.slot] = { sig: '', thumbs: [] };
    } else if (dest.tipo === 'epicrisisPag') {
      const proc = await recortarYProcesarTarjeta(_editor.canvas, _editor.tarjetas[0], { tipo: 'libre', filtro: _editor.filtro });
      const prevPages = (_archivos.epicrisis && _archivos.epicrisis.tipo === 'imgs' && Array.isArray(_archivos.epicrisis.pages))
        ? [..._archivos.epicrisis.pages]
        : [null, null];
      prevPages[dest.pageIdx] = { dataUrl: proc.dataUrl, mime: 'image/jpeg', width: proc.width, height: proc.height, name: dest.name || `epicrisis_p${dest.pageIdx + 1}.jpg` };
      const count = prevPages.filter(Boolean).length;
      _archivos.epicrisis = { tipo: 'imgs', pages: prevPages, name: `Epicrisis (${count} foto${count === 1 ? '' : 's'})` };
      _thumbCache.epicrisis = { sig: '', thumbs: [] };
    } else if (dest.tipo === 'grupal') {
      const res = [];
      const tarjetasSaved = _editor.tarjetas.map(pts => pts.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })));
      for (let i = 0; i < tarjetasSaved.length; i++) {
        const proc = await recortarYProcesarTarjeta(_editor.canvas, tarjetasSaved[i], { tipo: 'cedula', filtro: _editor.filtro });
        res.push({ ...proc, origIdx: i });
      }
      if (dest.append && Array.isArray(targetGrupal[dest.lado]) && targetGrupal[dest.lado].length > 0) {
        const existentes = targetGrupal[dest.lado].filter(Boolean);
        targetGrupal[dest.lado] = existentes.concat(res).slice(0, 3);
      } else {
        targetGrupal[dest.lado] = res.slice(0, 3);
        if (dest.lado === 'anversos') {
          targetGrupal.srcAnversos = srcDataUrl;
          targetGrupal.tarjetasAnversos = tarjetasSaved;
          targetGrupal.filtroAnversos = _editor.filtro;
        } else {
          targetGrupal.srcReversos = srcDataUrl;
          targetGrupal.tarjetasReversos = tarjetasSaved;
          targetGrupal.filtroReversos = _editor.filtro;
        }
      }
    } else if (dest.tipo === 'grupalSingle') {
      const corners = _editor.tarjetas[0].map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }));
      const proc = await recortarYProcesarTarjeta(_editor.canvas, corners, { tipo: 'cedula', filtro: _editor.filtro });
      if (Array.isArray(targetGrupal[dest.lado]) && targetGrupal[dest.lado][dest.idx]) {
        targetGrupal[dest.lado][dest.idx] = { ...proc, origIdx: targetGrupal[dest.lado][dest.idx].origIdx };
      }
    }
    if (isSppatScope) {
      await persistirCedulasSppat();
      if (_editor.modalInst) _editor.modalInst.hide();
      renderizarSlotsCedulasSppat();
    } else {
      await persistirArchivos();
      if (_editor.modalInst) _editor.modalInst.hide();
      renderizarSlotsPaso3();
      renderizarResumenAdjuntosPaso4();
    }
    toast('success', 'Recorte aplicado');
  } catch (err) {
    console.error(err);
    toast('error', 'Error procesando recorte');
  } finally {
    ocultarLoader();
  }
}

// =====================================================================
// PASO 4: ADJUNTOS FIRMADOS, MEMBRETE, PDF ÚNICO Y CORREO
// =====================================================================
async function dividirPdfFirmadoUnicoSegunOrden(bytes, name) {
  const { PDFDocument } = await asegurarPdfLib();
  const srcDoc = await PDFDocument.load(bytes.slice(0), { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  if (total === 0) throw new Error('El PDF no tiene páginas.');

  let epiIdxs = [];
  let refIdxs = [];
  if (total === 1) {
    refIdxs = [0];
  } else if (total === 2) {
    epiIdxs = [0, 1];
  } else if (_ordenPdfFirmado === '053-epi') {
    refIdxs = [0];
    epiIdxs = Array.from({ length: total - 1 }, (_, i) => i + 1);
  } else {
    epiIdxs = Array.from({ length: total - 1 }, (_, i) => i);
    refIdxs = [total - 1];
  }

  const extraerSubPdf = async (indices) => {
    if (!indices.length) return null;
    const out = await PDFDocument.create();
    const copied = await out.copyPages(srcDoc, indices);
    copied.forEach(p => out.addPage(p));
    return new Uint8Array(await out.save());
  };

  if (epiIdxs.length) {
    const bEpi = await extraerSubPdf(epiIdxs);
    _archivos.epicrisis = { tipo: 'pdf', bytes: bEpi, mime: 'application/pdf', name: `${epiIdxs.length} pág. (PDF)`, pageCount: epiIdxs.length };
    _thumbCache.epicrisis = { sig: '', thumbs: [] };
    if (!val('drv_fecha_membrete_epicrisis')) {
      const fDetEpi = await detectarFechaDesdePdfBytes(bEpi);
      if (fDetEpi) setVal('drv_fecha_membrete_epicrisis', fDetEpi);
    }
  } else {
    _archivos.epicrisis = null;
    _thumbCache.epicrisis = { sig: '', thumbs: [] };
  }
  if (refIdxs.length) {
    const bRef = await extraerSubPdf(refIdxs);
    _archivos.referencia053 = { tipo: 'pdf', bytes: bRef, mime: 'application/pdf', name: `${refIdxs.length} pág. (PDF)`, pageCount: refIdxs.length };
    _thumbCache.referencia053 = { sig: '', thumbs: [] };
    if (!val('drv_fecha_membrete_053')) {
      const fDet053 = await detectarFechaDesdePdfBytes(bRef);
      if (fDet053) setVal('drv_fecha_membrete_053', fDet053);
    }
  } else {
    _archivos.referencia053 = null;
    _thumbCache.referencia053 = { sig: '', thumbs: [] };
  }
  guardarCamposTexto();

  const estEl = document.getElementById('drvEstadoPdfUnico');
  if (estEl) {
    estEl.textContent = total > 3
      ? `Aviso (${total} págs): ${refIdxs.length} pág 053 · ${epiIdxs.length} pág Epicrisis`
      : `Listo: ${refIdxs.length} pág 053 · ${epiIdxs.length} pág Epicrisis`;
    estEl.classList.add('is-ok');
  }
  if (total === 1) {
    toast('warning', 'PDF de 1 sola página', 'Se asignó únicamente a 053 firmada. Falta la Epicrisis.');
  } else if (total === 2) {
    toast('warning', 'PDF de 2 páginas', 'Se asignó únicamente a Epicrisis firmada. Falta la 053.');
  } else if (total > 3) {
    toast('warning', `PDF de ${total} páginas`, `Se asignó 1 pág a 053 y ${epiIdxs.length} págs a Epicrisis. Verifica el resultado.`);
  }
  await persistirArchivos();
  renderizarResumenAdjuntosPaso4();
}

export function actualizarEtiquetaBotonPdfDerivacion() {
  const esImprimir = _modoSubidaFirmados === 'imprimir';
  const texto = esImprimir ? 'Generar PDF para imprimir' : 'Generar PDF firmado';
  const iconSvg = esImprimir
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>`;

  const btnBottom = document.getElementById('btnDrvExportarPdf');
  if (btnBottom) {
    btnBottom.innerHTML = `${iconSvg} ${texto}`;
    btnBottom.classList.toggle('btn-drv-imprimir', esImprimir);
    btnBottom.classList.toggle('btn-apple', !esImprimir);
  }
  if (typeof window !== 'undefined' && window.modoAppActual === 'derivacion') {
    const btnHdr = document.getElementById('btnExportarHeader');
    if (btnHdr) {
      const hdrTxt = esImprimir ? 'PDF para imprimir' : 'PDF firmado';
      btnHdr.innerHTML = `${iconSvg} ${hdrTxt}`;
      btnHdr.setAttribute('title', texto);
      btnHdr.classList.toggle('btn-drv-imprimir', esImprimir);
      btnHdr.classList.toggle('btn-apple', !esImprimir);
    }
  }
}

export function seleccionarModoFirmadosTarjeta() {
  setModoSubidaFirmados(_ultimoSubModoFirmado === 'separado' ? 'separado' : 'pdf_unico');
}

export function setModoSubidaFirmados(modo) {
  _modoSubidaFirmados = (modo === 'separado' || modo === 'imprimir') ? modo : 'pdf_unico';
  if (_modoSubidaFirmados === 'pdf_unico' || _modoSubidaFirmados === 'separado') {
    _ultimoSubModoFirmado = _modoSubidaFirmados;
  }
  const esImprimir = _modoSubidaFirmados === 'imprimir';
  const esUnico = _modoSubidaFirmados === 'pdf_unico';
  const esSep = _modoSubidaFirmados === 'separado';
  const cardImp = document.getElementById('drvModeCardImprimir');
  const cardFir = document.getElementById('drvModeCardFirmados');
  if (cardImp) {
    cardImp.classList.toggle('active', esImprimir);
    cardImp.setAttribute('aria-selected', esImprimir ? 'true' : 'false');
  }
  if (cardFir) {
    cardFir.classList.toggle('active', !esImprimir);
    cardFir.setAttribute('aria-selected', !esImprimir ? 'true' : 'false');
  }
  document.getElementById('btnDrvFirmadoPdfUnico')?.classList.toggle('active', esUnico);
  document.getElementById('btnDrvFirmadoFotos')?.classList.toggle('active', esSep);
  const pImp = document.getElementById('drvFirmadoPanelImprimir');
  const pCont = document.getElementById('drvFirmadoPanelContainer');
  const pUnico = document.getElementById('drvFirmadoPanelPdfUnico');
  const pFotos = document.getElementById('drvFirmadoPanelFotos');
  if (pImp) pImp.style.display = esImprimir ? 'block' : 'none';
  if (pCont) pCont.style.display = esImprimir ? 'none' : 'block';
  if (pUnico) pUnico.style.display = esUnico ? 'block' : 'none';
  if (pFotos) pFotos.style.display = esSep ? 'block' : 'none';
  actualizarEtiquetaBotonPdfDerivacion();
  guardarCamposTexto();
  renderizarResumenAdjuntosPaso4();
}

export async function manejarSubidaFotoEpicrisis(pageIdx, file) {
  if (!file) return;
  const idx = pageIdx === 1 ? 1 : 0;
  mostrarLoader('Preparando foto...', `Epicrisis página ${idx + 1}`);
  try {
    const canvas = await cargarImagenSegura(file, 1800);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'individual', maxTarjetas: 1 });
    abrirEditorRecorte({
      destino: { tipo: 'epicrisisPag', pageIdx: idx, name: file.name },
      canvas,
      tarjetas,
      titulo: `Recortar Epicrisis — Página ${idx + 1}`
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo cargar la foto');
  } finally {
    ocultarLoader();
  }
}

export async function manejarSubidaPdfFirmadoUnico(file) {
  if (!file) return;
  mostrarLoader('Separando PDF escaneado...', 'Dividiendo 053 y Epicrisis.');
  try {
    const ab = await file.arrayBuffer();
    const bytes = new Uint8Array(ab.slice(0));
    _pdfUnicoFirmado = { bytes, name: file.name };
    await dividirPdfFirmadoUnicoSegunOrden(bytes, file.name);
    toast('success', 'PDF separado y listo', 'Se dividió en 053 y Epicrisis firmadas.');
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo separar el PDF', err.message || 'Verifica que el archivo no esté corrupto.');
  } finally {
    ocultarLoader();
  }
}

export async function setOrdenPdfFirmado(orden) {
  _ordenPdfFirmado = orden === 'epi-053' ? 'epi-053' : '053-epi';
  document.getElementById('btnDrvOrdenEpi053')?.classList.toggle('active', _ordenPdfFirmado === 'epi-053');
  document.getElementById('btnDrvOrden053Epi')?.classList.toggle('active', _ordenPdfFirmado === '053-epi');
  guardarCamposTexto();
  if (_pdfUnicoFirmado?.bytes) {
    mostrarLoader('Reordenando páginas...', 'Aplicando nuevo orden 053 / Epicrisis.');
    try {
      await dividirPdfFirmadoUnicoSegunOrden(_pdfUnicoFirmado.bytes, _pdfUnicoFirmado.name);
      toast('info', 'Orden actualizado');
    } catch (_) {}
    finally { ocultarLoader(); }
  }
}

export async function manejarSubidaAdjuntoFirmado(slot, file) {
  if (!file) return;
  const esPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (esPdf) {
    mostrarLoader('Cargando PDF...', file.name);
    try {
      const ab = await file.arrayBuffer();
      const bytesPdf = new Uint8Array(ab.slice(0));
      _archivos[slot] = { tipo: 'pdf', bytes: bytesPdf, mime: 'application/pdf', name: file.name };
      if (_thumbCache[slot]) _thumbCache[slot] = { sig: '', thumbs: [] };
      if (slot === 'referencia053' && !val('drv_fecha_membrete_053')) {
        const fDet = await detectarFechaDesdePdfBytes(bytesPdf);
        if (fDet) setVal('drv_fecha_membrete_053', fDet);
      } else if (slot === 'epicrisis' && !val('drv_fecha_membrete_epicrisis')) {
        const fDet = await detectarFechaDesdePdfBytes(bytesPdf);
        if (fDet) setVal('drv_fecha_membrete_epicrisis', fDet);
      }
      guardarCamposTexto();
      await persistirArchivos();
      renderizarResumenAdjuntosPaso4();
      toast('success', 'PDF cargado', file.name);
    } catch (err) {
      console.error(err);
      toast('error', 'No se pudo cargar el PDF');
    } finally {
      ocultarLoader();
    }
  } else {
    // Foto (PNG/JPG/etc.): abrir el mismo editor de recorte con lupa y filtros
    mostrarLoader('Preparando foto...', file.name);
    try {
      const canvas = await cargarImagenSegura(file, 1800);
      const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'individual', maxTarjetas: 1 });
      const labels = { referencia053: '053 firmada', epicrisis: 'Epicrisis firmada' };
      abrirEditorRecorte({
        destino: { tipo: 'adjunto', slot, name: file.name },
        canvas,
        tarjetas,
        titulo: `Recortar ${labels[slot] || slot}`
      });
    } catch (err) {
      console.error(err);
      toast('error', 'No se pudo cargar la foto');
    } finally {
      ocultarLoader();
    }
  }
}

export async function quitarAdjuntoFirmado(slot) {
  _archivos[slot] = null;
  if (_thumbCache[slot]) _thumbCache[slot] = { sig: '', thumbs: [] };
  if (slot === 'referencia053' || slot === 'epicrisis') {
    const estUnico = document.getElementById('drvEstadoPdfUnico');
    if (estUnico && !_archivos.referencia053 && !_archivos.epicrisis) {
      estUnico.textContent = '';
      estUnico.classList.remove('is-ok');
    }
  }
  await persistirArchivos();
  renderizarResumenAdjuntosPaso4();
}

export function obtenerFilasCedulasParaPdf() {
  const anvs = _archivos.grupal.anversos || [];
  const revs = _archivos.grupal.reversos || [];
  if (anvs.some(Boolean) || revs.some(Boolean)) {
    const total = Math.min(3, Math.max(anvs.length, revs.length));
    return Array.from({ length: total }, (_, i) => ({
      etiqueta: ETIQUETAS_FILAS[i] || `Persona ${i + 1}`,
      anverso: anvs[i] || null,
      reverso: revs[i] || null
    })).filter(f => f.anverso || f.reverso);
  }
  return _archivos.cedulas.slice(0, _filasCedulasCount).map((f, i) => ({
    etiqueta: ETIQUETAS_FILAS[i],
    anverso: f?.anverso || null,
    reverso: f?.reverso || null
  })).filter(f => f.anverso || f.reverso);
}

function firmaAdjunto(adj) {
  if (!adj) return '';
  if (adj.tipo === 'pdf' && adj.bytes) return `pdf:${adj.bytes.length}:${adj.name || ''}`;
  if (adj.tipo === 'imgs' && Array.isArray(adj.pages)) {
    return `imgs:${adj.pages.map(p => (p?.dataUrl?.length || 0)).join(',')}`;
  }
  if (adj.dataUrl) return `img:${adj.dataUrl.length}:${adj.name || ''}`;
  return adj.name || '';
}

async function obtenerMiniaturasAdjunto(slotKey, maxPages = 2) {
  const adj = _archivos[slotKey];
  if (!adj) return [];
  if (adj.tipo === 'imgs' && Array.isArray(adj.pages)) {
    return adj.pages.map((p, i) => (p?.dataUrl ? { url: p.dataUrl, cap: `Pág ${i + 1}` } : null)).filter(Boolean);
  }
  if (adj.tipo !== 'pdf' && adj.dataUrl) {
    return [{ url: adj.dataUrl, cap: 'Foto' }];
  }
  if ((adj.tipo === 'pdf' || String(adj.mime || '').includes('pdf')) && adj.bytes) {
    const sig = firmaAdjunto(adj);
    const cached = _thumbCache[slotKey];
    if (cached && cached.sig === sig && cached.thumbs.length) return cached.thumbs;
    try {
      const urls = await renderizarMiniaturasPdf(adj.bytes, { maxPages, maxWidth: 360 });
      const thumbs = urls.map((url, i) => ({ url, cap: urls.length > 1 ? `Pág ${i + 1}` : 'Pág 1' }));
      _thumbCache[slotKey] = { sig, thumbs };
      return thumbs;
    } catch (_) {
      return [];
    }
  }
  return [];
}

function renderizarCajaMiniaturas(el, thumbs, tituloLightbox, textoFallback = '') {
  if (!el) return;
  if (!thumbs || !thumbs.length) {
    if (textoFallback) {
      el.innerHTML = `<div class="drv-doc-text-mini" title="Toca para ampliar" onclick="window.verTextoDocDerivacion('${tituloLightbox.replace(/'/g, "\\'")}')">${textoFallback.slice(0, 240).replace(/</g, '&lt;')}</div>`;
    } else {
      el.innerHTML = `<div class="drv-doc-empty">Sin documento</div>`;
    }
    return;
  }
  const safeTitle = tituloLightbox.replace(/'/g, "\\'");
  if (thumbs.length === 1) {
    el.innerHTML = `<button type="button" class="drv-doc-thumb-btn" onclick="window.verImagenDocDerivacion('${safeTitle}', this.querySelector('img').src)"><img src="${thumbs[0].url}" alt="${tituloLightbox}"><span class="drv-doc-thumb-cap">${thumbs[0].cap}</span></button>`;
  } else {
    el.innerHTML = `<div class="drv-doc-thumb-grid">${thumbs.map(t => `<button type="button" class="drv-doc-thumb-btn" onclick="window.verImagenDocDerivacion('${safeTitle} · ${t.cap}', this.querySelector('img').src)"><img src="${t.url}" alt="${t.cap}"><span class="drv-doc-thumb-cap">${t.cap}</span></button>`).join('')}</div>`;
  }
}

export function verImagenDocDerivacion(titulo, src) {
  if (typeof Swal === 'undefined' || !src) return;
  Swal.fire({
    title: titulo,
    imageUrl: src,
    imageAlt: titulo,
    width: 'min(92vw, 760px)',
    showConfirmButton: false,
    showCloseButton: true,
    background: 'var(--apple-card)',
    color: 'var(--apple-text)'
  });
}

export function verTextoDocDerivacion(titulo) {
  if (typeof Swal === 'undefined') return;
  const txt = val('drv_iess_texto') || '';
  Swal.fire({
    title: titulo,
    html: `<pre style="text-align:left;white-space:pre-wrap;font-size:0.8rem;max-height:60vh;overflow:auto;background:var(--apple-subcard-bg);padding:12px;border-radius:10px;border:1px solid var(--apple-border);">${txt.replace(/</g, '&lt;')}</pre>`,
    width: 'min(92vw, 680px)',
    showConfirmButton: false,
    showCloseButton: true,
    background: 'var(--apple-card)',
    color: 'var(--apple-text)'
  });
}

let _renderPrevToken = 0;
export function renderizarResumenAdjuntosPaso4() {
  const token = ++_renderPrevToken;
  const nombrePx = val('drv_nombre_px') || 'PACIENTE';
  const fechasPorTipo = obtenerFechasPorTipoDerivacion();

  const setPill = (id, txt, ok) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = txt;
    el.classList.toggle('is-ok', Boolean(ok));
  };
  const setCardReady = (id, ok) => {
    document.getElementById(id)?.classList.toggle('is-ready', Boolean(ok));
  };

  // Sincronizar visuales de las 2 tarjetas principales, sub-switch y botón PDF
  const esImprimir = _modoSubidaFirmados === 'imprimir';
  const esUnico = _modoSubidaFirmados === 'pdf_unico';
  const esSep = _modoSubidaFirmados === 'separado';
  const cardImp = document.getElementById('drvModeCardImprimir');
  const cardFir = document.getElementById('drvModeCardFirmados');
  if (cardImp) {
    cardImp.classList.toggle('active', esImprimir);
    cardImp.setAttribute('aria-selected', esImprimir ? 'true' : 'false');
  }
  if (cardFir) {
    cardFir.classList.toggle('active', !esImprimir);
    cardFir.setAttribute('aria-selected', !esImprimir ? 'true' : 'false');
  }
  document.getElementById('btnDrvFirmadoPdfUnico')?.classList.toggle('active', esUnico);
  document.getElementById('btnDrvFirmadoFotos')?.classList.toggle('active', esSep);
  const pImp = document.getElementById('drvFirmadoPanelImprimir');
  const pCont = document.getElementById('drvFirmadoPanelContainer');
  const pUnico = document.getElementById('drvFirmadoPanelPdfUnico');
  const pFotos = document.getElementById('drvFirmadoPanelFotos');
  if (pImp) pImp.style.display = esImprimir ? 'block' : 'none';
  if (pCont) pCont.style.display = esImprimir ? 'none' : 'block';
  if (pUnico) pUnico.style.display = esUnico ? 'block' : 'none';
  if (pFotos) pFotos.style.display = esSep ? 'block' : 'none';
  actualizarEtiquetaBotonPdfDerivacion();
  document.getElementById('btnDrvOrdenEpi053')?.classList.toggle('active', _ordenPdfFirmado === 'epi-053');
  document.getElementById('btnDrvOrden053Epi')?.classList.toggle('active', _ordenPdfFirmado === '053-epi');

  // 1. 053
  const srcKey053 = esImprimir ? 'form053Digital' : 'referencia053';
  const doc053Actual = esImprimir ? _archivos.form053Digital : _archivos.referencia053;
  const ok053 = Boolean(doc053Actual);
  const lbl053 = ok053
    ? (esImprimir ? '053 digital lista' : (doc053Actual.tipo === 'pdf' ? 'PDF listo' : 'Foto lista'))
    : (esImprimir ? 'Falta en Paso 2' : 'Vacío');
  setPill('drvEst_referencia053', _archivos.referencia053 ? (_archivos.referencia053.tipo === 'pdf' ? 'PDF listo' : 'Foto lista') : 'Sin cargar', Boolean(_archivos.referencia053));
  setPill('drvPrevEst_053', lbl053, ok053);
  setCardReady('drvCardPrev_053', ok053);

  // 2. Epicrisis
  const epiDatos = esImprimir ? recopilarDatosEpicrisis() : null;
  const okEpiAuto = Boolean(esImprimir && (epiDatos?.paciente_nombre_completo || epiDatos?.primer_apellido || val('drv_nombre_px')));
  const okEpi = esImprimir ? okEpiAuto : Boolean(_archivos.epicrisis);
  const epiCount = _archivos.epicrisis?.tipo === 'imgs' ? (_archivos.epicrisis.pages?.filter(Boolean).length || 0) : (_archivos.epicrisis?.pageCount || 1);
  const lblEpi = esImprimir
    ? (okEpiAuto ? 'Auto (2 págs)' : 'Llenar Paso 1')
    : (Boolean(_archivos.epicrisis) ? (_archivos.epicrisis.tipo === 'pdf' ? `${epiCount} pág PDF` : `${epiCount} foto${epiCount === 1 ? '' : 's'}`) : 'Vacío');
  setPill('drvEst_epicrisis', _archivos.epicrisis ? (_archivos.epicrisis.tipo === 'pdf' ? `${epiCount} pág PDF` : `${epiCount} foto${epiCount === 1 ? '' : 's'}`) : 'Sin cargar', Boolean(_archivos.epicrisis));
  setPill('drvPrevEst_epicrisis', lblEpi, okEpi);
  setCardReady('drvCardPrev_epicrisis', okEpi);

  const estImp = document.getElementById('drvEstadoModoImprimir');
  if (estImp && esImprimir) {
    estImp.textContent = (ok053 && okEpiAuto) ? 'Listo para imprimir' : (!ok053 ? 'Sube 053 digital en Paso 2' : 'Completa Paso 1');
    estImp.classList.toggle('is-ok', Boolean(ok053 && okEpiAuto));
  }

  // 3. Cédulas
  const filasCed = obtenerFilasCedulasParaPdf();
  const cedThumbs = [];
  filasCed.forEach((f, idx) => {
    const tag = f.etiqueta || `P${idx + 1}`;
    if (f.anverso?.dataUrl) cedThumbs.push({ url: f.anverso.dataUrl, cap: `${tag} Anv` });
    if (f.reverso?.dataUrl) cedThumbs.push({ url: f.reverso.dataUrl, cap: `${tag} Rev` });
  });
  setPill('drvEstCedulas', filasCed.length ? `${filasCed.length} fila${filasCed.length === 1 ? '' : 's'}` : 'Vacío', filasCed.length > 0);
  setCardReady('drvCardPrev_cedulas', filasCed.length > 0);
  renderizarCajaMiniaturas(document.getElementById('drvThumb_cedulas'), cedThumbs.slice(0, 6), 'Cédulas');

  // 4. Carnet / Pago SSC
  const sscThumbs = [];
  if (_archivos.ssc.carnetAnverso?.dataUrl) sscThumbs.push({ url: _archivos.ssc.carnetAnverso.dataUrl, cap: 'Carnet Anv' });
  if (_archivos.ssc.carnetReverso?.dataUrl) sscThumbs.push({ url: _archivos.ssc.carnetReverso.dataUrl, cap: 'Carnet Rev' });
  if (_archivos.ssc.comprobantePago?.dataUrl) sscThumbs.push({ url: _archivos.ssc.comprobantePago.dataUrl, cap: 'Pago' });
  const hasSsc = sscThumbs.length > 0;
  const esCampPaso4 = Boolean(document.getElementById('drv_es_campesino')?.checked);
  const cardPrevSsc = document.getElementById('drvCardPrev_ssc');
  if (cardPrevSsc) cardPrevSsc.style.display = (esCampPaso4 || hasSsc) ? '' : 'none';
  setPill('drvEstSsc', hasSsc ? `${sscThumbs.length} img` : 'Opcional', hasSsc);
  setCardReady('drvCardPrev_ssc', hasSsc);
  renderizarCajaMiniaturas(document.getElementById('drvThumb_ssc'), sscThumbs, 'Carnet y Pago SSC');

  // 5. Calificación IESS
  const txtIess = val('drv_iess_texto');
  const okCalif = Boolean(_archivos.calificacionIess || txtIess);
  setPill('drvEstCalif', _archivos.calificacionIess ? 'Cargado' : (txtIess ? 'Texto' : 'Vacío'), okCalif);
  setCardReady('drvCardPrev_calificacion', okCalif);

  // Renderizar miniaturas async de PDFs/imágenes para 053, Epicrisis y Calificación IESS
  (async () => {
    const [t053, tEpi, tCal] = await Promise.all([
      obtenerMiniaturasAdjunto(srcKey053, 1),
      esImprimir ? Promise.resolve([]) : obtenerMiniaturasAdjunto('epicrisis', 2),
      obtenerMiniaturasAdjunto('calificacionIess', 1)
    ]);
    if (token !== _renderPrevToken) return;
    renderizarCajaMiniaturas(document.getElementById('drvThumb_053'), t053, esImprimir ? '053 Digital (Paso 2)' : '053 Firmada');
    if (esImprimir) {
      const boxEpi = document.getElementById('drvThumb_epicrisis');
      if (boxEpi) {
        boxEpi.innerHTML = okEpiAuto
          ? `<div class="drv-doc-empty" style="color: #059669; font-weight: 700;">Generada en vivo<br><span class="text-muted fw-normal">Form. 006 · Paso 1 (2 págs)</span></div>`
          : `<div class="drv-doc-empty">Completa la Epicrisis en Paso 1</div>`;
      }
    } else {
      renderizarCajaMiniaturas(document.getElementById('drvThumb_epicrisis'), tEpi, 'Epicrisis Firmada');
    }
    renderizarCajaMiniaturas(document.getElementById('drvThumb_calificacion'), tCal, 'Calificación IESS', !_archivos.calificacionIess ? txtIess : '');
  })();

  // Lista de nombres oficiales sugeridos (solo para copiar; 1 solo botón para el PDF completo)
  const contNom = document.getElementById('drvNombresOficialesList');
  if (contNom) {
    const tipos = [
      { tipo: 'REFERENCIA', lbl: '1. Form. 053 firmado' },
      { tipo: 'EPICRISIS', lbl: '2. Epicrisis firmada' },
      { tipo: 'DERIVACION', lbl: '3. PDF completo de derivación' }
    ];
    contNom.innerHTML = tipos.map(t => {
      const fn = construirNombreAdjuntoDerivacion(nombrePx, t.tipo, t.tipo === 'DERIVACION' ? fechasPorTipo.PRELACION : fechasPorTipo[t.tipo], 'pdf');
      const fnAttr = escapeHtml(fn.replace(/'/g, "\\'"));
      return `
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 border-bottom" style="border-color: var(--apple-border) !important; font-size: 0.8rem;">
          <div class="text-truncate" style="max-width: 100%;"><span class="text-muted">${escapeHtml(t.lbl)}:</span> <code class="user-select-all">${escapeHtml(fn)}</code></div>
          <button type="button" class="drv-btn-subtle py-1 px-3" style="font-size:0.74rem;" onclick="window.copiarTextoSimpleDerivacion('${fnAttr}', 'Nombre copiado')">Copiar</button>
        </div>
      `;
    }).join('');
  }
}

export async function exportarPdfDerivacion() {
  const nombrePx = val('drv_nombre_px') || 'PACIENTE';
  const fechasPorTipo = obtenerFechasPorTipoDerivacion();
  const fechaIso = fechasPorTipo.PRELACION;
  const membretar = document.getElementById('drv_membretar')?.checked !== false;
  const mostrarEtiquetasCedulas = Boolean(document.getElementById('drv_etiquetas_cedulas')?.checked);

  // Orden oficial exigido: 053, Epicrisis, Cédulas, Carnet y pago (solo si es SSC), Certificado de calificación
  const secciones = [];
  if (document.getElementById('drv_inc_053')?.checked !== false) secciones.push('referencia053');
  if (document.getElementById('drv_inc_epicrisis')?.checked !== false) secciones.push('epicrisis');
  if (document.getElementById('drv_inc_cedulas')?.checked !== false) secciones.push('cedulas');
  const esCampExport = Boolean(document.getElementById('drv_es_campesino')?.checked);
  if (esCampExport && document.getElementById('drv_inc_ssc')?.checked !== false) secciones.push('ssc');
  if (document.getElementById('drv_inc_calificacion')?.checked !== false) secciones.push('calificacion');
  const labelArchivo = 'DERIVACION';

  mostrarLoader(
    _modoSubidaFirmados === 'imprimir' ? 'Generando expediente para imprimir...' : 'Generando PDF...',
    _modoSubidaFirmados === 'imprimir' ? 'Creando Epicrisis 006 y uniendo 053 digital + anexos.' : 'Membretando y uniendo toda la derivación.'
  );
  try {
    let ref053Arg = _archivos.referencia053;
    let epiArg = _archivos.epicrisis;
    if (_modoSubidaFirmados === 'imprimir') {
      ref053Arg = secciones.includes('referencia053') ? _archivos.form053Digital : null;
      if (secciones.includes('referencia053') && !_archivos.form053Digital) {
        ocultarLoader();
        toast('warning', 'Falta 053 digital', 'Sube el PDF digital del Form. 053 en el Paso 2 o desmarca la casilla 053.');
        return;
      }
      if (secciones.includes('epicrisis')) {
        await asegurarPdfLib();
        const datosEpi = recopilarDatosEpicrisis();
        const epiDoc = await generarEpicrisisPdfDoc(datosEpi);
        const epiBytes = await epiDoc.save();
        epiArg = { tipo: 'pdf', bytes: epiBytes, name: 'epicrisis_006_auto.pdf', pageCount: epiDoc.getPageCount() };
      }
    }
    const res = await compilarPdfDerivacion({
      nombrePaciente: nombrePx,
      fechaActualizacion: fechaIso,
      fechasPorTipo,
      membretar,
      tipoSalida: labelArchivo,
      mostrarEtiquetasCedulas,
      secciones,
      filasCedulas: obtenerFilasCedulasParaPdf(),
      calificacionIess: _archivos.calificacionIess,
      calificacionIessTexto: val('drv_iess_texto'),
      ssc: (_archivos.ssc.carnetAnverso || _archivos.ssc.carnetReverso || _archivos.ssc.comprobantePago)
        ? { ..._archivos.ssc }
        : null,
      referencia053: ref053Arg,
      epicrisis: epiArg
    });
    registrarFichaGenerada({
      modo: 'derivacion',
      formato: 'pdf',
      establecimiento: val('drv_unidad_deriva')
    });
    mostrarPdfResultado(res.blob, res.fileName);
    toast('success', 'PDF listo', `${res.pageCount} página(s)`);
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo generar el PDF', err.message || 'Verifica que hayas subido al menos un documento.');
  } finally {
    ocultarLoader();
  }
}

function leerDatosCorreoActual() {
  return {
    areaSolicita: val('drv_area'),
    cedula: val('drv_cedula'),
    nombrePaciente: val('drv_nombre_px'),
    edad: val('drv_edad'),
    condicionEdad: val('drv_cond_edad'),
    sexo: val('drv_sexo'),
    fechaInicio053: val('drv_fecha_053'),
    fechaGestion: val('drv_fecha_gestion'),
    especialidadSolicitada: val('drv_especialidad_sol'),
    codigoProcedimiento: val('drv_codigo_proc'),
    nombreProcedimiento: val('drv_nombre_proc'),
    motivoDerivacion: val('drv_motivo'),
    requerimientoSolicitado: val('drv_requerimiento'),
    tipoRequerimiento: val('drv_tipo_req'),
    diagnosticoPrincipalCie: val('drv_cie_1'),
    diagnosticoPrincipalDesc: val('drv_desc_1'),
    diagnosticoSec1Cie: val('drv_cie_2'),
    diagnosticoSec1Desc: val('drv_desc_2'),
    diagnosticoSec2Cie: val('drv_cie_3'),
    diagnosticoSec2Desc: val('drv_desc_3'),
    especialidadQueSolicita: val('drv_esp_que_solicita'),
    medicoSolicita: val('drv_medico_solicita'),
    medicoEspecialidad: val('drv_medico_esp'),
    profesionalValida: val('drv_prof_valida'),
    tipoCobertura: val('drv_tipo_cobertura'),
    afiliadoCedula: val('drv_afil_cedula'),
    afiliadoNombre: val('drv_afil_nombre'),
    afiliadoSexo: val('drv_afil_sexo'),
    afiliadoEdad: val('drv_afil_edad'),
    afiliadoRelacion: val('drv_afil_relacion'),
    unidadDeriva: val('drv_unidad_deriva'),
    subsistema: val('drv_subsistema'),
    nivelAtencion: val('drv_nivel'),
    jefeServicio: val('drv_jefe_servicio')
  };
}

function aplicarVisibilidadSeccionCorreo(mostrar, animar = false) {
  const wrap = document.getElementById('drvCorreoSectionWrap');
  const chk = document.getElementById('drv_subir_correo');
  if (chk) chk.checked = Boolean(mostrar);
  if (!wrap) return;
  if (mostrar) {
    wrap.style.display = 'block';
    if (animar) {
      wrap.classList.remove('drv-panel-anim');
      void wrap.offsetWidth;
      wrap.classList.add('drv-panel-anim');
    }
    actualizarVistaPreviaCorreo();
  } else {
    wrap.style.display = 'none';
  }
}

export function toggleSeccionCorreoDerivacion(mostrar) {
  aplicarVisibilidadSeccionCorreo(Boolean(mostrar), true);
  guardarCamposTexto();
}

export function actualizarVistaPreviaCorreo() {
  const correo = construirCorreoDerivacion(leerDatosCorreoActual());
  const elAsunto = document.getElementById('drvPreviewAsunto');
  const elTabla = document.getElementById('drvPreviewTabla');
  const elTexto = document.getElementById('drvPreviewCuerpo');
  if (elAsunto) elAsunto.textContent = correo.asunto;
  if (elTabla) elTabla.innerHTML = correo.tablaHtml;
  if (elTexto) elTexto.textContent = correo.cuerpoTexto;
}

// Cadena de respaldo compatible con Gmail / Outlook / Safari / iOS: ClipboardItem (text/html + text/plain) -> copy DOM enriquecido -> writeText
async function copiarRichHtmlConFallback(html, plainText) {
  const fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#ffffff;color:#111827;font-family:Arial,sans-serif;">${html}</body></html>`;

  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard && navigator.clipboard.write) {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([fullHtml], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' })
      });
      await navigator.clipboard.write([item]);
      return true;
    } catch (_) {}
  }

  try {
    const holder = document.createElement('div');
    holder.contentEditable = 'true';
    holder.style.position = 'fixed';
    holder.style.left = '-9999px';
    holder.style.top = '0';
    holder.style.background = '#ffffff';
    holder.style.color = '#111827';
    holder.style.fontFamily = 'Arial, sans-serif';
    holder.innerHTML = html;
    document.body.appendChild(holder);
    const range = document.createRange();
    range.selectNodeContents(holder);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const ok = document.execCommand('copy');
    sel.removeAllRanges();
    document.body.removeChild(holder);
    if (ok) return true;
  } catch (_) {}

  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(plainText);
      return true;
    } catch (_) {}
  }
  return false;
}

export async function copiarTextoSimpleDerivacion(texto, msg = 'Copiado') {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(texto);
    } else {
      const ta = document.createElement('textarea');
      ta.value = texto;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    toast('success', msg);
  } catch (_) {
    toast('error', 'No se pudo copiar');
  }
}

export async function copiarAsuntoDerivacion() {
  const c = construirCorreoDerivacion(leerDatosCorreoActual());
  await copiarTextoSimpleDerivacion(c.asunto, 'Asunto copiado');
}

export async function copiarTablaDerivacionExcel() {
  const c = construirCorreoDerivacion(leerDatosCorreoActual());
  const ok = await copiarRichHtmlConFallback(c.tablaHtml, c.tablaTsv);
  if (ok) toast('success', 'Tabla copiada', 'Pégala directo en Gmail, Outlook o Excel conservando filas y columnas.');
  else toast('error', 'No se pudo copiar la tabla');
}

export async function copiarCorreoCompletoDerivacion() {
  const c = construirCorreoDerivacion(leerDatosCorreoActual());
  const ok = await copiarRichHtmlConFallback(c.cuerpoHtml, `${c.tablaTsv}\n\n${c.cuerpoTexto}`);
  if (ok) toast('success', 'Correo completo copiado', 'Pégalo directo en Gmail / Outlook con tabla formateada.');
  else toast('error', 'No se pudo copiar el correo');
}

export async function limpiarTodoDerivacion() {
  if (typeof Swal !== 'undefined') {
    const r = await Swal.fire({
      icon: 'warning',
      title: '¿Limpiar Derivación actual?',
      text: 'Se borrarán las fotos, PDFs temporales y campos del paciente (se conservarán los datos fijos del servicio).',
      showCancelButton: true,
      confirmButtonText: 'Sí, limpiar',
      cancelButtonText: 'Cancelar'
    });
    if (!r.isConfirmed) return;
  }

  localStorage.removeItem(STORAGE_FORM_KEY);
  localStorage.removeItem('epicrisisFormData');
  try { resetearCamposBaseEnDOM('epicrisis'); } catch (_) {}
  await Promise.all([
    'slot_cedulas', 'slot_grupal', 'slot_ssc', 'slot_calificacionIess', 'slot_form053Digital',
    'slot_referencia053', 'slot_epicrisis', 'slot_rx', 'slot_ekg', 'slot_imagen', 'estado_archivos'
  ].map(k => eliminarArchivoDerivacion(k)));
  _epicrisisCache = {};
  _ultimoPacienteEpiKey = '';
  _ultimaCedulaDerivNubeCheck = '';
  _modoSubidaFirmados = 'pdf_unico';
  _ordenPdfFirmado = '053-epi';
  _form053Cache = {};
  _form053Nombre = '';
  _certIessCache = {};
  _conflictosActivos = [];
  _pdfUnicoFirmado = null;
  _thumbCache = {
    referencia053: { sig: '', thumbs: [] },
    form053Digital: { sig: '', thumbs: [] },
    epicrisis: { sig: '', thumbs: [] },
    calificacionIess: { sig: '', thumbs: [] }
  };
  _archivos.cedulas = [{ anverso: null, reverso: null }, { anverso: null, reverso: null }, { anverso: null, reverso: null }];
  _archivos.grupal = {
    anversos: [],
    reversos: [],
    srcAnversos: null,
    srcReversos: null,
    tarjetasAnversos: null,
    tarjetasReversos: null,
    filtroAnversos: 'color',
    filtroReversos: 'color'
  };
  _archivos.ssc = { carnetAnverso: null, carnetReverso: null, comprobantePago: null };
  ['calificacionIess', 'form053Digital', 'referencia053', 'epicrisis'].forEach(k => { _archivos[k] = null; });

  CAMPOS_TEXTO_DERIV.forEach(id => {
    if (!CAMPOS_FIJOS_SERVICIO.includes(id)) setVal(id, '');
  });
  restaurarCamposTexto();
  const rEpi = document.getElementById('drvResumenEpicrisis');
  if (rEpi) rEpi.innerHTML = '';
  const r053 = document.getElementById('drvResumen053');
  if (r053) r053.innerHTML = '';
  const rIess = document.getElementById('drvResumenIess');
  if (rIess) rIess.innerHTML = '';
  const pIess = document.getElementById('drvPreviewIessBox');
  if (pIess) pIess.innerHTML = '';
  actualizarEstadoExtIess('', 'info');
  const estUnico = document.getElementById('drvEstadoPdfUnico');
  if (estUnico) estUnico.innerHTML = '';
  aplicarVisibilidadSeccionCorreo(false);
  renderizarAlertasConflictos();
  actualizarChecklistUI();
  renderizarSlotsPaso3();
  renderizarResumenAdjuntosPaso4();
  actualizarVistaPreviaCorreo();
  irAPasoDerivacion(1);
  toast('success', 'Derivación limpia');
}

export async function inicializarModuloDerivacion() {
  if (_initPromise) return _initPromise;
  _initPromise = _inicializarModuloDerivacionInterno().finally(() => { _initPromise = null; });
  return _initPromise;
}

async function _inicializarModuloDerivacionInterno() {
  if (!_iniciado) {
    _iniciado = true;
    enlazarEventosCanvasEditor();
    enlazarDropzonesDerivacion();
    enlazarExtensionIessBridge();
    // Auto-guardar cambios de la Epicrisis embebida en Paso 1
    const epiFormEl = document.getElementById('epiForm');
    if (epiFormEl && epiFormEl.dataset.drvEpiBound !== '1') {
      epiFormEl.dataset.drvEpiBound = '1';
      let t = null;
      const syncEpi = () => {
        if (window.modoAppActual !== 'derivacion') return;
        clearTimeout(t);
        t = setTimeout(() => {
          try { saveFormData('epicrisis'); } catch (_) {}
        }, 250);
      };
      epiFormEl.addEventListener('input', syncEpi);
      epiFormEl.addEventListener('change', syncEpi);
    }
    CAMPOS_TEXTO_DERIV.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        if (id === 'drv_fecha_membrete_053' && el.value) {
          setVal('drv_fecha_053', el.value);
        } else if (id === 'drv_fecha_053' && el.value) {
          setVal('drv_fecha_membrete_053', el.value);
        } else if (id === 'drv_area' && el.value) {
          if (!val('drv_tipo_req')) setVal('drv_tipo_req', el.value);
        }
        guardarCamposTexto();
        if (id === 'drv_nombre_px' || id === 'drv_fecha_actualizacion' || id === 'drv_fecha_membrete_053' || id === 'drv_fecha_membrete_epicrisis' || id === 'drv_fecha_053') renderizarResumenAdjuntosPaso4();
        if (id === 'drv_cedula') {
          programarChequeoDerivacionNube(el.value);
          const inpPaso2 = document.getElementById('drv_iess_cedula');
          if (inpPaso2 && inpPaso2.value !== el.value) inpPaso2.value = el.value;
        }
        actualizarVistaPreviaCorreo();
      });
    });
    const cedEpiEl = document.getElementById('cedula');
    if (cedEpiEl && cedEpiEl.dataset.drvNubeBound !== '1') {
      cedEpiEl.dataset.drvNubeBound = '1';
      cedEpiEl.addEventListener('input', () => {
        if (window.modoAppActual === 'derivacion') {
          programarChequeoDerivacionNube(cedEpiEl.value);
        }
      });
    }
    ['drv_es_campesino', 'drv_es_dependiente', 'drv_membretar', 'drv_etiquetas_cedulas',
      'drv_inc_cedulas', 'drv_inc_calificacion', 'drv_inc_ssc', 'drv_inc_053', 'drv_inc_epicrisis'
    ].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        if (id === 'drv_es_dependiente') {
          const esCamp = Boolean(document.getElementById('drv_es_campesino')?.checked);
          const esDep = Boolean(document.getElementById('drv_es_dependiente')?.checked);
          const edadNum = parseInt(val('drv_edad'), 10);
          const esMenor = !isNaN(edadNum) && ((val('drv_cond_edad') || 'A') !== 'A' || edadNum < 18);
          _filasCedulasCount = generarChecklistDocumentos({ esCampesino: esCamp, esDependiente: esDep, esMenor }).filasCedulasSugeridas;
          if (_filasCedulasCount <= 1) _modoSubidaCedulas = 'individual';
          if (!esDep) {
            autocompletarAfiliadoSiMismoPaciente({ forzar: false });
          }
        }
        guardarCamposTexto();
        if (id === 'drv_es_campesino' || id === 'drv_es_dependiente') {
          actualizarChecklistUI();
          renderizarResumenAdjuntosPaso4();
        }
      });
    });
  }

  restaurarCamposTexto();
  await restaurarArchivos();
  renderizarResumen053();
  // Cargar la Epicrisis real dentro del Paso 1 (sin perder los datos propios de Derivación)
  try {
    loadFormData('epicrisis', true);
    const sec1 = document.getElementById('sec1');
    const btnSec1 = document.querySelector('#headingIdentificacion .accordion-button');
    if (sec1 && !sec1.classList.contains('show')) sec1.classList.add('show');
    if (btnSec1) {
      btnSec1.classList.remove('collapsed');
      btnSec1.setAttribute('aria-expanded', 'true');
    }
  } catch (_) {}
  sincronizarDesdeEpicrisisActual(false);
  if (val('drv_iess_texto')) {
    procesarTextoCertificadoIess(val('drv_iess_texto'), 'Guardado localmente', { soloVista: true });
  } else if (_archivos.calificacionIess?.name) {
    const badgeEl = document.getElementById('drvResumenIess');
    if (badgeEl) {
      badgeEl.innerHTML = `<div class="p-2 rounded-3 mt-2" style="background: var(--apple-card); border: 1px solid var(--apple-border); font-size: 0.82rem;"><span class="badge bg-success-subtle text-success-emphasis rounded-pill me-1">Guardado</span> <strong>${escapeHtml(_archivos.calificacionIess.name)}</strong></div>`;
    }
  }
  renderizarPreviewCalificacionIess();
  actualizarChecklistUI();
  renderizarSlotsPaso3();
  renderizarResumenAdjuntosPaso4();
  actualizarVistaPreviaCorreo();
  irAPasoDerivacion(_pasoActual);
}

export function obtenerSnapshotDerivacionParaNube() {
  guardarCamposTexto();
  try { saveFormData('epicrisis'); } catch (_) {}
  const formData = JSON.parse(localStorage.getItem(STORAGE_FORM_KEY) || '{}');
  let epicrisisData = null;
  try { epicrisisData = JSON.parse(localStorage.getItem('epicrisisFormData') || 'null'); } catch (_) {}

  const items = [];
  const pushImg = (key, pathSuffix, obj) => {
    if (!obj?.dataUrl) return;
    items.push({
      key,
      pathSuffix,
      dataUrl: obj.dataUrl,
      contentType: obj.mime || 'image/jpeg',
      tipo: 'img',
      name: obj.name || pathSuffix,
      width: obj.width || null,
      height: obj.height || null
    });
  };
  const pushAdj = (key, pathSuffix, adj) => {
    if (!adj) return;
    if (adj.tipo === 'pdf' && adj.bytes) {
      items.push({
        key,
        pathSuffix: `${pathSuffix}.pdf`,
        bytes: adj.bytes instanceof Uint8Array ? adj.bytes.slice(0) : new Uint8Array(adj.bytes),
        contentType: 'application/pdf',
        tipo: 'pdf',
        name: adj.name || `${pathSuffix}.pdf`,
        pageCount: adj.pageCount || null
      });
    } else if (adj.tipo === 'imgs' && Array.isArray(adj.pages)) {
      adj.pages.forEach((p, idx) => {
        if (p?.dataUrl) pushImg(`${key}_p${idx}`, `${pathSuffix}_p${idx}.jpg`, p);
      });
    } else if (adj.dataUrl) {
      pushImg(key, `${pathSuffix}.jpg`, adj);
    }
  };

  for (let i = 0; i < 3; i++) {
    pushImg(`ced_${i}_anv`, `ced_${i}_anv.jpg`, _archivos.cedulas[i]?.anverso);
    pushImg(`ced_${i}_rev`, `ced_${i}_rev.jpg`, _archivos.cedulas[i]?.reverso);
  }
  (_archivos.grupal.anversos || []).forEach((p, i) => pushImg(`grp_anv_${i}`, `grp_anv_${i}.jpg`, p));
  (_archivos.grupal.reversos || []).forEach((p, i) => pushImg(`grp_rev_${i}`, `grp_rev_${i}.jpg`, p));
  pushImg('ssc_carnet_anv', 'ssc_carnet_anv.jpg', _archivos.ssc.carnetAnverso);
  pushImg('ssc_carnet_rev', 'ssc_carnet_rev.jpg', _archivos.ssc.carnetReverso);
  pushImg('ssc_pago', 'ssc_pago.jpg', _archivos.ssc.comprobantePago);

  pushAdj('calificacionIess', 'calificacion_iess', _archivos.calificacionIess);
  pushAdj('form053Digital', 'form053_digital', _archivos.form053Digital);
  pushAdj('referencia053', 'referencia_053', _archivos.referencia053);
  pushAdj('epicrisis', 'epicrisis', _archivos.epicrisis);

  return {
    formData,
    epicrisisData,
    items,
    cedula: val('drv_cedula'),
    nombrePaciente: val('drv_nombre_px')
  };
}

export async function aplicarSnapshotDerivacionDesdeNube(docData = {}, archivosMap = {}) {
  if (docData.formDataDerivacion) {
    localStorage.setItem(STORAGE_FORM_KEY, JSON.stringify(docData.formDataDerivacion));
  }
  if (docData.epicrisisFormData) {
    localStorage.setItem('epicrisisFormData', JSON.stringify(docData.epicrisisFormData));
  }

  _thumbCache = {
    referencia053: { sig: '', thumbs: [] },
    form053Digital: { sig: '', thumbs: [] },
    epicrisis: { sig: '', thumbs: [] },
    calificacionIess: { sig: '', thumbs: [] }
  };
  _archivos.cedulas = [{ anverso: null, reverso: null }, { anverso: null, reverso: null }, { anverso: null, reverso: null }];
  _archivos.grupal = {
    anversos: [],
    reversos: [],
    srcAnversos: null,
    srcReversos: null,
    tarjetasAnversos: null,
    tarjetasReversos: null,
    filtroAnversos: 'color',
    filtroReversos: 'color'
  };
  _archivos.ssc = { carnetAnverso: null, carnetReverso: null, comprobantePago: null };
  _archivos.calificacionIess = null;
  _archivos.form053Digital = null;
  _archivos.referencia053 = null;
  _archivos.epicrisis = null;

  for (let i = 0; i < 3; i++) {
    if (archivosMap[`ced_${i}_anv`]) _archivos.cedulas[i].anverso = archivosMap[`ced_${i}_anv`];
    if (archivosMap[`ced_${i}_rev`]) _archivos.cedulas[i].reverso = archivosMap[`ced_${i}_rev`];
  }
  Object.keys(archivosMap).sort().forEach((k) => {
    const item = archivosMap[k];
    if (k.startsWith('grp_anv_')) _archivos.grupal.anversos.push(item);
    else if (k.startsWith('grp_rev_')) _archivos.grupal.reversos.push(item);
  });
  if (archivosMap.ssc_carnet_anv) _archivos.ssc.carnetAnverso = archivosMap.ssc_carnet_anv;
  if (archivosMap.ssc_carnet_rev) _archivos.ssc.carnetReverso = archivosMap.ssc_carnet_rev;
  if (archivosMap.ssc_pago) _archivos.ssc.comprobantePago = archivosMap.ssc_pago;
  if (archivosMap.calificacionIess) _archivos.calificacionIess = archivosMap.calificacionIess;
  if (archivosMap.form053Digital) _archivos.form053Digital = archivosMap.form053Digital;
  if (archivosMap.referencia053) _archivos.referencia053 = archivosMap.referencia053;
  if (archivosMap.epicrisis) {
    _archivos.epicrisis = archivosMap.epicrisis;
  } else if (archivosMap.epicrisis_p0 || archivosMap.epicrisis_p1) {
    const pages = [archivosMap.epicrisis_p0 || null, archivosMap.epicrisis_p1 || null];
    const cnt = pages.filter(Boolean).length;
    _archivos.epicrisis = { tipo: 'imgs', pages, name: `Epicrisis (${cnt} foto${cnt === 1 ? '' : 's'})` };
  }

  // Limpiar estado local previo antes de aplicar snapshot remoto (evita mezclar pacientes)
  _form053Cache = {};
  _form053Nombre = '';
  _certIessCache = {};
  _conflictosActivos = [];
  _pdfUnicoFirmado = null;
  _ultimoPacienteEpiKey = '';
  CAMPOS_TEXTO_DERIV.forEach(id => {
    if (!CAMPOS_FIJOS_SERVICIO.includes(id)) setVal(id, '');
  });
  const estUnicoCloud = document.getElementById('drvEstadoPdfUnico');
  if (estUnicoCloud) {
    estUnicoCloud.textContent = '';
    estUnicoCloud.classList.remove('is-ok');
  }
  restaurarCamposTexto();
  await persistirArchivos();
  try { loadFormData('epicrisis', true); } catch (_) {}
  sincronizarDesdeEpicrisisActual(false);
  renderizarResumen053();
  if (val('drv_iess_texto')) {
    procesarTextoCertificadoIess(val('drv_iess_texto'), 'Guardado en la nube', { soloVista: true });
  }
  actualizarChecklistUI();
  renderizarSlotsPaso3();
  renderizarResumenAdjuntosPaso4();
  actualizarVistaPreviaCorreo();
  irAPasoDerivacion(_pasoActual);
}

// =====================================================================
// ANEXO CÉDULAS EN SPPAT (AISLADO EN INDEXEDDB, MISMO MOTOR Y EDITOR)
// =====================================================================
const ETIQUETAS_FILAS_SPPAT = ['Paciente', 'Familiar / Acompañante', '3ra Cédula'];
let _sppatCedInitPromise = null;
let _sppatCedulas = {
  modo: 'individual',
  filasCount: 1,
  cedulas: [
    { anverso: null, reverso: null },
    { anverso: null, reverso: null },
    { anverso: null, reverso: null }
  ],
  grupal: {
    anversos: [],
    reversos: [],
    srcAnversos: null,
    srcReversos: null,
    tarjetasAnversos: null,
    tarjetasReversos: null,
    filtroAnversos: 'color',
    filtroReversos: 'color'
  }
};

async function persistirCedulasSppat() {
  try {
    await Promise.all([
      guardarArchivoDerivacion('sppat_slot_cedulas', _sppatCedulas.cedulas),
      guardarArchivoDerivacion('sppat_slot_grupal', _sppatCedulas.grupal),
      guardarArchivoDerivacion('sppat_cedulas_meta', { modo: _sppatCedulas.modo, filasCount: _sppatCedulas.filasCount })
    ]);
  } catch (err) {
    console.warn('No se pudieron guardar las cédulas de SPPAT:', err);
  }
}

export async function inicializarCedulasSppat() {
  if (_sppatCedInitPromise) return _sppatCedInitPromise;
  _sppatCedInitPromise = (async () => {
    try {
      const [ceds, grp, meta] = await Promise.all([
        obtenerArchivoDerivacion('sppat_slot_cedulas'),
        obtenerArchivoDerivacion('sppat_slot_grupal'),
        obtenerArchivoDerivacion('sppat_cedulas_meta')
      ]);
      if (Array.isArray(ceds)) {
        for (let i = 0; i < 3; i++) {
          _sppatCedulas.cedulas[i] = ceds[i] || { anverso: null, reverso: null };
        }
      }
      if (grp && typeof grp === 'object') {
        _sppatCedulas.grupal = {
          anversos: Array.isArray(grp.anversos) ? grp.anversos : [],
          reversos: Array.isArray(grp.reversos) ? grp.reversos : [],
          srcAnversos: grp.srcAnversos || null,
          srcReversos: grp.srcReversos || null,
          tarjetasAnversos: Array.isArray(grp.tarjetasAnversos) ? grp.tarjetasAnversos : null,
          tarjetasReversos: Array.isArray(grp.tarjetasReversos) ? grp.tarjetasReversos : null,
          filtroAnversos: grp.filtroAnversos || 'color',
          filtroReversos: grp.filtroReversos || 'color'
        };
      }
      if (meta && typeof meta === 'object') {
        if (meta.modo === 'grupal' || meta.modo === 'individual') _sppatCedulas.modo = meta.modo;
        if (meta.filasCount) _sppatCedulas.filasCount = Math.min(3, Math.max(1, Number(meta.filasCount) || 1));
      }
    } catch (_) {}
    enlazarEventosCanvasEditor();
    precalentarMotoresVision();
    renderizarSlotsCedulasSppat();
  })().finally(() => { _sppatCedInitPromise = null; });
  return _sppatCedInitPromise;
}

export function setModoCedulasSppat(modo) {
  _sppatCedulas.modo = modo === 'grupal' ? 'grupal' : 'individual';
  persistirCedulasSppat();
  renderizarSlotsCedulasSppat();
}

export function setFilasCedulasSppat(n) {
  _sppatCedulas.filasCount = Math.min(3, Math.max(1, Number(n) || 1));
  persistirCedulasSppat();
  renderizarSlotsCedulasSppat();
}

export function renderizarSlotsCedulasSppat() {
  const contGrp = document.getElementById('sppatCedulasGrupalPreview');
  if (contGrp) {
    // Migrar visualmente cédulas legadas de SPPAT si aún no están en grupal
    if (_sppatCedulas.grupal.anversos.length === 0 && _sppatCedulas.grupal.reversos.length === 0) {
      const legacy = _sppatCedulas.cedulas.filter(f => f?.anverso || f?.reverso);
      if (legacy.length > 0) {
        _sppatCedulas.grupal.anversos = legacy.map(f => f.anverso || null);
        _sppatCedulas.grupal.reversos = legacy.map(f => f.reverso || null);
        _sppatCedulas.modo = 'grupal';
      }
    }
    const anvs = _sppatCedulas.grupal.anversos;
    const revs = _sppatCedulas.grupal.reversos;
    const total = Math.max(anvs.filter(Boolean).length, revs.filter(Boolean).length, anvs.length, revs.length);
    const tb = document.getElementById('sppatCedGrupalToolbar');
    if (tb) tb.style.display = total >= 2 ? 'flex' : 'none';

    if (total === 0) {
      contGrp.innerHTML = `<div class="text-muted small text-center py-2">Sube arriba una foto con 1, 2 o 3 cédulas (anversos y reversos). La app detecta cuántas hay y las empareja automáticamente.</div>`;
    } else {
      const rowsHtml = Array.from({ length: total }, (_, i) => {
        const a = anvs[i];
        const r = revs[i];
        const etq = ETIQUETAS_FILAS_SPPAT[i] || `Persona ${i + 1}`;
        return `
          <div class="p-2 p-md-3 mb-2 rounded-3" style="background: var(--apple-subcard-bg); border: 1px solid var(--apple-border);">
            <div class="small fw-bold mb-2 text-muted">Cédula ${i + 1} · ${etq}</div>
            <div class="row g-2 align-items-center">
              <div class="col-5 text-center">
                <div class="small fw-semibold mb-1">Anverso</div>
                ${a
                  ? `<button type="button" class="drv-img-edit-btn" title="Toca para editar el recorte" onclick="window.editarRecorteCedulaSppatGrupal('anversos', ${i})"><img src="${a.dataUrl}" class="drv-thumb-sm" alt="Anverso ${i + 1}"><span class="drv-img-edit-hint">Editar</span></button>
                     <div class="mt-1"><button type="button" class="drv-btn-danger-ghost py-0 px-2" style="font-size:0.72rem;" onclick="window.quitarTarjetaCedulaAuto('sppat', 'anversos', ${i})">Quitar</button></div>`
                  : '<span class="text-muted small d-block py-3">Sin foto</span>'}
              </div>
              <div class="col-2 text-center d-flex flex-column gap-1 align-items-center">
                ${total >= 2 ? `
                  <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" ${i === 0 ? 'disabled' : ''} onclick="window.moverGrupalReversoSppat(${i}, -1)" title="Subir reverso">↑</button>
                  <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" ${i >= total - 1 ? 'disabled' : ''} onclick="window.moverGrupalReversoSppat(${i}, 1)" title="Bajar reverso">↓</button>
                ` : '<span class="text-muted small">↔</span>'}
              </div>
              <div class="col-5 text-center">
                <div class="small fw-semibold mb-1">Reverso</div>
                ${r
                  ? `<button type="button" class="drv-img-edit-btn" title="Toca para editar el recorte" onclick="window.editarRecorteCedulaSppatGrupal('reversos', ${i})"><img src="${r.dataUrl}" class="drv-thumb-sm" alt="Reverso ${i + 1}"><span class="drv-img-edit-hint">Editar</span></button>
                     <div class="mt-1"><button type="button" class="drv-btn-danger-ghost py-0 px-2" style="font-size:0.72rem;" onclick="window.quitarTarjetaCedulaAuto('sppat', 'reversos', ${i})">Quitar</button></div>`
                  : '<span class="text-muted small d-block py-3">Sin foto</span>'}
              </div>
            </div>
          </div>
        `;
      }).join('');

      const canAddAnv = anvs.filter(Boolean).length < 3;
      const canAddRev = revs.filter(Boolean).length < 3;
      const addBtns = (canAddAnv || canAddRev)
        ? `<div class="d-flex flex-wrap justify-content-center gap-2 mt-2">
            ${canAddAnv ? `<label class="drv-btn-subtle py-1 px-3 mb-0" style="font-size:0.78rem; cursor:pointer;">+ Agregar otro anverso<input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.seleccionarFotoCedulaSppatAuto('anversos', this.files?.[0], true); this.value='';"></label>` : ''}
            ${canAddRev ? `<label class="drv-btn-subtle py-1 px-3 mb-0" style="font-size:0.78rem; cursor:pointer;">+ Agregar otro reverso<input type="file" accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.bmp,.PNG,.JPG,.JPEG" class="d-none" onchange="window.seleccionarFotoCedulaSppatAuto('reversos', this.files?.[0], true); this.value='';"></label>` : ''}
          </div>`
        : '';
      contGrp.innerHTML = rowsHtml + addBtns;
    }
  }
}

export async function seleccionarFotoCedulaSppatAuto(lado, file, append = false) {
  if (!file) return;
  mostrarLoader('Detectando cédula(s)...', 'Analizando bordes automáticamente.');
  try {
    const canvas = await cargarImagenSegura(file, 1800);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'grupal', maxTarjetas: 3 });
    _sppatCedulas.modo = 'grupal';
    abrirEditorRecorte({
      destino: { scope: 'sppat', tipo: 'grupal', lado, append: Boolean(append) },
      canvas,
      tarjetas,
      titulo: `SPPAT · Recortar ${lado === 'anversos' ? 'ANVERSO(S)' : 'REVERSO(S)'} (${tarjetas.length} detectada${tarjetas.length === 1 ? '' : 's'})`
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo cargar la foto');
  } finally {
    ocultarLoader();
  }
}

export async function seleccionarFotoCedulaSppatIndiv(fila, lado, file) {
  if (!file) return;
  mostrarLoader('Preparando foto...', 'Detectando bordes de la cédula.');
  try {
    const canvas = await cargarImagenSegura(file, 1800);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'individual', maxTarjetas: 1 });
    abrirEditorRecorte({
      destino: { scope: 'sppat', tipo: 'cedula', fila, lado },
      canvas,
      tarjetas,
      titulo: `SPPAT · Cédula — ${ETIQUETAS_FILAS_SPPAT[fila]} (${lado.toUpperCase()})`
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo cargar la foto');
  } finally {
    ocultarLoader();
  }
}

export async function seleccionarFotoCedulaSppatGrupal(lado, file) {
  if (!file) return;
  mostrarLoader('Detectando varias cédulas...', 'Buscando tarjetas en la foto.');
  try {
    const canvas = await cargarImagenSegura(file, 1800);
    const tarjetas = await detectarTarjetasEnCanvas(canvas, { modo: 'grupal', maxTarjetas: 3 });
    abrirEditorRecorte({
      destino: { scope: 'sppat', tipo: 'grupal', lado },
      canvas,
      tarjetas,
      titulo: `SPPAT · ${lado === 'anversos' ? 'ANVERSOS' : 'REVERSOS'} grupales (${tarjetas.length} detectadas)`
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo cargar la foto grupal');
  } finally {
    ocultarLoader();
  }
}

export async function editarRecorteCedulaSppatIndiv(fila, lado) {
  const item = _sppatCedulas.cedulas[fila]?.[lado];
  if (!item?.dataUrl) return;
  mostrarLoader('Abriendo editor...', 'Cargando foto para ajustar bordes.');
  try {
    const src = item.srcDataUrl || item.dataUrl;
    const canvas = await dataUrlToCanvas(src, 1800);
    const tarjetas = (item.srcDataUrl && Array.isArray(item.corners) && item.corners.length === 4)
      ? [item.corners.map(p => ({ x: p.x, y: p.y }))]
      : [esquinasPorDefecto(canvas.width, canvas.height)];
    abrirEditorRecorte({
      destino: { scope: 'sppat', tipo: 'cedula', fila, lado },
      canvas,
      tarjetas,
      titulo: `SPPAT · Editar Cédula — ${ETIQUETAS_FILAS_SPPAT[fila]} (${lado.toUpperCase()})`,
      filtroInicial: item.filtro || 'color'
    });
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo abrir el editor');
  } finally {
    ocultarLoader();
  }
}

export async function editarRecorteCedulaSppatGrupal(lado, idx = 0) {
  const lista = _sppatCedulas.grupal[lado] || [];
  const item = lista[idx];
  if (!item?.dataUrl) return;
  const esAnv = lado === 'anversos';
  const srcGrp = esAnv ? _sppatCedulas.grupal.srcAnversos : _sppatCedulas.grupal.srcReversos;
  const tarjetasGrp = esAnv ? _sppatCedulas.grupal.tarjetasAnversos : _sppatCedulas.grupal.tarjetasReversos;
  const filtroGrp = esAnv ? _sppatCedulas.grupal.filtroAnversos : _sppatCedulas.grupal.filtroReversos;

  mostrarLoader('Abriendo editor...', 'Cargando foto grupal para ajustar bordes.');
  try {
    if (srcGrp && Array.isArray(tarjetasGrp) && tarjetasGrp.length > 0) {
      const canvas = await dataUrlToCanvas(srcGrp, 1800);
      const tarjetas = tarjetasGrp.map(pts => pts.map(p => ({ x: p.x, y: p.y })));
      const origIdx = (typeof item.origIdx === 'number' && item.origIdx < tarjetas.length)
        ? item.origIdx
        : Math.min(idx, tarjetas.length - 1);
      abrirEditorRecorte({
        destino: { scope: 'sppat', tipo: 'grupal', lado },
        canvas,
        tarjetas,
        titulo: `SPPAT · Editar ${esAnv ? 'ANVERSOS' : 'REVERSOS'} grupales (Cédula ${origIdx + 1})`,
        indiceInicial: origIdx,
        filtroInicial: filtroGrp || 'color'
      });
    } else {
      const canvas = await dataUrlToCanvas(item.dataUrl, 1800);
      abrirEditorRecorte({
        destino: { scope: 'sppat', tipo: 'grupalSingle', lado, idx },
        canvas,
        tarjetas: [esquinasPorDefecto(canvas.width, canvas.height)],
        titulo: `SPPAT · Editar ${esAnv ? 'Anverso' : 'Reverso'} ${idx + 1}`,
        filtroInicial: item.filtro || 'color'
      });
    }
  } catch (err) {
    console.error(err);
    toast('error', 'No se pudo abrir el editor');
  } finally {
    ocultarLoader();
  }
}

export async function quitarFotoCedulaSppatIndiv(fila, lado) {
  if (_sppatCedulas.cedulas[fila]) _sppatCedulas.cedulas[fila][lado] = null;
  await persistirCedulasSppat();
  renderizarSlotsCedulasSppat();
}

export async function moverGrupalReversoSppat(idx, dir) {
  const arr = _sppatCedulas.grupal.reversos;
  const target = idx + dir;
  if (idx < 0 || target < 0 || (idx >= arr.length && target >= arr.length)) return;
  const tmp = arr[idx] || null;
  arr[idx] = arr[target] || null;
  arr[target] = tmp;
  await persistirCedulasSppat();
  renderizarSlotsCedulasSppat();
}

export async function invertirOrdenReversosSppat() {
  _sppatCedulas.grupal.reversos.reverse();
  await persistirCedulasSppat();
  renderizarSlotsCedulasSppat();
  toast('info', 'Orden de reversos invertido');
}

export function obtenerFilasCedulasSppatParaPdf() {
  const anvs = _sppatCedulas.grupal.anversos || [];
  const revs = _sppatCedulas.grupal.reversos || [];
  if (anvs.some(Boolean) || revs.some(Boolean)) {
    const total = Math.min(3, Math.max(anvs.length, revs.length));
    return Array.from({ length: total }, (_, i) => ({
      etiqueta: ETIQUETAS_FILAS_SPPAT[i] || `Persona ${i + 1}`,
      anverso: anvs[i] || null,
      reverso: revs[i] || null
    })).filter(f => f.anverso || f.reverso);
  }
  return _sppatCedulas.cedulas.slice(0, _sppatCedulas.filasCount).map((f, i) => ({
    etiqueta: ETIQUETAS_FILAS_SPPAT[i],
    anverso: f?.anverso || null,
    reverso: f?.reverso || null
  })).filter(f => f.anverso || f.reverso);
}

export async function limpiarCedulasSppat(silencioso = false) {
  _sppatCedulas.cedulas = [{ anverso: null, reverso: null }, { anverso: null, reverso: null }, { anverso: null, reverso: null }];
  _sppatCedulas.grupal = {
    anversos: [],
    reversos: [],
    srcAnversos: null,
    srcReversos: null,
    tarjetasAnversos: null,
    tarjetasReversos: null,
    filtroAnversos: 'color',
    filtroReversos: 'color'
  };
  await persistirCedulasSppat();
  renderizarSlotsCedulasSppat();
  if (!silencioso) toast('success', 'Cédulas de SPPAT limpiadas');
}

// ---------- Snapshot en la nube para Cédulas de SPPAT ----------
export function obtenerSnapshotCedulasSppatParaNube() {
  const items = [];
  const pushImg = (key, pathSuffix, obj) => {
    if (!obj?.dataUrl) return;
    items.push({
      key,
      pathSuffix,
      dataUrl: obj.dataUrl,
      contentType: obj.mime || 'image/jpeg',
      tipo: 'img',
      name: obj.name || pathSuffix,
      width: obj.width || null,
      height: obj.height || null
    });
  };
  for (let i = 0; i < 3; i++) {
    pushImg(`sppat_ced_${i}_anv`, `sppat_ced_${i}_anv.jpg`, _sppatCedulas.cedulas[i]?.anverso);
    pushImg(`sppat_ced_${i}_rev`, `sppat_ced_${i}_rev.jpg`, _sppatCedulas.cedulas[i]?.reverso);
  }
  (_sppatCedulas.grupal.anversos || []).forEach((p, i) => pushImg(`sppat_grp_anv_${i}`, `sppat_grp_anv_${i}.jpg`, p));
  (_sppatCedulas.grupal.reversos || []).forEach((p, i) => pushImg(`sppat_grp_rev_${i}`, `sppat_grp_rev_${i}.jpg`, p));
  return {
    meta: { modo: _sppatCedulas.modo, filasCount: _sppatCedulas.filasCount },
    items
  };
}

export async function aplicarSnapshotCedulasSppatDesdeNube(meta = {}, archivosMap = {}) {
  await inicializarCedulasSppat();
  _sppatCedulas.cedulas = [{ anverso: null, reverso: null }, { anverso: null, reverso: null }, { anverso: null, reverso: null }];
  _sppatCedulas.grupal = {
    anversos: [],
    reversos: [],
    srcAnversos: null,
    srcReversos: null,
    tarjetasAnversos: null,
    tarjetasReversos: null,
    filtroAnversos: 'color',
    filtroReversos: 'color'
  };
  if (meta.modo === 'grupal' || meta.modo === 'individual') _sppatCedulas.modo = meta.modo;
  if (meta.filasCount) _sppatCedulas.filasCount = Math.min(3, Math.max(1, Number(meta.filasCount) || 1));
  for (let i = 0; i < 3; i++) {
    if (archivosMap[`sppat_ced_${i}_anv`]) _sppatCedulas.cedulas[i].anverso = archivosMap[`sppat_ced_${i}_anv`];
    if (archivosMap[`sppat_ced_${i}_rev`]) _sppatCedulas.cedulas[i].reverso = archivosMap[`sppat_ced_${i}_rev`];
  }
  Object.keys(archivosMap).sort().forEach((k) => {
    const item = archivosMap[k];
    if (k.startsWith('sppat_grp_anv_')) _sppatCedulas.grupal.anversos.push(item);
    else if (k.startsWith('sppat_grp_rev_')) _sppatCedulas.grupal.reversos.push(item);
  });
  await persistirCedulasSppat();
  renderizarSlotsCedulasSppat();
}

// =====================================================================
// PUENTE QR PC <-> CELULAR EN VIVO (ONSNAPSHOT)
// =====================================================================
let _qrSessionState = {
  token: '',
  url: '',
  scope: 'derivacion',
  unsub: null,
  recibidos: new Map()
};

function construirSlotsQrMeta(scope) {
  // Flujo unificado automático en el celular: solo 2 botones para cédulas (detecta 1, 2 o 3 por foto)
  const slots = [
    { key: 'auto_anversos', lado: 'anv', group: 'Cédulas (auto 1–3 por foto)', label: '1. Subir ANVERSO(S)', tipo: 'auto_cedula' },
    { key: 'auto_reversos', lado: 'rev', group: 'Cédulas (auto 1–3 por foto)', label: '2. Subir REVERSO(S)', tipo: 'auto_cedula' }
  ];
  if (scope !== 'sppat' && document.getElementById('drv_es_campesino')?.checked) {
    slots.push({ key: 'ssc_carnet_anv', group: 'Seguro Social Campesino', label: 'Carnet SSC — Anverso', tipo: 'carnet' });
    slots.push({ key: 'ssc_carnet_rev', group: 'Seguro Social Campesino', label: 'Carnet SSC — Reverso', tipo: 'carnet' });
    slots.push({ key: 'ssc_pago', group: 'Seguro Social Campesino', label: 'Comprobante de último pago', tipo: 'libre' });
  }
  return slots;
}

function renderizarQrSvgEnContenedor(container, url) {
  if (!container) return;
  if (typeof window.qrcode === 'function') {
    const qr = window.qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    container.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 4, scalable: true });
    return;
  }
  container.innerHTML = `<div class="p-3 small text-dark">Recarga la página con internet para cargar el generador QR o usa <b>Copiar enlace</b>.</div>`;
}

function actualizarEstadoModalQr() {
  const estEl = document.getElementById('qrModalEstado');
  const listaEl = document.getElementById('qrModalListaRecibidos');
  const n = _qrSessionState.recibidos.size;
  if (estEl) {
    estEl.textContent = n === 0
      ? 'Esperando fotos del celular...'
      : `${n} foto${n === 1 ? '' : 's'} recibida${n === 1 ? '' : 's'} en vivo`;
  }
  if (listaEl) {
    listaEl.innerHTML = n === 0
      ? ''
      : Array.from(_qrSessionState.recibidos.values()).map(lbl => `<span class="badge bg-success-subtle text-success border border-success-subtle me-1 mb-1">✓ ${escapeHtml(lbl)}</span>`).join('');
  }
}

async function aplicarItemQrRecibido(scope, slotKey, data) {
  if (!data?.dataUrl) return;
  const imgObj = {
    dataUrl: data.dataUrl,
    width: data.width || 1011,
    height: data.height || 638,
    filtro: data.filtro || 'color'
  };
  if (scope === 'sppat') {
    const m = /^ced_(\d)_(anv|rev)$/.exec(slotKey);
    if (m) {
      const fila = Number(m[1]);
      const ladoKey = m[2] === 'anv' ? 'anversos' : 'reversos';
      _sppatCedulas.modo = 'grupal';
      while (_sppatCedulas.grupal[ladoKey].length < fila) _sppatCedulas.grupal[ladoKey].push(null);
      _sppatCedulas.grupal[ladoKey][fila] = imgObj;
      await persistirCedulasSppat();
      renderizarSlotsCedulasSppat();
    }
  } else {
    const m = /^ced_(\d)_(anv|rev)$/.exec(slotKey);
    if (m) {
      const fila = Number(m[1]);
      const ladoKey = m[2] === 'anv' ? 'anversos' : 'reversos';
      _modoSubidaCedulas = 'grupal';
      while (_archivos.grupal[ladoKey].length < fila) _archivos.grupal[ladoKey].push(null);
      _archivos.grupal[ladoKey][fila] = imgObj;
    } else if (slotKey === 'ssc_carnet_anv') {
      _archivos.ssc.carnetAnverso = imgObj;
    } else if (slotKey === 'ssc_carnet_rev') {
      _archivos.ssc.carnetReverso = imgObj;
    } else if (slotKey === 'ssc_pago') {
      _archivos.ssc.comprobantePago = imgObj;
    }
    await persistirArchivos();
    renderizarSlotsPaso3();
    renderizarResumenAdjuntosPaso4();
  }
  _qrSessionState.recibidos.set(slotKey, data.label || slotKey);
  actualizarEstadoModalQr();
  toast('success', 'Foto recibida del celular', data.label || slotKey);
}

async function cerrarQrSesionActual() {
  if (typeof _qrSessionState.unsub === 'function') {
    try { _qrSessionState.unsub(); } catch (_) {}
  }
  const tok = _qrSessionState.token;
  _qrSessionState.unsub = null;
  _qrSessionState.token = '';
  _qrSessionState.url = '';
  _qrSessionState.recibidos.clear();
  if (tok && typeof window.cerrarYLimpiarSesionCapturaMovil === 'function') {
    window.cerrarYLimpiarSesionCapturaMovil(tok).catch(() => {});
  }
}

export async function abrirQrCapturaMovil(scope = 'derivacion') {
  const sc = scope === 'sppat' ? 'sppat' : 'derivacion';
  if (typeof window.usuarioCloudAutenticado === 'function' && !window.usuarioCloudAutenticado()) {
    if (typeof Swal !== 'undefined') {
      const r = await Swal.fire({
        icon: 'info',
        title: 'Inicia sesión primero',
        text: 'Para enviar fotos seguras desde tu celular necesitas tener la sesión iniciada con tu cédula.',
        showCancelButton: true,
        confirmButtonText: 'Iniciar sesión',
        cancelButtonText: 'Cancelar'
      });
      if (r.isConfirmed && typeof window.toggleLogin === 'function') window.toggleLogin();
    }
    return;
  }
  if (typeof window.crearSesionCapturaMovil !== 'function') {
    toast('error', 'Módulo en la nube no listo', 'Recarga la página e intenta nuevamente.');
    return;
  }
  if (sc === 'sppat') await inicializarCedulasSppat();
  const cedula = sc === 'sppat'
    ? (document.getElementById('cedula')?.value || '').trim()
    : val('drv_cedula');
  const slotsMeta = construirSlotsQrMeta(sc);

  mostrarLoader('Generando código QR...', 'Preparando sala segura en vivo.');
  try {
    await cerrarQrSesionActual();
    const { token, url } = await window.crearSesionCapturaMovil({
      modulo: sc,
      cedula,
      slotsMeta
    });
    _qrSessionState.token = token;
    _qrSessionState.url = url;
    _qrSessionState.scope = sc;
    _qrSessionState.recibidos.clear();

    const tituloEl = document.getElementById('qrModalTitulo');
    const subEl = document.getElementById('qrModalSubtitulo');
    if (tituloEl) tituloEl.textContent = sc === 'sppat' ? 'Subir cédulas SPPAT desde celular' : 'Subir fotos de Derivación desde celular';
    if (subEl) {
      const tieneSsc = sc !== 'sppat' && slotsMeta.some(s => String(s.key).startsWith('ssc_'));
      subEl.textContent = `Envía 1, 2 o 3 cédulas por foto${tieneSsc ? ' + SSC' : ''}${cedula ? ` · C.I. ${cedula}` : ''}`;
    }
    renderizarQrSvgEnContenedor(document.getElementById('qrCanvasContainer'), url);
    actualizarEstadoModalQr();

    _qrSessionState.unsub = window.escucharSesionCapturaMovil(token, (slotKey, data) => {
      aplicarItemQrRecibido(sc, slotKey, data).catch(console.error);
    });

    const modalEl = document.getElementById('modalCapturaQr');
    if (modalEl && typeof bootstrap !== 'undefined') {
      if (modalEl.parentElement !== document.body) {
        document.body.appendChild(modalEl);
      }
      if (modalEl.dataset.qrHideBound !== '1') {
        modalEl.dataset.qrHideBound = '1';
        modalEl.addEventListener('hidden.bs.modal', () => {
          cerrarQrSesionActual();
        });
      }
      bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  } catch (err) {
    console.error('[QR]', err);
    const msg = err?.code === 'permission-denied'
      ? 'Publica las reglas de Firestore para capturas_sesion/{token} para habilitar el QR en vivo.'
      : (err?.message || 'No se pudo abrir la sesión QR.');
    toast('error', 'No se pudo generar el QR', msg);
  } finally {
    ocultarLoader();
  }
}

export async function copiarEnlaceQrCaptura() {
  if (!_qrSessionState.url) return;
  await copiarTextoSimpleDerivacion(_qrSessionState.url, 'Enlace QR copiado');
}

// Exponer funciones al objeto global window para handlers inline en index.html
if (typeof window !== 'undefined') {
  window.irAPasoDerivacion = irAPasoDerivacion;
  window.cargarEstadoDerivacion = inicializarModuloDerivacion;
  window.sincronizarDesdeEpicrisisActual = sincronizarDesdeEpicrisisActual;
  window.buscarDerivacionPorCedulaNube = buscarDerivacionPorCedulaNube;
  window.resolverConflictoDerivacion = resolverConflictoDerivacion;
  window.manejarSubida053Digital = manejarSubida053Digital;
  window.abrirPortalIessConCedula = abrirPortalIessConCedula;
  window.solicitarCertificadoIessExtension = solicitarCertificadoIessExtension;
  window.verVistaPreviaCalificacionIess = verVistaPreviaCalificacionIess;
  window.eliminarCalificacionIess = eliminarCalificacionIess;
  window.copiarUrlChromeExtensions = copiarUrlChromeExtensions;
  window.procesarTextoCertificadoIess = procesarTextoCertificadoIess;
  window.manejarSubidaCalificacionIess = manejarSubidaCalificacionIess;
  window.cambiarModoSubidaCedulas = cambiarModoSubidaCedulas;
  window.setFilasCedulasCount = setFilasCedulasCount;
  window.seleccionarFotoCedulaIndiv = seleccionarFotoCedulaIndiv;
  window.seleccionarFotoCedulaGrupal = seleccionarFotoCedulaGrupal;
  window.seleccionarFotoSsc = seleccionarFotoSsc;
  window.quitarFotoCedulaIndiv = quitarFotoCedulaIndiv;
  window.quitarFotoSsc = quitarFotoSsc;
  window.editarRecorteCedulaIndiv = editarRecorteCedulaIndiv;
  window.editarRecorteCedulaGrupal = editarRecorteCedulaGrupal;
  window.editarRecorteSsc = editarRecorteSsc;
  window.moverGrupalReverso = moverGrupalReverso;
  window.invertirOrdenReversosGrupales = invertirOrdenReversosGrupales;
  window.seleccionarTarjetaEditor = seleccionarTarjetaEditor;
  window.redetectarConMotorEditor = redetectarConMotorEditor;
  window.agregarTarjetaEditor = agregarTarjetaEditor;
  window.eliminarTarjetaActivaEditor = eliminarTarjetaActivaEditor;
  window.rotarEditorCanvas = rotarEditorCanvas;
  window.setFiltroEditor = setFiltroEditor;
  window.aplicarRecorteEditor = aplicarRecorteEditor;
  window.setModoSubidaFirmados = setModoSubidaFirmados;
  window.seleccionarModoFirmadosTarjeta = seleccionarModoFirmadosTarjeta;
  window.actualizarEtiquetaBotonPdfDerivacion = actualizarEtiquetaBotonPdfDerivacion;
  window.manejarSubidaFotoEpicrisis = manejarSubidaFotoEpicrisis;
  window.manejarSubidaAdjuntoFirmado = manejarSubidaAdjuntoFirmado;
  window.manejarSubidaPdfFirmadoUnico = manejarSubidaPdfFirmadoUnico;
  window.setOrdenPdfFirmado = setOrdenPdfFirmado;
  window.quitarAdjuntoFirmado = quitarAdjuntoFirmado;
  window.verImagenDocDerivacion = verImagenDocDerivacion;
  window.verTextoDocDerivacion = verTextoDocDerivacion;
  window.obtenerSnapshotDerivacionParaNube = obtenerSnapshotDerivacionParaNube;
  window.aplicarSnapshotDerivacionDesdeNube = aplicarSnapshotDerivacionDesdeNube;
  window.exportarPdfDerivacion = exportarPdfDerivacion;
  window.copiarTextoSimpleDerivacion = copiarTextoSimpleDerivacion;
  window.actualizarVistaPreviaCorreo = actualizarVistaPreviaCorreo;
  window.toggleSeccionCorreoDerivacion = toggleSeccionCorreoDerivacion;
  window.copiarAsuntoDerivacion = copiarAsuntoDerivacion;
  window.copiarTablaDerivacionExcel = copiarTablaDerivacionExcel;
  window.copiarCorreoCompletoDerivacion = copiarCorreoCompletoDerivacion;
  window.limpiarTodoDerivacion = limpiarTodoDerivacion;
  window.inicializarCedulasSppat = inicializarCedulasSppat;
  window.setModoCedulasSppat = setModoCedulasSppat;
  window.setFilasCedulasSppat = setFilasCedulasSppat;
  window.seleccionarFotoCedulaSppatIndiv = seleccionarFotoCedulaSppatIndiv;
  window.seleccionarFotoCedulaSppatAuto = seleccionarFotoCedulaSppatAuto;
  window.quitarTarjetaCedulaAuto = quitarTarjetaCedulaAuto;
  window.seleccionarFotoCedulaSppatGrupal = seleccionarFotoCedulaSppatGrupal;
  window.editarRecorteCedulaSppatIndiv = editarRecorteCedulaSppatIndiv;
  window.editarRecorteCedulaSppatGrupal = editarRecorteCedulaSppatGrupal;
  window.quitarFotoCedulaSppatIndiv = quitarFotoCedulaSppatIndiv;
  window.moverGrupalReversoSppat = moverGrupalReversoSppat;
  window.invertirOrdenReversosSppat = invertirOrdenReversosSppat;
  window.obtenerFilasCedulasSppatParaPdf = obtenerFilasCedulasSppatParaPdf;
  window.limpiarCedulasSppat = limpiarCedulasSppat;
  window.obtenerSnapshotCedulasSppatParaNube = obtenerSnapshotCedulasSppatParaNube;
  window.aplicarSnapshotCedulasSppatDesdeNube = aplicarSnapshotCedulasSppatDesdeNube;
  window.abrirQrCapturaMovil = abrirQrCapturaMovil;
  window.copiarEnlaceQrCaptura = copiarEnlaceQrCaptura;
}
