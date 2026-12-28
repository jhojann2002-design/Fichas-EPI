// js/storage.js
import { agregarContacto, agregarContactoRestaurado } from './contacts.js';
import { 
  toggleElementos, setUnidadPredeterminada, fillCantones, fillParroquias, 
  actualizarGeneroDropdowns, actualizarEstadoEmbarazo, toggleTratamientoCampos, 
  toggleExposicion, validarProcedenciaAgua, toggleDondeEnfermos, toggleDondeEnfermosOtro,
  toggleLaboratorio, forzarCalculoDias,
  toggleFormularioTB, revisarCie10ParaTB, toggleServiciosTB, toggleCondicionesEspeciales, toggleCaracterizarSignos,
  sincronizarCopiasTB, actualizarFormatoSegunEstablecimiento, toggleModuloEsavi, toggleModuloHepatitis,
  sincronizarNombreMadreYContacto, toggleLugarProbable
} from './formLogic.js';
import { dividirNombreEnCuatro, obtenerFechaLocalISO, escapeHtml } from './epiUtils.js';

let saveTimeout;
let isInitializing = true; // Bandera para evitar autoguardados durante la carga inicial o cambio de formulario

export function desbloquearInicializacion() {
  isInitializing = false;
}

export function obtenerClaveStorage(modoExplicito) {
  const modo = modoExplicito || window.modoAppActual || localStorage.getItem('modoAppActual') || 'epi';
  if (modo === 'derivacion') return 'derivacionFormData';
  if (modo === 'epicrisis') return 'epicrisisFormData';
  if (modo === 'f008') return 'f008FormData';
  return modo === 'sppat' ? 'sppatFormData' : 'epiFormData';
}

export function saveFormData(modoExplicito) {
  if (isInitializing) return; // Evitar que el autoguardado borre datos mientras se carga o cambia de formulario

  const modo = modoExplicito || window.modoAppActual || 'epi';
  if (modo === 'derivacion') return; // Derivación gestiona su propio storage e IndexedDB
  const storageKey = obtenerClaveStorage(modo);

  const data = {};
  document.querySelectorAll('.save-state').forEach(el => {
    const esCampoSppat = el.id?.startsWith('sppat_') || el.name?.startsWith('sppat_') || Boolean(el.closest('#contenedorSppat'));
    const esCampoF008 = el.id?.startsWith('f008_') || el.name?.startsWith('f008_') || Boolean(el.closest('#contenedorF008'));
    const esCampoEpicrisis = el.id?.startsWith('epicrisis_') || el.id?.endsWith('_epicrisis') || el.name?.startsWith('epicrisis_') || Boolean(el.closest('#contenedorEpicrisis'));
    const esCampoExclusivoEpi = el.classList.contains('ocultar-en-sppat') || Boolean(el.closest('.ocultar-en-sppat')) || Boolean(el.closest('#contenedorEpiTb'));
    const esDirUnica = el.id === 'direccion' || Boolean(el.closest('.ocultar-en-008-y-sppat'));
    const esSolo008Sppat = Boolean(el.closest('.mostrar-solo-008-y-sppat'));
    const esCampoDerivacion = el.id?.startsWith('drv_') || Boolean(el.closest('#contenedorDerivacion'));

    // Evitar mezclar campos entre formularios
    if (esCampoDerivacion) return;
    if (modo === 'sppat' && (esCampoExclusivoEpi || esCampoEpicrisis || esCampoF008 || esDirUnica)) return;
    if (modo === 'f008' && (esCampoExclusivoEpi || esCampoEpicrisis || esCampoSppat || esDirUnica)) return;
    if (modo === 'epicrisis' && (esCampoExclusivoEpi || esCampoSppat || esCampoF008 || esSolo008Sppat)) return;
    if (modo === 'epi' && (esCampoSppat || esCampoEpicrisis || esCampoF008 || esSolo008Sppat)) return;

    if (el.type === 'checkbox') {
      data[el.id] = el.checked; 
    } else if (el.type === 'radio') {
      if (el.checked) data[el.name] = el.value;
    } else if (el.id) {
      data[el.id] = el.value;
    }
  });

  if (modo === 'epi') {
    const contacts = [];
    document.querySelectorAll('#contactsBody tr').forEach(tr => {
      contacts.push({
        nombre: tr.querySelector('.c-nombre')?.value || '',
        edad: tr.querySelector('.c-edad')?.value || '',
        sexo: tr.querySelector('.c-sexo')?.value || '',
        relacion: tr.querySelector('.c-relacion')?.value || '',
        dir: tr.querySelector('.c-dir')?.value || '',
        lugar: tr.querySelector('.c-lugar')?.value || '',
        enfermo: tr.querySelector('.c-enfermo')?.value || '',
        fecha: tr.querySelector('.c-fecha')?.value || '',
        obs: tr.querySelector('.c-obs')?.value || '',
        es_representante: tr.dataset.esRepresentante === 'true',
        rep_rel_source: tr.dataset.repRelSource || ''
      });
    });
    data.contactos = contacts;
  } else if (modo === 'sppat' || modo === 'f008') {
    const rowSel = modo === 'f008' ? '#f008_tratamiento_rows .sppat-tt-row' : '#sppat_tratamiento_rows .sppat-tt-row';
    const keyRows = modo === 'f008' ? 'f008_tratamiento_rows' : 'sppat_tratamiento_rows';
    const ttRows = [];
    document.querySelectorAll(rowSel).forEach(row => {
      const med = (row.querySelector('.tt-med')?.value || '').trim();
      const via = (row.querySelector('.tt-via')?.value || '').trim();
      const dosis = (row.querySelector('.tt-dosis')?.value || '').trim();
      const pos = (row.querySelector('.tt-pos')?.value || '').trim();
      const dias = (row.querySelector('.tt-dias')?.value || '').trim();
      if (med || via || dosis || pos || dias) {
        ttRows.push({ med, via, dosis, pos, dias });
      }
    });
    data[keyRows] = ttRows;
  }

  localStorage.setItem(storageKey, JSON.stringify(data));
}

