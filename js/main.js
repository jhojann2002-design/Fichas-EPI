// js/main.js
import { dbSintomas, dbVacunas } from './constants.js';
import { initTheme, enfocarElementoSeguro, mostrarLoader, ocultarLoader, abrirVisorPdf, debeUsarVisorPdf } from './ui.js';
import { setupAutoSave, saveFormData, loadFormData, desbloquearInicializacion } from './storage.js';
import { obtenerFechaLocalISO, dividirNombreEnCuatro, parsearBloquePacienteAS400, parsearSignosVitalesAS400, parsearFechaISOEstricta } from './epiUtils.js';
import { initData, initApiListeners } from './api.js';
import { 
  toggleElementos, toggleExposicion, validarProcedenciaAgua, 
  actualizarGeneroDropdowns, actualizarEstadoEmbarazo, 
  toggleLaboratorio, forzarCalculoDias, sincronizarNombreMadreYContacto,
  toggleLugarProbable
} from './formLogic.js';

// 1. IMPORTAMOS LA FUNCIÓN DE LA NUBE
import { initCloudAuth } from './cloud.js';
import { abrirMiNubeDrive, verificarArchivoCompartidoPWA } from './driveNube.js';

// 2. IMPORTAMOS FUNCIONES SPPAT, MÉDICOS, CATÁLOGO RX Y EXPORTACIÓN
import {
  configurarAutocompletadoMedicos,
  abrirGestionMedicos,
  registrarMedicoAlExportar,
  sincronizarMedicosNube,
  registrarBarraSugeridosMedicos,
  refrescarUiMedicosActivos,
  desglosarNombreMedicoCompleto,
  obtenerEstablecimientoActivo,
  obtenerInstitucionActiva,
  obtenerMedicos,
  buscarMejorMedicoAs400,
  validarCedulaEcuatoriana,
  validarFormatoCedulaPaciente
} from './medicos.js';
import { buscarMedicamentosEmergencia, VIAS_TRATAMIENTO_GENERAL, POSOLOGIAS_TRATAMIENTO_GENERAL } from './medsEmergencia.js';
import {
  obtenerCatalogoRxCompleto,
  formatearEstudioRx,
  guardarEstudioRxPersonalizado,
  eliminarEstudioRxPersonalizado,
  sincronizarCatalogoRxNube,
  asegurarTarifarioImagen,
  buscarEstudiosImagen,
  obtenerChipsRapidosRx
} from './rxCatalog.js';
import {
  recopilarDatosSppat,
  generarExpedienteSppatBlob,
  generarSoloEpicrisisDesdeSppatBlob,
  recopilarDatosF008,
  generarPdfSolo008Blob,
  parseTratamientoLineas
} from './sppat.js';
import { generarExcelSolo008Blob } from './form008Excel.js';
import { descargarFichaSegura } from './api.js';
import {
  descargarEpicrisisSegura,
  inicializarEventosEpicrisis,
  cargarCatalogoCie10Local,
  configurarAutocompleteInput,
  desglosarNombreMedico
} from './epicrisis.js';
import { inicializarContador, registrarFichaGenerada, mostrarModalEstadisticas } from './counter.js';
import { inicializarModuloDerivacion, inicializarCedulasSppat, obtenerFilasCedulasSppatParaPdf } from './derivacionUi.js';
import { iniciarVistaCapturaMovil } from './capturaMovil.js';

// Inicializar configuración base
initTheme();
setupAutoSave();
initApiListeners();
inicializarContador();

// 2. INICIAMOS LA SESIÓN EN LA NUBE
initCloudAuth();

// ==========================================
// INYECCIÓN DINÁMICA DE SÍNTOMAS Y VACUNAS
// ==========================================
function inicializarCheckboxes() {
  const generarHTML = (arr, claseExtra, disabled = false) => arr.map(item => `
    <div class="${claseExtra.includes('chk-vac') ? 'col-6 col-md-2' : 'form-check'}${!claseExtra.includes('chk-vac') && disabled ? ' disabled-block' : ''}">
      ${claseExtra.includes('chk-vac') ? `<div class="form-check${disabled ? ' disabled-block' : ''}">` : ''}
      <input class="form-check-input ${claseExtra} save-state" type="checkbox" id="${item.id}" ${disabled ? 'disabled' : ''}>
      <label class="form-check-label" for="${item.id}">${item.label}</label>
      ${claseExtra.includes('chk-vac') ? '</div>' : ''}
    </div>
  `).join('');

  const contResp = document.getElementById('cont-sint-resp');
  const contGen = document.getElementById('cont-sint-gen');
  const contNeuro = document.getElementById('cont-sint-neuro');
  const contBaja = document.getElementById('cont-sint-baja');
  const contVac = document.getElementById('cont-vacunas');

  if(contResp) contResp.insertAdjacentHTML('beforeend', generarHTML(dbSintomas.resp, 'chk-sin'));
  if(contGen) contGen.insertAdjacentHTML('beforeend', generarHTML(dbSintomas.gen, 'chk-sin'));
  if(contNeuro) contNeuro.insertAdjacentHTML('beforeend', generarHTML(dbSintomas.neuro, 'chk-sin'));
  if(contBaja) contBaja.insertAdjacentHTML('beforeend', generarHTML(dbSintomas.baja, 'chk-sin'));
  if(contVac) contVac.insertAdjacentHTML('beforeend', generarHTML(dbVacunas, 'chk-vac', true));
}
inicializarCheckboxes();

// ==========================================
// FILTROS DE INPUTS (MAYÚSCULAS Y NÚMEROS)
// ==========================================
document.addEventListener('input', function(e) {
  if ((e.target.tagName === 'INPUT' && e.target.type === 'text') || e.target.tagName === 'TEXTAREA') {
    if (!e.target.classList.contains('decimal-input')) {
        const upper = e.target.value.toUpperCase();
        if (e.target.value !== upper) {
          let start = e.target.selectionStart; let end = e.target.selectionEnd;
          e.target.value = upper;
          try { e.target.setSelectionRange(start, end); } catch(err) {}
        }
    }
  }
  if ((e.target.type === 'tel' || e.target.classList.contains('numeric-input')) && !e.target.classList.contains('decimal-input')) {
    let val = e.target.value;
    if (/\D/.test(val)) e.target.value = val.replace(/\D/g, '');
  }
  if (e.target.classList.contains('decimal-input')) {
    let val = e.target.value;
    if (/[^\d.,]/.test(val)) e.target.value = val.replace(/[^\d.,]/g, '');
  }
});

document.addEventListener('paste', function(e) {
  if ((e.target.type === 'tel' || e.target.classList.contains('numeric-input')) && !e.target.classList.contains('decimal-input')) {
    setTimeout(() => { e.target.value = e.target.value.replace(/\D/g, ''); }, 0);
  }
  if (e.target.classList.contains('decimal-input')) {
    setTimeout(() => { e.target.value = e.target.value.replace(/[^\d.,]/g, ''); }, 0);
  }
  if (((e.target.tagName === 'INPUT' && e.target.type === 'text') || e.target.tagName === 'TEXTAREA') && !e.target.classList.contains('decimal-input')) {
    setTimeout(() => {
      const upper = e.target.value.toUpperCase();
      if (e.target.value !== upper) {
        let start = e.target.selectionStart; let end = e.target.selectionEnd;
        e.target.value = upper;
        try { e.target.setSelectionRange(start, end); } catch(err) {}
      }
    }, 0);
  }
});

// Quitamos 'cedula' de aquí porque ahora tiene validación propia
const criticalFields = ['primer_apellido', 'primer_nombre', 'institucion', 'establecimiento'];
criticalFields.forEach(id => {
  const el = document.getElementById(id);
  if(el) {
    el.addEventListener('blur', function() {
      if(!this.value || !this.value.trim()) this.classList.add('input-error');
      else this.classList.remove('input-error');
    });
    el.addEventListener('change', function() {
      if(this.value && this.value.trim()) this.classList.remove('input-error');
    });
  }
});

// ==========================================
// VALIDACIÓN INTELIGENTE: CÉDULA/EXTRANJEROS
// ==========================================
function setupValidacionCedula() {
  const cedulaInput = document.getElementById('cedula');
  const nacionalidadInput = document.getElementById('nacionalidad');
  if (!cedulaInput || !nacionalidadInput) return;
  const labelCedula = document.getElementById('lblCedulaCampo') || cedulaInput.previousElementSibling;
  
  let typingTimer;
  let ultimaCedulaAutocompletada = '';
  const doneTypingInterval = 800; // 800ms de inactividad para validar

  const tipoDocF008El = document.getElementById('f008_tipo_doc');

  function obtenerTipoDocActivo() {
    if (window.modoAppActual === 'f008' && tipoDocF008El) {
      return (tipoDocF008El.value || 'CC/CI').toUpperCase();
    }
    return 'CC/CI';
  }

  function sincronizarModoInputCedula() {
    const nac = nacionalidadInput.value.trim().toUpperCase();
    const tipoDoc = obtenerTipoDocActivo();
    const esCedulaEc = (tipoDoc === 'CC/CI') && (nac === 'ECUATORIANA' || nac === '');
    if (esCedulaEc) {
      // Se permite más de 10 dígitos momentáneamente para que pueda ver el error si se pasa
      cedulaInput.setAttribute('maxlength', '15');
      cedulaInput.setAttribute('type', 'tel');
      if (!cedulaInput.classList.contains('numeric-input')) cedulaInput.classList.add('numeric-input');
    } else {
      cedulaInput.setAttribute('maxlength', '20');
      cedulaInput.setAttribute('type', 'text');
      cedulaInput.classList.remove('numeric-input');
    }
  }

  function ejecutarValidacion() {
    sincronizarModoInputCedula();
    const nac = nacionalidadInput.value.trim().toUpperCase();
    const tipoDoc = obtenerTipoDocActivo();
    const val = cedulaInput.value.trim();

    if (window.modoAppActual === 'f008' && tipoDoc !== 'CC/CI') {
      if (tipoDoc === 'SD') {
        cedulaInput.classList.remove('input-error');
        tipoDocF008El?.style.setProperty('color', 'var(--apple-text)');
      } else if (val.length === 0) {
        cedulaInput.classList.add('input-error');
        tipoDocF008El?.style.setProperty('color', 'var(--apple-red)');
      } else {
        cedulaInput.classList.remove('input-error');
        tipoDocF008El?.style.setProperty('color', 'var(--apple-blue)');
      }
      return;
    }

    if (nac === 'ECUATORIANA' || nac === '') {
      if (val.length === 0) {
        cedulaInput.classList.add('input-error');
        if (labelCedula) {
          labelCedula.innerText = 'Cédula (Requerida):';
          labelCedula.style.color = 'var(--apple-red)';
        }
        tipoDocF008El?.style.setProperty('color', 'var(--apple-red)');
      } else if (val.length !== 10 || !validarFormatoCedulaPaciente(val)) {
        cedulaInput.classList.add('input-error');
        if (labelCedula) {
          labelCedula.innerText = 'Cédula (Inválida):';
          labelCedula.style.color = 'var(--apple-red)';
        }
        tipoDocF008El?.style.setProperty('color', 'var(--apple-red)');
      } else {
        cedulaInput.classList.remove('input-error');
        if (labelCedula) {
          labelCedula.innerText = 'Cédula (Válida):';
          labelCedula.style.color = 'var(--apple-blue)';
        }
        tipoDocF008El?.style.setProperty('color', 'var(--apple-blue)');
        if (val !== ultimaCedulaAutocompletada && typeof window.buscarPacientePorCedulaCache === 'function') {
          ultimaCedulaAutocompletada = val;
          window.buscarPacientePorCedulaCache(val).then((encontrado) => {
            if (encontrado && document.getElementById('cedula')?.value?.trim() === val) {
              aplicarDatosPacienteAutocompletado(encontrado, 'CACHE');
            }
          }).catch(() => {});
        }
      }
    } else {
      if (val.length === 0) {
        cedulaInput.classList.add('input-error');
        if (labelCedula) {
          labelCedula.innerText = 'Identificación (Requerida):';
          labelCedula.style.color = 'var(--apple-red)';
        }
      } else {
        cedulaInput.classList.remove('input-error');
        if (labelCedula) {
          labelCedula.innerText = 'Identificación (Extranjero):';
          labelCedula.style.color = 'var(--apple-blue)';
        }
      }
    }
  }

  function onInputHandler() {
    sincronizarModoInputCedula();
    const nac = nacionalidadInput.value.trim().toUpperCase();
    if (cedulaInput.value.trim().length < 10) {
      ultimaCedulaAutocompletada = '';
    }

    // Estado Neutral mientras escribe
    cedulaInput.classList.remove('input-error');
    if (labelCedula) {
      labelCedula.innerText = (nac === 'ECUATORIANA' || nac === '') ? 'Cédula:' : 'Identificación:';
      labelCedula.style.color = 'var(--apple-label)';
    }

    // Reiniciamos el temporizador
    clearTimeout(typingTimer);
    typingTimer = setTimeout(ejecutarValidacion, doneTypingInterval);
  }

  sincronizarModoInputCedula();
  window.sincronizarModoInputCedula = sincronizarModoInputCedula;

  // Eventos
  cedulaInput.addEventListener('input', onInputHandler);
  cedulaInput.addEventListener('blur', () => {
      clearTimeout(typingTimer);
      ejecutarValidacion(); // Valida de golpe al cambiar de celda
  });
  tipoDocF008El?.addEventListener('change', () => {
      clearTimeout(typingTimer);
      ejecutarValidacion();
  });
  
  nacionalidadInput.addEventListener('input', () => {
     onInputHandler();
     ejecutarValidacion();
  });
  
  setTimeout(() => {
     if(cedulaInput.value.trim().length > 0) ejecutarValidacion();
  }, 500);

  // Detectar pegado directo de pantalla AS400 en Cédula o Apellidos/Nombres (solo IESS)
  [cedulaInput, document.getElementById('paciente_nombre_completo')].forEach(el => {
    if (!el) return;
    el.addEventListener('paste', (e) => {
      if (document.body?.dataset.esIess !== '1') return;
      const txtPegado = e.clipboardData?.getData('text') || '';
      const parsed = parsearBloquePacienteAS400(txtPegado);
      if (parsed) {
        e.preventDefault();
        if (parsed.cedula) ultimaCedulaAutocompletada = parsed.cedula;
        aplicarDatosPacienteAutocompletado(parsed, 'AS400');
      }
    });
  });
}

