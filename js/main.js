// js/main.js
import { dbSintomas, dbVacunas } from './constants.js';
import { initTheme, enfocarElementoSeguro, mostrarLoader, ocultarLoader } from './ui.js';
import { setupAutoSave, saveFormData, loadFormData, desbloquearInicializacion } from './storage.js';
import { obtenerFechaLocalISO } from './epiUtils.js';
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
  validarCedulaEcuatoriana
} from './medicos.js';
import {
  obtenerCatalogoRxCompleto,
  formatearEstudioRx,
  guardarEstudioRxPersonalizado,
  eliminarEstudioRxPersonalizado,
  sincronizarCatalogoRxNube
} from './rxCatalog.js';
import {
  recopilarDatosSppat,
  generarExpedienteSppatBlob,
  parseTratamientoLineas
} from './sppat.js';
import { descargarFichaSegura } from './api.js';
import {
  descargarEpicrisisSegura,
  inicializarEventosEpicrisis,
  cargarCatalogoCie10Local,
  configurarAutocompleteInput,
  desglosarNombreMedico
} from './epicrisis.js';
import { inicializarContador, registrarFichaGenerada, mostrarModalEstadisticas } from './counter.js';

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
  const labelCedula = cedulaInput.previousElementSibling;
  
  let typingTimer;
  const doneTypingInterval = 800; // 800ms de inactividad para validar

  function sincronizarModoInputCedula() {
    const nac = nacionalidadInput.value.trim().toUpperCase();
    if (nac === 'ECUATORIANA' || nac === '') {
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
    const val = cedulaInput.value.trim();

    if (nac === 'ECUATORIANA' || nac === '') {
      if (val.length === 0) {
        cedulaInput.classList.add('input-error');
        if (labelCedula) {
          labelCedula.innerText = 'Cédula (Requerida):';
          labelCedula.style.color = 'var(--apple-red)';
        }
      } else if (val.length !== 10 || !validarCedulaEcuatoriana(val)) {
        cedulaInput.classList.add('input-error');
        if (labelCedula) {
          labelCedula.innerText = 'Cédula (Inválida):';
          labelCedula.style.color = 'var(--apple-red)';
        }
      } else {
        cedulaInput.classList.remove('input-error');
        if (labelCedula) {
          labelCedula.innerText = 'Cédula (Válida):';
          labelCedula.style.color = 'var(--apple-blue)';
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

  // Eventos
  cedulaInput.addEventListener('input', onInputHandler);
  cedulaInput.addEventListener('blur', () => {
      clearTimeout(typingTimer);
      ejecutarValidacion(); // Valida de golpe al cambiar de celda
  });
  
  nacionalidadInput.addEventListener('input', () => {
     onInputHandler();
     ejecutarValidacion();
  });
  
  setTimeout(() => {
     if(cedulaInput.value.trim().length > 0) ejecutarValidacion();
  }, 500); 
}

// ==========================================
// LISTENERS PRINCIPALES DE CARGA (DOMContentLoaded)
// ==========================================
document.addEventListener('DOMContentLoaded', () => {

  // Iniciamos Validación de Cédula
  setupValidacionCedula();

  if (!localStorage.getItem('aviso_nube_vista')) {
    Swal.fire({
      title: '¡Nuevas Funciones! 🚀',
      html: '☁️ Ahora puedes <b>acceder usando tu número de cédula</b> para guardar fichas temporalmente en la nube (Ideal para llenar en el celular e imprimir en la computadora).<br><br>🫁 <b>NUEVO:</b> Se ha integrado la <b>Ficha de Tuberculosis</b>. El formulario adicional aparecerá automáticamente cuando selecciones un diagnóstico relacionado a Tuberculosis en la sección de CIE-10.',
      icon: 'info',
      confirmButtonText: '¡Genial, Entendido!',
      confirmButtonColor: 'var(--apple-blue)'
    }).then(() => {
      localStorage.setItem('aviso_nube_vista', 'true');
    });
  }
  const expNinguno = document.getElementById('exp_ninguno');
  if(expNinguno) toggleExposicion(expNinguno.checked);

  mostrarLoader("Cargando base de datos local...");
  fetch('catalogos.json')
    .then(response => response.text())
    .then(dataStr => {
      try { initData(dataStr); } catch (err) {
        desbloquearInicializacion();
        ocultarLoader();
        document.body.innerHTML = `<div class="container mt-5 text-center"><h3 class="text-danger">⚠️ Error de formato</h3><textarea class="form-control" style="height: 300px; font-size: 12px;">${err.toString()}</textarea></div>`;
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

  // ACORDEÓN SCROLL (solo cuando el usuario hace clic manual en el botón del acordeón)
  let _ultimoClickAcordeonAt = 0;
  const registrarScrollAcordeon = (id) => {
    const container = document.getElementById(id);
    if (!container) return;
    container.addEventListener('click', (e) => {
      if (e.target.closest('.accordion-button')) {
        _ultimoClickAcordeonAt = Date.now();
      }
    });
    container.addEventListener('shown.bs.collapse', function (e) {
      if (!e.target.classList.contains('accordion-collapse')) return;
      if (Date.now() - _ultimoClickAcordeonAt > 1200) return;
      _ultimoClickAcordeonAt = 0;
      const element = e.target.parentElement;
      requestAnimationFrame(() => {
        const header = document.querySelector('.glass-header');
        const headerOffset = header ? header.offsetHeight : 0;
        const targetY = Math.max(0, window.scrollY + element.getBoundingClientRect().top - headerOffset - 12);
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      });
    });
  };
  registrarScrollAcordeon('accordionFicha');
  registrarScrollAcordeon('accordionSppat');

  // EVENTOS SUELTOS DE INPUTS DEPENDIENTES
  const sec5 = document.getElementById('sec5');
  if(sec5) {
    sec5.addEventListener('change', (e) => {
      if (e.target.classList.contains('chk-exp') && (e.target.id === 'exp_agua_suelo' || e.target.id === 'exp_alimentos')) validarProcedenciaAgua();
    });
  }

  document.querySelectorAll('input[name="rad_procedencia"]').forEach(r => {
    r.addEventListener('change', (e) => {
      const inpOtro = document.getElementById('procedencia_agua_otro'); toggleElementos([inpOtro], e.target.value === 'Otro');
      if (e.target.value === 'Otro') inpOtro.focus(); else inpOtro.value = '';
    });
  });

  document.querySelectorAll('input[name="rad_tipo_exp"]').forEach(r => {
    r.addEventListener('change', (e) => {
      const inpOtro = document.getElementById('tipo_exposicion_otro'); toggleElementos([inpOtro], e.target.value === 'Otras');
      if (e.target.value === 'Otras') inpOtro.focus(); else inpOtro.value = '';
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
      toggleElementos([document.getElementById('fecha_fallecimiento')], e.target.value === 'FALLECIDO');
      if (e.target.value !== 'FALLECIDO') document.getElementById('fecha_fallecimiento').value = '';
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

  // Sincronización en tiempo real del nombre de representante y fila en Contactos
  ['rep_primer_apellido', 'rep_segundo_apellido', 'rep_primer_nombre', 'rep_segundo_nombre', 'rep_relacion', 'rep_en_contactos', 'parroquia_residencia'].forEach(id => {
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

  const nac = new Date(fNacVal + 'T12:00:00');
  const refDate = fAteVal ? new Date(fAteVal + 'T12:00:00') : new Date();

  if (isNaN(nac.getTime()) || isNaN(refDate.getTime()) || nac > refDate) {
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
  if (anos > 0) {
    texto = `${anos} año${anos > 1 ? 's' : ''}${meses > 0 ? `, ${meses} m` : ''}`;
  } else if (meses > 0) {
    texto = `${meses} mes${meses > 1 ? 'es' : ''}${dias > 0 ? `, ${dias} d` : ''}`;
  } else {
    texto = `${Math.max(0, dias)} día${dias !== 1 ? 's' : ''}`;
  }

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

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPWAInstallPrompt = e;

  // Si no ha sido descartado recientemente ni está ya instalada, mostrar el banner tras unos segundos
  const dismissedUntil = localStorage.getItem('pwaDismissedUntil');
  const now = Date.now();
  if (!isStandalone && (!dismissedUntil || now > parseInt(dismissedUntil, 10))) {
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
  const txtInstall = document.getElementById('txtBtnInstallApp');
  if (txtInstall) txtInstall.innerText = '✓ App Instalada (Modo Offline)';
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
      const txtInstall = document.getElementById('txtBtnInstallApp');
      if (txtInstall) txtInstall.innerText = '✓ App Instalada';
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
    if (badgeText) badgeText.innerText = '⚡ Modo Offline';
  } else {
    badge.classList.remove('d-none');
    badge.classList.add('online');
    if (badgeText) badgeText.innerText = '🟢 En línea';
    setTimeout(() => {
      if (navigator.onLine) badge.classList.add('d-none');
    }, 2800);
  }
}

export function mostrarInfoModoOffline() {
  Swal.fire({
    icon: 'info',
    title: navigator.onLine ? 'Conexión Activa' : '⚡ Modo Offline Activo',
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

// Si ya está instalada, actualizar el texto del botón del menú
if (isStandalone) {
  const txtInstall = document.getElementById('txtBtnInstallApp');
  if (txtInstall) txtInstall.innerText = '✓ App Instalada (Offline)';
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
  if (savedModo === 'sppat' || savedModo === 'epi' || savedModo === 'epicrisis') modoAppActual = savedModo;
} catch(e) {}
window.modoAppActual = modoAppActual;

export function alternarModoApp() {
  let nuevoModo = 'epi';
  if (modoAppActual === 'epi') nuevoModo = 'sppat';
  else if (modoAppActual === 'sppat') nuevoModo = 'epicrisis';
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
  document.body.setAttribute('data-modo', modo);
  try { localStorage.setItem('modoAppActual', modo); } catch(e) {}
  if (!esCargaInicial && modoAnterior !== modo) {
    loadFormData(modo, true);
  }

  // 1. Elementos del Switcher Superior Izquierdo (Desktop)
  const headerTitulo = document.getElementById('headerTituloFormulario');
  const headerBadge = document.getElementById('headerBadgeFormulario');
  const optEpi = document.getElementById('optSwitchEpi');
  const optSppat = document.getElementById('optSwitchSppat');
  const optEpicrisis = document.getElementById('optSwitchEpicrisis');

  // 2. Elementos del Switcher en Móvil
  const mobileTitulo = document.getElementById('mobileTituloFormulario');
  const mobileBadge = document.getElementById('mobileBadgeModo');
  const mobileIconWrap = document.getElementById('mobileModeIconWrap');
  const optEpiMobile = document.getElementById('optSwitchEpiMobile');
  const optSppatMobile = document.getElementById('optSwitchSppatMobile');
  const optEpicrisisMobile = document.getElementById('optSwitchEpicrisisMobile');

  // 3. Encabezados de tarjetas adaptables
  const txtTituloUnidad = document.getElementById('txtTituloUnidadCard');
  const txtTituloIdent = document.getElementById('txtTituloIdentificacion');

  // 4. Contenedores y botones
  const contEpi = document.getElementById('contenedorEpiTb');
  const contSppat = document.getElementById('contenedorSppat');
  const contEpicrisis = document.getElementById('contenedorEpicrisis');

  const btnExportHeader = document.getElementById('btnExportarHeader');
  const btnGenPdfBottom = document.getElementById('btnGenerarPdfBottom');
  const btnGenExcelBottom = document.getElementById('btnGenerarExcelBottom');
  const btnGenSppatBottom = document.getElementById('btnGenerarSppatBottom');
  const btnGenEpicrisisExcelBottom = document.getElementById('btnGenerarEpicrisisExcelBottom');
  const btnGenEpicrisisPdfBottom = document.getElementById('btnGenerarEpicrisisPdfBottom');

  if (optEpi) optEpi.classList.remove('active');
  if (optSppat) optSppat.classList.remove('active');
  if (optEpicrisis) optEpicrisis.classList.remove('active');
  if (optEpiMobile) optEpiMobile.classList.remove('active');
  if (optSppatMobile) optSppatMobile.classList.remove('active');
  if (optEpicrisisMobile) optEpicrisisMobile.classList.remove('active');

  if (modo === 'sppat') {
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
    if (btnGenEpicrisisExcelBottom) btnGenEpicrisisExcelBottom.style.display = 'none';
    if (btnGenEpicrisisPdfBottom) btnGenEpicrisisPdfBottom.style.display = 'none';

    sincronizarChipsRx();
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
    if (btnGenEpicrisisExcelBottom) btnGenEpicrisisExcelBottom.style.display = 'none';
    if (btnGenEpicrisisPdfBottom) btnGenEpicrisisPdfBottom.style.display = 'none';
  }

  // Ubicar Fecha Atención dentro de SPPAT junto a Hora Atención, o restaurarla en Establecimiento
  const colFechaAtencion = document.getElementById('colFechaAtencion');
  const sppatRowAtencion = document.getElementById('sppatRowAtencion');
  const anchorFechaEst = document.getElementById('anchorFechaAtencionEstablecimiento');
  if (colFechaAtencion) {
    if (modo === 'sppat' && sppatRowAtencion) {
      colFechaAtencion.className = 'col-6 col-md-3';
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
  if (modoAppActual === 'sppat') {
    await descargarExpedienteSppat();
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

export function alternarEstudioRx(chipBtn, estudio) {
  const inputRx = document.getElementById('sppat_rx_estudio');
  if (!inputRx) return;
  const target = (estudio || chipBtn?.getAttribute('data-estudio') || '').trim().toUpperCase();
  if (!target) return;

  const targetCodigoMatch = target.match(/^\s*(\d{4,6})\s*[-–—]\s*/);
  const targetCodigo = targetCodigoMatch ? targetCodigoMatch[1] : null;
  const targetDesc = target.replace(/^\d{4,6}\s*[-–—]\s*/, '').trim().toUpperCase();

  let items = inputRx.value
    .split(/[,;\n]+/)
    .map(s => s.trim().toUpperCase())
    .filter(s => s.length > 0);

  const index = items.findIndex(item => {
    if (targetCodigo && item.includes(targetCodigo)) return true;
    const itemDesc = item.replace(/^\d{4,6}\s*[-–—]\s*/, '').trim().toUpperCase();
    return (targetDesc.length >= 4 && itemDesc === targetDesc) || item === target;
  });

  if (index >= 0) {
    items.splice(index, 1);
  } else {
    items.push(target);
  }

  const listaUnica = [];
  const clavesVistas = new Set();
  for (const item of items) {
    const cleanDesc = item.replace(/^\d{4,6}\s*[-–—]\s*/, '').trim().toUpperCase();
    const key = cleanDesc || item;
    if (!clavesVistas.has(key)) {
      clavesVistas.add(key);
      listaUnica.push(item);
    }
  }

  inputRx.value = listaUnica.join(' / ');
  inputRx.dispatchEvent(new Event('input', { bubbles: true }));
  inputRx.dispatchEvent(new Event('change', { bubbles: true }));
  sincronizarChipsRx();
}

export function renderizarChipsRx() {
  const cont = document.getElementById('chipsRxContainer');
  if (!cont) return;
  const catalogo = obtenerCatalogoRxCompleto();
  cont.innerHTML = '';

  catalogo.forEach(item => {
    const texto = formatearEstudioRx(item);
    if (!texto) return;

    const wrap = document.createElement('div');
    wrap.className = 'chip-rx-wrapper';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-chip-rx';
    btn.setAttribute('data-estudio', texto);
    btn.textContent = item.codigo ? `${item.codigo} · ${item.estudio}` : item.estudio;
    btn.title = item.personalizado ? 'Estudio personalizado guardado (Local/Nube)' : 'Estudio frecuente de emergencia';
    btn.addEventListener('click', () => alternarEstudioRx(btn, texto));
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

  sincronizarChipsRx();
}

export function guardarNuevoEstudioRxSppat() {
  const inEst = document.getElementById('nuevo_rx_estudio');
  const inCod = document.getElementById('nuevo_rx_codigo');
  const est = (inEst?.value || '').trim().toUpperCase();
  const cod = (inCod?.value || '').trim().toUpperCase();
  if (!est) {
    inEst?.focus();
    return;
  }
  const guardado = guardarEstudioRxPersonalizado({ estudio: est, codigo: cod });
  if (inEst) inEst.value = '';
  if (inCod) inCod.value = '';
  renderizarChipsRx();
  if (guardado) {
    const texto = formatearEstudioRx(guardado);
    const inputRx = document.getElementById('sppat_rx_estudio');
    if (inputRx && !inputRx.value.toUpperCase().includes(guardado.estudio)) {
      alternarEstudioRx(null, texto);
    }
  }
}

export function sincronizarChipsRx() {
  const inputRx = document.getElementById('sppat_rx_estudio');
  const valor = (inputRx?.value || '').toUpperCase();
  const chips = document.querySelectorAll('.btn-chip-rx');

  chips.forEach(chip => {
    const estudioFull = (chip.getAttribute('data-estudio') || '').toUpperCase();
    const codigoMatch = estudioFull.match(/^\s*(\d{4,6})\s*[-–—]/);
    const codigo = codigoMatch ? codigoMatch[1] : null;
    const descLimpia = estudioFull.replace(/^\d{4,6}\s*[-–—]\s*/, '').trim();

    let activo = false;
    if (codigo && valor.includes(codigo)) {
      activo = true;
    } else if (descLimpia.length >= 4 && valor.includes(descLimpia)) {
      activo = true;
    }

    chip.classList.toggle('active', activo);
  });
}



export function alternarQuienFirmaSppat(quien) {
  const secAcom = document.getElementById('seccionAcompananteSppat');
  const esRep = (quien === 'REPRESENTANTE');

  if (secAcom) {
    secAcom.style.display = esRep ? 'block' : 'none';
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

export async function descargarExpedienteSppat() {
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
    const docsPrev = 5 + (datos.incluirEpicrisis ? 1 : 0) + (datos.incluir012a ? 1 : 0);
    const pagsPrev = 6 + (datos.incluirEpicrisis ? 2 : 0) + (datos.incluir012a ? 1 : 0);
    mostrarLoader(`Compilando expediente oficial SPPAT (${docsPrev} documentos / ${pagsPrev} páginas)...`);
    const { blob, fileName, pageCount, includes012a, includesEpicrisis } = await generarExpedienteSppatBlob(datos);
    ocultarLoader();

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

export function sincronizarMedicoSppatABloques() {
  if (_sincronizandoMedicoSppat) return;
  const elNom = document.getElementById('sppat_medico_nombre');
  if (!elNom) return;
  const partes = dividirNombreMedicoSppat(elNom.value);
  _sincronizandoMedicoSppat = true;
  try {
    const map = {
      sppat_med_primer_nombre: partes.primerNombre,
      sppat_med_segundo_nombre: partes.segundoNombre,
      sppat_med_primer_ape: partes.primerApellido,
      sppat_med_segundo_ape: partes.segundoApellido
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
  } finally {
    _sincronizandoMedicoSppat = false;
  }
}

function sincronizarBloquesSppatANombre() {
  if (_sincronizandoMedicoSppat) return;
  const getVal = id => (document.getElementById(id)?.value || '').trim().toUpperCase();
  const nombre = [
    getVal('sppat_med_primer_nombre'),
    getVal('sppat_med_segundo_nombre'),
    getVal('sppat_med_primer_ape'),
    getVal('sppat_med_segundo_ape')
  ].filter(Boolean).join(' ');
  const elNom = document.getElementById('sppat_medico_nombre');
  if (!elNom) return;
  _sincronizandoMedicoSppat = true;
  try {
    elNom.value = nombre;
  } finally {
    _sincronizandoMedicoSppat = false;
  }
}

export function actualizarVisibilidadSppatDiag3() {
  if (typeof document === 'undefined') return;
  const fila = document.getElementById('filaSppatDiag3');
  const contBtn = document.getElementById('contenedorBtnAgregarSppatDiag3');
  const txt3 = (document.getElementById('sppat_diag_3_txt')?.value || '').trim();
  const cie3 = (document.getElementById('sppat_diag_3_cie')?.value || '').trim();
  const visible = Boolean(txt3 || cie3) || fila?.dataset.forzado === '1';
  if (fila) fila.style.display = visible ? 'flex' : 'none';
  if (contBtn) contBtn.style.display = visible ? 'none' : 'block';
}

export function agregarSppatDiag3() {
  const fila = document.getElementById('filaSppatDiag3');
  if (fila) {
    fila.dataset.forzado = '1';
    fila.style.display = 'flex';
  }
  const contBtn = document.getElementById('contenedorBtnAgregarSppatDiag3');
  if (contBtn) contBtn.style.display = 'none';
  document.getElementById('sppat_diag_3_txt')?.focus();
}

export function eliminarSppatDiag3() {
  const fila = document.getElementById('filaSppatDiag3');
  if (fila) {
    delete fila.dataset.forzado;
    fila.style.display = 'none';
  }
  ['sppat_diag_3_txt', 'sppat_diag_3_cie'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.value = '';
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  const tipo3 = document.getElementById('sppat_diag_tipo_3');
  if (tipo3) tipo3.value = 'PRE';
  const contBtn = document.getElementById('contenedorBtnAgregarSppatDiag3');
  if (contBtn) contBtn.style.display = 'block';
}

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

  const d1 = getV('sppat_diag_principal_txt').toUpperCase();
  const c1 = getV('sppat_diag_principal_cie').toUpperCase();
  const d2 = getV('sppat_diag_sec_txt').toUpperCase();
  const c2 = getV('sppat_diag_sec_cie').toUpperCase();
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

export function recopilarFilasTratamientoDom() {
  const res = [];
  document.querySelectorAll('#sppat_tratamiento_rows .sppat-tt-row').forEach(row => {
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

function renderizarListaFilasTratamiento(items) {
  const cont = document.getElementById('sppat_tratamiento_rows');
  if (!cont) return;

  // Asegurar datalists compartidos de Vías y Posologías
  if (!document.getElementById('listaViasMedSppat')) {
    const dlV = document.createElement('datalist');
    dlV.id = 'listaViasMedSppat';
    dlV.innerHTML = ['IV', 'VO', 'IM', 'SC', 'TOPICA', 'INHAL'].map(v => `<option value="${v}">`).join('');
    document.body.appendChild(dlV);
  }
  if (!document.getElementById('listaPosologiasSppat')) {
    const dlP = document.createElement('datalist');
    dlP.id = 'listaPosologiasSppat';
    dlP.innerHTML = ['STAT', 'C/8H', 'C/12H', 'C/6H', 'C/24H', 'PRN'].map(p => `<option value="${p}">`).join('');
    document.body.appendChild(dlP);
  }

  _sppatTtRowsData = (Array.isArray(items) && items.length > 0 ? items : [{}]).slice(0, 7);
  cont.innerHTML = '';

  _sppatTtRowsData.forEach((it, idx) => {
    const row = document.createElement('div');
    row.className = 'sppat-tt-row';
    row.innerHTML = `
      <div class="row g-1 align-items-center">
        <div class="col-12 col-md-5">
          <input type="text" class="form-control form-control-sm tt-med" value="${(it.med || '').replace(/"/g, '&quot;')}" placeholder="${idx + 1}. Medicamento (Ej: KETOROLACO 30MG)">
        </div>
        <div class="col-4 col-md-1">
          <input type="text" class="form-control form-control-sm tt-via text-center" list="listaViasMedSppat" value="${(it.via || '').replace(/"/g, '&quot;')}" placeholder="Vía">
        </div>
        <div class="col-4 col-md-2">
          <input type="text" class="form-control form-control-sm tt-dosis text-center" value="${(it.dosis || '').replace(/"/g, '&quot;')}" placeholder="Dosis">
        </div>
        <div class="col-4 col-md-2">
          <input type="text" class="form-control form-control-sm tt-pos text-center" list="listaPosologiasSppat" value="${(it.pos || '').replace(/"/g, '&quot;')}" placeholder="Posología">
        </div>
        <div class="col-9 col-md-1">
          <input type="text" class="form-control form-control-sm tt-dias text-center" value="${(it.dias || '').replace(/"/g, '&quot;')}" placeholder="Días">
        </div>
        <div class="col-3 col-md-1 text-end">
          <button type="button" class="btn btn-sm btn-outline-danger w-100 py-0 btn-del-tt-row" title="Quitar fila">×</button>
        </div>
      </div>
    `;
    row.querySelectorAll('input').forEach(inp => {
      inp.addEventListener('input', () => saveFormData('sppat'));
    });
    row.querySelector('.btn-del-tt-row')?.addEventListener('click', () => {
      const actuales = recopilarFilasTratamientoDom();
      actuales.splice(idx, 1);
      renderizarListaFilasTratamiento(actuales);
      saveFormData('sppat');
    });
    cont.appendChild(row);
  });
}

export function agregarFilaTratamientoSppat(item = {}) {
  const actuales = recopilarFilasTratamientoDom();
  if (actuales.length >= 7) {
    if (typeof Swal !== 'undefined') {
      Swal.fire({ icon: 'info', title: 'Límite Form. 008', text: 'El cuadro N admite hasta 7 filas.', timer: 2000, showConfirmButton: false });
    }
    return;
  }
  actuales.push(item || {});
  renderizarListaFilasTratamiento(actuales);
  saveFormData('sppat');
}

export function restaurarFilasTratamientoSppat(items, legacyText = '') {
  if (Array.isArray(items) && items.length > 0) {
    renderizarListaFilasTratamiento(items);
    return;
  }
  if (legacyText && legacyText.trim()) {
    const parsed = parseTratamientoLineas(legacyText).filter(r => r.med || r.via || r.dosis || r.pos);
    renderizarListaFilasTratamiento(parsed.length > 0 ? parsed : [{}]);
    return;
  }
  renderizarListaFilasTratamiento([{}]);
}

export function convertirTratamientoLibreAFilasSppat() {
  const txtEl = document.getElementById('sppat_tratamiento');
  const raw = (txtEl?.value || '').trim();
  if (!raw) return;
  const parsed = parseTratamientoLineas(raw).filter(r => r.med || r.via || r.dosis || r.pos);
  if (parsed.length > 0) {
    renderizarListaFilasTratamiento(parsed);
    saveFormData('sppat');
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
  const on = Boolean(activo);

  if (chk) {
    chk.checked = on;
    if (manual) chk.dataset.editadoManual = '1';
  }
  if (bloque) bloque.style.display = on ? 'block' : 'none';
  if (avisoOff) avisoOff.style.display = on ? 'none' : 'block';
  if (lbl) lbl.textContent = on ? 'Incluir Epicrisis (Sí)' : 'Incluir Epicrisis (No)';
  if (badge) {
    badge.textContent = on
      ? 'Expediente SPPAT + Epicrisis (006)'
      : 'Expediente SPPAT (Emergencia)';
  }
  if (manual && typeof bootstrap !== 'undefined' && bootstrap.Collapse) {
    const colEl = document.getElementById('collapseSppatEpicrisis');
    if (colEl) {
      const inst = bootstrap.Collapse.getOrCreateInstance(colEl, { toggle: false });
      if (on) inst.show();
      else inst.hide();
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
    ['sppat_diag_principal_txt', 'sppat_diag_principal_cie'],
    ['sppat_diag_sec_txt', 'sppat_diag_sec_cie'],
    ['sppat_diag_3_txt', 'sppat_diag_3_cie'],
    ['sppat_epi_diag_principal_txt', 'sppat_epi_diag_principal_cie'],
    ['sppat_epi_diag_sec1_txt', 'sppat_epi_diag_sec1_cie'],
    ['sppat_epi_diag_sec2_txt', 'sppat_epi_diag_sec2_cie'],
    ['sppat_epi_causa_ext_txt', 'sppat_epi_causa_ext_cie']
  ];
  let catalogoPreloadIniciado = false;
  const asegurarCatalogo = () => {
    if (!catalogoPreloadIniciado) {
      catalogoPreloadIniciado = true;
      cargarCatalogoCie10Local().catch(err => console.warn('Aviso cargando CIE-10 SPPAT:', err));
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

  // Conectar autocompletado flotante moderno en los 3 formularios
  configurarAutocompletadoMedicos('medico_tratante', { onSelect: alSeleccionarMedicoEpi });

  ['sppat_medico_nombre', 'sppat_med_primer_nombre', 'sppat_med_primer_ape', 'sppat_medico_cedula'].forEach(id => {
    configurarAutocompletadoMedicos(id, { onSelect: alSeleccionarMedicoSppat, autoRellenarInput: false });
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

  // Sincronización bidireccional SPPAT Universal
  const elMedSppatNom = document.getElementById('sppat_medico_nombre');
  if (elMedSppatNom) {
    elMedSppatNom.addEventListener('input', sincronizarMedicoSppatABloques);
  }
  ['sppat_med_primer_nombre', 'sppat_med_segundo_nombre', 'sppat_med_primer_ape', 'sppat_med_segundo_ape'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', sincronizarBloquesSppatANombre);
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

  const rxInput = document.getElementById('sppat_rx_estudio');
  if (rxInput) {
    rxInput.addEventListener('input', sincronizarChipsRx);
    rxInput.addEventListener('change', sincronizarChipsRx);
  }

  const indAltaSppat = document.getElementById('sppat_epi_indicaciones');
  if (indAltaSppat) {
    indAltaSppat.addEventListener('input', () => {
      const v = (indAltaSppat.value || '').trim().toUpperCase();
      indAltaSppat.dataset.editadoManual = v ? '1' : '';
    });
  }

  inicializarCie10Sppat();
  inicializarSyncCuadroEvolucionSppat();
  renderizarChipsRx();
  restaurarFilasTratamientoSppat([], '');

  // Sincronización perezosa de catálogos compartidos (Rx y Médicos del establecimiento activo)
  sincronizarCatalogoRxNube().then(() => renderizarChipsRx()).catch(() => {});

  setTimeout(() => {
    actualizarTipoEventoSppat();
    sincronizarChipsRx();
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