export function establecerPredeterminadosHospitalEpicrisis() {
  const instSelect = document.getElementById('institucion');
  if (instSelect) {
    instSelect.value = 'Instituto Ecuatoriano de Seguridad Social';
    instSelect.dispatchEvent(new Event('change'));
    const estabSelect = document.getElementById('establecimiento');
    if (estabSelect) {
      estabSelect.value = 'HOSPITAL GENERAL PORTOVIEJO';
      estabSelect.dispatchEvent(new Event('change'));
    }
  }
  const unicodigoEl = document.getElementById('epicrisis_unicodigo');
  if (unicodigoEl && !unicodigoEl.value) {
    unicodigoEl.value = '13D01';
  }
}

export function resetearCamposBaseEnDOM(modo) {
  const form = document.getElementById('epiForm');
  if (form) {
    form.reset();
    form.querySelectorAll('input[type="hidden"].save-state').forEach(h => { h.value = ''; });
  }

  if (window.tomSelectCie10) window.tomSelectCie10.clear(true);

  const fNacReset = document.getElementById('fecha_nacimiento');
  if (fNacReset) delete fNacReset.dataset.lastEdadFnac;
  const badgeEdadGlobal = document.getElementById('badge_edad_calculada');
  if (badgeEdadGlobal) {
    badgeEdadGlobal.style.display = 'none';
    badgeEdadGlobal.textContent = '';
  }
  ['epicrisis_resp_nombre', 'epicrisis_resp_primer_ape', 'epicrisis_resp_segundo_ape', 'epicrisis_resp_doc', 'epicrisis_med1_periodo_desde'].forEach(id => {
    const el = document.getElementById(id);
    if (el) delete el.dataset.edited;
  });
  window.resetearEstadoManualEpicrisis?.();

  if (modo !== 'epicrisis') {
    let provDef = "MANABI";
    const savedDefs = localStorage.getItem('epiUserDefaults');
    if (savedDefs) {
      try { provDef = JSON.parse(savedDefs).prov_residencia || "MANABI"; } catch(e) {}
    }

    const provEl = document.getElementById('prov_residencia');
    if (provEl) {
      provEl.value = provDef;
      fillCantones(provDef);
    }
    const cantonEl = document.getElementById('canton_residencia');
    if (cantonEl) cantonEl.value = '';
    const parrEl = document.getElementById('parroquia_residencia');
    if (parrEl) parrEl.innerHTML = '<option value="" selected disabled>Seleccione Parroquia...</option>';

    setUnidadPredeterminada();
  }

  const civilEl = document.getElementById('estado_civil');
  if (civilEl) civilEl.innerHTML = '<option value="" selected disabled>Seleccione...</option>';
  const etniaEl = document.getElementById('etnia');
  if (etniaEl) etniaEl.innerHTML = '<option value="" selected disabled>Seleccione...</option>';

  // Si estamos en SPPAT, Form. 008 o Epicrisis, no arrastrar médico de EPI
  if (modo === 'sppat' || modo === 'f008' || modo === 'epicrisis') {
    const medEpi = document.getElementById('medico_tratante');
    if (medEpi) medEpi.value = '';
    const medCargo = document.getElementById('medico_cargo');
    if (medCargo) medCargo.value = '';
    const tbResp = document.getElementById('tb_responsable');
    if (tbResp) tbResp.value = '';
  } else {
    const medCargo = document.getElementById('medico_cargo');
    if (medCargo && !medCargo.value) medCargo.value = 'MEDICO';
    const hiddenMadre = document.getElementById('nombre_madre');
    if (hiddenMadre) hiddenMadre.value = '';
    toggleModuloEsavi();
    toggleModuloHepatitis();
    actualizarFormatoSegunEstablecimiento();
  }

  const fAte = document.getElementById('fecha_atencion');
  if (fAte && !fAte.value) {
    fAte.value = obtenerFechaLocalISO();
  }

  if (modo === 'sppat') {
    const sppatHora = document.getElementById('sppat_hora_atencion');
    if (sppatHora && !sppatHora.value) {
      sppatHora.value = new Date().toTimeString().slice(0, 5);
    }
    const defaultsSppat = {
      sppat_unicodigo: '13D01',
      sppat_condicion_llegada: 'ESTABLE',
      sppat_modo_llegada: 'OTRO',
      sppat_atencion_tipo: 'OBSERVACION',
      sppat_egreso_vital: 'VIVO',
      sppat_egreso_estado: 'ESTABLE',
      sppat_egreso_destino: 'OBSERVACION',
      sppat_epi_cond_vital: 'VIVO',
      sppat_incluir_012a: 'AUTO',
      sppat_prioridad_012a: 'URGENTE'
    };
    Object.entries(defaultsSppat).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = val;
    });
    const chkAsegurado = document.getElementById('sppat_veh_asegurado');
    if (chkAsegurado) chkAsegurado.checked = false;
    const chkReclP35 = document.getElementById('sppat_recl_incluir_p3_5');
    if (chkReclP35) chkReclP35.checked = false;
    const chkActaCabecera = document.getElementById('sppat_acta_incluir_cabecera');
    if (chkActaCabecera) chkActaCabecera.checked = false;
    const chkEpi = document.getElementById('sppat_incluir_epicrisis');
    if (chkEpi) {
      chkEpi.checked = false;
      delete chkEpi.dataset.editadoManual;
    }
    const indSppat = document.getElementById('sppat_epi_indicaciones');
    if (indSppat) delete indSppat.dataset.editadoManual;
    const evolSppat = document.getElementById('sppat_epi_evolucion');
    if (evolSppat) delete evolSppat.dataset.editadoManual;
    window.alternarQuienFirmaSppat?.('PACIENTE');
    window.alternarReclamacionPuntos3a5Sppat?.(false);
    window.alternarGrupoPrioritario?.('');
    window.actualizarVisibilidadDx008?.('sppat');
    window.renderizarChipsRx?.();
    window.restaurarFilasTratamientoSppat?.([], '');
    window.alternarEpicrisisSppat?.(false, false);
    window.sincronizarEgresoConEpicrisisSppat?.();
  } else if (modo === 'f008') {
    const f008Hora = document.getElementById('f008_hora_atencion');
    if (f008Hora && !f008Hora.value) {
      f008Hora.value = new Date().toTimeString().slice(0, 5);
    }
    const defaultsF008 = {
      f008_unicodigo: '13D01',
      f008_tipo_doc: 'CC/CI',
      f008_condicion_llegada: 'ESTABLE',
      f008_modo_llegada: 'AMBULATORIO',
      f008_egreso_vital: 'VIVO',
      f008_egreso_estado: 'ESTABLE',
      f008_egreso_destino: 'ALTA DEFINITIVA'
    };
    Object.entries(defaultsF008).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = val;
    });
    const chkD = document.getElementById('f008_aplica_punto_d');
    if (chkD) chkD.checked = false;
    const chkEmb = document.getElementById('f008_aplica_embarazo');
    if (chkEmb) chkEmb.checked = false;
    window.alternarPuntoDF008?.(false);
    window.alternarEmbarazoF008?.(false);
    window.alternarGrupoPrioritario?.('');
    window.actualizarVisibilidadDx008?.('f008');
    window.renderizarChipsRx?.();
    window.restaurarFilasTratamientoF008?.([], '');
  } else if (modo === 'epicrisis') {
    // R3: En modo epicrisis, asegurar inicialización limpia en blanco/cero de todos los campos demográficos y propios
    const camposPaciente = [
      'cedula', 'historia_clinica', 'primer_apellido', 'segundo_apellido',
      'primer_nombre', 'segundo_nombre', 'fecha_nacimiento', 'sexo',
      'edad', 'condicion_edad', 'telefono', 'direccion', 'nacionalidad',
      'prov_residencia', 'canton_residencia', 'parroquia_residencia',
      'estado_civil', 'etnia', 'escolaridad', 'ocupacion'
    ];
    camposPaciente.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        if (el.tagName === 'SELECT') {
          el.value = '';
          if (el.selectedIndex !== -1) el.selectedIndex = 0;
        } else {
          el.value = '';
        }
      }
    });

    const badgeEdad = document.getElementById('badge_edad_calculada');
    if (badgeEdad) {
      badgeEdad.style.display = 'none';
      badgeEdad.textContent = '';
      badgeEdad.innerHTML = '';
    }

    establecerPredeterminadosHospitalEpicrisis();

    const camposEpicrisis = [
      'epicrisis_unicodigo', 'epicrisis_hcu', 'epicrisis_archivo', 'epicrisis_num_hoja',
      'epicrisis_servicio', 'epicrisis_sala', 'epicrisis_cama',
      'epicrisis_fecha_ingreso', 'epicrisis_fecha_alta', 'epicrisis_dias_estada', 'epicrisis_dias_reposo',
      'epicrisis_cuadro_clinico', 'epicrisis_evolucion', 'epicrisis_hallazgos',
      'epicrisis_tratamiento', 'epicrisis_indicaciones_alta',
      'epicrisis_diag_principal', 'epicrisis_cie_principal',
      'epicrisis_diag_sec_1', 'epicrisis_cie_sec_1',
      'epicrisis_diag_sec_2', 'epicrisis_cie_sec_2',
      'epicrisis_diag_sec_3', 'epicrisis_cie_sec_3',
      'epicrisis_diag_sec_4', 'epicrisis_cie_sec_4',
      'epicrisis_diag_sec_5', 'epicrisis_cie_sec_5',
      'epicrisis_diag_causa_ext', 'epicrisis_cie_causa_ext',
      'epicrisis_med1_primer_nombre', 'epicrisis_med1_segundo_nombre',
      'epicrisis_med1_primer_ape', 'epicrisis_med1_segundo_ape',
      'epicrisis_med1_nombre', 'epicrisis_med1_esp', 'epicrisis_med1_doc', 'epicrisis_med1_periodo',
      'epicrisis_med1_periodo_desde', 'epicrisis_med1_periodo_hasta',
      'epicrisis_med2_nombre', 'epicrisis_med2_esp', 'epicrisis_med2_doc', 'epicrisis_med2_periodo',
      'epicrisis_med3_nombre', 'epicrisis_med3_esp', 'epicrisis_med3_doc', 'epicrisis_med3_periodo',
      'epicrisis_med4_nombre', 'epicrisis_med4_esp', 'epicrisis_med4_doc', 'epicrisis_med4_periodo',
      'epicrisis_resp_nombre', 'epicrisis_resp_primer_ape', 'epicrisis_resp_segundo_ape', 'epicrisis_resp_doc'
    ];
    camposEpicrisis.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });

    const unicodigoEl = document.getElementById('epicrisis_unicodigo');
    if (unicodigoEl) unicodigoEl.value = '13D01';

    const condVital = document.getElementById('epicrisis_cond_vital');
    if (condVital) condVital.value = 'VIVO';
    const tipoAlta = document.getElementById('epicrisis_tipo_alta');
    if (tipoAlta) tipoAlta.value = 'NO_APLICA';
    const numHojaEl = document.getElementById('epicrisis_num_hoja');
    if (numHojaEl) numHojaEl.value = '1';
    const indAlta = document.getElementById('epicrisis_indicaciones_alta');
    if (indAlta) indAlta.value = 'PACIENTE HEMODINAMICAMENTE INESTABLE';

    // Ocultar bloques adicionales de médicos
    ['bloqueMedico2', 'bloqueMedico3', 'bloqueMedico4'].forEach(bId => {
      const b = document.getElementById(bId);
      if (b) b.style.display = 'none';
    });

    // Ocultar filas de diagnósticos secundarios adicionales (2 al 5)
    for (let i = 2; i <= 5; i++) {
      const fila = document.getElementById(`filaDiagSec${i}`);
      if (fila) fila.style.display = 'none';
    }
    const btnDiagSec = document.getElementById('btnAgregarDiagSec');
    if (btnDiagSec) btnDiagSec.style.display = '';

    const hoyLocal = obtenerFechaLocalISO();
    const fAteEl = document.getElementById('fecha_atencion');
    if (fAteEl && !fAteEl.value) fAteEl.value = hoyLocal;
    const respFecha = document.getElementById('epicrisis_resp_fecha');
    if (respFecha) respFecha.value = fAteEl ? fAteEl.value : hoyLocal;
    const respHora = document.getElementById('epicrisis_resp_hora');
    if (respHora) respHora.value = new Date().toTimeString().slice(0, 5);
    const med1PeriodoEl = document.getElementById('epicrisis_med1_periodo');
    if (med1PeriodoEl) med1PeriodoEl.value = fAteEl ? fAteEl.value : hoyLocal;
    const med1DesdeEl = document.getElementById('epicrisis_med1_periodo_desde');
    if (med1DesdeEl) med1DesdeEl.value = fAteEl ? fAteEl.value : hoyLocal;
    const med1HastaEl = document.getElementById('epicrisis_med1_periodo_hasta');
    if (med1HastaEl) med1HastaEl.value = '';
  } else {
    const tbody = document.getElementById('contactsBody');
    if (tbody) {
      tbody.innerHTML = '';
      agregarContacto();
    }
    const expNinguno = document.getElementById('exp_ninguno');
    if (expNinguno) {
      expNinguno.checked = true;
      toggleExposicion(true);
    }
    const tbReq = document.getElementById('tb_requiere_ficha');
    if (tbReq) tbReq.value = 'NO';
    sincronizarCopiasTB('2');
    revisarCie10ParaTB('');
    toggleFormularioTB(true);
    toggleLugarProbable();
  }

  window.sincronizarNombresUnificadosAlCargar?.();
  window.actualizarBadgeEdad?.();
}