async function aplicarDatosPacienteAutocompletado(datos, origen = 'AS400') {
  if (!datos) return false;
  const normNom = (datos.nombreCompleto || datos.paciente_nombre_completo || [
    datos.primerApellido || datos.primer_apellido,
    datos.segundoApellido || datos.segundo_apellido,
    datos.primerNombre || datos.primer_nombre,
    datos.segundoNombre || datos.segundo_nombre
  ].filter(Boolean).join(' ')).trim().toUpperCase();

  const ced = String(datos.cedula || '').trim();
  const hc = String(datos.historiaClinica || datos.historia_clinica || '').trim();
  const fNac = String(datos.fechaNacimiento || datos.fecha_nacimiento || '').trim();
  const sexo = String(datos.sexo || '').trim().toUpperCase();
  const tel = String(datos.telefono || '').trim();
  const nac = String(datos.nacionalidad || '').trim().toUpperCase();
  const dir = String(datos.direccion || '').trim().toUpperCase();
  const prov = String(datos.prov_residencia || '').trim().toUpperCase();
  const cant = String(datos.canton_residencia || '').trim().toUpperCase();
  const parr = String(datos.parroquia_residencia || '').trim().toUpperCase();

  const curNom = (document.getElementById('paciente_nombre_completo')?.value || '').trim().toUpperCase();
  const curFnac = (document.getElementById('fecha_nacimiento')?.value || '').trim();
  const hayOtroPaciente =
    (curNom && normNom && curNom !== normNom) ||
    (curFnac && fNac && curFnac !== fNac);

  if (hayOtroPaciente && typeof Swal !== 'undefined') {
    const { isConfirmed } = await Swal.fire({
      title: 'Ya hay datos ingresados',
      text: `Se encontraron datos (${normNom || ced}). ¿Deseas reemplazar los campos actuales del paciente?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, reemplazar',
      cancelButtonText: 'Mantener actuales',
      confirmButtonColor: 'var(--apple-blue)'
    });
    if (!isConfirmed) return false;
  }

  // Si se reemplaza a un paciente anterior, limpiar campos demográficos previos para evitar mezcla de datos
  if (hayOtroPaciente) {
    [
      'historia_clinica', 'paciente_nombre_completo', 'primer_apellido', 'segundo_apellido',
      'primer_nombre', 'segundo_nombre', 'fecha_nacimiento', 'sexo', 'estado_civil', 'etnia',
      'escolaridad', 'estado_nivel_educacion', 'tipo_empresa_trabajo', 'ocupacion', 'telefono',
      'nacionalidad', 'direccion', 'f008_calle_principal', 'f008_calle_secundaria', 'f008_referencia_dir',
      'sppat_calle_principal', 'sppat_calle_secundaria', 'sppat_referencia_dir',
      'edad_epicrisis', 'condicion_edad_epicrisis'
    ].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const fNacPrev = document.getElementById('fecha_nacimiento');
    if (fNacPrev) delete fNacPrev.dataset.lastEdadFnac;
  }

  const setIfVal = (id, val) => {
    if (!val) return;
    const el = document.getElementById(id);
    if (el) {
      el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  if (ced) {
    const elCed = document.getElementById('cedula');
    if (elCed) {
      elCed.value = ced;
      elCed.classList.remove('input-error');
      const lbl = document.getElementById('lblCedulaCampo');
      if (lbl) { lbl.innerText = 'Cédula (Válida):'; lbl.style.color = 'var(--apple-blue)'; }
      const tdEl = document.getElementById('f008_tipo_doc');
      if (tdEl && modoAppActual === 'f008') {
        if (origen === 'AS400') tdEl.value = 'CC/CI';
        tdEl.style.color = 'var(--apple-blue)';
      }
      window.sincronizarModoInputCedula?.();
    }
  }
  setIfVal('historia_clinica', hc);
  if (normNom) {
    setIfVal('paciente_nombre_completo', normNom);
  }
  if (datos.primerApellido || datos.primer_apellido) {
    const p1 = (datos.primerApellido || datos.primer_apellido || '').toUpperCase();
    const p2 = (datos.segundoApellido || datos.segundo_apellido || '').toUpperCase();
    const n1 = (datos.primerNombre || datos.primer_nombre || '').toUpperCase();
    const n2 = (datos.segundoNombre || datos.segundo_nombre || '').toUpperCase();
    if (p1) document.getElementById('primer_apellido').value = p1;
    if (document.getElementById('segundo_apellido')) document.getElementById('segundo_apellido').value = p2;
    if (n1 && document.getElementById('primer_nombre')) document.getElementById('primer_nombre').value = n1;
    if (document.getElementById('segundo_nombre')) document.getElementById('segundo_nombre').value = n2;
    window.sincronizarNombresUnificadosAlCargar?.();
  }
  const asignarSelectTolerante = (id, rawVal) => {
    const valStr = String(rawVal || '').trim();
    if (!valStr) return;
    const sel = document.getElementById(id);
    if (!sel) return;
    const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
    const targetNorm = norm(valStr);
    sel.value = valStr.toUpperCase();
    if (norm(sel.value) !== targetNorm) {
      const opt = Array.from(sel.options || []).find(o => {
        const oNorm = norm(o.value);
        if (!oNorm) return false;
        if (oNorm === targetNorm) return true;
        // Tolerar género SOLTERO/SOLTERA, CASADO/CASADA, MESTIZO/MESTIZA si cambió el orden
        return oNorm.slice(0, -1) === targetNorm.slice(0, -1) && oNorm.length >= 5 && targetNorm.length === oNorm.length;
      });
      if (opt) sel.value = opt.value;
    }
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  };

  if (sexo === 'MASCULINO' || sexo === 'FEMENINO') setIfVal('sexo', sexo);
  if (datos.estado_civil) asignarSelectTolerante('estado_civil', datos.estado_civil);
  if (datos.etnia) asignarSelectTolerante('etnia', datos.etnia);
  if (datos.escolaridad) asignarSelectTolerante('escolaridad', datos.escolaridad);
  if (datos.estado_nivel_educacion) asignarSelectTolerante('estado_nivel_educacion', datos.estado_nivel_educacion);
  if (datos.tipo_empresa_trabajo) setIfVal('tipo_empresa_trabajo', String(datos.tipo_empresa_trabajo).trim().toUpperCase());
  if (datos.ocupacion) setIfVal('ocupacion', String(datos.ocupacion).trim().toUpperCase());
  setIfVal('fecha_nacimiento', fNac);
  if (datos.edad || datos.condicionEdad || datos.condicion_edad) {
    const elEdadEp = document.getElementById('edad_epicrisis');
    const elCondEp = document.getElementById('condicion_edad_epicrisis');
    if (elEdadEp && datos.edad) {
      elEdadEp.value = String(datos.edad).trim();
      elEdadEp.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const condRaw = (datos.condicionEdad || datos.condicion_edad || '').toUpperCase();
    if (elCondEp && ['A', 'M', 'D', 'H'].includes(condRaw)) {
      elCondEp.value = condRaw;
      elCondEp.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  if (tel) setIfVal('telefono', tel);
  if (nac) setIfVal('nacionalidad', nac);
  if (prov) {
    const provEl = document.getElementById('prov_residencia');
    if (provEl) {
      provEl.value = prov;
      provEl.dispatchEvent(new Event('change', { bubbles: true }));
      if (cant) {
        const cantEl = document.getElementById('canton_residencia');
        if (cantEl) {
          cantEl.value = cant;
          cantEl.dispatchEvent(new Event('change', { bubbles: true }));
          if (parr) setIfVal('parroquia_residencia', parr);
        }
      }
    }
  }
  if (modoAppActual === 'f008' || modoAppActual === 'sppat') {
    const prefDir = modoAppActual === 'f008' ? 'f008' : 'sppat';
    const c1 = (datos.calle_principal || '').trim().toUpperCase();
    const c2 = (datos.calle_secundaria || '').trim().toUpperCase();
    const refD = (datos.referencia_dir || '').trim().toUpperCase();
    if (c1 || c2 || refD) {
      if (c1) setIfVal(`${prefDir}_calle_principal`, c1);
      if (c2) setIfVal(`${prefDir}_calle_secundaria`, c2);
      if (refD) setIfVal(`${prefDir}_referencia_dir`, refD);
    } else if (dir) {
      setIfVal(`${prefDir}_calle_principal`, dir);
    }
  } else if (dir) {
    setIfVal('direccion', dir);
  }

  let medicoAs400NoGuardado = '';
  if (origen === 'AS400') {
    // Fecha y hora SOLO de atención (nunca fecha/hora de accidente o evento)
    if (datos.fechaAtencion) {
      setIfVal('fecha_atencion', datos.fechaAtencion);
      if (document.getElementById('epicrisis_med1_periodo_desde')) {
        setIfVal('epicrisis_med1_periodo_desde', datos.fechaAtencion);
      }
      if (document.getElementById('epicrisis_resp_fecha')) {
        setIfVal('epicrisis_resp_fecha', datos.fechaAtencion);
      }
    }
    if (datos.horaAtencion) {
      const hFmt = String(datos.horaAtencion).slice(0, 5);
      setIfVal('epicrisis_resp_hora', hFmt);
      setIfVal('f008_hora_atencion', hFmt);
      setIfVal('sppat_hora_atencion', hFmt);
    }

    // Médico desde línea "Médico...:" (autocompleta especialidad si coincide en Médicos Frecuentes / nube)
    if (datos.medicoNombre || datos.medicoCedula) {
      const estabActual = obtenerEstablecimientoActivo();
      let listaMeds = [];
      try { listaMeds = obtenerMedicos(estabActual, { incluirTodos: true }) || []; } catch (_) {}
      let { match: medMatch, matchValido: medMatchValido } = buscarMejorMedicoAs400(listaMeds, {
        medicoNombre: datos.medicoNombre,
        medicoCedula: datos.medicoCedula
      });

      // Si no está completo en caché local y hay conexión, sincronizar con la nube antes de avisar
      if (!medMatchValido && (typeof navigator === 'undefined' || navigator.onLine)) {
        try {
          await sincronizarMedicosNube(estabActual, obtenerInstitucionActiva());
          listaMeds = obtenerMedicos(estabActual, { incluirTodos: true }) || [];
          const retry = buscarMejorMedicoAs400(listaMeds, {
            medicoNombre: datos.medicoNombre,
            medicoCedula: datos.medicoCedula
          });
          medMatch = retry.match;
          medMatchValido = retry.matchValido;
        } catch (_) {}
      }

      // Priorizar los datos completos guardados en la nube (el AS400 suele recortar cédula a 8 dígitos y nombres largos)
      const elegido = medMatchValido || medMatch;
      const medFull = (elegido?.nombreCompleto || datos.medicoNombre || '').trim().toUpperCase();
      const medDoc = (elegido?.cedula || elegido?.registroMsp || datos.medicoCedula || '').trim();
      const medEsp = (elegido?.especialidad || elegido?.cargo || '').trim().toUpperCase();
      const pNom = (elegido?.primerNombre || datos.medicoPrimerNombre || '').trim().toUpperCase();
      const sNom = (elegido?.segundoNombre || datos.medicoSegundoNombre || '').trim().toUpperCase();
      const pApe = (elegido?.primerApellido || datos.medicoPrimerApellido || '').trim().toUpperCase();
      const sApe = (elegido?.segundoApellido || datos.medicoSegundoApellido || '').trim().toUpperCase();

      const medDocDigits = medDoc.replace(/\D/g, '');
      const medicoConfirmadoEnNube = Boolean(medMatchValido && validarCedulaEcuatoriana(medDocDigits) && medEsp);
      if (!medicoConfirmadoEnNube) {
        medicoAs400NoGuardado = medFull || medDoc || (datos.medicoNombre || datos.medicoCedula || '').trim().toUpperCase();
      }

      // Suprimir popup de autocompletado mientras llenamos campos del médico programáticamente
      const setMedSilent = (id, val, forceEmpty = false) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (!val && !forceEmpty) return;
        el.dataset.suppressMedAc = '1';
        try {
          el.value = val;
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } finally {
          setTimeout(() => { delete el.dataset.suppressMedAc; }, 80);
        }
      };

      const cerrarMenusMed = () => {
        document.querySelectorAll('.medicos-autocomplete-menu, .cie10-autocomplete-menu, .medicos-autocomplete-dropdown, .medico-dropdown, .autocomplete-medicos').forEach(dd => {
          dd.style.display = 'none';
          if (dd.classList.contains('medicos-autocomplete-menu')) dd.innerHTML = '';
        });
      };

      if (modoAppActual === 'epicrisis' || modoAppActual === 'derivacion') {
        if (pNom) setMedSilent('epicrisis_med1_primer_nombre', pNom);
        setMedSilent('epicrisis_med1_segundo_nombre', sNom, true);
        if (pApe) setMedSilent('epicrisis_med1_primer_ape', pApe);
        setMedSilent('epicrisis_med1_segundo_ape', sApe, true);
        if (medFull) setMedSilent('epicrisis_med1_nombre', medFull);
        if (medDoc) setMedSilent('epicrisis_med1_doc', medDoc);
        if (medEsp) setMedSilent('epicrisis_med1_esp', medEsp);
      } else if (modoAppActual === 'f008') {
        _sincronizandoMedPrefix.f008 = true;
        try {
          if (pNom) setMedSilent('f008_med_primer_nombre', pNom);
          setMedSilent('f008_med_segundo_nombre', sNom, true);
          if (pApe) setMedSilent('f008_med_primer_ape', pApe);
          setMedSilent('f008_med_segundo_ape', sApe, true);
          if (medFull) setMedSilent('f008_medico_nombre', medFull);
          if (medDoc) setMedSilent('f008_medico_cedula', medDoc);
          if (medEsp) setMedSilent('f008_medico_esp', medEsp);
        } finally {
          _sincronizandoMedPrefix.f008 = false;
        }
      } else if (modoAppActual === 'sppat') {
        _sincronizandoMedPrefix.sppat = true;
        _sincronizandoMedicoSppat = true;
        try {
          if (pNom) setMedSilent('sppat_med_primer_nombre', pNom);
          setMedSilent('sppat_med_segundo_nombre', sNom, true);
          if (pApe) setMedSilent('sppat_med_primer_ape', pApe);
          setMedSilent('sppat_med_segundo_ape', sApe, true);
          if (medFull) setMedSilent('sppat_medico_nombre', medFull);
          if (medDoc) setMedSilent('sppat_medico_cedula', medDoc);
          if (medEsp) setMedSilent('sppat_medico_esp', medEsp);
        } finally {
          _sincronizandoMedPrefix.sppat = false;
          _sincronizandoMedicoSppat = false;
        }
      } else {
        if (medFull) setMedSilent('medico_tratante', medFull);
        if (medEsp) setMedSilent('medico_cargo', medEsp);
      }

      cerrarMenusMed();
      setTimeout(cerrarMenusMed, 0);
      if (medicoConfirmadoEnNube && document.activeElement && /med|medico_tratante/i.test(document.activeElement.id || '')) {
        try { document.activeElement.blur(); } catch (_) {}
      }
      window._ultimoMedicoConfirmadoAs400 = medicoConfirmadoEnNube ? medFull : '';
    }
  }
  actualizarBadgeEdad();
  saveFormData(modoAppActual === 'derivacion' ? 'epicrisis' : modoAppActual);

  if (typeof Swal !== 'undefined') {
    if (medicoAs400NoGuardado) {
      const medEsc = medicoAs400NoGuardado.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const targetMedId = (modoAppActual === 'epicrisis' || modoAppActual === 'derivacion')
        ? 'epicrisis_med1_doc'
        : (modoAppActual === 'f008'
            ? 'f008_medico_cedula'
            : (modoAppActual === 'sppat' ? 'sppat_medico_cedula' : 'medico_tratante'));
      setTimeout(() => {
        Swal.fire({
          icon: 'warning',
          title: 'Corrige los datos del médico',
          html: `<b>${medEsc}</b> no está guardado con datos completos en la nube.<br><br>` +
                `El AS400 <b>no da la cédula completa</b> y a veces <b>los nombres se cortan</b>. Por favor verifica y corrige su <b>cédula de 10 dígitos, nombre completo y especialidad</b>.`,
          confirmButtonText: 'Corregir médico',
          confirmButtonColor: 'var(--apple-blue)',
          allowOutsideClick: false
        }).then(() => {
          const elMed = document.getElementById(targetMedId);
          if (elMed) enfocarElementoSeguro(elMed);
        });
      }, 180);
    } else {
      const confMed = window._ultimoMedicoConfirmadoAs400;
      setTimeout(() => {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: origen === 'AS400'
            ? (confMed ? `Datos AS400 listos · Médico confirmado (${confMed})` : 'Datos importados desde AS400')
            : 'Paciente autocompletado',
          showConfirmButton: false,
          timer: confMed ? 2600 : 1900
        });
      }, 120);
    }
  }
  return true;
}

export async function abrirModalPegarAs400Paciente() {
  if (typeof Swal === 'undefined') return;
  const { value: texto } = await Swal.fire({
    title: 'Pegar datos desde AS400',
    input: 'textarea',
    inputPlaceholder: 'Pega aquí el encabezado del AS400 (Paciente.: ..., H.C.: ..., Género ..., F.Nac ..., Médico...: MT... CI NOMBRE F: YYYY/MM/DD HH:MM)',
    inputAttributes: { rows: 6, style: 'font-family: monospace; font-size: 0.78rem;' },
    showCancelButton: true,
    confirmButtonText: 'Rellenar datos',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--apple-blue)',
    didOpen: () => {
      setTimeout(() => Swal.getInput()?.focus(), 120);
    }
  });
  if (!texto) return;
  const parsed = parsearBloquePacienteAS400(texto);
  if (!parsed) {
    Swal.fire({
      icon: 'warning',
      title: 'Formato no reconocido',
      text: 'No se detectaron etiquetas de filiación AS400 (Paciente.:, H.C.:, Género, F.Nac).',
      confirmButtonColor: 'var(--apple-blue)'
    });
    return;
  }
  await aplicarDatosPacienteAutocompletado(parsed, 'AS400');
}

// ==========================================
// LISTENERS PRINCIPALES DE CARGA (DOMContentLoaded)
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  // Detectar si se abrió desde un celular/tablet para ocultar avisos de QR "subir desde el celular"
  try {
    const esMovil = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
      || (window.matchMedia && window.matchMedia('(pointer: coarse) and (max-width: 900px)').matches);
    if (esMovil) document.body.classList.add('es-dispositivo-movil');
  } catch (_) {}

  // Si la URL trae ?captura=<token>, abrir vista mínima móvil para enviar fotos a la PC en vivo
  try {
    const params = new URLSearchParams(window.location.search || '');
    const tokenCaptura = (params.get('captura') || '').trim();
    if (tokenCaptura) {
      iniciarVistaCapturaMovil(tokenCaptura);
      return;
    }
  } catch (_) {}

  // Iniciamos Validación de Cédula
  setupValidacionCedula();
  const expNinguno = document.getElementById('exp_ninguno');
  if(expNinguno) toggleExposicion(expNinguno.checked);

  mostrarLoader("Cargando base de datos local...");
  fetch('catalogos.json')
    .then(response => response.text())
    .then(dataStr => {
      try { initData(dataStr); } catch (err) {
        desbloquearInicializacion();
        ocultarLoader();
        document.body.innerHTML = `<div class="container mt-5 text-center"><h3 class="text-danger">Error de formato</h3><textarea class="form-control" style="height: 300px; font-size: 12px;">${err.toString()}</textarea></div>`;
      }
    })
    .catch(err => {
      desbloquearInicializacion();
      ocultarLoader(); Swal.fire('Error', 'No se pudo cargar el archivo de catálogos local.', 'error');
    });

  // ALERTAS EN CASCADA
  function bindCascadeAlert(childId, parentId, msg) {
    const child = document.getElementById(childId);
    if (child) {
      let startY = 0;
      child.addEventListener('touchstart', function(e) { startY = e.touches[0].clientY; }, {passive: true});
      const checkFn = function(e) {
        if (e.type === 'touchend') { const endY = e.changedTouches[0].clientY; if (Math.abs(endY - startY) >= 10) return; }
        const parent = document.getElementById(parentId);
        if (parent && !parent.value) {
          e.preventDefault(); child.blur();
          Swal.fire({icon: 'warning', title: 'Acción requerida', text: msg, confirmButtonColor: 'var(--apple-blue)'}).then(() => enfocarElementoSeguro(parent)); 
        }
      };
      child.addEventListener('mousedown', checkFn); child.addEventListener('touchend', checkFn, {passive: false});
    }
  }
  bindCascadeAlert('establecimiento', 'institucion', 'Primero debe seleccionar una Institución.');
  bindCascadeAlert('canton_residencia', 'prov_residencia', 'Primero debe seleccionar la Provincia de Residencia.');
  bindCascadeAlert('parroquia_residencia', 'canton_residencia', 'Primero debe seleccionar el Cantón de Residencia.');
  bindCascadeAlert('estado_civil', 'sexo', 'Primero debe seleccionar el Sexo del paciente.');
  bindCascadeAlert('etnia', 'sexo', 'Primero debe seleccionar el Sexo del paciente.');

  // ALERTAS EN TABLA DE CONTACTOS
  const tablaContactos = document.getElementById('tablaContactos');
  if (tablaContactos) {
    let startY = 0;
    tablaContactos.addEventListener('touchstart', function(e) { startY = e.touches[0].clientY; }, {passive: true});
    const checkTablaFn = function(e) {
      if (e.type === 'touchend') { const endY = e.changedTouches[0].clientY; if (Math.abs(endY - startY) >= 10) return; }
      if (e.target.classList.contains('c-relacion')) {
        const row = e.target.closest('tr'); const sexoSel = row.querySelector('.c-sexo');
        if (sexoSel && !sexoSel.value) {
          e.preventDefault(); e.target.blur();
          Swal.fire({icon: 'warning', title: 'Acción requerida', text: 'Primero debe seleccionar el Sexo del contacto.', confirmButtonColor: 'var(--apple-blue)'}).then(() => enfocarElementoSeguro(sexoSel)); 
        }
      }
    };
    tablaContactos.addEventListener('mousedown', checkTablaFn); tablaContactos.addEventListener('touchend', checkTablaFn, {passive: false});
  }

  // Radios seleccionables desmarcables con un segundo clic (deja el grupo en blanco)
  const radiosDeseleccionables = 'input[type="radio"].form-check-input, input[type="radio"].tb-mini-radio';
  const resolverRadioObjetivo = (target) => {
    if (!target) return null;
    if (target.matches?.(radiosDeseleccionables)) return target;
    const lbl = target.closest?.('label[for]');
    if (lbl) {
      const ref = document.getElementById(lbl.getAttribute('for'));
      if (ref && ref.matches?.(radiosDeseleccionables)) return ref;
    }
    return null;
  };
  document.addEventListener('pointerdown', (e) => {
    const r = resolverRadioObjetivo(e.target);
    if (r) r.dataset.wasChecked = r.checked ? '1' : '0';
  }, true);
  document.addEventListener('click', (e) => {
    const r = resolverRadioObjetivo(e.target);
    if (!r || r.disabled) return;
    if (r.dataset.wasChecked === '1') {
      // Solo preventDefault si se hizo clic sobre el <label> (evita doble disparo al input);
      // si se clicó directo sobre <input type="radio">, NO prevenir default o Chromium revertirá checked=false.
      if (e.target !== r) e.preventDefault();
      r.checked = false;
      r.dataset.wasChecked = '0';
      r.dispatchEvent(new Event('change', { bubbles: true }));
      saveFormData(modoAppActual);
    }
  });

  // ACORDEÓN SCROLL (anclaje síncrono sin salto cuando colapsa una sección superior + foco suave solo si queda fuera de vista)
  const registrarScrollAcordeon = (id) => {
    const container = document.getElementById(id);
    if (!container) return;
    let pendingAnchor = null;

    const anclarSinSalto = () => {
      if (!pendingAnchor) return;
      const { headerEl, preTop } = pendingAnchor;
      const postTop = headerEl.getBoundingClientRect().top;
      const delta = postTop - preTop;
      if (Math.abs(delta) > 0.5) {
        window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: 'instant' });
      }
    };

    container.addEventListener('show.bs.collapse', (e) => {
      if (e.defaultPrevented || !e.target.classList.contains('accordion-collapse')) return;
      // Solo gestionamos si este evento pertenece al acordeón actual
      if (e.target.closest('.accordion') !== container) return;
      const itemEl = e.target.closest('.accordion-item');
      const headerEl = itemEl?.querySelector('.accordion-header') || itemEl;
      if (!headerEl) return;
      pendingAnchor = {
        targetEl: e.target,
        headerEl,
        preTop: headerEl.getBoundingClientRect().top,
        tuvoCierreSuperior: Array.from(container.querySelectorAll('.accordion-collapse.show'))
          .some(ab => ab !== e.target && (ab.compareDocumentPosition(e.target) & Node.DOCUMENT_POSITION_FOLLOWING))
      };
    });

    container.addEventListener('hide.bs.collapse', (e) => {
      if (e.defaultPrevented || !pendingAnchor) return;
      if (e.target.closest('.accordion') !== container) return;
      queueMicrotask(anclarSinSalto);
    });

    container.addEventListener('hidden.bs.collapse', (e) => {
      if (!pendingAnchor) return;
      if (e.target.closest('.accordion') !== container) return;
      anclarSinSalto();
    });

    container.addEventListener('shown.bs.collapse', (e) => {
      if (!e.target.classList.contains('accordion-collapse')) return;
      if (e.target.closest('.accordion') !== container) return;
      const anchor = pendingAnchor;
      pendingAnchor = null;
      if (!anchor || anchor.targetEl !== e.target) return;

      const { headerEl, preTop } = anchor;
      const postTop = headerEl.getBoundingClientRect().top;
      const delta = postTop - preTop;
      if (Math.abs(delta) > 0.5) {
        window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: 'instant' });
      }

      // Solo desplazar suavemente si el encabezado quedó tapado arriba o demasiado abajo sin espacio para ver el contenido
      const header = document.querySelector('.glass-header');
      const headerOffset = header ? header.offsetHeight : 0;
      const currentTop = headerEl.getBoundingClientRect().top;
      const viewportH = window.innerHeight || 800;
      if (currentTop < headerOffset + 8 || currentTop > viewportH * 0.65) {
        const targetY = Math.max(0, window.scrollY + currentTop - headerOffset - 12);
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      }
    });
  };
  registrarScrollAcordeon('accordionFicha');
  registrarScrollAcordeon('accordionSppat');
  registrarScrollAcordeon('accordionF008');

  // Bloquear apertura de Epicrisis en SPPAT mientras el interruptor esté desactivado (debe correr antes o prevenir default)
  const collapseSppatEpi = document.getElementById('collapseSppatEpicrisis');
  if (collapseSppatEpi) {
    collapseSppatEpi.addEventListener('show.bs.collapse', (e) => {
      if (!document.getElementById('sppat_incluir_epicrisis')?.checked) {
        e.preventDefault();
      }
    });
  }

  // EVENTOS SUELTOS DE INPUTS DEPENDIENTES
  const sec5 = document.getElementById('sec5');
  if(sec5) {
    sec5.addEventListener('change', (e) => {
      if (e.target.classList.contains('chk-exp') && (e.target.id === 'exp_agua_suelo' || e.target.id === 'exp_alimentos')) validarProcedenciaAgua();
    });
  }

  document.querySelectorAll('input[name="rad_procedencia"]').forEach(r => {
    r.addEventListener('change', (e) => {
      const inpOtro = document.getElementById('procedencia_agua_otro');
      const esOtro = Boolean(e.target.checked && e.target.value === 'Otro');
      toggleElementos([inpOtro], esOtro);
      if (esOtro) inpOtro.focus(); else inpOtro.value = '';
    });
  });

  document.querySelectorAll('input[name="rad_tipo_exp"]').forEach(r => {
    r.addEventListener('change', (e) => {
      const inpOtro = document.getElementById('tipo_exposicion_otro');
      const esOtras = Boolean(e.target.checked && e.target.value === 'Otras');
      toggleElementos([inpOtro], esOtras);
      if (esOtras) inpOtro.focus(); else inpOtro.value = '';
    });
  });

  const selectSexo = document.getElementById('sexo');
  if(selectSexo) {
    selectSexo.addEventListener('change', () => {
      actualizarGeneroDropdowns();
      actualizarEstadoEmbarazo();
      if (document.getElementById('rep_relacion')?.value === 'ESPOSO/A' && document.getElementById('rep_en_contactos')?.checked) {
        sincronizarNombreMadreYContacto();
      }
    });
  }
  
  const selectEmb = document.getElementById('embarazada');
  if(selectEmb) selectEmb.addEventListener('change', () => actualizarEstadoEmbarazo());

  const hosp = document.getElementById('hospitalizado');
  if(hosp) {
    hosp.addEventListener('change', e => {
      const isYes = e.target.value === 'SI';
      const elRedPriv = document.getElementById('hospital_red_privada');
      toggleElementos([ document.getElementById('fecha_hosp'), document.getElementById('nombre_hospital'), document.getElementById('servicio_hosp'), elRedPriv, document.getElementById('ingreso_uci') ], isYes);
      if(!isYes) {
        document.getElementById('fecha_hosp').value = '';
        document.getElementById('nombre_hospital').value = '';
        document.getElementById('servicio_hosp').value = '';
        if (elRedPriv) elRedPriv.value = '';
        const elUci = document.getElementById('ingreso_uci');
        if (elUci) elUci.value = '';
      } else if (elRedPriv && !elRedPriv.value) {
        const instUp = (document.getElementById('institucion')?.value || '').toUpperCase();
        elRedPriv.value = instUp.includes('PRIV') ? 'SI' : 'NO';
      }
    });
  }

  document.querySelectorAll('input[name="cond_egreso"]').forEach(r => {
    r.addEventListener('change', e => {
      const esFallecido = Boolean(e.target.checked && e.target.value === 'FALLECIDO');
      toggleElementos([document.getElementById('fecha_fallecimiento')], esFallecido);
      if (!esFallecido) document.getElementById('fecha_fallecimiento').value = '';
    });
  });

  const antVac = document.getElementById('antecedente_vacunal');
  if(antVac) {
    antVac.addEventListener('change', e => {
      const isSi = e.target.value === 'SI';
      toggleElementos(document.querySelectorAll('.vac-f'), isSi); toggleElementos(document.querySelectorAll('.chk-vac'), isSi);
      if(!isSi){ document.querySelectorAll('.vac-f:not(select)').forEach(el => el.value = ''); document.querySelectorAll('.chk-vac').forEach(el => el.checked = false); }
    });
  }

  const rViaje = document.getElementById('realizo_viaje');
  if(rViaje) {
    rViaje.addEventListener('change', e => {
      const isYes = e.target.value === 'SI';
      toggleElementos([document.getElementById('lugar_viaje'), document.getElementById('fecha_desde'), document.getElementById('fecha_hasta')], isYes);
      if (!isYes) { document.getElementById('lugar_viaje').value = ''; document.getElementById('fecha_desde').value = ''; document.getElementById('fecha_hasta').value = ''; }
    });
  }

  const comor = document.getElementById('comorbilidades');
  if(comor) {
    comor.addEventListener('change', e => {
      const isSi = e.target.value === 'SI'; toggleElementos([document.getElementById('especificar_comor')], isSi);
      if (!isSi) document.getElementById('especificar_comor').value = '';
    });
  }

  const selectMuestra = document.getElementById('muestra');
  if (selectMuestra) {
      selectMuestra.addEventListener('change', e => { const isNO = e.target.value === 'NO'; toggleLaboratorio(!isNO); });
  }

  // ==========================================
  // SINCRONIZACIÓN AUTOMÁTICA: MÉDICO TRATANTE -> RESPONSABLE TB
  // ==========================================
  let ultimoMedicoTratante = '';
  const medicoTratanteInput = document.getElementById('medico_tratante');
  const tbResponsableInput = document.getElementById('tb_responsable');

  if (medicoTratanteInput && tbResponsableInput) {
    ultimoMedicoTratante = medicoTratanteInput.value;
    medicoTratanteInput.addEventListener('input', () => {
      const nuevoValor = medicoTratanteInput.value;
      if (!tbResponsableInput.value || tbResponsableInput.value === ultimoMedicoTratante) {
        tbResponsableInput.value = nuevoValor;
        tbResponsableInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      ultimoMedicoTratante = nuevoValor;
    });
  }

  // Listener para edad en tiempo real
  const fNac = document.getElementById('fecha_nacimiento');
  if (fNac) {
    fNac.addEventListener('input', actualizarBadgeEdad);
    fNac.addEventListener('change', actualizarBadgeEdad);
  }
  const fAte = document.getElementById('fecha_atencion');
  if (fAte) {
    fAte.addEventListener('input', actualizarBadgeEdad);
    fAte.addEventListener('change', actualizarBadgeEdad);
  }
  actualizarBadgeEdad();
  toggleLugarProbable();

  // Sincronización en tiempo real del nombre único (Paciente y Representante) y Contactos
  const cfgNombresUnificados = [
    {
      tipo: 'paciente',
      fullId: 'paciente_nombre_completo',
      panelId: 'panelNombrePacienteManual',
      btnId: 'btnToggleNombreManualPx',
      previewId: 'previewDesglosePaciente',
      ids: ['primer_apellido', 'segundo_apellido', 'primer_nombre', 'segundo_nombre']
    },
    {
      tipo: 'rep',
      fullId: 'rep_nombre_completo',
      panelId: 'panelNombreRepManual',
      btnId: 'btnToggleNombreManualRep',
      previewId: 'previewDesgloseRep',
      ids: ['rep_primer_apellido', 'rep_segundo_apellido', 'rep_primer_nombre', 'rep_segundo_nombre']
    }
  ];

  const renderPreviewNombre = (cfg) => {
    const prev = document.getElementById(cfg.previewId);
    if (!prev) return;
    const vals = cfg.ids.map(id => (document.getElementById(id)?.value || '').trim().toUpperCase());
    if (vals.every(v => !v)) {
      prev.innerHTML = '';
      return;
    }
    const labels = ['1er Ape', '2do Ape', '1er Nom', '2do Nom'];
    prev.innerHTML = vals
      .map((v, idx) => v ? `<span class="nombre-desglose-chip">${labels[idx]}: <b>${v}</b></span>` : '')
      .filter(Boolean)
      .join('');
  };

  const aplicarDivisionDesdeUnico = (cfg) => {
    const fullEl = document.getElementById(cfg.fullId);
    if (!fullEl) return;
    const partes = dividirNombreEnCuatro(fullEl.value);
    const mapVals = [partes.ape1, partes.ape2, partes.nom1, partes.nom2];
    cfg.ids.forEach((id, i) => {
      const inp = document.getElementById(id);
      if (inp) inp.value = mapVals[i] || '';
    });
    fullEl.dataset.editadoManual = '';
    renderPreviewNombre(cfg);
    if (cfg.tipo === 'rep') sincronizarNombreMadreYContacto();
  };

  window.toggleEdicionManualNombre = (tipo = 'paciente') => {
    const cfg = cfgNombresUnificados.find(c => c.tipo === tipo);
    if (!cfg) return;
    const panel = document.getElementById(cfg.panelId);
    const btn = document.getElementById(cfg.btnId);
    if (!panel) return;
    const abrir = panel.style.display === 'none' || !panel.style.display;
    panel.style.display = abrir ? 'flex' : 'none';
    if (btn) btn.textContent = abrir ? 'Ocultar edición manual' : 'Nombre compuesto / Editar manual';
    if (abrir) {
      document.getElementById(cfg.ids[0])?.focus();
    }
  };

  window.sincronizarNombresUnificadosAlCargar = () => {
    cfgNombresUnificados.forEach(cfg => {
      const fullEl = document.getElementById(cfg.fullId);
      const vals = cfg.ids.map(id => (document.getElementById(id)?.value || '').trim().toUpperCase());
      const combinado = vals.filter(Boolean).join(' ');
      if (fullEl) {
        if (!fullEl.value.trim() && combinado) {
          fullEl.value = combinado;
        } else if (fullEl.value.trim() && vals.every(v => !v)) {
          aplicarDivisionDesdeUnico(cfg);
        }
      }
      renderPreviewNombre(cfg);
    });
  };

  cfgNombresUnificados.forEach(cfg => {
    const fullEl = document.getElementById(cfg.fullId);
    if (fullEl) {
      fullEl.addEventListener('input', () => aplicarDivisionDesdeUnico(cfg));
      fullEl.addEventListener('change', () => aplicarDivisionDesdeUnico(cfg));
    }
    cfg.ids.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const alEditarManual = () => {
        const vals = cfg.ids.map(cid => (document.getElementById(cid)?.value || '').trim().toUpperCase());
        if (fullEl) {
          fullEl.value = vals.filter(Boolean).join(' ');
          fullEl.dataset.editadoManual = '1';
        }
        renderPreviewNombre(cfg);
        if (cfg.tipo === 'rep') sincronizarNombreMadreYContacto();
      };
      el.addEventListener('input', alEditarManual);
      el.addEventListener('change', alEditarManual);
    });
  });

  ['rep_relacion', 'rep_en_contactos', 'parroquia_residencia'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', sincronizarNombreMadreYContacto);
    el.addEventListener('change', sincronizarNombreMadreYContacto);
  });
});

// ==========================================
// RETROALIMENTACIÓN DE EDAD Y BOTÓN HOY
// ==========================================
export function actualizarBadgeEdad() {
  const fNacVal = document.getElementById('fecha_nacimiento')?.value;
  const fAteVal = document.getElementById('fecha_atencion')?.value;
  const badge = document.getElementById('badge_edad_calculada');
  if (!badge) return;

  if (!fNacVal) {
    badge.style.display = 'none';
    badge.textContent = '';
    return;
  }

  const nacP = parsearFechaISOEstricta(fNacVal);
  const refP = fAteVal ? parsearFechaISOEstricta(fAteVal) : null;
  const nac = nacP ? nacP.date : null;
  const refDate = refP ? refP.date : (fAteVal ? null : new Date());

  if (!nac || !refDate || isNaN(nac.getTime()) || isNaN(refDate.getTime()) || nac > refDate) {
    badge.style.display = 'inline-flex';
    badge.style.background = 'rgba(255, 59, 48, 0.1)';
    badge.style.color = 'var(--apple-red)';
    badge.style.borderColor = 'rgba(255, 59, 48, 0.2)';
    badge.textContent = 'Fecha inválida';
    return;
  }

  let anos = refDate.getFullYear() - nac.getFullYear();
  let meses = refDate.getMonth() - nac.getMonth();
  let dias = refDate.getDate() - nac.getDate();

  if (dias < 0) {
    meses--;
    dias += new Date(refDate.getFullYear(), refDate.getMonth(), 0).getDate();
  }
  if (meses < 0) {
    anos--;
    meses += 12;
  }

  let texto = '';
  let edadValor = '';
  let edadCondicion = 'A';
  if (anos > 0) {
    texto = `${anos} año${anos > 1 ? 's' : ''}${meses > 0 ? `, ${meses} m` : ''}`;
    edadValor = String(anos);
    edadCondicion = 'A';
  } else if (meses > 0) {
    texto = `${meses} mes${meses > 1 ? 'es' : ''}${dias > 0 ? `, ${dias} d` : ''}`;
    edadValor = String(meses);
    edadCondicion = 'M';
  } else {
    const dClamped = Math.max(0, dias);
    texto = `${dClamped} día${dClamped !== 1 ? 's' : ''}`;
    edadValor = String(Math.max(1, dClamped));
    edadCondicion = 'D';
  }

  // Sincronizar automáticamente Edad y Condición de Edad en Epicrisis (respetando horas manuales si la F.Nac no cambió)
  const elEdadEp = document.getElementById('edad_epicrisis');
  const elCondEp = document.getElementById('condicion_edad_epicrisis');
  const fNacInput = document.getElementById('fecha_nacimiento');
  const cambioFnac = fNacInput && fNacInput.dataset.lastEdadFnac !== `${fNacVal}|${fAteVal || ''}`;
  if (elEdadEp && (!elEdadEp.value || cambioFnac) && edadValor) {
    elEdadEp.value = edadValor;
    if (elCondEp) elCondEp.value = edadCondicion;
  } else if (elCondEp && cambioFnac) {
    elCondEp.value = edadCondicion;
  }
  if (fNacInput) fNacInput.dataset.lastEdadFnac = `${fNacVal}|${fAteVal || ''}`;

  badge.style.display = 'inline-flex';
  badge.style.background = 'var(--apple-blue-tint)';
  badge.style.color = 'var(--apple-blue)';
  badge.style.borderColor = 'rgba(0, 113, 227, 0.2)';
  badge.textContent = `Edad: ${texto}`;
}
window.actualizarBadgeEdad = actualizarBadgeEdad;

export function establecerFechaHoy(inputId) {
  const el = document.getElementById(inputId);
  if (el) {
    const hoy = obtenerFechaLocalISO();
    el.value = hoy;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (inputId === 'fecha_atencion') {
      actualizarBadgeEdad();
  toggleLugarProbable();
    }
  }
}
window.establecerFechaHoy = establecerFechaHoy;

// ==========================================
// REGISTRO DE SERVICE WORKER (PWA OFFLINE + ACTUALIZACIÓN INSTANTÁNEA)
// ==========================================
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let recargandoPorSw = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || recargandoPorSw) return;
    recargandoPorSw = true;
    try { saveFormData(modoAppActual); } catch (_) {}
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          reg.update().catch(() => {});
        }
      });
    }).catch(err => {
      console.warn('Registro de Service Worker falló:', err);
    });
  });
}

// ==========================================
// GESTIÓN DE INSTALACIÓN PWA Y EXPERIENCIA OFFLINE
// ==========================================
let deferredPWAInstallPrompt = null;
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPWAInstallPrompt = e;

  // Mostrar banner inferior únicamente en dispositivos móviles (nunca en PC)
  const dismissedUntil = localStorage.getItem('pwaDismissedUntil');
  const now = Date.now();
  if (isMobileDevice && !isStandalone && (!dismissedUntil || now > parseInt(dismissedUntil, 10))) {
    setTimeout(() => {
      const banner = document.getElementById('pwaInstallBanner');
      if (banner) banner.classList.add('show');
    }, 2500);
  }
});

window.addEventListener('appinstalled', () => {
  deferredPWAInstallPrompt = null;
  const banner = document.getElementById('pwaInstallBanner');
  if (banner) banner.classList.remove('show');
  const btnMenu = document.getElementById('btnInstallAppMenu');
  if (btnMenu) btnMenu.style.display = 'none';
});

export function cerrarBannerPWA(recordarDespues = false) {
  const banner = document.getElementById('pwaInstallBanner');
  if (banner) banner.classList.remove('show');
  if (recordarDespues) {
    // Recordar en 5 días
    localStorage.setItem('pwaDismissedUntil', (Date.now() + 5 * 24 * 60 * 60 * 1000).toString());
  }
}

export async function instalarAppPWA() {
  const banner = document.getElementById('pwaInstallBanner');
  if (banner) banner.classList.remove('show');

  const menuEl = document.getElementById('menuOpciones');
  if (menuEl) {
    const bsOffcanvas = bootstrap.Offcanvas.getInstance(menuEl);
    if (bsOffcanvas) bsOffcanvas.hide();
  }

  if (isStandalone) {
    Swal.fire({
      icon: 'success',
      title: '¡App Instalada!',
      html: 'Ya estás utilizando la aplicación en modo nativo.<br>Todas las funciones de llenado y exportación de fichas operan <b>100% sin conexión a internet</b>.',
      confirmButtonColor: 'var(--apple-blue)'
    });
    return;
  }

  if (deferredPWAInstallPrompt) {
    deferredPWAInstallPrompt.prompt();
    const { outcome } = await deferredPWAInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      deferredPWAInstallPrompt = null;
      const btnMenu = document.getElementById('btnInstallAppMenu');
      if (btnMenu) btnMenu.style.display = 'none';
    }
    return;
  }

  // Si es iOS / iPadOS / Safari (no soportan beforeinstallprompt)
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  if (isIOS) {
    Swal.fire({
      title: 'Instalar en iPhone / iPad',
      html: `
        <div class="text-start" style="font-size: 0.9rem;">
          <p class="mb-2">Para instalar y usar esta app sin internet en tu dispositivo Apple:</p>
          <ol class="ps-3 mb-3">
            <li class="mb-1">Toca el botón <b>Compartir</b> en Safari (icono <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg> abajo en tu pantalla).</li>
            <li class="mb-1">Baja y selecciona <b>"Agregar a Inicio"</b> (o <i>Add to Home Screen</i>).</li>
            <li>Pulsa <b>"Agregar"</b> en la esquina superior derecha.</li>
          </ol>
          <p class="text-muted small mb-0">¡Listo! Podrás abrirla desde tu pantalla de inicio incluso en modo avión.</p>
        </div>
      `,
      confirmButtonText: 'Entendido',
      confirmButtonColor: 'var(--apple-blue)'
    });
    return;
  }

  // Si es PC o Android sin el evento aún disponible
  Swal.fire({
    title: 'Instalación de Aplicación',
    html: `
      <div class="text-start" style="font-size: 0.9rem;">
        <p class="mb-2">Puedes instalar esta app directamente desde tu navegador:</p>
        <ul class="ps-3 mb-2">
          <li>En <b>Chrome o Edge en PC</b>: Haz clic en el icono de instalación <b>(+)</b> en la barra de direcciones superior.</li>
          <li>En <b>Android</b>: Abre el menú de 3 puntos (⋮) y selecciona <b>"Instalar aplicación"</b> o <b>"Agregar a pantalla principal"</b>.</li>
        </ul>
        <p class="text-muted small mb-0">La aplicación se descargará en tu equipo y funcionará sin internet en todo momento.</p>
      </div>
    `,
    confirmButtonText: 'Entendido',
    confirmButtonColor: 'var(--apple-blue)'
  });
}

// ==========================================
// MONITOR DE ESTADO DE RED (ONLINE / OFFLINE)
// ==========================================
function actualizarEstadoRed() {
  const badge = document.getElementById('offlineBadge');
  const badgeText = document.getElementById('offlineBadgeText');
  if (!badge) return;

  if (!navigator.onLine) {
    badge.classList.remove('d-none', 'online');
    if (badgeText) badgeText.innerText = 'Modo Offline';
  } else {
    badge.classList.remove('d-none');
    badge.classList.add('online');
    if (badgeText) badgeText.innerText = 'En línea';
    setTimeout(() => {
      if (navigator.onLine) badge.classList.add('d-none');
    }, 2800);
  }
}

export function mostrarInfoModoOffline() {
  Swal.fire({
    icon: 'info',
    title: navigator.onLine ? 'Conexión Activa' : 'Modo Offline Activo',
    html: navigator.onLine
      ? 'Tienes conexión a internet activa. Tus fichas se pueden sincronizar con la nube y generar en PDF o Excel.'
      : '<b>Estás trabajando 100% sin conexión a internet.</b><br><br>Puedes llenar cualquier ficha, calcular edades y semanas epidemiológicas, y generar los PDFs oficiales con total normalidad.<br><br>Tus fichas se guardan en tus <b>Borradores Locales</b> en este dispositivo hasta que recuperes señal.',
    confirmButtonText: 'Aceptar',
    confirmButtonColor: 'var(--apple-blue)'
  });
}

window.cerrarBannerPWA = cerrarBannerPWA;
window.instalarAppPWA = instalarAppPWA;
window.mostrarInfoModoOffline = mostrarInfoModoOffline;

window.addEventListener('online', actualizarEstadoRed);
window.addEventListener('offline', actualizarEstadoRed);
// Comprobar estado inicial
if (!navigator.onLine) {
  actualizarEstadoRed();
}

// Si ya está instalada (modo app standalone), ocultar por completo el botón del menú hamburguesa
if (isStandalone) {
  const btnMenu = document.getElementById('btnInstallAppMenu');
  if (btnMenu) btnMenu.style.display = 'none';
}

// ==========================================
// EVENTOS PARA EL CÁLCULO DE FECHAS
// ==========================================
['fecha_inicio_sintomas', 'fecha_sintoma_relevante', 'fecha_atencion'].forEach(id => {
  const element = document.getElementById(id);
  if (element) {
      element.addEventListener('change', forzarCalculoDias);
      element.addEventListener('input', forzarCalculoDias);
  }
});

// ==========================================
// MÓDULO SPPAT / ACCIDENTES Y GESTIÓN DE MÉDICOS
// ==========================================
let modoAppActual = 'epi';
try {
  const savedModo = localStorage.getItem('modoAppActual');
  if (savedModo === 'sppat' || savedModo === 'epi' || savedModo === 'epicrisis' || savedModo === 'f008' || savedModo === 'derivacion') {
    modoAppActual = savedModo;
  }
} catch(e) {}
window.modoAppActual = modoAppActual;

export function alternarModoApp() {
  let nuevoModo = 'epi';
  if (modoAppActual === 'epi') nuevoModo = 'sppat';
  else if (modoAppActual === 'sppat') nuevoModo = 'f008';
  else if (modoAppActual === 'f008') nuevoModo = 'epicrisis';
  else if (modoAppActual === 'epicrisis') nuevoModo = 'derivacion';
  cambiarFormularioDirecto(nuevoModo);
}

export function cambiarFormularioDirecto(modoDestino) {
  if (!modoDestino || modoDestino === modoAppActual) return;
  cambiarModoApp(modoDestino, false);
}

export function abrirModalCambiarFormulario(modoDestino) {
  cambiarFormularioDirecto(modoDestino);
}

export function cambiarModoApp(modo, esCargaInicial = false) {
  const modoAnterior = modoAppActual;
  if (!esCargaInicial && modoAnterior !== modo) {
    saveFormData(modoAnterior);
  }
  modoAppActual = modo;
  window.modoAppActual = modo;
  document.documentElement.setAttribute('data-modo', modo);
  document.body.setAttribute('data-modo', modo);
  try { localStorage.setItem('modoAppActual', modo); } catch(e) {}
  if (!esCargaInicial && modoAnterior !== modo && modo !== 'derivacion') {
    loadFormData(modo, true);
  }
  window.sincronizarModoInputCedula?.();

  // 1. Elementos del Switcher Superior Izquierdo (Desktop)
  const headerTitulo = document.getElementById('headerTituloFormulario');
  const headerBadge = document.getElementById('headerBadgeFormulario');
  const optEpi = document.getElementById('optSwitchEpi');
  const optSppat = document.getElementById('optSwitchSppat');
  const optF008 = document.getElementById('optSwitchF008');
  const optEpicrisis = document.getElementById('optSwitchEpicrisis');
  const optDerivacion = document.getElementById('optSwitchDerivacion');

  // 2. Elementos del Switcher en Móvil
  const mobileTitulo = document.getElementById('mobileTituloFormulario');
  const mobileBadge = document.getElementById('mobileBadgeModo');
  const mobileIconWrap = document.getElementById('mobileModeIconWrap');
  const optEpiMobile = document.getElementById('optSwitchEpiMobile');
  const optSppatMobile = document.getElementById('optSwitchSppatMobile');
  const optF008Mobile = document.getElementById('optSwitchF008Mobile');
  const optEpicrisisMobile = document.getElementById('optSwitchEpicrisisMobile');
  const optDerivacionMobile = document.getElementById('optSwitchDerivacionMobile');

  // 3. Encabezados de tarjetas adaptables
  const txtTituloUnidad = document.getElementById('txtTituloUnidadCard');
  const txtTituloIdent = document.getElementById('txtTituloIdentificacion');

  // 4. Contenedores y botones
  const contEpi = document.getElementById('contenedorEpiTb');
  const contSppat = document.getElementById('contenedorSppat');
  const contF008 = document.getElementById('contenedorF008');
  const contEpicrisis = document.getElementById('contenedorEpicrisis');
  const contDerivacion = document.getElementById('contenedorDerivacion');

  const btnExportHeader = document.getElementById('btnExportarHeader');
  const btnGenPdfBottom = document.getElementById('btnGenerarPdfBottom');
  const btnGenExcelBottom = document.getElementById('btnGenerarExcelBottom');
  const btnGenSppatBottom = document.getElementById('btnGenerarSppatBottom');
  const btnGenSppatEpicrisisBottom = document.getElementById('btnGenerarSppatEpicrisisBottom');
  const btnGenF008ExcelBottom = document.getElementById('btnGenerarF008ExcelBottom');
  const btnGenF008Bottom = document.getElementById('btnGenerarF008Bottom');
  const btnGenEpicrisisExcelBottom = document.getElementById('btnGenerarEpicrisisExcelBottom');
  const btnGenEpicrisisPdfBottom = document.getElementById('btnGenerarEpicrisisPdfBottom');

  if (optEpi) optEpi.classList.remove('active');
  if (optSppat) optSppat.classList.remove('active');
  if (optF008) optF008.classList.remove('active');
  if (optEpicrisis) optEpicrisis.classList.remove('active');
  if (optDerivacion) optDerivacion.classList.remove('active');
  if (optEpiMobile) optEpiMobile.classList.remove('active');
  if (optSppatMobile) optSppatMobile.classList.remove('active');
  if (optF008Mobile) optF008Mobile.classList.remove('active');
  if (optEpicrisisMobile) optEpicrisisMobile.classList.remove('active');
  if (optDerivacionMobile) optDerivacionMobile.classList.remove('active');

  if (contDerivacion) contDerivacion.style.display = modo === 'derivacion' ? 'block' : 'none';

  // Adaptar botón Limpiar / Nueva derivación en el header
  const btnLimpiarHdr = document.getElementById('btnLimpiarHeader');
  const btnLimpiarHdrMob = document.getElementById('btnLimpiarHeaderMobile');
  if (btnLimpiarHdr) {
    btnLimpiarHdr.textContent = modo === 'derivacion' ? 'Nueva derivación' : 'Limpiar Ficha';
  }
  if (btnLimpiarHdrMob) {
    btnLimpiarHdrMob.setAttribute('title', modo === 'derivacion' ? 'Nueva derivación' : 'Limpiar Ficha');
  }

  if (modo === 'derivacion') {
    if (headerTitulo) headerTitulo.innerText = 'Derivación';
    if (headerBadge) {
      headerBadge.innerText = 'DERIVACIÓN';
      headerBadge.className = 'badge-form-mode badge-derivacion';
    }
    if (optDerivacion) optDerivacion.classList.add('active');
    if (optDerivacionMobile) optDerivacionMobile.classList.add('active');

    if (mobileTitulo) mobileTitulo.innerText = 'Derivación';
    if (mobileBadge) {
      mobileBadge.innerText = 'DERIVACIÓN';
      mobileBadge.className = 'badge-form-mode badge-derivacion';
    }
    if (mobileIconWrap) {
      mobileIconWrap.className = 'mobile-switcher-icon-wrap icon-derivacion';
      mobileIconWrap.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"></path><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>`;
    }

    if (contEpi) contEpi.style.display = 'none';
    if (contSppat) contSppat.style.display = 'none';
    if (contF008) contF008.style.display = 'none';
    if (contEpicrisis) contEpicrisis.style.display = 'block';
    if (contDerivacion) contDerivacion.style.display = 'block';
    if (txtTituloUnidad) txtTituloUnidad.innerText = 'Establecimiento de Salud';
    const badgeADrv = document.getElementById('badgeSeccionA');
    if (badgeADrv) badgeADrv.style.display = 'inline-flex';
    if (txtTituloIdent) txtTituloIdent.innerText = 'Datos del Usuario / Paciente';
    const lblFechaDrv = document.getElementById('lblFechaAtencion');
    if (lblFechaDrv) lblFechaDrv.innerText = 'Fecha:';

    if (btnExportHeader) {
      btnExportHeader.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
        Generar PDF
      `;
      btnExportHeader.setAttribute('title', 'Generar PDF combinado de Derivación');
    }
    if (btnGenPdfBottom) btnGenPdfBottom.style.display = 'none';
    if (btnGenExcelBottom) btnGenExcelBottom.style.display = 'none';
    if (btnGenSppatBottom) btnGenSppatBottom.style.display = 'none';
    if (btnGenSppatEpicrisisBottom) btnGenSppatEpicrisisBottom.style.display = 'none';
    if (btnGenF008ExcelBottom) btnGenF008ExcelBottom.style.display = 'none';
    if (btnGenF008Bottom) btnGenF008Bottom.style.display = 'none';
    if (btnGenEpicrisisExcelBottom) btnGenEpicrisisExcelBottom.style.display = 'none';
    if (btnGenEpicrisisPdfBottom) btnGenEpicrisisPdfBottom.style.display = 'none';

    inicializarModuloDerivacion();
    window.actualizarEtiquetaBotonPdfDerivacion?.();
  } else if (modo === 'sppat') {
    // Switcher Superior Izquierdo
    if (headerTitulo) headerTitulo.innerText = 'Expediente SPPAT';
    if (headerBadge) {
      headerBadge.innerText = 'SPPAT / EMERGENCIA';
      headerBadge.className = 'badge-form-mode badge-sppat';
    }
    if (optSppat) optSppat.classList.add('active');
    if (optSppatMobile) optSppatMobile.classList.add('active');

    // Switcher Móvil
    if (mobileTitulo) mobileTitulo.innerText = 'Expediente SPPAT';
    if (mobileBadge) {
      mobileBadge.innerText = 'SPPAT / EMERGENCIA';
      mobileBadge.className = 'badge-form-mode badge-sppat';
    }
    if (mobileIconWrap) {
      mobileIconWrap.className = 'mobile-switcher-icon-wrap icon-sppat';
      mobileIconWrap.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="m4.93 4.93 4.24 4.24"></path><path d="m14.83 9.17 4.24-4.24"></path><path d="m14.83 14.83 4.24 4.24"></path><path d="m9.17 14.83-4.24 4.24"></path><circle cx="12" cy="4" r="2"></circle></svg>`;
    }

    // Títulos de tarjetas
    if (txtTituloUnidad) txtTituloUnidad.innerText = 'Establecimiento de Salud (Emergencia SPPAT)';
    const badgeASppat = document.getElementById('badgeSeccionA');
    if (badgeASppat) badgeASppat.style.display = 'none';
    if (txtTituloIdent) txtTituloIdent.innerText = 'Datos del Paciente / Accidentado';
    const lblFechaSppat = document.getElementById('lblFechaAtencion');
    if (lblFechaSppat) lblFechaSppat.innerText = 'Fecha Atención:';

    // Visibilidad de secciones
    if (contEpi) contEpi.style.display = 'none';
    if (contSppat) contSppat.style.display = 'block';
    if (contF008) contF008.style.display = 'none';
    if (contEpicrisis) contEpicrisis.style.display = 'none';

    if (btnExportHeader) {
      btnExportHeader.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
        Exportar SPPAT
      `;
      btnExportHeader.setAttribute('title', 'Generar expediente oficial SPPAT');
    }
    if (btnGenPdfBottom) btnGenPdfBottom.style.display = 'none';
    if (btnGenExcelBottom) btnGenExcelBottom.style.display = 'none';
    if (btnGenSppatBottom) btnGenSppatBottom.style.display = 'flex';
    const sppatEpiOn = Boolean(document.getElementById('sppat_incluir_epicrisis')?.checked);
    if (btnGenSppatEpicrisisBottom) btnGenSppatEpicrisisBottom.style.display = sppatEpiOn ? 'flex' : 'none';
    if (btnGenF008ExcelBottom) btnGenF008ExcelBottom.style.display = 'none';
    if (btnGenF008Bottom) btnGenF008Bottom.style.display = 'none';
    if (btnGenEpicrisisExcelBottom) btnGenEpicrisisExcelBottom.style.display = 'none';
    if (btnGenEpicrisisPdfBottom) btnGenEpicrisisPdfBottom.style.display = 'none';

    sincronizarChipsRx();
    inicializarCedulasSppat();
  } else if (modo === 'f008') {
    if (headerTitulo) headerTitulo.innerText = 'Formulario 008';
    if (headerBadge) {
      headerBadge.innerText = '008 EMERGENCIA';
      headerBadge.className = 'badge-form-mode badge-f008';
    }
    if (optF008) optF008.classList.add('active');
    if (optF008Mobile) optF008Mobile.classList.add('active');

    if (mobileTitulo) mobileTitulo.innerText = 'Formulario 008';
    if (mobileBadge) {
      mobileBadge.innerText = '008 EMERGENCIA';
      mobileBadge.className = 'badge-form-mode badge-f008';
    }
    if (mobileIconWrap) {
      mobileIconWrap.className = 'mobile-switcher-icon-wrap icon-f008';
      mobileIconWrap.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>`;
    }

    if (txtTituloUnidad) txtTituloUnidad.innerText = 'Establecimiento de Salud (Emergencia)';
    const badgeAF008 = document.getElementById('badgeSeccionA');
    if (badgeAF008) badgeAF008.style.display = 'inline-flex';
    if (txtTituloIdent) txtTituloIdent.innerText = 'Datos del Usuario / Paciente';
    const lblFechaF008 = document.getElementById('lblFechaAtencion');
    if (lblFechaF008) lblFechaF008.innerText = 'Fecha Atención:';

    if (contEpi) contEpi.style.display = 'none';
    if (contSppat) contSppat.style.display = 'none';
    if (contF008) contF008.style.display = 'block';
    if (contEpicrisis) contEpicrisis.style.display = 'none';

    if (btnExportHeader) {
      btnExportHeader.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
        Exportar 008
      `;
      btnExportHeader.setAttribute('title', 'Descargar Formulario 008 Oficial (PDF)');
    }
    if (btnGenPdfBottom) btnGenPdfBottom.style.display = 'none';
    if (btnGenExcelBottom) btnGenExcelBottom.style.display = 'none';
    if (btnGenSppatBottom) btnGenSppatBottom.style.display = 'none';
    if (btnGenSppatEpicrisisBottom) btnGenSppatEpicrisisBottom.style.display = 'none';
    if (btnGenF008ExcelBottom) btnGenF008ExcelBottom.style.display = 'flex';
    if (btnGenF008Bottom) btnGenF008Bottom.style.display = 'flex';
    if (btnGenEpicrisisExcelBottom) btnGenEpicrisisExcelBottom.style.display = 'none';
    if (btnGenEpicrisisPdfBottom) btnGenEpicrisisPdfBottom.style.display = 'none';

    sincronizarChipsRx();
    inicializarCedulasSppat();
  } else if (modo === 'epicrisis') {
    // Switcher Superior Izquierdo
    if (headerTitulo) headerTitulo.innerText = 'Epicrisis MSP';
    if (headerBadge) {
      headerBadge.innerText = 'FORM. 006';
      headerBadge.className = 'badge-form-mode badge-epicrisis';
    }
    if (optEpicrisis) optEpicrisis.classList.add('active');
    if (optEpicrisisMobile) optEpicrisisMobile.classList.add('active');

    // Switcher Móvil
    if (mobileTitulo) mobileTitulo.innerText = 'Epicrisis (006)';
    if (mobileBadge) {
      mobileBadge.innerText = 'FORM. 006';
      mobileBadge.className = 'badge-form-mode badge-epicrisis';
    }
    if (mobileIconWrap) {
      mobileIconWrap.className = 'mobile-switcher-icon-wrap icon-epicrisis';
      mobileIconWrap.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="12" y1="18" x2="12" y2="12"></line><line x1="9" y1="15" x2="15" y2="15"></line></svg>`;
    }

    // Títulos de tarjetas
    if (txtTituloUnidad) txtTituloUnidad.innerText = 'Establecimiento de Salud';
    const badgeAEpicrisis = document.getElementById('badgeSeccionA');
    if (badgeAEpicrisis) badgeAEpicrisis.style.display = 'inline-flex';
    if (txtTituloIdent) txtTituloIdent.innerText = 'Datos del Usuario / Paciente';
    const lblFechaEpicrisis = document.getElementById('lblFechaAtencion');
    if (lblFechaEpicrisis) lblFechaEpicrisis.innerText = 'Fecha:';

    // Visibilidad de secciones
    if (contEpi) contEpi.style.display = 'none';
    if (contSppat) contSppat.style.display = 'none';
    if (contF008) contF008.style.display = 'none';
    if (contEpicrisis) contEpicrisis.style.display = 'block';

    if (btnExportHeader) {
      btnExportHeader.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="8" y1="13" x2="16" y2="17"></line><line x1="16" y1="13" x2="8" y2="17"></line></svg>
        Exportar Epicrisis
      `;
      btnExportHeader.setAttribute('title', 'Descargar Epicrisis Oficial (Excel .xlsx)');
    }
    if (btnGenPdfBottom) btnGenPdfBottom.style.display = 'none';
    if (btnGenExcelBottom) btnGenExcelBottom.style.display = 'none';
    if (btnGenSppatBottom) btnGenSppatBottom.style.display = 'none';
    if (btnGenSppatEpicrisisBottom) btnGenSppatEpicrisisBottom.style.display = 'none';
    if (btnGenF008ExcelBottom) btnGenF008ExcelBottom.style.display = 'none';
    if (btnGenF008Bottom) btnGenF008Bottom.style.display = 'none';
    if (btnGenEpicrisisExcelBottom) btnGenEpicrisisExcelBottom.style.display = 'flex';
    if (btnGenEpicrisisPdfBottom) btnGenEpicrisisPdfBottom.style.display = 'flex';
  } else {
    // Switcher Superior Izquierdo
    if (headerTitulo) headerTitulo.innerText = 'Fichas EPI';
    if (headerBadge) {
      headerBadge.innerText = 'EPI / TB';
      headerBadge.className = 'badge-form-mode badge-epi';
    }
    if (optEpi) optEpi.classList.add('active');
    if (optEpiMobile) optEpiMobile.classList.add('active');

    // Switcher Móvil
    if (mobileTitulo) mobileTitulo.innerText = 'Fichas EPI';
    if (mobileBadge) {
      mobileBadge.innerText = 'EPI / TB';
      mobileBadge.className = 'badge-form-mode badge-epi';
    }
    if (mobileIconWrap) {
      mobileIconWrap.className = 'mobile-switcher-icon-wrap icon-epi';
      mobileIconWrap.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>`;
    }

    // Títulos de tarjetas
    if (txtTituloUnidad) txtTituloUnidad.innerText = 'Unidad Notificadora';
    const badgeAEpi = document.getElementById('badgeSeccionA');
    if (badgeAEpi) badgeAEpi.style.display = 'none';
    if (txtTituloIdent) txtTituloIdent.innerText = 'Identificación y Datos del Paciente';
    const lblFechaEpi = document.getElementById('lblFechaAtencion');
    if (lblFechaEpi) lblFechaEpi.innerText = 'Fecha Atención:';

    // Visibilidad de secciones
    if (contEpi) contEpi.style.display = 'block';
    if (contSppat) contSppat.style.display = 'none';
    if (contF008) contF008.style.display = 'none';
    if (contEpicrisis) contEpicrisis.style.display = 'none';

    if (btnExportHeader) {
      btnExportHeader.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
        Exportar PDF
      `;
      btnExportHeader.setAttribute('title', 'Descargar Ficha Epidemiológica');
    }
    if (btnGenPdfBottom) btnGenPdfBottom.style.display = 'flex';
    if (btnGenExcelBottom) btnGenExcelBottom.style.display = 'flex';
    if (btnGenSppatBottom) btnGenSppatBottom.style.display = 'none';
    if (btnGenSppatEpicrisisBottom) btnGenSppatEpicrisisBottom.style.display = 'none';
    if (btnGenF008ExcelBottom) btnGenF008ExcelBottom.style.display = 'none';
    if (btnGenF008Bottom) btnGenF008Bottom.style.display = 'none';
    if (btnGenEpicrisisExcelBottom) btnGenEpicrisisExcelBottom.style.display = 'none';
    if (btnGenEpicrisisPdfBottom) btnGenEpicrisisPdfBottom.style.display = 'none';
  }

  // Ubicar Fecha Atención dentro de SPPAT junto a Hora Atención, y ajustar Establecimiento a 12 columnas
  const colInst = document.getElementById('colInstitucionEst');
  const colEst = document.getElementById('colEstablecimientoSelect');
  if (colInst && colEst) {
    if (modo === 'sppat') {
      colInst.className = 'col-12 col-sm-4 col-md-4';
      colEst.className = 'col-12 col-sm-8 col-md-8';
    } else {
      colInst.className = 'col-4 col-md-3';
      colEst.className = 'col-8 col-md-5';
    }
  }
  const colFechaAtencion = document.getElementById('colFechaAtencion');
  const sppatRowAtencion = document.getElementById('sppatRowAtencion');
  const anchorFechaEst = document.getElementById('anchorFechaAtencionEstablecimiento');
  if (colFechaAtencion) {
    if (modo === 'sppat' && sppatRowAtencion) {
      colFechaAtencion.className = 'col-6 col-md-2';
      sppatRowAtencion.insertBefore(colFechaAtencion, sppatRowAtencion.firstChild);
    } else if (anchorFechaEst && anchorFechaEst.parentNode) {
      colFechaAtencion.className = 'col-12 col-md-4';
      anchorFechaEst.insertAdjacentElement('afterend', colFechaAtencion);
    }
  }

  // En Epicrisis, asegurar siempre desplegado Datos del Usuario / Paciente (#sec1)
  if (modo === 'epicrisis') {
    const sec1 = document.getElementById('sec1');
    const btnSec1 = document.querySelector('#headingIdentificacion .accordion-button');
    if (sec1 && !sec1.classList.contains('show')) {
      sec1.classList.add('show');
    }
    if (btnSec1) {
      btnSec1.classList.remove('collapsed');
      btnSec1.setAttribute('aria-expanded', 'true');
    }
  }

  // Al cambiar manualmente de formulario, mantener el scroll arriba sin saltos
  if (!esCargaInicial && modoAnterior !== modo) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

export async function ejecutarExportarHeader() {
  if (modoAppActual === 'derivacion') {
    await window.exportarPdfDerivacion?.('COMBINADO');
  } else if (modoAppActual === 'sppat') {
    await descargarExpedienteSppat();
  } else if (modoAppActual === 'f008') {
    await descargarSolo008();
  } else if (modoAppActual === 'epicrisis') {
    await descargarEpicrisisSegura('excel');
  } else {
    await descargarFichaSegura('pdf', false);
  }
}

export function actualizarTipoEventoSppat() {
  const secDetalles = document.getElementById('seccionDetallesAccidente');
  if (secDetalles) secDetalles.style.display = 'block';
}

function dividirEstudiosImagenValor(valor = '') {
  return String(valor || '')
    .split(/\s+\/\s+|\n+/)
    .map(s => s.trim().toUpperCase())
    .filter(s => s.length > 0);
}

function esMismoEstudioRx(a, b) {
  const upA = String(a || '').trim().toUpperCase();
  const upB = String(b || '').trim().toUpperCase();
  if (!upA || !upB) return false;
  if (upA === upB) return true;
  const codA = upA.match(/^\s*(\d{4,6})\s*[-–—]\s*/)?.[1] || '';
  const codB = upB.match(/^\s*(\d{4,6})\s*[-–—]\s*/)?.[1] || '';
  const descA = upA.replace(/^\d{4,6}\s*[-–—]\s*/, '').trim();
  const descB = upB.replace(/^\d{4,6}\s*[-–—]\s*/, '').trim();
  if (codA && codB && codA === codB && descA === descB) return true;
  if (!codA && !codB && descA === descB) return true;
  return Boolean(codA && codA === codB && descA.length >= 4 && descB.length >= 4 && (descA.includes(descB) || descB.includes(descA)));
}

function actualizarEstudioEnInput(targetInputId, estudio, modoAccion = 'toggle') {
  const inputRx = document.getElementById(targetInputId || 'sppat_rx_estudio');
  if (!inputRx) return;
  const target = String(estudio || '').trim().toUpperCase();
  if (!target) return;

  const items = dividirEstudiosImagenValor(inputRx.value);
  const index = items.findIndex(item => esMismoEstudioRx(item, target));

  if (modoAccion === 'remove') {
    if (index >= 0) items.splice(index, 1);
  } else if (modoAccion === 'add') {
    if (index < 0) items.push(target);
    else items[index] = target;
  } else {
    if (index >= 0) items.splice(index, 1);
    else items.push(target);
  }

  const listaUnica = [];
  for (const it of items) {
    if (!listaUnica.some(prev => esMismoEstudioRx(prev, it))) {
      listaUnica.push(it);
    }
  }

  inputRx.value = listaUnica.join(' / ');
  inputRx.dispatchEvent(new Event('input', { bubbles: true }));
  inputRx.dispatchEvent(new Event('change', { bubbles: true }));
  sincronizarChipsRx();
}

export function alternarEstudioRx(chipBtn, estudio, targetInputId = 'sppat_rx_estudio') {
  const target = (estudio || chipBtn?.getAttribute('data-estudio') || '').trim().toUpperCase();
  if (!target) return;
  const resolvedTargetId = chipBtn?.getAttribute('data-target-input') || targetInputId;
  actualizarEstudioEnInput(resolvedTargetId, target, 'toggle');
}

function renderizarSeleccionadosRx(targetInputId, selContId) {
  const inputRx = document.getElementById(targetInputId);
  const cont = document.getElementById(selContId);
  if (!inputRx || !cont) return;

  const items = dividirEstudiosImagenValor(inputRx.value);
  cont.innerHTML = '';
  if (items.length === 0) return;

  items.forEach(item => {
    const pill = document.createElement('span');
    pill.className = 'rx-selected-pill';

    const txtSpan = document.createElement('span');
    txtSpan.className = 'rx-selected-pill-text';
    txtSpan.textContent = item;
    txtSpan.title = item;
    pill.appendChild(txtSpan);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'rx-selected-pill-del';
    delBtn.textContent = '×';
    delBtn.title = 'Quitar estudio seleccionado';
    delBtn.addEventListener('click', () => actualizarEstudioEnInput(targetInputId, item, 'remove'));
    pill.appendChild(delBtn);

    cont.appendChild(pill);
  });
}

function renderizarChipsEnContenedor(contId, targetInputId) {
  const cont = document.getElementById(contId);
  if (!cont) return;
  const chipsList = obtenerChipsRapidosRx(10);
  cont.innerHTML = '';

  chipsList.forEach(item => {
    const texto = formatearEstudioRx(item);
    if (!texto) return;

    const wrap = document.createElement('div');
    wrap.className = 'chip-rx-wrapper';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-chip-rx';
    btn.setAttribute('data-estudio', texto);
    btn.setAttribute('data-target-input', targetInputId);
    btn.textContent = item.codigo ? `${item.codigo} · ${item.estudio}` : item.estudio;
    btn.title = item.personalizado ? 'Estudio frecuente guardado (Local/Nube)' : 'Estudio frecuente de emergencia';
    btn.addEventListener('click', () => alternarEstudioRx(btn, texto, targetInputId));
    wrap.appendChild(btn);

    if (item.personalizado && item.id) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-chip-rx-del';
      delBtn.title = 'Eliminar estudio personalizado';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        eliminarEstudioRxPersonalizado(item.id);
        renderizarChipsRx();
      });
      wrap.appendChild(delBtn);
    }

    cont.appendChild(wrap);
  });
}

export function renderizarChipsRx() {
  sincronizarChipsRx();
}

export function guardarNuevoEstudioRxSppat(cfg = {}) {
  const {
    manualNameId = 'nuevo_rx_estudio',
    manualCodeId = 'nuevo_rx_codigo',
    targetInputId = 'sppat_rx_estudio',
    detailsId = 'detallesNuevoRxSppat'
  } = (cfg && typeof cfg === 'object' && !cfg.target) ? cfg : {};

  const inEst = document.getElementById(manualNameId);
  const inCod = document.getElementById(manualCodeId);
  const est = (inEst?.value || '').trim().toUpperCase();
  const cod = (inCod?.value || '').trim().toUpperCase();
  if (!est) {
    inEst?.focus();
    return;
  }
  const guardado = guardarEstudioRxPersonalizado({ estudio: est, codigo: cod }, { incrementarUso: true, forzarNube: true });
  if (inEst) inEst.value = '';
  if (inCod) inCod.value = '';
  const detEl = document.getElementById(detailsId);
  if (detEl && detEl.hasAttribute('open')) detEl.removeAttribute('open');
  renderizarChipsRx();
  if (guardado) {
    const texto = formatearEstudioRx(guardado);
    actualizarEstudioEnInput(targetInputId, texto, 'add');
  }
}

export function sincronizarChipsRx() {
  const pares = [
    { inputId: 'sppat_rx_estudio', selId: 'sppat_rx_seleccionados' },
    { inputId: 'f008_rx_estudio', selId: 'f008_rx_seleccionados' }
  ];

  pares.forEach(({ inputId, selId }) => {
    renderizarSeleccionadosRx(inputId, selId);
  });

  const chips = document.querySelectorAll('.btn-chip-rx');
  chips.forEach(chip => {
    const targetInputId = chip.getAttribute('data-target-input') || 'sppat_rx_estudio';
    const inputRx = document.getElementById(targetInputId);
    const itemsActivos = dividirEstudiosImagenValor(inputRx?.value || '');
    const estudioFull = (chip.getAttribute('data-estudio') || '').toUpperCase();
    const activo = itemsActivos.some(it => esMismoEstudioRx(it, estudioFull));
    chip.classList.toggle('active', activo);
  });
}

function configurarBuscadorImagenologia({
  searchInputId,
  menuId,
  targetInputId,
  detailsManualId,
  manualNameId,
  manualCodeId
}) {
  const searchEl = document.getElementById(searchInputId);
  const menuEl = document.getElementById(menuId);
  if (!searchEl || !menuEl || searchEl.dataset.rxBound === '1') return;
  searchEl.dataset.rxBound = '1';

  let activeIdx = -1;
  let currentMatches = [];

  const cerrarMenu = () => {
    menuEl.style.display = 'none';
    menuEl.classList.remove('show');
    activeIdx = -1;
  };

  const abrirManualConQuery = (q) => {
    cerrarMenu();
    const det = document.getElementById(detailsManualId);
    if (det) det.setAttribute('open', '');
    const cleanQ = (q || '').trim().toUpperCase();
    const inEst = document.getElementById(manualNameId);
    const inCod = document.getElementById(manualCodeId);
    if (/^\d{4,6}$/.test(cleanQ)) {
      if (inCod) inCod.value = cleanQ;
      inEst?.focus();
    } else {
      if (inEst && !inEst.value) inEst.value = cleanQ;
      (inEst || inCod)?.focus();
    }
  };

  const mostrarResultados = () => {
    const q = searchEl.value || '';
    currentMatches = buscarEstudiosImagen(q, 25);
    menuEl.innerHTML = '';
    activeIdx = -1;

    currentMatches.forEach((item, idx) => {
      const div = document.createElement('div');
      div.className = 'cie10-autocomplete-item';
      const cat = (item.categoria || 'RX').toUpperCase();
      const catClass = cat === 'TAC' ? 'rx-badge-tac' : (cat === 'ECO' ? 'rx-badge-eco' : 'rx-badge-rx');

      const badgeCat = document.createElement('span');
      badgeCat.className = `rx-badge-cat ${catClass}`;
      badgeCat.textContent = cat;
      div.appendChild(badgeCat);

      if (item.codigo) {
        const badgeCod = document.createElement('span');
        badgeCod.className = 'cie10-code-badge';
        badgeCod.textContent = item.codigo;
        div.appendChild(badgeCod);
      }

      const spanDesc = document.createElement('span');
      spanDesc.className = 'cie10-desc-text';
      spanDesc.textContent = item.estudio;
      spanDesc.title = item.estudio;
      div.appendChild(spanDesc);

      if (item.personalizado) {
        const badgeCloud = document.createElement('span');
        badgeCloud.className = 'text-muted d-inline-flex align-items-center';
        badgeCloud.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
        badgeCloud.title = 'Guardado en catálogo personal/nube';
        div.appendChild(badgeCloud);
      }

      div.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const texto = formatearEstudioRx(item);
        actualizarEstudioEnInput(targetInputId, texto, 'add');
        searchEl.value = '';
        cerrarMenu();
      });

      div.addEventListener('mouseenter', () => { activeIdx = idx; });
      menuEl.appendChild(div);
    });

    const addRow = document.createElement('div');
    addRow.className = currentMatches.length === 0 ? 'cie10-autocomplete-item fw-semibold text-primary d-flex align-items-center gap-1' : 'cie10-autocomplete-item border-top text-primary d-flex align-items-center gap-1';
    const plusSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
    const txtAdd = currentMatches.length === 0
      ? `No aparece "${(q || '').trim().toUpperCase()}". Añadir estudio manual...`
      : '¿No encuentras el estudio? Añadir manualmente a la nube...';
    const spanAdd = document.createElement('span');
    spanAdd.textContent = txtAdd;
    addRow.innerHTML = plusSvg;
    addRow.appendChild(spanAdd);
    addRow.addEventListener('mousedown', (e) => {
      e.preventDefault();
      abrirManualConQuery(q);
    });
    menuEl.appendChild(addRow);

    menuEl.style.display = 'block';
    menuEl.classList.add('show');
  };

  searchEl.addEventListener('focus', () => {
    asegurarTarifarioImagen().then(() => {
      if (document.activeElement === searchEl) mostrarResultados();
    });
    mostrarResultados();
  });
  searchEl.addEventListener('input', mostrarResultados);
  searchEl.addEventListener('keydown', (e) => {
    const itemsDom = menuEl.querySelectorAll('.cie10-autocomplete-item');
    if (e.key === 'Escape') {
      cerrarMenu();
      return;
    }
    if (e.key === 'ArrowDown' && itemsDom.length > 0) {
      e.preventDefault();
      activeIdx = (activeIdx + 1) % itemsDom.length;
      itemsDom.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
      itemsDom[activeIdx]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp' && itemsDom.length > 0) {
      e.preventDefault();
      activeIdx = (activeIdx - 1 + itemsDom.length) % itemsDom.length;
      itemsDom.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
      itemsDom[activeIdx]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && menuEl.classList.contains('show')) {
      e.preventDefault();
      if (activeIdx >= 0 && activeIdx < currentMatches.length) {
        const chosen = currentMatches[activeIdx];
        actualizarEstudioEnInput(targetInputId, formatearEstudioRx(chosen), 'add');
        searchEl.value = '';
        cerrarMenu();
      } else if (currentMatches.length > 0 && activeIdx < 0) {
        actualizarEstudioEnInput(targetInputId, formatearEstudioRx(currentMatches[0]), 'add');
        searchEl.value = '';
        cerrarMenu();
      } else {
        abrirManualConQuery(searchEl.value);
      }
    }
  });
  searchEl.addEventListener('blur', () => setTimeout(cerrarMenu, 160));
}



export function alternarQuienFirmaSppat(quien) {
  const secAcom = document.getElementById('seccionAcompananteSppat');
  const lblSub = document.getElementById('lblAcompananteSppatSub');
  const esRep = (quien === 'REPRESENTANTE');

  if (secAcom) {
    secAcom.style.display = 'block';
    secAcom.style.borderLeft = esRep ? '4px solid #ff453a' : '';
  }
  if (lblSub) {
    lblSub.textContent = esRep
      ? 'Firmará como representante legal y se incluirá en Form. 008'
      : 'Se usa como contacto en Form. 008 (opcional si firma el paciente)';
  }

  const rPx = document.getElementById('sppat_firma_px');
  const rRep = document.getElementById('sppat_firma_rep');
  if (rPx && rRep) {
    if (esRep) rRep.checked = true;
    else rPx.checked = true;
  }

  if (esRep) {
    const nomAcom = document.getElementById('sppat_acom_nombre');
    if (nomAcom && !nomAcom.value) nomAcom.focus();
  }
}



export function seleccionarObservacionEntrega(obs) {
  const input = document.getElementById('sppat_observaciones_entrega');
  if (input) {
    input.value = obs;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

export async function descargarExpedienteSppat(opciones = {}) {
  const cedula = (document.getElementById('cedula')?.value || '').trim();
  const apellido = (document.getElementById('primer_apellido')?.value || '').trim();
  const nombre = (document.getElementById('primer_nombre')?.value || '').trim();

  if (!cedula && !apellido && !nombre) {
    Swal.fire({
      icon: 'warning',
      title: 'Datos del Paciente Requeridos',
      text: 'Por favor complete al menos la Cédula y Nombres del paciente en la sección superior antes de generar el expediente.',
      confirmButtonColor: 'var(--apple-blue)'
    });
    return;
  }

  try {
    const datos = recopilarDatosSppat();
    const incCed = document.getElementById('sppat_incluir_cedulas')?.checked !== false;
    const filasCedSppat = incCed ? obtenerFilasCedulasSppatParaPdf() : [];
    datos.incluirCedulas = incCed && filasCedSppat.length > 0;
    datos.filasCedulas = filasCedSppat;
    datos.mostrarEtiquetasCedulas = Boolean(document.getElementById('sppat_etiquetas_cedulas')?.checked);
    const docsPrev = 5 + (datos.incluirEpicrisis ? 1 : 0) + (datos.incluir012a ? 1 : 0) + (datos.incluirCedulas ? 1 : 0);
    const pagsPrev = 6 + (datos.incluirEpicrisis ? 2 : 0) + (datos.incluir012a ? 1 : 0) + (datos.incluirCedulas ? 1 : 0);
    mostrarLoader(`Compilando expediente oficial SPPAT (${docsPrev} documentos / ${pagsPrev} páginas)...`);
    const { blob, fileName, pageCount, includes012a, includesEpicrisis } = await generarExpedienteSppatBlob(datos);
    ocultarLoader();

    const usarVisor = Boolean(opciones?.soloVistaPrevia || debeUsarVisorPdf());
    if (!usarVisor) {
      // Descarga segura multiplataforma
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 2000);
    }

    // Registro seguro en contador local y sincronización
    try {
      registrarFichaGenerada({
        modo: 'sppat',
        formato: 'pdf',
        paciente: `${apellido} ${nombre}`.trim(),
        primer_apellido: apellido,
        primer_nombre: nombre,
        cedula: cedula,
        establecimiento: datos.establecimiento || 'HOSPITAL GENERAL PORTOVIEJO',
        institucion: datos.institucionCorta || 'IESS',
        medico: datos.medicoNombre || '',
        diagnostico: [datos.ciePrincipal, datos.diagnosticoPrincipal].filter(Boolean).join(' ') || 'SPPAT ACCIDENTE'
      });
      window.guardarPacienteEnCache?.();

      const instSppatAct = document.getElementById('institucion')?.value || datos.institucion || '';
      const estabSppatAct = datos.establecimiento || '';
      if (datos.medicoNombre || datos.medicoCedula) {
        registrarMedicoAlExportar({
          nombreCompleto: datos.medicoNombre,
          primerNombre: datos.primerNombreMed,
          segundoNombre: datos.segundoNombreMed,
          primerApellido: datos.primerApellidoMed,
          segundoApellido: datos.segundoApellidoMed,
          cedula: datos.medicoCedula,
          registroMsp: datos.medicoCedula,
          especialidad: datos.medicoEspecialidad || 'MEDICO',
          institucion: instSppatAct,
          establecimiento: estabSppatAct
        });
      }
      if (datos.incluirEpicrisis && (datos.epiMed1Nombre || datos.epiMed1Doc)) {
        registrarMedicoAlExportar({
          nombreCompleto: datos.epiMed1Nombre,
          primerNombre: datos.epiMed1PrimerNombre,
          segundoNombre: datos.epiMed1SegundoNombre,
          primerApellido: datos.epiMed1PrimerApellido,
          segundoApellido: datos.epiMed1SegundoApellido,
          cedula: datos.epiMed1Doc,
          registroMsp: datos.epiMed1Doc,
          especialidad: datos.epiMed1Esp || 'MEDICO',
          institucion: instSppatAct,
          establecimiento: estabSppatAct
        });
      }
      if (datos.incluirEpicrisis && (datos.epiMed2Nombre || datos.epiMed2Doc)) {
        registrarMedicoAlExportar({
          nombreCompleto: datos.epiMed2Nombre,
          cedula: datos.epiMed2Doc,
          registroMsp: datos.epiMed2Doc,
          especialidad: datos.epiMed2Esp || 'MEDICO',
          institucion: instSppatAct,
          establecimiento: estabSppatAct
        });
      }
    } catch (eCnt) {
      console.warn('Aviso en contador SPPAT:', eCnt);
    }

    const totalDocs = 5 + (includesEpicrisis ? 1 : 0) + (includes012a ? 1 : 0);
    const itemEpiHtml = includesEpicrisis ? `<li>Epicrisis (Form. 006 - Pág. 1 y 2)</li>` : '';
    const item012aHtml = includes012a ? `<li>Formulario 012A Imagenología / Rayos X</li>` : '';
    if (usarVisor) {
      abrirVisorPdf(blob, fileName);
    } else {
      Swal.fire({
        icon: 'success',
        title: '¡Expediente Generado con Éxito!',
        html: `Se descargó <b>${fileName}</b> (${pageCount} páginas).<br><br>Incluye <b>${totalDocs} documentos</b> en el orden reglamentario del hospital:<br>` +
              `<ol class="text-start small ps-4 mt-2">` +
              `<li>Autorización al Hospital</li>` +
              `<li>Consentimiento Informado (Form. 024 - Pág. 2 en blanco)</li>` +
              `<li>Acta Entrega-Recepción Servicios</li>` +
              `<li>Formulario Único Reclamación SPPAT</li>` +
              `<li>Formulario 008 Emergencia (Pág. 1 y 2)</li>` +
              itemEpiHtml +
              item012aHtml +
              `</ol>`,
        confirmButtonColor: 'var(--apple-blue)'
      });
    }
  } catch (err) {
    ocultarLoader();
    console.error('Error generando SPPAT:', err);
    Swal.fire({
      icon: 'error',
      title: 'Error al generar expediente',
      text: err.message || 'Ocurrió un error inesperado al estampar las plantillas oficiales.',
      confirmButtonColor: 'var(--apple-blue)'
    });
  }
}

export async function descargarSoloEpicrisisSppat() {
  const getVal = id => (document.getElementById(id)?.value || '').trim();
  const cedula = getVal('cedula');
  const ape = getVal('primer_apellido');
  const nom = getVal('primer_nombre');
  if (!cedula && !ape && !nom) {
    return Swal.fire({
      icon: 'warning',
      title: 'Datos del Paciente',
      text: 'Ingrese al menos Cédula y Apellidos/Nombres antes de exportar la Epicrisis.',
      confirmButtonColor: 'var(--apple-blue)'
    });
  }
  mostrarLoader('Generando Epicrisis (Form. 006)...');
  try {
    saveFormData('sppat');
    const datos = recopilarDatosSppat();
    const { blob, fileName, pageCount } = await generarSoloEpicrisisDesdeSppatBlob(datos);
    ocultarLoader();
    try {
      registrarFichaGenerada({
        modo: 'epicrisis',
        subtipo: 'sppat_epicrisis',
        formato: 'pdf',
        paciente: `${ape} ${nom}`.trim(),
        primer_apellido: ape,
        primer_nombre: nom,
        cedula,
        establecimiento: datos.establecimiento || 'HOSPITAL GENERAL PORTOVIEJO',
        institucion: datos.institucionCorta || 'IESS',
        medico: datos.medicoNombre || '',
        diagnostico: datos.diagnosticoPrincipal || ''
      });
      window.guardarPacienteEnCache?.();
      if (datos.medicoNombre || datos.medicoCedula) {
        registrarMedicoAlExportar({
          nombreCompleto: datos.medicoNombre,
          primerNombre: datos.primerNombreMed,
          segundoNombre: datos.segundoNombreMed,
          primerApellido: datos.primerApellidoMed,
          segundoApellido: datos.segundoApellidoMed,
          cedula: datos.medicoCedula,
          registroMsp: datos.medicoCedula,
          especialidad: datos.medicoEspecialidad || 'MEDICO',
          institucion: datos.institucionCorta || 'IESS',
          establecimiento: datos.establecimiento || 'HOSPITAL GENERAL PORTOVIEJO'
        });
      }
    } catch (_) {}
    if (debeUsarVisorPdf()) {
      abrirVisorPdf(blob, fileName);
    } else {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        try { document.body.removeChild(link); } catch (_) {}
        URL.revokeObjectURL(link.href);
      }, 15000);
      Swal.fire({
        icon: 'success',
        title: 'Epicrisis Generada',
        text: `Se descargó ${fileName} (${pageCount} páginas).`,
        timer: 2200,
        showConfirmButton: false
      });
    }
  } catch (err) {
    ocultarLoader();
    Swal.fire({
      icon: 'error',
      title: 'Error al generar Epicrisis',
      text: err.message || 'Ocurrió un error inesperado.',
      confirmButtonColor: 'var(--apple-blue)'
    });
  }
}

function dividirNombreMedicoSppat(nombreCompleto = '') {
  const { primerNombre, primerApellido, segundoApellido } = desglosarNombreMedico(String(nombreCompleto || '').trim().toUpperCase());
  const nombres = String(primerNombre || '').trim().split(/\s+/).filter(Boolean);
  return {
    primerNombre: nombres[0] || '',
    segundoNombre: nombres.slice(1).join(' '),
    primerApellido: primerApellido || '',
    segundoApellido: segundoApellido || ''
  };
}

let _sincronizandoMedicoSppat = false;
const _sincronizandoMedPrefix = { sppat: false, f008: false };

export function sincronizarMedicoPorPrefijoABloques(prefix = 'sppat') {
  if (_sincronizandoMedPrefix[prefix] || (prefix === 'sppat' && _sincronizandoMedicoSppat)) return;
  const elNom = document.getElementById(`${prefix}_medico_nombre`);
  if (!elNom) return;
  const partes = dividirNombreMedicoSppat(elNom.value);
  _sincronizandoMedPrefix[prefix] = true;
  if (prefix === 'sppat') _sincronizandoMedicoSppat = true;
  try {
    const map = {
      [`${prefix}_med_primer_nombre`]: partes.primerNombre,
      [`${prefix}_med_segundo_nombre`]: partes.segundoNombre,
      [`${prefix}_med_primer_ape`]: partes.primerApellido,
      [`${prefix}_med_segundo_ape`]: partes.segundoApellido
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
  } finally {
    _sincronizandoMedPrefix[prefix] = false;
    if (prefix === 'sppat') _sincronizandoMedicoSppat = false;
  }
}

function sincronizarBloquesPorPrefijoANombre(prefix = 'sppat') {
  if (_sincronizandoMedPrefix[prefix] || (prefix === 'sppat' && _sincronizandoMedicoSppat)) return;
  const getVal = id => (document.getElementById(id)?.value || '').trim().toUpperCase();
  const nombre = [
    getVal(`${prefix}_med_primer_nombre`),
    getVal(`${prefix}_med_segundo_nombre`),
    getVal(`${prefix}_med_primer_ape`),
    getVal(`${prefix}_med_segundo_ape`)
  ].filter(Boolean).join(' ');
  const elNom = document.getElementById(`${prefix}_medico_nombre`);
  if (!elNom) return;
  _sincronizandoMedPrefix[prefix] = true;
  if (prefix === 'sppat') _sincronizandoMedicoSppat = true;
  try {
    elNom.value = nombre;
  } finally {
    _sincronizandoMedPrefix[prefix] = false;
    if (prefix === 'sppat') _sincronizandoMedicoSppat = false;
  }
}

export function sincronizarMedicoSppatABloques() {
  sincronizarMedicoPorPrefijoABloques('sppat');
}

async function exportarDocumentoSolo008(formato = 'pdf', opciones = {}) {
  const cedula = (document.getElementById('cedula')?.value || '').trim();
  const apellido = (document.getElementById('primer_apellido')?.value || '').trim();
  const nombre = (document.getElementById('primer_nombre')?.value || '').trim();

  if (!cedula && !apellido && !nombre) {
    Swal.fire({
      icon: 'warning',
      title: 'Datos del Paciente Requeridos',
      text: 'Por favor complete al menos la Cédula y Nombres del paciente antes de generar el Formulario 008.',
      confirmButtonColor: 'var(--apple-blue)'
    });
    return;
  }

  const esExcel = formato === 'excel';
  try {
    const datos = recopilarDatosF008();
    mostrarLoader(esExcel ? 'Generando Formulario 008 Oficial (Excel)...' : 'Generando Formulario 008 Oficial (2 páginas)...');
    const { blob, fileName } = esExcel
      ? await generarExcelSolo008Blob(datos)
      : await generarPdfSolo008Blob(datos);
    ocultarLoader();

    const usarVisor = !esExcel && Boolean(opciones?.soloVistaPrevia || debeUsarVisorPdf());
    if (!usarVisor) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 2500);
    }

    try {
      registrarFichaGenerada({
        modo: 'f008',
        formato: esExcel ? 'excel' : 'pdf',
        paciente: `${apellido} ${nombre}`.trim(),
        primer_apellido: apellido,
        primer_nombre: nombre,
        cedula,
        establecimiento: datos.establecimiento || 'HOSPITAL GENERAL PORTOVIEJO',
        institucion: datos.institucionCorta || 'IESS',
        medico: datos.medicoNombre || '',
        diagnostico: [datos.ciePrincipal, datos.diagnosticoPrincipal].filter(Boolean).join(' ') || 'EMERGENCIA FORM. 008'
      });
      window.guardarPacienteEnCache?.();

      const instAct = document.getElementById('institucion')?.value || datos.institucion || '';
      const estabAct = datos.establecimiento || '';
      if (datos.medicoNombre || datos.medicoCedula) {
        registrarMedicoAlExportar({
          nombreCompleto: datos.medicoNombre,
          primerNombre: datos.primerNombreMed,
          segundoNombre: datos.segundoNombreMed,
          primerApellido: datos.primerApellidoMed,
          segundoApellido: datos.segundoApellidoMed,
          cedula: datos.medicoCedula,
          registroMsp: datos.medicoCedula,
          especialidad: datos.medicoEspecialidad || 'MEDICO',
          institucion: instAct,
          establecimiento: estabAct
        });
      }
    } catch (eCnt) {
      console.warn('Aviso en contador Form. 008:', eCnt);
    }

    if (usarVisor) {
      abrirVisorPdf(blob, fileName);
    } else {
      Swal.fire({
        icon: 'success',
        title: esExcel ? '¡Formulario 008 Excel Generado!' : '¡Formulario 008 Generado!',
        text: `Se descargó ${fileName}${esExcel ? '' : ' (2 páginas)'}.`,
        timer: 2200,
        showConfirmButton: false
      });
    }
  } catch (err) {
    ocultarLoader();
    console.error('Error generando Form. 008:', err);
    Swal.fire({
      icon: 'error',
      title: 'Error al generar Formulario 008',
      text: err.message || 'Ocurrió un error al estampar la plantilla oficial 008.',
      confirmButtonColor: 'var(--apple-blue)'
    });
  }
}

export async function descargarSolo008() {
  return exportarDocumentoSolo008('pdf');
}

export async function descargarExcelSolo008() {
  return exportarDocumentoSolo008('excel');
}

export function alternarPuntoDF008(activo) {
  const blk = document.getElementById('bloqueF008PuntoD');
  const chk = document.getElementById('f008_aplica_punto_d');
  const on = activo !== undefined ? Boolean(activo) : Boolean(chk?.checked);
  if (chk) chk.checked = on;
  if (blk) blk.style.display = on ? 'block' : 'none';
}

export function alternarEmbarazoF008(activo) {
  const blk = document.getElementById('bloqueF008Embarazo');
  const chk = document.getElementById('f008_aplica_embarazo');
  const on = activo !== undefined ? Boolean(activo) : Boolean(chk?.checked);
  if (chk) chk.checked = on;
  if (blk) blk.style.display = on ? 'block' : 'none';
}

export function alternarGrupoPrioritario(val) {
  if (typeof document === 'undefined') return;
  const col = document.getElementById('colEspecGrupoPrioritario');
  if (col) col.style.display = String(val || '').toUpperCase() === 'SI' ? 'block' : 'none';
}

const MAX_DX_POR_TIPO = 3;

function obtenerFilasDxUnificadasDom(modo = 'sppat') {
  const res = [];
  document.querySelectorAll(`#${modo}_dx_rows .dx-unificada-row`).forEach(row => {
    res.push({
      txt: (row.querySelector('.dx-desc')?.value || '').trim().toUpperCase(),
      cie: (row.querySelector('.dx-cie')?.value || '').trim().toUpperCase(),
      tipo: row.querySelector('.dx-tipo')?.value === 'DEF' ? 'DEF' : 'PRE'
    });
  });
  return res;
}

export function sincronizarDxUnificadosABacking(modo = 'sppat', opts = {}) {
  if (typeof document === 'undefined') return;
  const rows = obtenerFilasDxUnificadasDom(modo);
  const pre = rows.filter(r => r.tipo === 'PRE').slice(0, MAX_DX_POR_TIPO);
  const def = rows.filter(r => r.tipo === 'DEF').slice(0, MAX_DX_POR_TIPO);

  const preSlots = [
    [`${modo}_diag_principal_txt`, `${modo}_diag_principal_cie`],
    [`${modo}_diag_sec_txt`, `${modo}_diag_sec_cie`],
    [`${modo}_diag_3_txt`, `${modo}_diag_3_cie`]
  ];
  const defSlots = [
    [`${modo}_diag_def1_txt`, `${modo}_diag_def1_cie`],
    [`${modo}_diag_def2_txt`, `${modo}_diag_def2_cie`],
    [`${modo}_diag_def3_txt`, `${modo}_diag_def3_cie`]
  ];

  const escribirSlots = (slots, lista) => {
    slots.forEach(([txtId, cieId], idx) => {
      const elT = document.getElementById(txtId);
      const elC = document.getElementById(cieId);
      const item = lista[idx] || { txt: '', cie: '' };
      if (elT) elT.value = item.txt;
      if (elC) elC.value = item.cie;
    });
  };
  escribirSlots(preSlots, pre);
  escribirSlots(defSlots, def);

  if (!opts.skipSave) saveFormData(modo);
}

function renderizarFilasDxUnificadas(modo = 'sppat', rowsData = []) {
  if (typeof document === 'undefined') return;
  const cont = document.getElementById(`${modo}_dx_rows`);
  if (!cont) return;

  const lista = (Array.isArray(rowsData) && rowsData.length > 0 ? rowsData : [{ txt: '', cie: '', tipo: 'PRE' }]).slice(0, 6);
  cont.innerHTML = '';

  lista.forEach((it, idx) => {
    const row = document.createElement('div');
    row.className = 'dx-unificada-row row g-2 align-items-end';
    const placeholderTxt = idx === 0 ? 'Buscar diagnóstico o código CIE-10...' : `Diagnóstico ${idx + 1}...`;
    row.innerHTML = `
      <div class="col-12 col-md-6 position-relative">
        <label class="mb-1"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="me-1"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>Diagnóstico ${idx + 1}:</label>
        <input type="text" class="form-control cie10-search-desc dx-desc" value="${(it.txt || '').replace(/"/g, '&quot;')}" placeholder="${placeholderTxt}" autocomplete="off">
      </div>
      <div class="col-5 col-md-2 position-relative">
        <label class="mb-1">CIE-10:</label>
        <input type="text" class="form-control text-uppercase text-center fw-bold cie10-search-code dx-cie" value="${(it.cie || '').replace(/"/g, '&quot;')}" placeholder="Ej: S82.6" autocomplete="off">
      </div>
      <div class="col-5 col-md-3">
        <label class="mb-1">Tipo:</label>
        <select class="form-select dx-tipo">
          <option value="PRE" ${it.tipo !== 'DEF' ? 'selected' : ''}>Presuntivo</option>
          <option value="DEF" ${it.tipo === 'DEF' ? 'selected' : ''}>Definitivo</option>
        </select>
      </div>
      <div class="col-2 col-md-1 text-end">
        <button type="button" class="btn btn-outline-danger w-100 btn-del-dx-row" title="Quitar diagnóstico"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </div>
    `;

    const descEl = row.querySelector('.dx-desc');
    const cieEl = row.querySelector('.dx-cie');
    const tipoEl = row.querySelector('.dx-tipo');

    if (descEl && cieEl) {
      configurarAutocompleteInput(descEl, descEl, cieEl, { priorizarSppat: true });
      configurarAutocompleteInput(cieEl, descEl, cieEl, { priorizarSppat: true });
      const alCambiarTexto = () => sincronizarDxUnificadosABacking(modo);
      descEl.addEventListener('input', alCambiarTexto);
      descEl.addEventListener('change', alCambiarTexto);
      cieEl.addEventListener('input', alCambiarTexto);
      cieEl.addEventListener('change', alCambiarTexto);
    }

    if (tipoEl) {
      tipoEl.dataset.prev = it.tipo === 'DEF' ? 'DEF' : 'PRE';
      tipoEl.addEventListener('change', () => {
        const nuevoTipo = tipoEl.value === 'DEF' ? 'DEF' : 'PRE';
        const actuales = obtenerFilasDxUnificadasDom(modo);
        const totalNuevo = actuales.filter(r => r.tipo === nuevoTipo).length;
        if (totalNuevo > MAX_DX_POR_TIPO) {
          tipoEl.value = tipoEl.dataset.prev || (nuevoTipo === 'DEF' ? 'PRE' : 'DEF');
          if (typeof Swal !== 'undefined') {
            Swal.fire({
              toast: true,
              position: 'top-end',
              icon: 'info',
              title: `El formato 008 admite máx. ${MAX_DX_POR_TIPO} ${nuevoTipo === 'DEF' ? 'definitivos' : 'presuntivos'}`,
              showConfirmButton: false,
              timer: 2200
            });
          }
          return;
        }
        tipoEl.dataset.prev = nuevoTipo;
        sincronizarDxUnificadosABacking(modo);
      });
    }

    row.querySelector('.btn-del-dx-row')?.addEventListener('click', () => {
      const actuales = obtenerFilasDxUnificadasDom(modo);
      if (actuales.length <= 1) {
        if (descEl) descEl.value = '';
        if (cieEl) cieEl.value = '';
        if (tipoEl) { tipoEl.value = 'PRE'; tipoEl.dataset.prev = 'PRE'; }
        sincronizarDxUnificadosABacking(modo);
        return;
      }
      actuales.splice(idx, 1);
      renderizarFilasDxUnificadas(modo, actuales);
      sincronizarDxUnificadosABacking(modo);
    });

    cont.appendChild(row);
  });

  const btnAdd = document.getElementById(modo === 'sppat' ? 'btnAgregarDxSppat' : 'btnAgregarDxF008');
  if (btnAdd) btnAdd.style.display = lista.length >= 6 ? 'none' : 'inline-flex';
}

export function agregarFilaDxUnificada(modo = 'sppat') {
  const actuales = obtenerFilasDxUnificadasDom(modo);
  if (actuales.length >= 6) return;
  const cantPre = actuales.filter(r => r.tipo === 'PRE').length;
  const cantDef = actuales.filter(r => r.tipo === 'DEF').length;
  let nuevoTipo = cantPre < MAX_DX_POR_TIPO ? 'PRE' : 'DEF';
  if (cantPre >= MAX_DX_POR_TIPO && cantDef >= MAX_DX_POR_TIPO) return;
  actuales.push({ txt: '', cie: '', tipo: nuevoTipo });
  renderizarFilasDxUnificadas(modo, actuales);
  sincronizarDxUnificadosABacking(modo);
  const rowsDom = document.querySelectorAll(`#${modo}_dx_rows .dx-unificada-row`);
  rowsDom[rowsDom.length - 1]?.querySelector('.dx-desc')?.focus();
}

export function actualizarVisibilidadDx008(modo = 'sppat') {
  if (typeof document === 'undefined') return;
  const getV = id => (document.getElementById(id)?.value || '').trim().toUpperCase();
  const combinados = [
    { txt: getV(`${modo}_diag_principal_txt`), cie: getV(`${modo}_diag_principal_cie`), tipo: 'PRE' },
    { txt: getV(`${modo}_diag_sec_txt`), cie: getV(`${modo}_diag_sec_cie`), tipo: 'PRE' },
    { txt: getV(`${modo}_diag_3_txt`), cie: getV(`${modo}_diag_3_cie`), tipo: 'PRE' },
    { txt: getV(`${modo}_diag_def1_txt`), cie: getV(`${modo}_diag_def1_cie`), tipo: 'DEF' },
    { txt: getV(`${modo}_diag_def2_txt`), cie: getV(`${modo}_diag_def2_cie`), tipo: 'DEF' },
    { txt: getV(`${modo}_diag_def3_txt`), cie: getV(`${modo}_diag_def3_cie`), tipo: 'DEF' }
  ].filter(r => r.txt || r.cie);

  renderizarFilasDxUnificadas(modo, combinados);
  sincronizarDxUnificadosABacking(modo, { skipSave: true });
}

export function agregarSiguienteDx008(modo = 'sppat') {
  agregarFilaDxUnificada(modo);
}

export function eliminarFilaDx008(modo = 'sppat', tipo = 'pre', numero = 2) {
  const actuales = obtenerFilasDxUnificadasDom(modo);
  const targetTipo = tipo === 'def' ? 'DEF' : 'PRE';
  let matchIdx = -1;
  let seen = 0;
  for (let i = 0; i < actuales.length; i++) {
    if (actuales[i].tipo === targetTipo) {
      seen++;
      if (seen === numero) { matchIdx = i; break; }
    }
  }
  if (matchIdx >= 0) {
    actuales.splice(matchIdx, 1);
    renderizarFilasDxUnificadas(modo, actuales);
    sincronizarDxUnificadosABacking(modo);
  }
}

export function copiarPresuntivosADefinitivos(modo = 'sppat') {
  const actuales = obtenerFilasDxUnificadasDom(modo);
  const pres = actuales.filter(r => r.tipo === 'PRE' && (r.txt || r.cie));
  if (!pres.length) return;
  const sinDef = actuales.filter(r => r.tipo === 'PRE');
  const copias = pres.slice(0, MAX_DX_POR_TIPO).map(r => ({ ...r, tipo: 'DEF' }));
  renderizarFilasDxUnificadas(modo, [...sinDef, ...copias].slice(0, 6));
  sincronizarDxUnificadosABacking(modo);
}

export function actualizarVisibilidadF008Diag3() { actualizarVisibilidadDx008('f008'); }
export function agregarF008Diag3() { agregarSiguienteDx008('f008', 'pre'); }
export function eliminarF008Diag3() { eliminarFilaDx008('f008', 'pre', 3); }
export function actualizarVisibilidadSppatDiag3() { actualizarVisibilidadDx008('sppat'); }
export function agregarSppatDiag3() { agregarSiguienteDx008('sppat', 'pre'); }
export function eliminarSppatDiag3() { eliminarFilaDx008('sppat', 'pre', 3); }

export function inicializarSyncCuadroEvolucionSppat() {
  const txtCuadro = document.getElementById('sppat_epi_cuadro_custom');
  const txtEvolucion = document.getElementById('sppat_epi_evolucion');
  if (!txtCuadro || !txtEvolucion || txtCuadro.dataset.syncInit === '1') return;
  txtCuadro.dataset.syncInit = '1';

  txtEvolucion.addEventListener('input', () => {
    const valEvo = txtEvolucion.value;
    txtEvolucion.dataset.editadoManual = (Boolean(valEvo) && (valEvo !== txtCuadro.value)) ? '1' : '';
  });

  txtCuadro.addEventListener('input', () => {
    const valEvo = txtEvolucion.value;
    const manual = txtEvolucion.dataset.editadoManual === '1' && Boolean(valEvo) && (valEvo !== txtCuadro.value);
    if (!manual) {
      txtEvolucion.dataset.editadoManual = '';
      txtEvolucion.value = txtCuadro.value;
      txtEvolucion.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}

export function copiarCuadroAEvolucionSppat() {
  const custom = (document.getElementById('sppat_epi_cuadro_custom')?.value || '').trim();
  const el = document.getElementById('sppat_epi_evolucion');
  if (el && custom) {
    el.value = custom.toUpperCase();
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

export function copiarAtencionAAccidenteSppat() {
  const fAte = document.getElementById('fecha_atencion')?.value || '';
  const hAte = document.getElementById('sppat_hora_atencion')?.value || '';
  const fAcc = document.getElementById('sppat_fecha_accidente');
  const hAcc = document.getElementById('sppat_hora_accidente');
  if (fAcc && fAte) fAcc.value = fAte;
  if (hAcc && hAte) hAcc.value = hAte;
  saveFormData('sppat');
}

export function alternarReclamacionPuntos3a5Sppat(activo) {
  const on = Boolean(activo);
  const chk = document.getElementById('sppat_recl_incluir_p3_5');
  const bloque = document.getElementById('bloqueReclPuntos3a5');
  const btnPre = document.getElementById('btnPrecargarRecl008');
  if (chk) chk.checked = on;
  if (bloque) bloque.style.display = on ? 'block' : 'none';
  if (btnPre) btnPre.style.display = on ? 'inline-block' : 'none';
}

export function resumirRelatoParaReclamacionSppat() {
  const relato008 = (document.getElementById('sppat_relato_accidente')?.value || '').trim().toUpperCase();
  const dest = document.getElementById('sppat_relato_reclamacion');
  if (!dest || !relato008) return;
  const limpio = relato008.replace(/\s+/g, ' ').trim();
  dest.value = limpio.length > 160 ? `${limpio.slice(0, 157).trim()}...` : limpio;
  dest.dispatchEvent(new Event('input', { bubbles: true }));
  dest.dispatchEvent(new Event('change', { bubbles: true }));
}

export function precargarReclamacionPuntos3a5Desde008() {
  const getV = id => (document.getElementById(id)?.value || '').trim();
  const setV = (id, v) => {
    const el = document.getElementById(id);
    if (el) {
      el.value = v || '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };
  setV('sppat_recl_fecha_ingreso', getV('fecha_atencion'));
  setV('sppat_recl_hora_ingreso', getV('sppat_hora_atencion'));
  setV('sppat_recl_atencion_tipo', getV('sppat_atencion_tipo') || 'OBSERVACION');
  setV('sppat_recl_fecha_egreso', getV('sppat_fecha_egreso'));
  setV('sppat_recl_dias_estada', getV('sppat_dias_estada'));

  const dIngTxt = getV('sppat_diag_principal_txt').toUpperCase();
  const cIngCie = getV('sppat_diag_principal_cie').toUpperCase();
  const dDefTxt = getV('sppat_diag_def1_txt').toUpperCase();
  const cDefCie = getV('sppat_diag_def1_cie').toUpperCase();
  const dSecTxt = getV('sppat_diag_sec_txt').toUpperCase();
  const cSecCie = getV('sppat_diag_sec_cie').toUpperCase();
  const d1 = dIngTxt || dDefTxt;
  const c1 = dIngTxt ? cIngCie : cDefCie;
  const d2 = dDefTxt || dSecTxt || d1;
  const c2 = dDefTxt ? cDefCie : (dSecTxt ? cSecCie : c1);
  const dx1Str = d1 ? `${c1 ? c1 + ' - ' : ''}${d1}` : '';
  const dx2Str = d2 ? `${c2 ? c2 + ' - ' : ''}${d2}` : dx1Str;
  setV('sppat_recl_diag_ingreso', dx1Str);
  setV('sppat_recl_diag_egreso', dx2Str);
  saveFormData('sppat');
}

export function copiarResumen008A012aSppat() {
  const partes = [
    document.getElementById('sppat_relato_accidente')?.value,
    document.getElementById('sppat_examen_fisico')?.value,
    document.getElementById('sppat_examen_trauma')?.value
  ].map(s => (s || '').replace(/\.+$/, '').trim()).filter(Boolean);
  const resEl = document.getElementById('sppat_rx_resumen');
  if (resEl && partes.length > 0) {
    resEl.value = partes.join('. ').toUpperCase();
    resEl.dispatchEvent(new Event('input', { bubbles: true }));
    saveFormData('sppat');
  }
}

export function copiarClinica008AEpicrisisSppat(tipo) {
  if (tipo === 'cuadro') {
    const texto = [
      document.getElementById('sppat_relato_accidente')?.value,
      document.getElementById('sppat_examen_fisico')?.value,
      document.getElementById('sppat_examen_trauma')?.value
    ].map(s => (s || '').trim()).filter(Boolean).join('\n').toUpperCase();
    const el = document.getElementById('sppat_epi_cuadro_custom');
    if (el && texto) {
      el.value = texto;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      saveFormData('sppat');
    }
  } else if (tipo === 'tratamiento') {
    const rows = recopilarFilasTratamientoDom();
    const textoFilas = rows
      .filter(r => r.med)
      .map((r, i) => `${i + 1}. ${[r.med, r.dosis, r.via, r.pos, r.dias ? `X ${r.dias} D` : ''].filter(Boolean).join(' ')}`)
      .join('\n');
    const fallbackTxt = (document.getElementById('sppat_tratamiento')?.value || '').trim().toUpperCase();
    const el = document.getElementById('sppat_epi_tratamiento_custom');
    if (el && (textoFilas || fallbackTxt)) {
      el.value = textoFilas || fallbackTxt;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      saveFormData('sppat');
    }
  }
}

export function copiarDx008AEpicrisisSppat() {
  const getV = id => (document.getElementById(id)?.value || '').trim().toUpperCase();
  const raws = [
    { desc: getV('sppat_diag_def1_txt'), cie: getV('sppat_diag_def1_cie') },
    { desc: getV('sppat_diag_def2_txt'), cie: getV('sppat_diag_def2_cie') },
    { desc: getV('sppat_diag_def3_txt'), cie: getV('sppat_diag_def3_cie') },
    { desc: getV('sppat_diag_principal_txt'), cie: getV('sppat_diag_principal_cie') },
    { desc: getV('sppat_diag_sec_txt'), cie: getV('sppat_diag_sec_cie') },
    { desc: getV('sppat_diag_3_txt'), cie: getV('sppat_diag_3_cie') }
  ].filter(x => x.desc || x.cie);

  const esExt = c => /^[VWXY]/.test(c || '');
  const lesiones = raws.filter(x => !esExt(x.cie));
  const externas = raws.filter(x => esExt(x.cie));

  const setV = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v || '';
  };
  const prin = lesiones[0] || externas[0] || { desc: '', cie: '' };
  const secList = lesiones.length > 0 ? lesiones.slice(1) : externas.slice(1);
  const ext = lesiones.length > 0 ? (externas[0] || { desc: '', cie: '' }) : { desc: '', cie: '' };

  setV('sppat_epi_diag_principal_txt', prin.desc);
  setV('sppat_epi_diag_principal_cie', prin.cie);
  setV('sppat_epi_diag_sec1_txt', secList[0]?.desc || '');
  setV('sppat_epi_diag_sec1_cie', secList[0]?.cie || '');
  setV('sppat_epi_diag_sec2_txt', secList[1]?.desc || '');
  setV('sppat_epi_diag_sec2_cie', secList[1]?.cie || '');
  setV('sppat_epi_causa_ext_txt', ext.desc);
  setV('sppat_epi_causa_ext_cie', ext.cie);
  saveFormData('sppat');
}

export function copiarMedico008AEpicrisisSppat() {
  const pares = [
    ['sppat_medico_nombre', 'sppat_epi_med1_nombre'],
    ['sppat_medico_cedula', 'sppat_epi_med1_doc'],
    ['sppat_medico_esp', 'sppat_epi_med1_esp'],
    ['sppat_med_primer_nombre', 'sppat_epi_med1_primer_nombre'],
    ['sppat_med_segundo_nombre', 'sppat_epi_med1_segundo_nombre'],
    ['sppat_med_primer_ape', 'sppat_epi_med1_primer_ape'],
    ['sppat_med_segundo_ape', 'sppat_epi_med1_segundo_ape']
  ];
  pares.forEach(([src, dst]) => {
    const sEl = document.getElementById(src);
    const dEl = document.getElementById(dst);
    if (sEl && dEl) dEl.value = sEl.value || '';
  });
  const fAt = document.getElementById('fecha_atencion')?.value || '';
  const per = document.getElementById('sppat_epi_med1_periodo');
  if (per && !per.value && fAt) per.value = fAt;
  saveFormData('sppat');
}

// Filas dinámicas estructuradas para 008-N Plan de Tratamiento
let _sppatTtRowsData = [];

export function recopilarFilasTratamientoDom(containerId = 'sppat_tratamiento_rows') {
  const res = [];
  document.querySelectorAll(`#${containerId} .sppat-tt-row`).forEach(row => {
    res.push({
      med: (row.querySelector('.tt-med')?.value || '').trim().toUpperCase(),
      via: (row.querySelector('.tt-via')?.value || '').trim().toUpperCase(),
      dosis: (row.querySelector('.tt-dosis')?.value || '').trim().toUpperCase(),
      pos: (row.querySelector('.tt-pos')?.value || '').trim().toUpperCase(),
      dias: (row.querySelector('.tt-dias')?.value || '').trim()
    });
  });
  return res;
}

function renderizarListaFilasTratamiento(items, opts = {}) {
  const containerId = opts.containerId || 'sppat_tratamiento_rows';
  const modoSave = opts.modo || 'sppat';
  const cont = document.getElementById(containerId);
  if (!cont) return;

  const rowsData = (Array.isArray(items) && items.length > 0 ? items : [{}]).slice(0, 7);
  if (containerId === 'sppat_tratamiento_rows') _sppatTtRowsData = rowsData;
  cont.innerHTML = '';

  const configurarDropdownOpciones = (inp, menu, getOpciones, onSelect, mostrarTodoAlFocus = false) => {
    if (!inp || !menu) return;
    let activeIdx = -1;
    const cerrar = () => {
      menu.classList.remove('show');
      menu.style.display = 'none';
      activeIdx = -1;
    };
    const render = (forzarTodos = false) => {
      const lista = getOpciones(forzarTodos ? '' : inp.value);
      if (!lista.length) { cerrar(); return; }
      menu.innerHTML = '';
      activeIdx = -1;
      lista.forEach(item => {
        const div = document.createElement('div');
        div.className = 'cie10-autocomplete-item';
        if (typeof item === 'string') {
          div.innerHTML = `<span class="fw-bold" style="font-size: 0.82rem;">${item}</span>`;
        } else {
          div.innerHTML = `
            <div class="d-flex justify-content-between align-items-center gap-2">
              <span class="fw-bold" style="font-size: 0.84rem;">${item.med}</span>
              <span class="text-muted" style="font-size: 0.7rem;">${item.viaFija ? 'SOLO IV' : item.cat}</span>
            </div>
          `;
        }
        div.addEventListener('mousedown', (e) => {
          e.preventDefault();
          onSelect(item);
          cerrar();
          saveFormData(modoSave);
        });
        menu.appendChild(div);
      });
      menu.style.display = 'block';
      menu.classList.add('show');
    };

    inp.addEventListener('focus', () => render(mostrarTodoAlFocus));
    inp.addEventListener('click', () => render(mostrarTodoAlFocus));
    inp.addEventListener('input', () => render(false));
    inp.addEventListener('blur', () => setTimeout(cerrar, 160));
    inp.addEventListener('keydown', (e) => {
      const itemsDom = menu.querySelectorAll('.cie10-autocomplete-item');
      if (menu.style.display !== 'block' || !itemsDom.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % itemsDom.length;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + itemsDom.length) % itemsDom.length;
      } else if (e.key === 'Enter' && activeIdx >= 0) {
        e.preventDefault();
        itemsDom[activeIdx]?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        return;
      } else if (e.key === 'Escape') {
        cerrar();
        return;
      } else {
        return;
      }
      itemsDom.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
      itemsDom[activeIdx]?.scrollIntoView({ block: 'nearest' });
    });
  };

  rowsData.forEach((it, idx) => {
    const row = document.createElement('div');
    row.className = 'sppat-tt-row';
    row.innerHTML = `
      <div class="row g-1 align-items-center">
        <div class="col-12 col-md-5 position-relative">
          <input type="text" class="form-control form-control-sm tt-med" value="${(it.med || '').replace(/"/g, '&quot;')}" placeholder="${idx + 1}. Medicamento (Ej: KETOROLACO)" autocomplete="off">
          <div class="cie10-autocomplete-menu tt-med-autocomplete-menu shadow-lg"></div>
        </div>
        <div class="col-4 col-md-1 position-relative">
          <input type="text" class="form-control form-control-sm tt-via text-center" value="${(it.via || '').replace(/"/g, '&quot;')}" placeholder="Vía" autocomplete="off">
          <div class="cie10-autocomplete-menu tt-via-autocomplete-menu shadow-lg" style="min-width: 115px;"></div>
        </div>
        <div class="col-4 col-md-2">
          <input type="text" class="form-control form-control-sm tt-dosis text-center" value="${(it.dosis || '').replace(/"/g, '&quot;')}" placeholder="Dosis">
        </div>
        <div class="col-4 col-md-2 position-relative">
          <input type="text" class="form-control form-control-sm tt-pos text-center" value="${(it.pos || '').replace(/"/g, '&quot;')}" placeholder="Posología" autocomplete="off">
          <div class="cie10-autocomplete-menu tt-pos-autocomplete-menu shadow-lg" style="min-width: 130px;"></div>
        </div>
        <div class="col-9 col-md-1">
          <input type="text" class="form-control form-control-sm tt-dias text-center" value="${(it.dias || '').replace(/"/g, '&quot;')}" placeholder="Días">
        </div>
        <div class="col-3 col-md-1 text-end">
          <button type="button" class="btn btn-sm btn-outline-danger w-100 py-0 btn-del-tt-row" title="Quitar fila">×</button>
        </div>
      </div>
    `;

    const inpMed = row.querySelector('.tt-med');
    const menuMed = row.querySelector('.tt-med-autocomplete-menu');
    const inpVia = row.querySelector('.tt-via');
    const menuVia = row.querySelector('.tt-via-autocomplete-menu');
    const inpPos = row.querySelector('.tt-pos');
    const menuPos = row.querySelector('.tt-pos-autocomplete-menu');

    configurarDropdownOpciones(
      inpMed,
      menuMed,
      (q) => buscarMedicamentosEmergencia(q, 16),
      (item) => {
        if (inpMed) inpMed.value = item.med;
        if (item.viaFija && inpVia) {
          inpVia.value = item.viaFija;
        }
      },
      false
    );

    const filtrarLista = (lista, q) => {
      const n = String(q || '').trim().toUpperCase();
      if (!n) return lista;
      return lista.filter(op => op.includes(n));
    };

    configurarDropdownOpciones(
      inpVia,
      menuVia,
      (q) => filtrarLista(VIAS_TRATAMIENTO_GENERAL, q),
      (val) => { if (inpVia) inpVia.value = val; },
      true
    );

    configurarDropdownOpciones(
      inpPos,
      menuPos,
      (q) => filtrarLista(POSOLOGIAS_TRATAMIENTO_GENERAL, q),
      (val) => { if (inpPos) inpPos.value = val; },
      true
    );
    row.querySelectorAll('input').forEach(inp => {
      inp.addEventListener('input', () => saveFormData(modoSave));
    });
    row.querySelector('.btn-del-tt-row')?.addEventListener('click', () => {
      const actuales = recopilarFilasTratamientoDom(containerId);
      actuales.splice(idx, 1);
      renderizarListaFilasTratamiento(actuales, opts);
      saveFormData(modoSave);
    });
    cont.appendChild(row);
  });
}

export function agregarFilaTratamientoSppat(item = {}) {
  const actuales = recopilarFilasTratamientoDom('sppat_tratamiento_rows');
  if (actuales.length >= 7) {
    if (typeof Swal !== 'undefined') {
      Swal.fire({ icon: 'info', title: 'Límite Form. 008', text: 'El cuadro N admite hasta 7 filas.', timer: 2000, showConfirmButton: false });
    }
    return;
  }
  actuales.push(item || {});
  renderizarListaFilasTratamiento(actuales, { containerId: 'sppat_tratamiento_rows', modo: 'sppat' });
  saveFormData('sppat');
}

export function restaurarFilasTratamientoSppat(items, legacyText = '') {
  if (Array.isArray(items) && items.length > 0) {
    renderizarListaFilasTratamiento(items, { containerId: 'sppat_tratamiento_rows', modo: 'sppat' });
    return;
  }
  if (legacyText && legacyText.trim()) {
    const parsed = parseTratamientoLineas(legacyText).filter(r => r.med || r.via || r.dosis || r.pos);
    renderizarListaFilasTratamiento(parsed.length > 0 ? parsed : [{}], { containerId: 'sppat_tratamiento_rows', modo: 'sppat' });
    return;
  }
  renderizarListaFilasTratamiento([{}], { containerId: 'sppat_tratamiento_rows', modo: 'sppat' });
}

export function convertirTratamientoLibreAFilasSppat() {
  const txtEl = document.getElementById('sppat_tratamiento');
  const raw = (txtEl?.value || '').trim();
  if (!raw) return;
  const parsed = parseTratamientoLineas(raw).filter(r => r.med || r.via || r.dosis || r.pos);
  if (parsed.length > 0) {
    renderizarListaFilasTratamiento(parsed, { containerId: 'sppat_tratamiento_rows', modo: 'sppat' });
    saveFormData('sppat');
  }
}

export function agregarFilaTratamientoF008(item = {}) {
  const actuales = recopilarFilasTratamientoDom('f008_tratamiento_rows');
  if (actuales.length >= 7) {
    if (typeof Swal !== 'undefined') {
      Swal.fire({ icon: 'info', title: 'Límite Form. 008', text: 'El cuadro N admite hasta 7 filas.', timer: 2000, showConfirmButton: false });
    }
    return;
  }
  actuales.push(item || {});
  renderizarListaFilasTratamiento(actuales, { containerId: 'f008_tratamiento_rows', modo: 'f008' });
  saveFormData('f008');
}

export function restaurarFilasTratamientoF008(items, legacyText = '') {
  const opts = { containerId: 'f008_tratamiento_rows', modo: 'f008' };
  if (Array.isArray(items) && items.length > 0) {
    renderizarListaFilasTratamiento(items, opts);
    return;
  }
  if (legacyText && legacyText.trim()) {
    const parsed = parseTratamientoLineas(legacyText).filter(r => r.med || r.via || r.dosis || r.pos);
    renderizarListaFilasTratamiento(parsed.length > 0 ? parsed : [{}], opts);
    return;
  }
  renderizarListaFilasTratamiento([{}], opts);
}

export function convertirTratamientoLibreAFilasF008() {
  const txtEl = document.getElementById('f008_tratamiento');
  const raw = (txtEl?.value || '').trim();
  if (!raw) return;
  const parsed = parseTratamientoLineas(raw).filter(r => r.med || r.via || r.dosis || r.pos);
  if (parsed.length > 0) {
    renderizarListaFilasTratamiento(parsed, { containerId: 'f008_tratamiento_rows', modo: 'f008' });
    saveFormData('f008');
  }
}

export function seleccionarIndicacionAltaSppat(texto) {
  const el = document.getElementById('sppat_epi_indicaciones');
  if (!el) return;
  el.value = String(texto || '').toUpperCase();
  el.dataset.editadoManual = '1';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function alternarEpicrisisSppat(activo, manual = false) {
  const chk = document.getElementById('sppat_incluir_epicrisis');
  const bloque = document.getElementById('bloqueCamposEpicrisisSppat');
  const avisoOff = document.getElementById('avisoEpicrisisOffSppat');
  const badge = document.getElementById('badgeSppatTipo');
  const lbl = document.getElementById('lblSwitchEpicrisisSppat');
  const btnHeader = document.getElementById('btnAccordionSppatEpicrisis');
  const on = Boolean(activo);

  if (on) {
    const fEpiEl = document.getElementById('sppat_epi_fecha');
    const fAteVal = document.getElementById('fecha_atencion')?.value || '';
    if (fEpiEl && !fEpiEl.value && fAteVal) {
      fEpiEl.value = fAteVal;
    }
  }

  if (chk) {
    chk.checked = on;
    if (manual) chk.dataset.editadoManual = '1';
  }
  if (btnHeader) btnHeader.classList.toggle('sppat-epi-locked', !on);
  if (bloque) bloque.style.display = on ? 'block' : 'none';
  if (avisoOff) avisoOff.style.display = on ? 'none' : 'block';
  if (lbl) lbl.textContent = on ? 'Incluir (Sí)' : 'Incluir (No)';
  const btnSoloEpi = document.getElementById('btnGenerarSppatEpicrisisBottom');
  if (btnSoloEpi) {
    btnSoloEpi.style.display = (on && modoAppActual === 'sppat') ? 'flex' : 'none';
  }
  if (badge) {
    badge.textContent = on
      ? 'Expediente SPPAT + Epicrisis (006)'
      : 'Expediente SPPAT (Emergencia)';
  }
  if (typeof bootstrap !== 'undefined' && bootstrap.Collapse) {
    const colEl = document.getElementById('collapseSppatEpicrisis');
    if (colEl) {
      const inst = bootstrap.Collapse.getOrCreateInstance(colEl, { toggle: false });
      if (!on) inst.hide();
      else if (manual) inst.show();
    }
  }
}

export function sincronizarEgresoConEpicrisisSppat() {
  const destino = (document.getElementById('sppat_egreso_destino')?.value || 'OBSERVACION').toUpperCase();
  const atTipo = document.getElementById('sppat_atencion_tipo');
  if (atTipo) {
    if (['ALTA DEFINITIVA', 'ALTA', 'CONSULTA EXTERNA', 'CONSULTA'].includes(destino)) {
      atTipo.value = 'AMBULATORIO';
    } else if (destino === 'HOSPITALIZACION') {
      atTipo.value = 'HOSPITALIZACION';
    } else {
      atTipo.value = 'OBSERVACION';
    }
  }

  const chkEpi = document.getElementById('sppat_incluir_epicrisis');
  if (chkEpi && chkEpi.dataset.editadoManual !== '1') {
    const egresaMismoDia = [
      'ALTA DEFINITIVA', 'ALTA', 'CONSULTA EXTERNA', 'CONSULTA',
      'REFERENCIA', 'REFERENCIA INVERSA', 'DERIVACION'
    ].includes(destino);
    alternarEpicrisisSppat(egresaMismoDia, false);
  }
}

function inicializarCie10Sppat() {
  const pares = [
    ['sppat_epi_diag_principal_txt', 'sppat_epi_diag_principal_cie'],
    ['sppat_epi_diag_sec1_txt', 'sppat_epi_diag_sec1_cie'],
    ['sppat_epi_diag_sec2_txt', 'sppat_epi_diag_sec2_cie'],
    ['sppat_epi_causa_ext_txt', 'sppat_epi_causa_ext_cie']
  ];
  let catalogoPreloadIniciado = false;
  const asegurarCatalogo = () => {
    if (!catalogoPreloadIniciado) {
      catalogoPreloadIniciado = true;
      cargarCatalogoCie10Local().catch(err => console.warn('Aviso cargando CIE-10 SPPAT/008:', err));
    }
  };
  pares.forEach(([descId, cieId]) => {
    const descEl = document.getElementById(descId);
    const cieEl = document.getElementById(cieId);
    if (descEl && cieEl) {
      configurarAutocompleteInput(descEl, descEl, cieEl, { priorizarSppat: true });
      configurarAutocompleteInput(cieEl, descEl, cieEl, { priorizarSppat: true });
      descEl.addEventListener('focus', asegurarCatalogo, { once: true });
      cieEl.addEventListener('focus', asegurarCatalogo, { once: true });
    }
  });
  asegurarCatalogo();
  actualizarVisibilidadSppatDiag3();
  actualizarVisibilidadF008Diag3();
}

export function sincronizarMedicosPorEstablecimientoActual() {
  const estab = obtenerEstablecimientoActivo();
  const inst = obtenerInstitucionActiva();
  if (!estab) {
    refrescarUiMedicosActivos();
    return;
  }
  sincronizarMedicosNube(estab, inst).catch(() => {});
}

// Configuración de autocompletado y sugeridos de médicos en EPI, Epicrisis y SPPAT
function inicializarModuloMedicos() {
  const rellenarBloquesMedico = (prefix, medico) => {
    const fallback = desglosarNombreMedicoCompleto(medico?.nombreCompleto || '');
    const setV = (suf, val) => {
      const el = document.getElementById(`${prefix}_${suf}`);
      if (el) el.value = String(val || '').toUpperCase();
    };
    setV('primer_nombre', medico?.primerNombre || fallback.primerNombre);
    setV('segundo_nombre', medico?.segundoNombre || fallback.segundoNombre);
    setV('primer_ape', medico?.primerApellido || fallback.primerApellido);
    setV('segundo_ape', medico?.segundoApellido || fallback.segundoApellido);
  };

  // 1. EPI / TB
  const alSeleccionarMedicoEpi = (medico) => {
    const elMedTrat = document.getElementById('medico_tratante');
    const elMedCargo = document.getElementById('medico_cargo');
    const elTbResp = document.getElementById('tb_responsable');
    if (elMedTrat) elMedTrat.value = medico.nombreCompleto || '';
    if (elMedCargo) elMedCargo.value = (medico.especialidad || 'MEDICO').toUpperCase();
    if (elTbResp) elTbResp.value = medico.nombreCompleto || '';
    saveFormData('epi');
  };

  // 2. SPPAT Universal (008 / 012A)
  const alSeleccionarMedicoSppat = (medico) => {
    const elSppatNom = document.getElementById('sppat_medico_nombre');
    const elSppatCed = document.getElementById('sppat_medico_cedula');
    const elSppatEsp = document.getElementById('sppat_medico_esp');
    _sincronizandoMedicoSppat = true;
    try {
      if (elSppatNom) elSppatNom.value = medico.nombreCompleto || '';
      if (elSppatCed) elSppatCed.value = medico.cedula || medico.registroMsp || '';
      if (elSppatEsp) elSppatEsp.value = medico.especialidad || 'MEDICO RESIDENTE';
      rellenarBloquesMedico('sppat_med', medico);
    } finally {
      _sincronizandoMedicoSppat = false;
    }
    saveFormData('sppat');
  };

  // 3. Epicrisis standalone (006)
  const alSeleccionarMedicoEpicrisis = (medico) => {
    rellenarBloquesMedico('epicrisis_med1', medico);
    const setE = (id, v) => {
      const el = document.getElementById(id);
      if (el) {
        el.value = v || '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    setE('epicrisis_med1_doc', medico.cedula || medico.registroMsp || '');
    setE('epicrisis_med1_esp', medico.especialidad || 'MEDICO');
    setE('epicrisis_med1_nombre', medico.nombreCompleto || '');
    saveFormData('epicrisis');
  };

  // 4. Epicrisis independiente dentro de SPPAT (006)
  const alSeleccionarMedicoSppatEpi = (medico) => {
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setV('sppat_epi_med1_nombre', medico.nombreCompleto || '');
    setV('sppat_epi_med1_doc', medico.cedula || medico.registroMsp || '');
    setV('sppat_epi_med1_esp', medico.especialidad || 'MEDICO');
    rellenarBloquesMedico('sppat_epi_med1', medico);
    const per = document.getElementById('sppat_epi_med1_periodo');
    const fAt = document.getElementById('fecha_atencion')?.value || '';
    if (per && !per.value && fAt) per.value = fAt;
    saveFormData('sppat');
  };

  // 2B. Formulario 008 Independiente
  const alSeleccionarMedicoF008 = (medico) => {
    const elNom = document.getElementById('f008_medico_nombre');
    const elCed = document.getElementById('f008_medico_cedula');
    const elEsp = document.getElementById('f008_medico_esp');
    _sincronizandoMedPrefix.f008 = true;
    try {
      if (elNom) elNom.value = medico.nombreCompleto || '';
      if (elCed) elCed.value = medico.cedula || medico.registroMsp || '';
      if (elEsp) elEsp.value = medico.especialidad || 'MEDICO RESIDENTE';
      rellenarBloquesMedico('f008_med', medico);
    } finally {
      _sincronizandoMedPrefix.f008 = false;
    }
    saveFormData('f008');
  };

  // Conectar autocompletado flotante moderno en los formularios
  configurarAutocompletadoMedicos('medico_tratante', { onSelect: alSeleccionarMedicoEpi });

  ['sppat_medico_nombre', 'sppat_med_primer_nombre', 'sppat_med_primer_ape', 'sppat_medico_cedula'].forEach(id => {
    configurarAutocompletadoMedicos(id, { onSelect: alSeleccionarMedicoSppat, autoRellenarInput: false });
  });

  ['f008_medico_nombre', 'f008_med_primer_nombre', 'f008_med_primer_ape', 'f008_medico_cedula'].forEach(id => {
    configurarAutocompletadoMedicos(id, { onSelect: alSeleccionarMedicoF008, autoRellenarInput: false });
  });

  ['epicrisis_med1_primer_nombre', 'epicrisis_med1_primer_ape', 'epicrisis_med1_doc'].forEach(id => {
    configurarAutocompletadoMedicos(id, { onSelect: alSeleccionarMedicoEpicrisis, autoRellenarInput: false, mantenerDatalist: false });
  });

  [2, 3, 4].forEach(num => {
    configurarAutocompletadoMedicos(`epicrisis_med${num}_nombre`, {
      mantenerDatalist: false,
      onSelect: (m) => {
        const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
        setV(`epicrisis_med${num}_nombre`, m.nombreCompleto || '');
        setV(`epicrisis_med${num}_esp`, m.especialidad || '');
        setV(`epicrisis_med${num}_doc`, m.cedula || m.registroMsp || '');
        saveFormData('epicrisis');
      }
    });
  });

  ['sppat_epi_med1_nombre', 'sppat_epi_med1_primer_nombre', 'sppat_epi_med1_primer_ape', 'sppat_epi_med1_doc'].forEach(id => {
    configurarAutocompletadoMedicos(id, { onSelect: alSeleccionarMedicoSppatEpi, autoRellenarInput: false, mantenerDatalist: false });
  });

  configurarAutocompletadoMedicos('sppat_epi_med2_nombre', {
    mantenerDatalist: false,
    onSelect: (m) => {
      const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      setV('sppat_epi_med2_nombre', m.nombreCompleto || '');
      setV('sppat_epi_med2_esp', m.especialidad || '');
      setV('sppat_epi_med2_doc', m.cedula || m.registroMsp || '');
      saveFormData('sppat');
    }
  });

  // Barras rápidas de Médicos Frecuentes del establecimiento
  registrarBarraSugeridosMedicos('epi_medicos_sugeridos', { onSelect: alSeleccionarMedicoEpi });
  registrarBarraSugeridosMedicos('epicrisis_medicos_sugeridos', { onSelect: alSeleccionarMedicoEpicrisis });
  registrarBarraSugeridosMedicos('sppat_medicos_sugeridos', { onSelect: alSeleccionarMedicoSppat });
  registrarBarraSugeridosMedicos('sppat_epi_medicos_sugeridos', { onSelect: alSeleccionarMedicoSppatEpi });
  registrarBarraSugeridosMedicos('f008_medicos_sugeridos', { onSelect: alSeleccionarMedicoF008 });

  // Sincronización bidireccional SPPAT Universal
  const elMedSppatNom = document.getElementById('sppat_medico_nombre');
  if (elMedSppatNom) {
    elMedSppatNom.addEventListener('input', () => sincronizarMedicoPorPrefijoABloques('sppat'));
  }
  ['sppat_med_primer_nombre', 'sppat_med_segundo_nombre', 'sppat_med_primer_ape', 'sppat_med_segundo_ape'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => sincronizarBloquesPorPrefijoANombre('sppat'));
  });

  // Sincronización bidireccional Form. 008 Independiente
  const elMedF008Nom = document.getElementById('f008_medico_nombre');
  if (elMedF008Nom) {
    elMedF008Nom.addEventListener('input', () => sincronizarMedicoPorPrefijoABloques('f008'));
  }
  ['f008_med_primer_nombre', 'f008_med_segundo_nombre', 'f008_med_primer_ape', 'f008_med_segundo_ape'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => sincronizarBloquesPorPrefijoANombre('f008'));
  });

  // Sincronización bidireccional SPPAT Epicrisis Médico 1
  const elSppatEpiNom = document.getElementById('sppat_epi_med1_nombre');
  if (elSppatEpiNom) {
    elSppatEpiNom.addEventListener('input', () => {
      const d = desglosarNombreMedicoCompleto(elSppatEpiNom.value);
      const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      setV('sppat_epi_med1_primer_nombre', d.primerNombre);
      setV('sppat_epi_med1_segundo_nombre', d.segundoNombre);
      setV('sppat_epi_med1_primer_ape', d.primerApellido);
      setV('sppat_epi_med1_segundo_ape', d.segundoApellido);
    });
  }
  ['sppat_epi_med1_primer_nombre', 'sppat_epi_med1_segundo_nombre', 'sppat_epi_med1_primer_ape', 'sppat_epi_med1_segundo_ape'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        const nom = ['sppat_epi_med1_primer_nombre', 'sppat_epi_med1_segundo_nombre', 'sppat_epi_med1_primer_ape', 'sppat_epi_med1_segundo_ape']
          .map(x => (document.getElementById(x)?.value || '').trim().toUpperCase())
          .filter(Boolean)
          .join(' ');
        if (elSppatEpiNom) elSppatEpiNom.value = nom;
      });
    }
  });

  // Re-filtrar y sincronizar médicos cuando cambie institución o establecimiento
  document.getElementById('establecimiento')?.addEventListener('change', () => {
    sincronizarMedicosPorEstablecimientoActual();
  });
  document.getElementById('institucion')?.addEventListener('change', () => {
    refrescarUiMedicosActivos();
  });

  ['sppat_rx_estudio', 'f008_rx_estudio'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', sincronizarChipsRx);
      el.addEventListener('change', sincronizarChipsRx);
    }
  });

  const indAltaSppat = document.getElementById('sppat_epi_indicaciones');
  if (indAltaSppat) {
    indAltaSppat.addEventListener('input', () => {
      const v = (indAltaSppat.value || '').trim().toUpperCase();
      indAltaSppat.dataset.editadoManual = v ? '1' : '';
    });
  }

  inicializarCie10Sppat();
  inicializarSyncCuadroEvolucionSppat();
  configurarBuscadorImagenologia({
    searchInputId: 'sppat_rx_buscador',
    menuId: 'sppat_rx_buscador_menu',
    targetInputId: 'sppat_rx_estudio',
    detailsManualId: 'detallesNuevoRxSppat',
    manualNameId: 'nuevo_rx_estudio',
    manualCodeId: 'nuevo_rx_codigo'
  });
  configurarBuscadorImagenologia({
    searchInputId: 'f008_rx_buscador',
    menuId: 'f008_rx_buscador_menu',
    targetInputId: 'f008_rx_estudio',
    detailsManualId: 'detallesNuevoRxF008',
    manualNameId: 'f008_nuevo_rx_estudio',
    manualCodeId: 'f008_nuevo_rx_codigo'
  });
  asegurarTarifarioImagen().then(() => renderizarChipsRx()).catch(() => {});
  renderizarChipsRx();
  restaurarFilasTratamientoSppat([], '');
  restaurarFilasTratamientoF008([], '');

  // Sincronización perezosa de catálogos compartidos (Rx y Médicos del establecimiento activo)
  sincronizarCatalogoRxNube().then(() => renderizarChipsRx()).catch(() => {});

  setTimeout(() => {
    actualizarTipoEventoSppat();
    sincronizarChipsRx();
    inicializarCedulasSppat();
    sincronizarEgresoConEpicrisisSppat();
    sincronizarMedicosPorEstablecimientoActual();
  }, 150);
}