export function loadFormData(modoExplicito = null, desdeCambioModo = false) {
  isInitializing = true; // Bloqueamos el autoguardado durante la carga
  
  const modo = modoExplicito || window.modoAppActual || localStorage.getItem('modoAppActual') || 'epi';
  if (modo === 'derivacion') {
    if (!desdeCambioModo && typeof window.cambiarModoApp === 'function') {
      window.cambiarModoApp('derivacion', true);
    }
    window.cargarEstadoDerivacion?.();
    setTimeout(() => { isInitializing = false; }, 120);
    return;
  }
  const storageKey = obtenerClaveStorage(modo);
  const savedData = localStorage.getItem(storageKey);

  // Siempre partimos de un DOM limpio para que no se filtren datos entre EPI y SPPAT
  resetearCamposBaseEnDOM(modo);

  if (!savedData) {
    if (modo === 'epicrisis') {
      establecerPredeterminadosHospitalEpicrisis();
      const fAte = document.getElementById('fecha_atencion');
      if (fAte && !fAte.value) fAte.value = obtenerFechaLocalISO();
      const rHora = document.getElementById('epicrisis_resp_hora');
      if (rHora && !rHora.value) rHora.value = new Date().toTimeString().slice(0, 5);
    }
    if (!desdeCambioModo && typeof window.cambiarModoApp === 'function') {
      window.cambiarModoApp(modo, true);
    }
    setTimeout(() => { isInitializing = false; }, 250);
    return;
  }
  
  try {
    const data = JSON.parse(savedData);
    document.querySelectorAll('.save-state').forEach(el => {
      const esCampoSppat = el.id?.startsWith('sppat_') || el.name?.startsWith('sppat_') || Boolean(el.closest('#contenedorSppat'));
      const esCampoF008 = el.id?.startsWith('f008_') || el.name?.startsWith('f008_') || Boolean(el.closest('#contenedorF008'));
      const esCampoEpicrisis = el.id?.startsWith('epicrisis_') || el.id?.endsWith('_epicrisis') || el.name?.startsWith('epicrisis_') || Boolean(el.closest('#contenedorEpicrisis'));
      const esCampoExclusivoEpi = el.classList.contains('ocultar-en-sppat') || Boolean(el.closest('.ocultar-en-sppat')) || Boolean(el.closest('#contenedorEpiTb'));
      const esDirUnica = el.id === 'direccion' || Boolean(el.closest('.ocultar-en-008-y-sppat'));
      const esSolo008Sppat = Boolean(el.closest('.mostrar-solo-008-y-sppat'));

      if (modo === 'sppat' && (esCampoExclusivoEpi || esCampoEpicrisis || esCampoF008 || esDirUnica)) return;
      if (modo === 'f008' && (esCampoExclusivoEpi || esCampoEpicrisis || esCampoSppat || esDirUnica)) return;
      if (modo === 'epicrisis' && (esCampoExclusivoEpi || esCampoSppat || esCampoF008 || esSolo008Sppat)) return;
      if (modo === 'epi' && (esCampoSppat || esCampoEpicrisis || esCampoF008 || esSolo008Sppat)) return;

      if (el.type === 'checkbox') {
        if (data[el.id] !== undefined) el.checked = data[el.id];
      } else if (el.type === 'radio') {
        if (data[el.name] !== undefined) {
          el.checked = (data[el.name] === el.value);
        }
      } else if (el.id && data[el.id] !== undefined && 
           el.id !== 'canton_residencia' && el.id !== 'parroquia_residencia' &&
           el.id !== 'institucion' && el.id !== 'establecimiento') { 
        el.value = data[el.id];
      }
    });

    if (modo === 'epi' && !data.rep_primer_apellido && !data.rep_segundo_apellido && !data.rep_primer_nombre && !data.rep_segundo_nombre && data.nombre_madre) {
      const partesRep = dividirNombreEnCuatro(data.nombre_madre);
      const mapRep = {
        rep_primer_apellido: partesRep.ape1,
        rep_segundo_apellido: partesRep.ape2,
        rep_primer_nombre: partesRep.nom1,
        rep_segundo_nombre: partesRep.nom2
      };
      Object.entries(mapRep).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el) el.value = val;
      });
    }

    if (modo === 'epi' && data.diagnostico_cie10 && window.tomSelectCie10) {
      if (!window.tomSelectCie10.options || !window.tomSelectCie10.options[data.diagnostico_cie10]) {
        window.tomSelectCie10.addOption({ value: data.diagnostico_cie10, text: data.diagnostico_cie10 });
      }
      window.tomSelectCie10.setValue(data.diagnostico_cie10, true);
    }
    if (modo === 'sppat') {
      const migrarCieSppat = (valorLegacy, idTxt, idCie) => {
        if (!valorLegacy) return;
        const elTxt = document.getElementById(idTxt);
        const elCie = document.getElementById(idCie);
        if ((elTxt && elTxt.value) || (elCie && elCie.value)) return;
        const partes = String(valorLegacy).split(' - ');
        if (elCie) elCie.value = (partes[0] || '').trim().toUpperCase();
        if (elTxt) elTxt.value = (partes.length > 1 ? partes.slice(1).join(' - ') : valorLegacy).trim().toUpperCase();
      };
      if (data.sppat_select_cie1) migrarCieSppat(data.sppat_select_cie1, 'sppat_diag_principal_txt', 'sppat_diag_principal_cie');
      if (data.sppat_select_cie2) migrarCieSppat(data.sppat_select_cie2, 'sppat_diag_sec_txt', 'sppat_diag_sec_cie');
    }

    if (data.institucion) {
      const instSelect = document.getElementById('institucion');
      instSelect.value = data.institucion;
      instSelect.dispatchEvent(new Event('change')); 
      if (data.establecimiento) {
        const estabSelect = document.getElementById('establecimiento');
        estabSelect.value = data.establecimiento;
        estabSelect.dispatchEvent(new Event('change'));
      }
    } else if (modo === 'epicrisis') {
      const instSelect = document.getElementById('institucion');
      if (instSelect) {
        instSelect.value = 'Instituto Ecuatoriano de Seguridad Social';
        instSelect.dispatchEvent(new Event('change'));
        const estabSelect = document.getElementById('establecimiento');
        if (estabSelect) {
          estabSelect.value = 'HOSPITAL GENERAL PORTOVIEJO';
          estabSelect.dispatchEvent(new Event('change'));
        }
      }
    } else {
      setUnidadPredeterminada();
    }

    if (data.prov_residencia) {
      document.getElementById('prov_residencia').value = data.prov_residencia;
      fillCantones(data.prov_residencia);
      if (data.canton_residencia) {
        document.getElementById('canton_residencia').value = data.canton_residencia;
        fillParroquias(data.prov_residencia, data.canton_residencia);
        if (data.parroquia_residencia) document.getElementById('parroquia_residencia').value = data.parroquia_residencia;
      }
    }

    if (data.sexo) {
      actualizarGeneroDropdowns();
      if (data.estado_civil) document.getElementById('estado_civil').value = data.estado_civil;
      if (data.etnia) document.getElementById('etnia').value = data.etnia;
    }

    if (modo === 'epi') {
      actualizarEstadoEmbarazo();
      if (data.semanas_gestacion && document.getElementById('embarazada').value === 'SI') {
        document.getElementById('semanas_gestacion').value = data.semanas_gestacion;
      }

      toggleTratamientoCampos();
      toggleExposicion(document.getElementById('exp_ninguno').checked);
      validarProcedenciaAgua();
      toggleDondeEnfermos(document.getElementById('otros_enfermos').value);
      toggleDondeEnfermosOtro();

      const medCargoEl = document.getElementById('medico_cargo');
      if (medCargoEl && !medCargoEl.value) medCargoEl.value = 'MEDICO';

      const isHospYes = document.getElementById('hospitalizado').value === 'SI';
      toggleElementos([
        document.getElementById('fecha_hosp'),
        document.getElementById('nombre_hospital'), document.getElementById('servicio_hosp'),
        document.getElementById('hospital_red_privada'), document.getElementById('ingreso_uci')
      ], isHospYes);

      const isVacSi = document.getElementById('antecedente_vacunal').value === 'SI';
      toggleElementos(document.querySelectorAll('.vac-f'), isVacSi);
      toggleElementos(document.querySelectorAll('.chk-vac'), isVacSi);

      const isViajeSi = document.getElementById('realizo_viaje').value === 'SI';
      toggleElementos([document.getElementById('lugar_viaje'), document.getElementById('fecha_desde'), document.getElementById('fecha_hasta')], isViajeSi);
      toggleLugarProbable();

      toggleElementos([document.getElementById('especificar_comor')], document.getElementById('comorbilidades').value === 'SI');
      
      if (data.muestra === 'NO') {
          toggleLaboratorio(false);
      } else {
          toggleLaboratorio(true);
      }

      toggleCaracterizarSignos();
      toggleServiciosTB();
      window.togglePcrLam1eraPrueba?.();
      sincronizarCopiasTB(data.tb_copias || data.tb_copias_sec || '2');
      
      const espChk = document.getElementById('tb_crit_especiales');
      if (espChk) toggleCondicionesEspeciales(espChk.checked);

      const condEgreso = document.querySelector('input[name="cond_egreso"]:checked')?.value;
      toggleElementos([document.getElementById('fecha_fallecimiento')], condEgreso === 'FALLECIDO');
            
      const tipoExp = document.querySelector('input[name="rad_tipo_exp"]:checked')?.value;
      toggleElementos([document.getElementById('tipo_exposicion_otro')], tipoExp === 'Otras');

      // === CARGA SEGURA DE CONTACTOS ===
      const tbody = document.getElementById('contactsBody');
      tbody.innerHTML = '';
      const listaContactos = [...(data.contactos || []), ...(data.contactos_12_14 || [])];
      if (listaContactos.length > 0) {
        listaContactos.forEach((c, index) => agregarContactoRestaurado(c, index === 0));
      } else {
        agregarContacto();
      }
      if (document.getElementById('rep_en_contactos')?.checked || document.getElementById('nombre_madre')?.value || document.getElementById('rep_primer_apellido')?.value) {
        sincronizarNombreMadreYContacto();
      }
      const inpDiagDef = document.getElementById('diagnostico_def');
      if (inpDiagDef) inpDiagDef.value = '';
      const inpFechaCierre = document.getElementById('fecha_cierre');
      if (inpFechaCierre) inpFechaCierre.value = '';

      forzarCalculoDias();

      const cieAct = document.getElementById('diagnostico_cie10').value;
      revisarCie10ParaTB(cieAct);
      toggleModuloEsavi();
      toggleModuloHepatitis();
      actualizarFormatoSegunEstablecimiento();
      toggleFormularioTB(true);
    } else if (modo === 'sppat') {
      const sppatUni = document.getElementById('sppat_unicodigo');
      if (sppatUni && !sppatUni.value) sppatUni.value = '13D01';
      if (data.sppat_medico_nombre && (!data.sppat_med_primer_nombre && !data.sppat_med_primer_ape)) {
        window.sincronizarMedicoSppatABloques?.();
      }
      const quienFirma = data.sppat_quien_firma || (data.sppat_acom_nombre ? 'REPRESENTANTE' : 'PACIENTE');
      window.alternarQuienFirmaSppat?.(quienFirma);
      window.alternarReclamacionPuntos3a5Sppat?.(Boolean(data.sppat_recl_incluir_p3_5));
      window.alternarGrupoPrioritario?.(data.grupo_prioritario || '');
      window.actualizarVisibilidadDx008?.('sppat');
      window.restaurarFilasTratamientoSppat?.(data.sppat_tratamiento_rows, data.sppat_tratamiento);
      window.renderizarChipsRx?.();
      const chkEpi = document.getElementById('sppat_incluir_epicrisis');
      if (chkEpi && data.sppat_incluir_epicrisis !== undefined) {
        window.alternarEpicrisisSppat?.(Boolean(data.sppat_incluir_epicrisis), false);
      } else {
        window.sincronizarEgresoConEpicrisisSppat?.();
      }
      window.sincronizarMedicosPorEstablecimientoActual?.();
    } else if (modo === 'f008') {
      const f008Uni = document.getElementById('f008_unicodigo');
      if (f008Uni && !f008Uni.value) f008Uni.value = '13D01';
      window.alternarPuntoDF008?.(Boolean(data.f008_aplica_punto_d));
      window.alternarEmbarazoF008?.(Boolean(data.f008_aplica_embarazo));
      window.alternarGrupoPrioritario?.(data.grupo_prioritario || '');
      window.actualizarVisibilidadDx008?.('f008');
      window.restaurarFilasTratamientoF008?.(data.f008_tratamiento_rows, data.f008_tratamiento);
      window.renderizarChipsRx?.();
      window.sincronizarMedicosPorEstablecimientoActual?.();
    } else if (modo === 'epicrisis') {
      ['bloqueMedico2', 'bloqueMedico3', 'bloqueMedico4'].forEach((bId, idx) => {
        const medNum = idx + 2;
        const b = document.getElementById(bId);
        if (b) {
          const tieneDatos = Boolean(data[`epicrisis_med${medNum}_nombre`] || data[`epicrisis_med${medNum}_doc`]);
          b.style.display = tieneDatos ? 'block' : 'none';
        }
      });
      if (typeof window.actualizarVisibilidadDiagnosticosSecundarios === 'function') {
        window.actualizarVisibilidadDiagnosticosSecundarios();
      }
    }

    window.sincronizarNombresUnificadosAlCargar?.();
    window.actualizarBadgeEdad?.();

    if (!desdeCambioModo && typeof window.cambiarModoApp === 'function') {
      window.cambiarModoApp(modo, true);
    }
  } catch(e) {
    console.warn("Error cargando datos del formulario:", e);
  } finally {
    setTimeout(() => { isInitializing = false; }, 300); 
  }
}

export function limpiarFormulario() {
  const modo = window.modoAppActual || 'epi';
  if (modo === 'derivacion') {
    window.limpiarTodoDerivacion?.();
    return;
  }
  const esSppat = (modo === 'sppat');
  const esF008 = (modo === 'f008');
  const esEpicrisis = (modo === 'epicrisis');
  
  let titulo = '¿Limpiar Ficha EPI?';
  let texto = 'Se borrarán únicamente los datos de la ficha epidemiológica (los demás formularios no se verán afectados).';
  let confirmTitulo = 'Ficha EPI Limpia';

  if (esSppat) {
    titulo = '¿Limpiar Formulario SPPAT?';
    texto = 'Se borrarán únicamente los datos del formulario SPPAT de accidentes de tránsito (los demás formularios no se verán afectados).';
    confirmTitulo = 'Formulario SPPAT Limpio';
  } else if (esF008) {
    titulo = '¿Limpiar Formulario 008?';
    texto = 'Se borrarán únicamente los datos del Formulario 008 de Emergencia (los demás formularios no se verán afectados).';
    confirmTitulo = 'Formulario 008 Limpio';
  } else if (esEpicrisis) {
    titulo = '¿Limpiar Formulario Epicrisis?';
    texto = 'Se borrarán únicamente los datos del Formulario 006 de Epicrisis (los demás formularios no se verán afectados).';
    confirmTitulo = 'Formulario Epicrisis Limpio';
  }

  Swal.fire({
    title: titulo, 
    text: texto, 
    icon: 'warning', 
    showCancelButton: true,
    confirmButtonColor: 'var(--apple-red)', 
    cancelButtonColor: 'var(--apple-text-muted)', 
    confirmButtonText: 'Sí, limpiar', 
    cancelButtonText: 'Cancelar'
  }).then((result) => {
    if (result.isConfirmed) {
      localStorage.removeItem(obtenerClaveStorage(modo));
      if (esSppat && typeof window.limpiarCedulasSppat === 'function') {
        window.limpiarCedulasSppat(true);
      }
      isInitializing = true;
      resetearCamposBaseEnDOM(modo);
      setTimeout(() => {
        isInitializing = false;
        saveFormData(modo);
      }, 200);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      Swal.fire({
        icon: 'success',
        title: confirmTitulo,
        text: 'Los campos han sido restablecidos correctamente.',
        timer: 1500,
        showConfirmButton: false
      });
    }
  });
}