// Inicializar al cargar el DOM
const initAppModoYMedicos = () => {
  inicializarModuloMedicos();
  inicializarEventosEpicrisis();
  cambiarModoApp(modoAppActual, true);
  verificarArchivoCompartidoPWA();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAppModoYMedicos);
} else {
  initAppModoYMedicos();
}

// Exponer funciones al objeto global window para botones HTML onclick
window.cambiarFormularioDirecto = cambiarFormularioDirecto;
window.cambiarModoApp = cambiarModoApp;
window.alternarModoApp = alternarModoApp;
window.abrirModalCambiarFormulario = abrirModalCambiarFormulario;
window.solicitarCambioModo = abrirModalCambiarFormulario;
window.descargarExpedienteSppat = descargarExpedienteSppat;
window.descargarSoloEpicrisisSppat = descargarSoloEpicrisisSppat;
window.descargarSolo008 = descargarSolo008;
window.descargarExcelSolo008 = descargarExcelSolo008;
window.copiarResidenciaALugarNacF008 = () => {
  const canton = (document.getElementById('canton_residencia')?.value || '').trim().toUpperCase();
  const el = document.getElementById('f008_lugar_nacimiento');
  if (el && canton) {
    el.value = canton;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
};
window.copiarDireccionPacienteAFamiliarF008 = () => {
  const prin = (document.getElementById('f008_calle_principal')?.value || '').trim().toUpperCase();
  const sec = (document.getElementById('f008_calle_secundaria')?.value || '').trim().toUpperCase();
  const ref = (document.getElementById('f008_referencia_dir')?.value || '').trim().toUpperCase();
  const dirUnida = [prin && sec ? `${prin} Y ${sec}` : (prin || sec), ref].filter(Boolean).join('. ')
    || (document.getElementById('direccion')?.value || '').trim().toUpperCase();
  const el = document.getElementById('f008_acom_direccion');
  if (el && dirUnida) {
    el.value = dirUnida;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
};
window.copiarDireccionPacienteAFamiliarSppat = () => {
  const prin = (document.getElementById('sppat_calle_principal')?.value || '').trim().toUpperCase();
  const sec = (document.getElementById('sppat_calle_secundaria')?.value || '').trim().toUpperCase();
  const ref = (document.getElementById('sppat_referencia_dir')?.value || '').trim().toUpperCase();
  const dirUnida = [prin && sec ? `${prin} Y ${sec}` : (prin || sec), ref].filter(Boolean).join('. ')
    || (document.getElementById('direccion')?.value || '').trim().toUpperCase();
  const el = document.getElementById('sppat_acom_direccion');
  if (el && dirUnida) {
    el.value = dirUnida;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
};
window.copiarResidenciaAEventoSppat = () => {
  const leerTextoSelect = id => {
    const el = document.getElementById(id);
    if (!el) return '';
    if (el.tagName === 'SELECT') {
      const opt = el.options[el.selectedIndex];
      return ((opt && opt.value ? opt.text : '') || '').trim().toUpperCase();
    }
    return (el.value || '').trim().toUpperCase();
  };
  const mapa = [
    ['sppat_prov_evento', leerTextoSelect('prov_residencia')],
    ['sppat_canton_evento', leerTextoSelect('canton_residencia')],
    ['sppat_parroquia_evento', leerTextoSelect('parroquia_residencia')],
    ['sppat_barrio_evento', (document.getElementById('sppat_barrio')?.value || '').trim().toUpperCase()]
  ];
  mapa.forEach(([dstId, val]) => {
    const el = document.getElementById(dstId);
    if (el && val) {
      el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  saveFormData('sppat');
};
window.recalcularGlasgowF008 = () => {
  const clampVal = (id, min, max) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const raw = (el.value || '').trim();
    if (!raw) return null;
    const num = parseInt(raw, 10);
    if (isNaN(num)) { el.value = ''; return null; }
    const clamped = Math.min(max, Math.max(min, num));
    if (String(clamped) !== raw) el.value = String(clamped);
    return clamped;
  };
  const o = clampVal('f008_glasgow_o', 1, 4);
  const v = clampVal('f008_glasgow_v', 1, 5);
  const m = clampVal('f008_glasgow_m', 1, 6);
  const totEl = document.getElementById('f008_glasgow');
  if (!totEl) return;
  if (o === null && v === null && m === null) {
    totEl.value = '';
    totEl.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const sum = (o || 0) + (v || 0) + (m || 0);
  totEl.value = sum > 0 ? String(Math.min(15, sum)) : '';
  totEl.dispatchEvent(new Event('change', { bubbles: true }));
};
window.alternarPuntoDF008 = alternarPuntoDF008;
window.alternarEmbarazoF008 = alternarEmbarazoF008;
window.agregarF008Diag3 = agregarF008Diag3;
window.eliminarF008Diag3 = eliminarF008Diag3;
window.actualizarVisibilidadF008Diag3 = actualizarVisibilidadF008Diag3;
window.agregarFilaTratamientoF008 = agregarFilaTratamientoF008;
window.restaurarFilasTratamientoF008 = restaurarFilasTratamientoF008;
window.convertirTratamientoLibreAFilasF008 = convertirTratamientoLibreAFilasF008;
window.ejecutarExportarHeader = ejecutarExportarHeader;
window.actualizarTipoEventoSppat = actualizarTipoEventoSppat;
window.agregarEstudioRx = alternarEstudioRx;
window.alternarEstudioRx = alternarEstudioRx;
window.renderizarChipsRx = renderizarChipsRx;
window.guardarNuevoEstudioRxSppat = guardarNuevoEstudioRxSppat;
window.sincronizarChipsRx = sincronizarChipsRx;
window.abrirGestionMedicos = abrirGestionMedicos;
window.sincronizarMedicosPorEstablecimientoActual = sincronizarMedicosPorEstablecimientoActual;
window.alternarQuienFirmaSppat = alternarQuienFirmaSppat;
window.seleccionarObservacionEntrega = seleccionarObservacionEntrega;
window.agregarSppatDiag3 = agregarSppatDiag3;
window.eliminarSppatDiag3 = eliminarSppatDiag3;
window.actualizarVisibilidadSppatDiag3 = actualizarVisibilidadSppatDiag3;
window.sincronizarMedicoSppatABloques = sincronizarMedicoSppatABloques;
window.copiarCuadroAEvolucionSppat = copiarCuadroAEvolucionSppat;
window.copiarAtencionAAccidenteSppat = copiarAtencionAAccidenteSppat;
window.alternarReclamacionPuntos3a5Sppat = alternarReclamacionPuntos3a5Sppat;
window.resumirRelatoParaReclamacionSppat = resumirRelatoParaReclamacionSppat;
window.precargarReclamacionPuntos3a5Desde008 = precargarReclamacionPuntos3a5Desde008;
window.copiarResumen008A012aSppat = copiarResumen008A012aSppat;
window.copiarClinica008AEpicrisisSppat = copiarClinica008AEpicrisisSppat;
window.copiarDx008AEpicrisisSppat = copiarDx008AEpicrisisSppat;
window.copiarMedico008AEpicrisisSppat = copiarMedico008AEpicrisisSppat;
window.agregarFilaTratamientoSppat = agregarFilaTratamientoSppat;
window.restaurarFilasTratamientoSppat = restaurarFilasTratamientoSppat;
window.convertirTratamientoLibreAFilasSppat = convertirTratamientoLibreAFilasSppat;
window.seleccionarIndicacionAltaSppat = seleccionarIndicacionAltaSppat;
window.sincronizarEgresoConEpicrisisSppat = sincronizarEgresoConEpicrisisSppat;
window.alternarEpicrisisSppat = alternarEpicrisisSppat;
window.alternarGrupoPrioritario = alternarGrupoPrioritario;
window.actualizarVisibilidadDx008 = actualizarVisibilidadDx008;
window.agregarSiguienteDx008 = agregarSiguienteDx008;
window.agregarFilaDxUnificada = agregarFilaDxUnificada;
window.eliminarFilaDx008 = eliminarFilaDx008;
window.copiarPresuntivosADefinitivos = copiarPresuntivosADefinitivos;
window.abrirModalPegarAs400Paciente = abrirModalPegarAs400Paciente;
window.abrirModalPegarSignosAS400 = async function abrirModalPegarSignosAS400(modo = 'f008') {
  if (typeof Swal === 'undefined') return;
  const pref = modo === 'sppat' ? 'sppat' : 'f008';
  const { value: texto } = await Swal.fire({
    title: 'Pegar signos vitales AS400',
    input: 'textarea',
    inputPlaceholder: 'Pega aquí los signos vitales copiados del AS400 (001 Temperatura, 002 Tensión Arterial, 003 Pulso, 004 Frecuencia respiratoria, 005 Peso, 013 Saturacion Oxigeno)...',
    inputAttributes: { rows: 6, style: 'font-family: monospace; font-size: 0.78rem;' },
    showCancelButton: true,
    confirmButtonText: 'Rellenar signos',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--apple-blue)',
    didOpen: () => {
      setTimeout(() => Swal.getInput()?.focus(), 120);
    }
  });
  if (!texto) return;
  const sv = parsearSignosVitalesAS400(texto);
  if (!sv) {
    Swal.fire({
      icon: 'warning',
      title: 'Formato no reconocido',
      text: 'No se detectaron signos vitales válidos (PA, Pulso, FR, Peso, Talla, SpO2 o Temperatura).',
      confirmButtonColor: 'var(--apple-blue)'
    });
    return;
  }
  const setCampo = (suffix, val) => {
    if (!val) return false;
    const el = document.getElementById(`${pref}_${suffix}`);
    if (!el) return false;
    el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  };
  const llenados = [];
  if (setCampo('pa', sv.pa)) llenados.push(`PA: ${sv.pa}`);
  if (setCampo('pulso', sv.pulso)) llenados.push(`Pulso: ${sv.pulso}`);
  if (setCampo('fr', sv.fr)) llenados.push(`FR: ${sv.fr}`);
  if (setCampo('spo2', sv.spo2)) llenados.push(`SpO2: ${sv.spo2}%`);
  if (setCampo('peso', sv.peso)) llenados.push(`Peso: ${sv.peso} kg`);
  if (setCampo('talla', sv.talla)) llenados.push(`Talla: ${sv.talla} cm`);
  if (sv.temperatura && !document.getElementById(`${pref}_temp`)) {
    llenados.push(`Temp leída: ${sv.temperatura} °C (sin casilla en este formulario)`);
  } else if (setCampo('temp', sv.temperatura)) {
    llenados.push(`Temp: ${sv.temperatura} °C`);
  }
  saveFormData(pref);
  setTimeout(() => {
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: llenados.length > 0 ? 'Signos vitales importados' : 'Sin campos coincidentes',
      text: llenados.join(' · '),
      showConfirmButton: false,
      timer: 2600
    });
  }, 140);
};
window.aplicarDatosPacienteAutocompletado = aplicarDatosPacienteAutocompletado;
window.previsualizarPdfActual = function previsualizarPdfActual() {
  const modo = window.modoAppActual || 'epi';
  if (modo === 'sppat') return descargarExpedienteSppat({ soloVistaPrevia: true });
  if (modo === 'f008') return exportarDocumentoSolo008('pdf', { soloVistaPrevia: true });
  if (modo === 'epicrisis') return window.descargarEpicrisisSegura?.('pdf', { soloVistaPrevia: true });
  return window.descargarFichaSegura?.('pdf', false, true);
};