export function guardarBorradorLocal() {
  const modo = window.modoAppActual || 'epi';
  saveFormData(modo);
  const savedData = localStorage.getItem(obtenerClaveStorage(modo));
  if (!savedData) {
    Swal.fire('Formulario vacío', 'No hay datos para guardar como borrador.', 'info');
    return;
  }
  const data = JSON.parse(savedData);
  const cedula = (data.cedula || '').trim() || 'Sin-CI';
  const nombre = `${data.primer_apellido || ''} ${data.primer_nombre || ''}`.trim() || 'Paciente sin nombre';
  const cie10 = modo === 'sppat'
    ? (`[SPPAT] ${data.sppat_diag_principal_cie || ''} ${data.sppat_diag_principal_txt || ''}`.trim() || '[SPPAT] Accidente de Tránsito')
    : (modo === 'f008'
        ? (`[008] ${data.f008_diag_principal_cie || ''} ${data.f008_diag_principal_txt || ''}`.trim() || '[008] Emergencia')
        : (modo === 'epicrisis'
            ? (`[006] ${data.epicrisis_cie_principal || ''} ${data.epicrisis_diag_principal || ''}`.trim() || '[006] Epicrisis')
            : (data.diagnostico_cie10 || 'Sin diagnóstico')));
  const idBorrador = `${modo}_${cedula}_${Date.now()}`;

  let borradores = [];
  try {
    borradores = JSON.parse(localStorage.getItem('epiBorradoresLocales') || '[]');
  } catch(e) {
    borradores = [];
  }

  const indexExistente = borradores.findIndex(b => b.cedula && b.cedula === cedula && (b.modo || 'epi') === modo && cedula !== 'Sin-CI');
  const nuevoBorrador = {
    id: idBorrador,
    modo,
    cedula,
    nombre,
    cie10,
    fecha: new Date().toISOString(),
    data
  };

  if (indexExistente >= 0) {
    borradores[indexExistente] = nuevoBorrador;
  } else {
    borradores.unshift(nuevoBorrador);
  }

  localStorage.setItem('epiBorradoresLocales', JSON.stringify(borradores));

  const menuEl = document.getElementById('menuOpciones');
  if (menuEl) {
    const bsOffcanvas = bootstrap.Offcanvas.getInstance(menuEl);
    if (bsOffcanvas) bsOffcanvas.hide();
  }

  Swal.fire({
    icon: 'success',
    title: '¡Borrador Guardado!',
    html: `Guardado en la memoria de este equipo:<br><b>${escapeHtml(nombre)}</b> (C.I: ${escapeHtml(cedula)})<br><br><small style="color: var(--apple-text-muted);">Total de borradores: ${borradores.length}</small>`,
    confirmButtonColor: 'var(--apple-blue)',
    timer: 2500
  });
}

export function abrirModalBorradores() {
  const menuEl = document.getElementById('menuOpciones');
  if (menuEl) {
    const bsOffcanvas = bootstrap.Offcanvas.getInstance(menuEl);
    if (bsOffcanvas) bsOffcanvas.hide();
  }

  let borradores = [];
  try {
    borradores = JSON.parse(localStorage.getItem('epiBorradoresLocales') || '[]');
  } catch(e) {
    borradores = [];
  }

  if (borradores.length === 0) {
    Swal.fire('Sin borradores', 'Aún no tienes borradores guardados localmente en este dispositivo.', 'info');
    return;
  }

  let htmlContent = `
    <div class="d-flex gap-2 align-items-center mb-3">
      <input type="text" id="filtroBorradores" class="form-control" placeholder="Buscar por cédula o nombre..." style="border-radius: 8px;">
      <button type="button" class="btn btn-sm btn-apple text-nowrap d-flex align-items-center gap-1" style="font-size: 0.8rem; padding: 8px 12px;" onclick="sincronizarBorradoresNube()" title="Subir todos los borradores a la nube">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 16.9A5 5 0 0 0 18 7h-1.26a8 8 0 1 0-11.62 9"></path><polyline points="16 12 12 8 8 12"></polyline><line x1="12" y1="8" x2="12" y2="21"></line></svg>
        Sincronizar Nube
      </button>
    </div>
    <div id="listaBorradoresCont" class="list-group text-start" style="max-height: 380px; overflow-y: auto;">
  `;

  borradores.forEach((b) => {
    const fechaStr = new Date(b.fecha).toLocaleDateString() + ' ' + new Date(b.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const busquedaSafe = escapeHtml(`${b.cedula} ${b.nombre} ${b.cie10}`.toLowerCase());
    const idSafe = escapeHtml(String(b.id || '').replace(/['"\\]/g, ''));
    htmlContent += `
      <div class="list-group-item item-borrador flex-column align-items-start mb-2 p-3" data-busqueda="${busquedaSafe}" style="border-radius: 8px; border: 1px solid var(--apple-border); background: var(--apple-subcard-bg);">
        <div class="d-flex justify-content-between align-items-center w-100 mb-2">
          <div style="line-height: 1.3;">
            <strong style="color: var(--apple-blue); font-size: 1rem;">C.I: ${escapeHtml(b.cedula)}</strong><br>
            <span style="color: var(--apple-text); font-weight: 500;">${escapeHtml(b.nombre)}</span><br>
            <small style="color: var(--apple-text-muted); font-size: 0.78rem;">${escapeHtml(b.cie10)}</small><br>
            <small style="color: var(--apple-text-muted); font-size: 0.75rem;">Guardado: ${escapeHtml(fechaStr)}</small>
          </div>
          <button class="btn btn-sm btn-del-contacto" onclick="eliminarBorradorLocal('${idSafe}')" title="Eliminar este borrador">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
        <button class="btn btn-sm btn-apple w-100" style="padding: 8px; font-size: 0.88rem;" onclick="cargarBorradorLocal('${idSafe}')">
          Cargar en Formulario
        </button>
      </div>
    `;
  });
  htmlContent += `</div>`;

  Swal.fire({
    title: 'Mis Borradores Locales (Offline)',
    html: htmlContent,
    showConfirmButton: false,
    showCancelButton: true,
    cancelButtonText: 'Cerrar',
    cancelButtonColor: 'var(--apple-text-muted)',
    width: '560px',
    didOpen: () => {
      const filtro = document.getElementById('filtroBorradores');
      if (filtro) {
        filtro.addEventListener('input', (e) => {
          const q = e.target.value.toLowerCase().trim();
          document.querySelectorAll('.item-borrador').forEach(item => {
            const texto = item.getAttribute('data-busqueda') || '';
            item.style.display = texto.includes(q) ? '' : 'none';
          });
        });
      }
    }
  });
}

export function cargarBorradorLocal(id) {
  let borradores = [];
  try { borradores = JSON.parse(localStorage.getItem('epiBorradoresLocales') || '[]'); } catch(e) {}
  const b = borradores.find(item => item.id === id);
  if (!b) return;

  Swal.close();
  const modoDestino = b.modo || 'epi';
  localStorage.setItem(obtenerClaveStorage(modoDestino), JSON.stringify(b.data));
  if (typeof window.cambiarModoApp === 'function' && window.modoAppActual !== modoDestino) {
    window.cambiarModoApp(modoDestino);
  } else {
    loadFormData(modoDestino);
  }
  Swal.fire({
    icon: 'success',
    title: '¡Borrador Cargado!',
    text: `Datos de ${b.nombre} restaurados en el formulario.`,
    timer: 1800,
    showConfirmButton: false
  });
}

export function eliminarBorradorLocal(id) {
  let borradores = [];
  try { borradores = JSON.parse(localStorage.getItem('epiBorradoresLocales') || '[]'); } catch(e) {}
  borradores = borradores.filter(item => item.id !== id);
  localStorage.setItem('epiBorradoresLocales', JSON.stringify(borradores));
  abrirModalBorradores();
}

export function exportarRespaldoJSON() {
  const modo = window.modoAppActual || 'epi';
  saveFormData(modo);
  const savedData = localStorage.getItem(obtenerClaveStorage(modo));
  if (!savedData) {
    Swal.fire('Sin datos', 'No hay datos en el formulario para exportar.', 'info');
    return;
  }
  const data = JSON.parse(savedData);
  data._modoFormulario = modo;
  const ced = data.cedula || 'SIN_CEDULA';
  const nombre = `${data.primer_apellido || ''}_${data.primer_nombre || ''}`.trim() || 'PACIENTE';
  const fecha = obtenerFechaLocalISO();
  const prefijo = modo === 'sppat' ? 'FichaSPPAT' : (modo === 'f008' ? 'Form008' : (modo === 'epicrisis' ? 'Epicrisis006' : 'FichaEPI'));
  const fileName = `${prefijo}_${ced}_${nombre}_${fecha}.json`;

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try { document.body.removeChild(a); } catch (_) {}
    URL.revokeObjectURL(url);
  }, 2500);

  Swal.fire({
    icon: 'success',
    title: '¡Respaldo JSON Generado!',
    text: `El archivo ${fileName} ha sido descargado.`,
    timer: 2000,
    showConfirmButton: false
  });
}

export function importarRespaldoJSON(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || typeof data !== 'object') throw new Error("Estructura de archivo inválida.");
      const modoDestino = data._modoFormulario || window.modoAppActual || 'epi';
      localStorage.setItem(obtenerClaveStorage(modoDestino), JSON.stringify(data));
      if (typeof window.cambiarModoApp === 'function' && window.modoAppActual !== modoDestino) {
        window.cambiarModoApp(modoDestino);
      } else {
        loadFormData(modoDestino);
      }
      Swal.fire('¡Importado con éxito!', 'Los datos de la ficha fueron restaurados correctamente.', 'success');
    } catch(err) {
      Swal.fire('Error al importar', 'El archivo seleccionado no es un respaldo válido: ' + err.message, 'error');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file);
}

export function setupAutoSave() {
  const form = document.getElementById('epiForm');
  if (form) {
    form.addEventListener('input', () => {
      clearTimeout(saveTimeout);
      saveTimeout = setTimeout(() => saveFormData(), 1000);
    });
    form.addEventListener('change', () => {
      clearTimeout(saveTimeout);
      saveTimeout = setTimeout(() => saveFormData(), 500); // Dar un margen para que Selects actualicen
    });
  }
}

window.limpiarFormulario = limpiarFormulario;
window.guardarBorradorLocal = guardarBorradorLocal;
window.abrirModalBorradores = abrirModalBorradores;
window.cargarBorradorLocal = cargarBorradorLocal;
window.eliminarBorradorLocal = eliminarBorradorLocal;
window.exportarRespaldoJSON = exportarRespaldoJSON;
window.importarRespaldoJSON = importarRespaldoJSON;
