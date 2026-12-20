// js/formLogic.js
import { etniaOpciones, civilOpciones } from './constants.js';
import { esFormatoRodriguezZambrano, obtenerZonaDistritoPorUbicacion, escapeHtml, parsearFechaISOEstricta } from './epiUtils.js';

export let catData = null;
export function setCatData(data) { catData = data; }

export function toggleElementos(elementos, habilitar) {
  const iterables = Array.isArray(elementos) || elementos instanceof NodeList ? elementos : [elementos];
  iterables.forEach(el => {
    if (!el) return;
    el.disabled = !habilitar;
    const wrapper = el.closest('.field-toggle-wrap') || el.closest('.form-check') || el.closest('[class*="col-"]');
    if (wrapper) {
      habilitar ? wrapper.classList.remove('disabled-block') : wrapper.classList.add('disabled-block');
    }
    if (habilitar && el.parentElement?.classList.contains('disabled-block')) {
      el.parentElement.classList.remove('disabled-block');
    }
  });
}

export function obtenerNombreRepresentanteCompleto() {
  return [
    getVal('rep_primer_apellido'),
    getVal('rep_segundo_apellido'),
    getVal('rep_primer_nombre'),
    getVal('rep_segundo_nombre')
  ].map(v => v.trim()).filter(Boolean).join(' ');
}

export function sincronizarNombreMadreYContacto() {
  const full = obtenerNombreRepresentanteCompleto();
  const hiddenMadre = document.getElementById('nombre_madre');
  if (hiddenMadre) hiddenMadre.value = full;
  const legacyDirTel = [getVal('direccion'), getVal('telefono')].map(v => v.trim()).filter(Boolean).join(' / ');
  window.sincronizarContactoRepresentante?.({
    activo: getChk('rep_en_contactos'),
    nombre: full,
    relacion: getVal('rep_relacion') || 'MADRE',
    parroquia: getVal('parroquia_residencia'),
    legacyDirTel
  });
  return full;
}

export function actualizarGeneroDropdowns() {
  const sexo = document.getElementById('sexo').value;
  const civil = document.getElementById('estado_civil');
  const etnia = document.getElementById('etnia');

  civil.innerHTML = '<option value="" selected disabled>Seleccione...</option>';
  etnia.innerHTML = '<option value="" selected disabled>Seleccione...</option>';

  if (sexo && civilOpciones[sexo]) {
    const fragCivil = document.createDocumentFragment();
    civilOpciones[sexo].forEach(o => fragCivil.appendChild(new Option(o, o)));
    civil.appendChild(fragCivil);
    
    const fragEtnia = document.createDocumentFragment();
    etniaOpciones[sexo].forEach(o => fragEtnia.appendChild(new Option(o, o)));
    etnia.appendChild(fragEtnia);
  }
}

export function actualizarEstadoEmbarazo() {
  const sexo = document.getElementById('sexo').value;
  const embSelect = document.getElementById('embarazada');
  const semInput = document.getElementById('semanas_gestacion');

  if (sexo === 'MASCULINO') {
    toggleElementos([embSelect], false);
    embSelect.value = 'NO';
    toggleElementos([semInput], false);
    semInput.value = '';
  } else {
    toggleElementos([embSelect], true);
    if (embSelect.value === 'SI') {
      toggleElementos([semInput], true);
    } else {
      toggleElementos([semInput], false);
      semInput.value = '';
    }
  }
}

export function toggleTratamientoCampos() {
  const isSi = document.getElementById('recibio_tratamiento').value === 'SI';
  toggleElementos([
    document.getElementById('especificar_tratamiento'),
    document.getElementById('evolucion'),
    document.getElementById('lugar_tratamiento'),
    document.getElementById('asistio_controles'),
    document.getElementById('tiempo_tratamiento'),
    document.getElementById('quien_receto')
  ], isSi);

  if (!isSi) {
    document.getElementById('especificar_tratamiento').value = '';
    document.getElementById('evolucion').value = '';
    document.getElementById('lugar_tratamiento').value = '';
    document.getElementById('asistio_controles').value = '';
    const ttEl = document.getElementById('tiempo_tratamiento');
    const qrEl = document.getElementById('quien_receto');
    if (ttEl) ttEl.value = '';
    if (qrEl) qrEl.value = '';
  }
  toggleControlesCampos();
}

export function toggleControlesCampos() {
  const isSi = (document.getElementById('recibio_tratamiento').value === 'SI' && document.getElementById('asistio_controles').value === 'SI');
  toggleElementos([document.getElementById('cuantos_controles')], isSi);
  if (!isSi) document.getElementById('cuantos_controles').value = '';
}

export function toggleExposicion(isNinguno) {
  toggleElementos(document.querySelectorAll('.chk-exp'), !isNinguno);
  toggleElementos(document.querySelectorAll('.d-exp'), !isNinguno);

  if (isNinguno) {
    document.querySelectorAll('.chk-exp').forEach(chk => chk.checked = false);
    document.querySelectorAll('.d-exp').forEach(inp => {
      if (inp.type === 'radio') inp.checked = false;
      else inp.value = '';
    });
  }
  toggleElementos([document.getElementById('exp_otros')], !isNinguno);
  if (isNinguno) document.getElementById('exp_otros').value = '';

  toggleElementos([document.getElementById('tipo_exposicion_otro')], false);
  document.getElementById('tipo_exposicion_otro').value = '';
  validarProcedenciaAgua();
}

export function validarProcedenciaAgua() {
  const isNinguno = document.getElementById('exp_ninguno').checked;
  const agua = document.getElementById('exp_agua_suelo').checked;
  const alimentos = document.getElementById('exp_alimentos').checked;
  const habilitar = !isNinguno && (agua || alimentos);

  toggleElementos(document.querySelectorAll('.rad-proc'), habilitar);
  if (!habilitar) document.querySelectorAll('.rad-proc').forEach(r => r.checked = false);

  const otroChecked = document.getElementById('proc_otro')?.checked;
  const inpOtro = document.getElementById('procedencia_agua_otro');
  toggleElementos([inpOtro], habilitar && otroChecked);
  if (!habilitar || !otroChecked) inpOtro.value = '';
}

export function toggleDondeEnfermosOtro() {
  const isSi = document.getElementById('otros_enfermos')?.value === 'SI';
  const otroRadio = document.getElementById('donde_otro');
  const otroInp = document.getElementById('donde_enfermos_otro');
  if (!otroInp) return;
  const habilitar = Boolean(isSi && otroRadio && otroRadio.checked);
  toggleElementos([otroInp], habilitar);
  if (!habilitar) otroInp.value = '';
}

export function toggleDondeEnfermos(val) {
  const isSi = (val === 'SI');
  toggleElementos(document.querySelectorAll('.rad-donde'), isSi);
  if (!isSi) document.querySelectorAll('.rad-donde').forEach(r => r.checked = false);
  toggleDondeEnfermosOtro();
}

export function actualizarFormatoSegunEstablecimiento() {
  const inst = (document.getElementById('institucion')?.value || '').toUpperCase().trim();
  const estab = document.getElementById('establecimiento')?.value || '';
  const esZambrano = esFormatoRodriguezZambrano(estab);
  const esIess = (inst.includes('SEGURIDAD SOCIAL') || inst === 'IESS') && Boolean(estab.trim());
  if (document.body) {
    document.body.dataset.formatoEpi = esZambrano ? 'zambrano' : 'general';
    document.body.dataset.esIess = esIess ? '1' : '0';
  }
  const maxContactos = esZambrano ? 18 : 12;
  const lblMax = document.getElementById('lblMaxContactos');
  if (lblMax) {
    lblMax.textContent = `Máximo ${maxContactos} contactos en este formato.`;
  }

  const tipoCasoEl = document.getElementById('tipo_caso');
  if (tipoCasoEl) {
    tipoCasoEl.querySelectorAll('option.solo-formato-general').forEach(opt => {
      opt.hidden = esZambrano;
      opt.disabled = esZambrano;
    });
    if (esZambrano && ['Indicativo', 'Inducido', 'No Aplica'].includes(tipoCasoEl.value)) {
      tipoCasoEl.value = 'Autóctono';
    }
  }

  if (esZambrano) {
    document.querySelectorAll('.solo-formato-general input[name="rad_donde"]').forEach(r => {
      if (r.checked) r.checked = false;
    });
    toggleDondeEnfermosOtro();
  } else {
    const tbody = document.getElementById('contactsBody');
    if (tbody) {
      while (tbody.children.length > 12) {
        const lastRow = tbody.lastElementChild;
        if (!lastRow) break;
        const nom = lastRow.querySelector('.c-nombre')?.value?.trim() || '';
        const edad = lastRow.querySelector('.c-edad')?.value?.trim() || '';
        const obs = lastRow.querySelector('.c-obs')?.value?.trim() || '';
        const fecha = lastRow.querySelector('.c-fecha')?.value?.trim() || '';
        const hasData = Boolean(nom || edad || obs || fecha || lastRow.dataset.esRepresentante === 'true');
        if (!hasData) tbody.removeChild(lastRow);
        else break;
      }
    }
  }
}

export function toggleLaboratorio(habilitar) {
  const camposLab = [
    document.getElementById('fecha_muestra'),
    document.getElementById('muestra_adecuada'),
    document.getElementById('tipo_muestra'),
    document.getElementById('tecnica'),
    document.getElementById('antes_tratamiento'),
    document.getElementById('resultado'),
    document.getElementById('agente')
  ];
  
  toggleElementos(camposLab, habilitar);
  
  if (!habilitar) {
      camposLab.forEach(campo => {
          if (campo) campo.value = '';
      });
  }
}

export function setUnidadPredeterminada() {
  const instSelect = document.getElementById('institucion');
  const estabSelect = document.getElementById('establecimiento');
  if (!instSelect || !estabSelect) return;

  const savedDefaultsStr = localStorage.getItem('epiUserDefaults');
  if (savedDefaultsStr) {
    try {
      const defs = JSON.parse(savedDefaultsStr);
      if (defs.institucion) {
        instSelect.value = defs.institucion;
        instSelect.dispatchEvent(new Event('change'));
        if (defs.establecimiento) {
          estabSelect.value = defs.establecimiento;
          estabSelect.dispatchEvent(new Event('change'));
        }
      }
      if (defs.medico_tratante) {
        const medInput = document.getElementById('medico_tratante');
        if (medInput && !medInput.value) {
          medInput.value = defs.medico_tratante;
          medInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
      if (defs.medico_cargo) {
        const cargoInput = document.getElementById('medico_cargo');
        if (cargoInput && (!cargoInput.value || cargoInput.value === 'MEDICO')) {
          cargoInput.value = defs.medico_cargo;
        }
      }
      if (defs.prov_residencia) {
        const provRes = document.getElementById('prov_residencia');
        if (provRes && !provRes.value) {
          provRes.value = defs.prov_residencia;
          provRes.dispatchEvent(new Event('change'));
        }
      }
      actualizarFormatoSegunEstablecimiento();
      return;
    } catch(err) {
      console.warn("Error leyendo epiUserDefaults", err);
    }
  }

  const instOpt = Array.from(instSelect.options).find(o => o.value.toUpperCase().includes("INSTITUTO ECUATORIANO DE SEGURIDAD SOCIAL") || o.value.toUpperCase() === "IESS");
  if (instOpt) {
    instSelect.value = instOpt.value;
    instSelect.dispatchEvent(new Event('change')); 
    const estabOpt = Array.from(estabSelect.options).find(o => {
      const val = o.value.toUpperCase();
      return val.includes("PORTOVIEJO") && val.includes("GENERAL") && !val.includes("CENTRO") && !val.includes("TIPO B");
    });
    if (estabOpt) {
      estabSelect.value = estabOpt.value;
      estabSelect.dispatchEvent(new Event('change'));
    }
  }
  actualizarFormatoSegunEstablecimiento();
}

export function guardarConfiguracionPredeterminada() {
  const inst = document.getElementById('institucion')?.value || '';
  const estab = document.getElementById('establecimiento')?.value || '';
  const med = document.getElementById('medico_tratante')?.value || '';
  const cargo = document.getElementById('medico_cargo')?.value || 'MEDICO';
  const prov = document.getElementById('prov_residencia')?.value || '';

  if (!inst || !estab) {
    Swal.fire('Selección incompleta', 'Seleccione al menos una Institución y un Establecimiento antes de guardarlos como predeterminados.', 'warning');
    return;
  }

  const defs = {
    institucion: inst,
    establecimiento: estab,
    medico_tratante: med,
    medico_cargo: cargo,
    prov_residencia: prov
  };
  localStorage.setItem('epiUserDefaults', JSON.stringify(defs));

  const menuEl = document.getElementById('menuOpciones');
  if (menuEl) {
    const bsOffcanvas = bootstrap.Offcanvas.getInstance(menuEl);
    if (bsOffcanvas) bsOffcanvas.hide();
  }

  Swal.fire({
    icon: 'success',
    title: '¡Valores Predeterminados Guardados!',
    html: `<b>Institución:</b> ${escapeHtml(inst)}<br><b>Establecimiento:</b> ${escapeHtml(estab)}${med ? `<br><b>Médico:</b> ${escapeHtml(med)}` : ''}<br><br><small style="color: var(--apple-text-muted);">Se cargarán automáticamente cada vez que inicies o limpies la ficha.</small>`,
    confirmButtonColor: 'var(--apple-blue)'
  });
}
window.guardarConfiguracionPredeterminada = guardarConfiguracionPredeterminada;

export function fillCantones(prov) {
  const cantSelect = document.getElementById('canton_residencia');
  document.getElementById('parroquia_residencia').innerHTML = '<option value="" selected disabled>Seleccione Parroquia...</option>';
  if (!prov || !catData || !catData.ubicaciones[prov]) return;
  let cantones = Object.keys(catData.ubicaciones[prov]);
  const topCantons = ["PORTOVIEJO", "MANTA", "MONTECRISTI", "JARAMIJÓ", "ROCAFUERTE", "CHONE"];
  cantones = cantones.filter(c => !topCantons.includes(c)).sort();
  topCantons.reverse().forEach(tc => { if (catData.ubicaciones[prov][tc]) cantones.unshift(tc); });

  const fragCant = document.createDocumentFragment();
  let op = document.createElement('option'); op.value = ""; op.text = "Seleccione Cantón..."; op.selected = true; op.disabled = true; fragCant.appendChild(op);
  cantones.forEach(c => { let opt = document.createElement('option'); opt.value = c; opt.text = c; fragCant.appendChild(opt); });
  cantSelect.innerHTML = ""; cantSelect.appendChild(fragCant);
}

export function fillParroquias(prov, canton) {
  const parrSelect = document.getElementById('parroquia_residencia');
  if (!prov || !canton || !catData || !catData.ubicaciones[prov][canton]) return;
  const fragParr = document.createDocumentFragment();
  let op = document.createElement('option'); op.value = ""; op.text = "Seleccione Parroquia..."; op.selected = true; op.disabled = true; fragParr.appendChild(op);
  catData.ubicaciones[prov][canton].sort().forEach(p => { let opt = document.createElement('option'); opt.value = p; opt.text = p; fragParr.appendChild(opt); });
  parrSelect.innerHTML = ""; parrSelect.appendChild(fragParr);
}

// ==========================================
// CÁLCULO DE FECHAS
// ==========================================
export function forzarCalculoDias() {
  try {
    const elIni = document.getElementById('fecha_inicio_sintomas');
    const elRel = document.getElementById('fecha_sintoma_relevante');
    const elAte = document.getElementById('fecha_atencion');
    const elDias = document.getElementById('num_dias_sintomas');

    if (!elDias || !elAte) return;

    const valIni = (elIni && elIni.value) ? elIni.value : ((elRel && elRel.value) ? elRel.value : '');
    const valAte = elAte.value || '';

    if (!valIni || !valAte) {
      if (elDias.value !== '') {
        elDias.value = '';
        elDias.dispatchEvent(new Event('input', { bubbles: true }));
        elDias.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }

    const pIni = parsearFechaISOEstricta(valIni);
    const pAte = parsearFechaISOEstricta(valAte);

    if (pIni && pAte) {
      const diffTime = pAte.date.getTime() - pIni.date.getTime();
      const dias = Math.max(0, Math.round(diffTime / (1000 * 60 * 60 * 24)));
      
      if (elDias.value !== String(dias)) {
        elDias.value = dias;
        elDias.dispatchEvent(new Event('input', { bubbles: true }));
        elDias.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  } catch (err) {
    console.error("Error en cálculo de días:", err);
  }
}

// ==========================================
// LÓGICA OPCIONAL DE TUBERCULOSIS Y ANIMACIÓN
// ==========================================
export function toggleModuloEsavi() {
  const req = document.getElementById('esavi_aplica')?.value === 'SI';
  const wrap = document.getElementById('esavi_campos_wrap');
  if (wrap) wrap.style.display = req ? 'block' : 'none';
}

export function toggleModuloHepatitis() {
  const req = document.getElementById('hep_aplica')?.value === 'SI';
  const wrap = document.getElementById('hep_campos_wrap');
  if (wrap) wrap.style.display = req ? 'block' : 'none';
}

export function revisarCie10ParaTB(value) {
  const pregContainer = document.getElementById('tb_pregunta_container');
  const reqSelect = document.getElementById('tb_requiere_ficha');
  if (pregContainer) {
    if (value && value.toUpperCase().includes('TUBERCULOSIS')) {
      pregContainer.style.display = 'block';
    } else {
      pregContainer.style.display = 'none';
      if(reqSelect) { 
          reqSelect.value = 'NO'; 
      }
      // Forzar que el acordeón se esconda automáticamente
      toggleFormularioTB(true);
    }
  }

  if (value && !esFormatoRodriguezZambrano(getVal('establecimiento'))) {
    const valUp = value.toUpperCase();
    if (/(ESAVI|VACUN|INMUNIZ|T80|T88|Y58|Y59)/.test(valUp)) {
      const esaviSel = document.getElementById('esavi_aplica');
      if (esaviSel && esaviSel.value !== 'SI') {
        esaviSel.value = 'SI';
        toggleModuloEsavi();
      }
    }
    if (/(HEPATITIS|\bB1[5-9])/.test(valUp)) {
      const hepSel = document.getElementById('hep_aplica');
      if (hepSel && hepSel.value !== 'SI') {
        hepSel.value = 'SI';
        toggleModuloHepatitis();
      }
    }
  }
}

export function sincronizarCopiasTB(valor) {
  const val = (valor === '1' || valor === '2') ? valor : '2';
  const selTop = document.getElementById('tb_copias');
  const selSec = document.getElementById('tb_copias_sec');
  if (selTop && selTop.value !== val) selTop.value = val;
  if (selSec && selSec.value !== val) selSec.value = val;
}

export function toggleFormularioTB(skipScroll = false) {
  const req = document.getElementById('tb_requiere_ficha')?.value;
  const container = document.getElementById('secTuberculosisContainer');
  const collapseEl = document.getElementById('secTuberculosis');
  const copiasWrap = document.getElementById('tb_copias_pregunta_wrap');

  if (copiasWrap) {
    copiasWrap.style.display = (req === 'SI') ? 'block' : 'none';
  }

  if (!container) return;

  if (req === 'SI') {
    container.style.display = 'block';
    if (collapseEl && !collapseEl.classList.contains('show')) {
        if (skipScroll) {
            // Carga silenciosa si viene de recargar la página (sin brincos)
            collapseEl.classList.add('show');
            const btn = container.querySelector('.accordion-button');
            if (btn) btn.classList.remove('collapsed');
        } else {
            // Animación de despliegue y auto-scroll si lo hace el humano
            const bsCollapse = new bootstrap.Collapse(collapseEl, { toggle: false });
            bsCollapse.show(); // Esto dispara automáticamente el scroll de main.js
        }
    }
  } else {
    container.style.display = 'none';
    if (collapseEl && collapseEl.classList.contains('show')) {
        if (skipScroll) {
            collapseEl.classList.remove('show');
            const btn = container.querySelector('.accordion-button');
            if (btn) btn.classList.add('collapsed');
        } else {
            const bsCollapse = new bootstrap.Collapse(collapseEl, { toggle: false });
            bsCollapse.hide();
        }
    }
  }
}

// Exponer funciones a Window
window.calcDiasSintomas = forzarCalculoDias;
window.toggleFormularioTB = toggleFormularioTB;
window.revisarCie10ParaTB = revisarCie10ParaTB;
window.sincronizarCopiasTB = sincronizarCopiasTB;

// --- LÓGICA DE INTERFAZ DE TUBERCULOSIS ---

export function toggleServiciosTB() {
  const srv = document.querySelector('input[name="tb_servicio"]:checked')?.value;
  const contEsp = document.getElementById('tb_esp_container');
  const contCons = document.getElementById('tb_cons_esp_container');
  const inpEsp = document.getElementById('tb_srv_esp');
  const inpConsEsp = document.getElementById('tb_srv_cons_esp');
  
  if (srv === 'cons') {
    if (contEsp) contEsp.style.display = 'none';
    if (contCons) contCons.style.display = 'block';
    if (inpEsp) { inpEsp.disabled = true; inpEsp.value = ''; }
    if (inpConsEsp) {
      inpConsEsp.disabled = false;
      if (document.activeElement?.name === 'tb_servicio') inpConsEsp.focus();
    }
  } else if (srv === 'cext' || srv === 'hosp' || srv === 'emerg') {
    if (contCons) contCons.style.display = 'none';
    if (contEsp) contEsp.style.display = 'block';
    if (inpConsEsp) { inpConsEsp.disabled = true; inpConsEsp.value = ''; }
    if (inpEsp) {
      inpEsp.disabled = false;
      if (document.activeElement?.name === 'tb_servicio') inpEsp.focus();
    }
  } else {
    if (contEsp) contEsp.style.display = 'none';
    if (contCons) contCons.style.display = 'none';
    if (inpEsp) { inpEsp.disabled = true; }
    if (inpConsEsp) { inpConsEsp.disabled = true; }
  }
}

export function toggleCondicionesEspeciales(checked) {
  const inp = document.getElementById('tb_crit_especiales_txt');
  inp.disabled = !checked;
  if (!checked) inp.value = ''; else inp.focus();
}

export function togglePcrLam1eraPrueba() {
  const chkXpert = document.getElementById('tb_diag_xpert');
  const chkXdr = document.getElementById('tb_diag_xpert_xdr');
  const cardPcr = document.getElementById('tb_card_pcr1');
  const pcrRadios = document.querySelectorAll('input[name="tb_diag_pcr1"]');

  const hasPcr = Boolean(chkXpert?.checked || chkXdr?.checked);
  if (cardPcr) {
    if (hasPcr) {
      cardPcr.classList.remove('tb-test-card-disabled');
      pcrRadios.forEach(r => r.disabled = false);
    } else {
      cardPcr.classList.add('tb-test-card-disabled');
      pcrRadios.forEach(r => {
        r.checked = false;
        r.disabled = true;
      });
    }
  }

  const chkLam = document.getElementById('tb_diag_lam');
  const cardLam = document.getElementById('tb_card_lam1');
  const lamRadios = document.querySelectorAll('input[name="tb_diag_lam1"]');

  const hasLam = Boolean(chkLam?.checked);
  if (cardLam) {
    if (hasLam) {
      cardLam.classList.remove('tb-test-card-disabled');
      lamRadios.forEach(r => r.disabled = false);
    } else {
      cardLam.classList.add('tb-test-card-disabled');
      lamRadios.forEach(r => {
        r.checked = false;
        r.disabled = true;
      });
    }
  }
}

export function calcularZonaDistrito(provincia, canton) {
  const tbZona = document.getElementById('tb_zona');
  const tbDistrito = document.getElementById('tb_distrito');
  if(!tbZona || !tbDistrito) return;

  const { zona, distrito } = obtenerZonaDistritoPorUbicacion(provincia, canton);
  tbZona.value = zona || '';
  tbDistrito.value = distrito || '';
  tbZona.dispatchEvent(new Event('change', { bubbles: true }));
  tbDistrito.dispatchEvent(new Event('change', { bubbles: true }));
}

// Exponer las nuevas funciones a Window para el HTML
window.toggleServiciosTB = toggleServiciosTB;
window.toggleCondicionesEspeciales = toggleCondicionesEspeciales;

export function getVal(id) { const el = document.getElementById(id); return el ? el.value : ''; }
export function getChk(id) { const el = document.getElementById(id); return el ? el.checked : false; }

export function recopilarDatos() {
  const condEgreso = document.querySelector('input[name="cond_egreso"]:checked')?.value || "";
  const radProc = document.querySelector('input[name="rad_procedencia"]:checked')?.value || "";
  const radTipoExp = document.querySelector('input[name="rad_tipo_exp"]:checked')?.value || "";
  const otrosEnfVal = getVal('otros_enfermos');
  const dondeEnfermos = (otrosEnfVal === 'SI') ? (document.querySelector('input[name="rad_donde"]:checked')?.value || "") : "";

  const sexoVal = getVal('sexo');
  let embarazadaVal = ""; let semanasVal = "";
  if (sexoVal === "MASCULINO") {
    embarazadaVal = "NO";
  } else {
    embarazadaVal = getVal('embarazada') || "";
    if (embarazadaVal === "SI") semanasVal = getVal('semanas_gestacion');
  }

  const d = {
    cedula: getVal('cedula'), historia_clinica: getVal('historia_clinica'), primer_apellido: getVal('primer_apellido'),
    segundo_apellido: getVal('segundo_apellido'), primer_nombre: getVal('primer_nombre'), segundo_nombre: getVal('segundo_nombre'),
    fecha_nacimiento: getVal('fecha_nacimiento'), telefono: getVal('telefono'), nacionalidad: getVal('nacionalidad'), sexo: sexoVal,
    prov_residencia: getVal('prov_residencia'), canton_residencia: getVal('canton_residencia'), parroquia_residencia: getVal('parroquia_residencia'),
    direccion: getVal('direccion'), estado_civil: getVal('estado_civil'), etnia: getVal('etnia'), escolaridad: getVal('escolaridad'),
    ocupacion: getVal('ocupacion'),
    rep_primer_apellido: getVal('rep_primer_apellido'), rep_segundo_apellido: getVal('rep_segundo_apellido'),
    rep_primer_nombre: getVal('rep_primer_nombre'), rep_segundo_nombre: getVal('rep_segundo_nombre'),
    rep_relacion: getVal('rep_relacion') || 'MADRE', rep_en_contactos: getChk('rep_en_contactos'),
    nombre_madre: obtenerNombreRepresentanteCompleto() || getVal('nombre_madre'), cedula_representante: getVal('cedula_representante'),
    medico_tratante: getVal('medico_tratante'), medico_cargo: getVal('medico_cargo') || 'MEDICO', diagnostico_cie10: getVal('diagnostico_cie10'),
    embarazada: embarazadaVal, semanas_gestacion: semanasVal, institucion: getVal('institucion'), establecimiento: getVal('establecimiento'),
    prov_establecimiento: getVal('prov_establecimiento'), canton_establecimiento: getVal('canton_establecimiento'), parroquia_establecimiento: getVal('parroquia_establecimiento'),
    fecha_atencion: getVal('fecha_atencion'), fecha_inicio_sintomas: getVal('fecha_inicio_sintomas'), hora_inicio_sintomas: getVal('hora_inicio_sintomas'),
    fecha_sintoma_relevante: getVal('fecha_sintoma_relevante'), hora_sintoma_relevante: getVal('hora_sintoma_relevante'), cual_sintoma: getVal('cual_sintoma'),
    tos: getChk('tos'), dolor_garganta: getChk('dolor_garganta'), dif_respiratoria: getChk('dif_respiratoria'), cianosis: getChk('cianosis'),
    diarrea: getChk('diarrea'), nauseas: getChk('nauseas'), dolor_abdominal: getChk('dolor_abdominal'), deshidratacion: getChk('deshidratacion'),
    ictericia: getChk('ictericia'), anorexia: getChk('anorexia'), fiebre: getChk('fiebre'), cefalea: getChk('cefalea'), escalofrios: getChk('escalofrios'),
    mialgias: getChk('mialgias'), artralgia: getChk('artralgia'), sudoracion: getChk('sudoracion'), sangrados: getChk('sangrados'), erupcion: getChk('erupcion'),
    prurito: getChk('prurito'), adenopatias: getChk('adenopatias'), convulsiones: getChk('convulsiones'), alt_neuro_central: getChk('alt_neuro_central'),
    alt_neuro_periferico: getChk('alt_neuro_periferico'), vision_borrosa: getChk('vision_borrosa'), rigidez: getChk('rigidez'), espasmo: getChk('espasmo'),
    apnea: getChk('apnea'), ascitis: getChk('ascitis'), paralisis: getChk('paralisis'), estridor: getChk('estridor'), oncocercomas: getChk('oncocercomas'), trismus: getChk('trismus'),
    otros_signos: getVal('otros_signos'), num_dias_sintomas: getVal('num_dias_sintomas'), aplica_caracterizar_signos: getVal('aplica_caracterizar_signos'),
    caracterizar_signos: getVal('caracterizar_signos'), recibio_tratamiento: getVal('recibio_tratamiento'), especificar_tratamiento: getVal('especificar_tratamiento'),
    evolucion: getVal('evolucion'), lugar_tratamiento: getVal('lugar_tratamiento'), asistio_controles: getVal('asistio_controles'), cuantos_controles: getVal('cuantos_controles'),
    tiempo_tratamiento: getVal('tiempo_tratamiento'), quien_receto: getVal('quien_receto'),
    hospitalizado: getVal('hospitalizado'), fecha_hosp: getVal('fecha_hosp'), hc_hosp: (getVal('hospitalizado') === 'SI') ? getVal('historia_clinica') : '', nombre_hospital: getVal('nombre_hospital'),
    servicio_hosp: getVal('servicio_hosp'), hospital_red_privada: getVal('hospital_red_privada'), ingreso_uci: getVal('ingreso_uci'), condicion_egreso: condEgreso, fecha_fallecimiento: getVal('fecha_fallecimiento'),
    exp_animal_vivo: getChk('exp_animal_vivo'), exp_animal_muerto: getChk('exp_animal_muerto'), exp_persona_sint: getChk('exp_persona_sint'), exp_agua_suelo: getChk('exp_agua_suelo'),
    exp_alimentos: getChk('exp_alimentos'), exp_basurales: getChk('exp_basurales'), exp_plaguicidas: getChk('exp_plaguicidas'), exp_metanol: getChk('exp_metanol'),
    exp_metales_pesados: getChk('exp_metales_pesados'), exp_solventes: getChk('exp_solventes'),
    exp_ninguno: getChk('exp_ninguno'), exp_otros: getVal('exp_otros'), lugar_contacto: getVal('lugar_contacto'), forma_contacto: getVal('forma_contacto'),
    origen_objeto: getVal('origen_objeto'), fecha_contacto: getVal('fecha_contacto'), hora_contacto: getVal('hora_contacto'), procedencia_agua: radProc,
    procedencia_agua_otro: getVal('procedencia_agua_otro'), tipo_exposicion: radTipoExp, tipo_exposicion_otro: getVal('tipo_exposicion_otro'), transfusion: getVal('transfusion'),
    quimioterapia: getVal('quimioterapia'), contactos: [], contactos_12_14: [], antecedente_vacunal: getVal('antecedente_vacunal'), fecha_ultima_dosis: getVal('fecha_ultima_dosis'),
    num_dosis: getVal('num_dosis'), fuente_info: (getVal('antecedente_vacunal') === 'SI') ? getVal('fuente_info') : '', bcg: getChk('bcg'), hb: getChk('hb'), rota: getChk('rota'), opv: getChk('opv'),
    penta: getChk('penta'), influenza: getChk('influenza'), neumococo_conj: getChk('neumococo_conj'), sr: getChk('sr'), fa: getChk('fa'), dt: getChk('dt'),
    dpt: getChk('dpt'), dt_adulto: getChk('dt_adulto'), srp: getChk('srp'), varicela: getChk('varicela'), neumococo_poli: getChk('neumococo_poli'),
    otras_vacunas: getVal('otras_vacunas'), realizo_viaje: getVal('realizo_viaje'), lugar_viaje: getVal('lugar_viaje'), fecha_desde: getVal('fecha_desde'),
    fecha_hasta: getVal('fecha_hasta'),
    lugar_probable_modo: getVal('lugar_probable_modo') || 'AUTO',
    pais_probable: getVal('pais_probable'), prov_probable: getVal('prov_probable'),
    canton_probable: getVal('canton_probable'), parroquia_probable: getVal('parroquia_probable'),
    dir_probable: getVal('dir_probable'),
    otros_enfermos: otrosEnfVal, donde_enfermos: dondeEnfermos,
    donde_enfermos_otro: (otrosEnfVal === 'SI' && dondeEnfermos === 'Otro') ? getVal('donde_enfermos_otro') : '',
    tipo_caso: getVal('tipo_caso'),
    esavi_aplica: getVal('esavi_aplica') || 'NO',
    esavi_grave: (getVal('esavi_aplica') === 'SI') ? getVal('esavi_grave') : '',
    esavi_clasificacion: (getVal('esavi_aplica') === 'SI') ? getVal('esavi_clasificacion') : '',
    hep_aplica: getVal('hep_aplica') || 'NO',
    hep_exposicion_riesgo: (getVal('hep_aplica') === 'SI') ? getVal('hep_exposicion_riesgo') : '',
    hep_fr_madre_vhb: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_madre_vhb'),
    hep_fr_transfusiones: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_transfusiones'),
    hep_fr_hemodialisis: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_hemodialisis'),
    hep_fr_trasplante: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_trasplante'),
    hep_fr_drogas: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_drogas'),
    hep_fr_tatuajes: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_tatuajes'),
    hep_fr_sexo_hombres: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_sexo_hombres'),
    hep_fr_sexo_mujeres: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_sexo_mujeres'),
    hep_fr_sexo_hm: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_sexo_hm'),
    hep_fr_pinchazos: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_pinchazos'),
    hep_fr_cepillos: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_cepillos'),
    hep_fr_madre_vhc: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_madre_vhc'),
    hep_fr_cirugias: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_cirugias'),
    hep_fr_dentales: (getVal('hep_aplica') === 'SI') && getChk('hep_fr_dentales'),
    hep_mt_materno: (getVal('hep_aplica') === 'SI') && getChk('hep_mt_materno'),
    hep_mt_horizontal: (getVal('hep_aplica') === 'SI') && getChk('hep_mt_horizontal'),
    hep_mt_sexual: (getVal('hep_aplica') === 'SI') && getChk('hep_mt_sexual'),
    hep_mt_transfusiones: (getVal('hep_aplica') === 'SI') && getChk('hep_mt_transfusiones'),
    hep_mt_percutanea: (getVal('hep_aplica') === 'SI') && getChk('hep_mt_percutanea'),
    hep_mt_nosocomial: (getVal('hep_aplica') === 'SI') && getChk('hep_mt_nosocomial'),
    hep_otros_txt: (getVal('hep_aplica') === 'SI') ? getVal('hep_otros_txt') : '',
    comorbilidades: getVal('comorbilidades'), especificar_comor: getVal('especificar_comor'), carac_factores: getVal('carac_factores'), obs_epidemiologicas: getVal('obs_epidemiologicas'),
    muestra: getVal('muestra'), fecha_muestra: getVal('fecha_muestra'), muestra_adecuada: getVal('muestra_adecuada'), tipo_muestra: getVal('tipo_muestra'),
    antes_tratamiento: getVal('antes_tratamiento'), resultado: getVal('resultado'), tecnica: getVal('tecnica'), agente: getVal('agente'),
    diagnostico_def: '', confirmado_por: getVal('confirmado_por'), tipo_caso_brote: getVal('tipo_caso_brote'), fecha_cierre: '',
    tb_requiere_ficha: getVal('tb_requiere_ficha'), tb_copias: getVal('tb_copias') || getVal('tb_copias_sec') || '2',
    tb_zona: getVal('tb_zona'), tb_distrito: getVal('tb_distrito'),
    tb_fecha_toma: getVal('tb_fecha_toma'), tb_tipo_muestra: getVal('tb_tipo_muestra'),
    tb_servicio: document.querySelector('input[name="tb_servicio"]:checked')?.value || '',
    tb_srv_esp: getVal('tb_srv_esp'), tb_srv_cons: getChk('tb_srv_cons'), tb_srv_cons_esp: getVal('tb_srv_cons_esp'),
    tb_tipo: getVal('tb_tipo'), tb_antecedente: getVal('tb_antecedente'),
    tb_usr_contacto: getChk('tb_usr_contacto'), tb_usr_albergue: getChk('tb_usr_albergue'), tb_usr_fallecido: getChk('tb_usr_fallecido'),
    tb_usr_adicciones: getChk('tb_usr_adicciones'), tb_usr_salud: getChk('tb_usr_salud'), tb_usr_irregular: getChk('tb_usr_irregular'),
    tb_usr_embarazo: getChk('tb_usr_embarazo'), tb_usr_pvv: getChk('tb_usr_pvv'), tb_usr_diabetes: getChk('tb_usr_diabetes'),
    tb_usr_ppl: getChk('tb_usr_ppl'), tb_usr_endemica: getChk('tb_usr_endemica'), tb_usr_reversion: getChk('tb_usr_reversion'),
    tb_usr_otras_txt: getVal('tb_usr_otras_txt'), tb_usr_otros: getVal('tb_usr_otros'),
    tb_crit_alta: getChk('tb_crit_alta'), tb_crit_signos: getChk('tb_crit_signos'), tb_crit_grave: getChk('tb_crit_grave'),
    tb_crit_cd4: getChk('tb_crit_cd4'), tb_crit_bk2: getChk('tb_crit_bk2'), tb_crit_meningitis: getChk('tb_crit_meningitis'),
    tb_crit_especiales: getChk('tb_crit_especiales'), tb_crit_especiales_txt: getVal('tb_crit_especiales_txt'),
    tb_diag_bac: getChk('tb_diag_bac'), tb_diag_bac_num: getVal('tb_diag_bac_num'),
    tb_diag_cult_solido: getChk('tb_diag_cult_solido'), tb_diag_cult_liq: getChk('tb_diag_cult_liq'),
    tb_diag_xpert: getChk('tb_diag_xpert'), tb_diag_xpert_xdr: getChk('tb_diag_xpert_xdr'),
    tb_diag_pcr1: document.querySelector('input[name="tb_diag_pcr1"]:checked')?.value || '',
    tb_diag_lam: getChk('tb_diag_lam'),
    tb_diag_lam1: document.querySelector('input[name="tb_diag_lam1"]:checked')?.value || '',
    tb_diag_prop1: getChk('tb_diag_prop1'), tb_diag_prop2: getChk('tb_diag_prop2'),
    tb_diag_mgit1: getChk('tb_diag_mgit1'), tb_diag_mgit2: getChk('tb_diag_mgit2'),
    tb_diag_lpa1: getChk('tb_diag_lpa1'), tb_diag_lpa2: getChk('tb_diag_lpa2'),
    tb_diag_tipif: getChk('tb_diag_tipif'), tb_diag_ada: getChk('tb_diag_ada'),
    tb_ctrl_bac: getChk('tb_ctrl_bac'), tb_ctrl_bac_mes: getVal('tb_ctrl_bac_mes'),
    tb_ctrl_cult_solido: getChk('tb_ctrl_cult_solido'), tb_ctrl_cult_solido_mes: getVal('tb_ctrl_cult_solido_mes'),
    tb_ctrl_cult_liq: getChk('tb_ctrl_cult_liq'), tb_ctrl_cult_liq_mes: getVal('tb_ctrl_cult_liq_mes'),
    tb_ctrl_sensible: getChk('tb_ctrl_sensible'), tb_ctrl_resistente: getChk('tb_ctrl_resistente'),
    tb_ctrl_resistencia: getVal('tb_ctrl_resistencia'), tb_esquema_tt: getVal('tb_esquema_tt'),
    tb_obs: getVal('tb_obs'), tb_opcional: getVal('tb_opcional'), tb_responsable: getVal('tb_responsable')
  };

  let validContactCount = 0;
  const maxContactos = esFormatoRodriguezZambrano(d.establecimiento) ? 18 : 12;

  document.querySelectorAll('#contactsBody tr').forEach(tr => {
    if (validContactCount >= maxContactos) return;
    const nom = tr.querySelector('.c-nombre')?.value?.trim();
    if (nom) {
      const objContacto = {
        nombre: nom, 
        edad: tr.querySelector('.c-edad')?.value || '', 
        sexo: tr.querySelector('.c-sexo')?.value || '',
        relacion: tr.querySelector('.c-relacion')?.value || '', 
        direccion: tr.querySelector('.c-dir')?.value || '',
        lugar: tr.querySelector('.c-lugar')?.value || '', 
        enfermo: tr.querySelector('.c-enfermo')?.value || '',
        fecha: tr.querySelector('.c-fecha')?.value || '', 
        obs: tr.querySelector('.c-obs')?.value || '',
        es_representante: tr.dataset.esRepresentante === 'true',
        rep_rel_source: tr.dataset.repRelSource || ''
      };

      if (validContactCount < 11) {
        d.contactos.push(objContacto);
      } else {
        d.contactos_12_14.push(objContacto);
      }
      
      validContactCount++;
    }
  });

  return JSON.stringify(d);
}// --- NUEVA FUNCIÓN PARA CARACTERIZAR SIGNOS ---
export function toggleCaracterizarSignos() {
  const el = document.getElementById('aplica_caracterizar_signos');
  const input = document.getElementById('caracterizar_signos');
  if (el && input) {
    const isSi = el.value === 'SI';
    toggleElementos([input], isSi);
    if (!isSi) input.value = '';
  }
}

// ==========================================
// EXPONER FUNCIONES A WINDOW PARA EL HTML
// ==========================================
window.calcDiasSintomas = forzarCalculoDias;
window.toggleFormularioTB = toggleFormularioTB;
window.revisarCie10ParaTB = revisarCie10ParaTB;
window.toggleServiciosTB = toggleServiciosTB;
window.toggleCondicionesEspeciales = toggleCondicionesEspeciales;
window.togglePcrLam1eraPrueba = togglePcrLam1eraPrueba;

// ¡AQUÍ ESTÁ LA CORRECCIÓN DE LOS FALLOS (Faltaban exponerlas globalmente)!
window.toggleTratamientoCampos = toggleTratamientoCampos;
window.toggleControlesCampos = toggleControlesCampos;
window.toggleExposicion = toggleExposicion;
window.toggleDondeEnfermos = toggleDondeEnfermos;
window.toggleDondeEnfermosOtro = toggleDondeEnfermosOtro;
window.toggleCaracterizarSignos = toggleCaracterizarSignos;
window.actualizarFormatoSegunEstablecimiento = actualizarFormatoSegunEstablecimiento;
window.toggleModuloEsavi = toggleModuloEsavi;
window.toggleModuloHepatitis = toggleModuloHepatitis;
window.sincronizarNombreMadreYContacto = sincronizarNombreMadreYContacto;

export function toggleLugarProbable() {
  const modo = document.getElementById('lugar_probable_modo')?.value || 'AUTO';
  const esManual = modo === 'MANUAL';
  const bloque = document.getElementById('bloque_lugar_probable_manual');
  if (bloque) bloque.style.display = esManual ? 'block' : 'none';
  toggleElementos(document.querySelectorAll('.lp-manual'), esManual);
  if (esManual) {
    const paisEl = document.getElementById('pais_probable');
    if (paisEl && !paisEl.value.trim()) paisEl.value = 'ECUADOR';
  }
}

export function copiarDomicilioALugarProbable() {
  const modoEl = document.getElementById('lugar_probable_modo');
  if (modoEl && modoEl.value !== 'MANUAL') {
    modoEl.value = 'MANUAL';
    toggleLugarProbable();
  }
  const mapCopy = {
    prov_probable: getVal('prov_residencia'),
    canton_probable: getVal('canton_residencia'),
    parroquia_probable: getVal('parroquia_residencia'),
    dir_probable: getVal('direccion')
  };
  const paisEl = document.getElementById('pais_probable');
  if (paisEl) paisEl.value = 'ECUADOR';
  Object.entries(mapCopy).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.value = val || '';
  });
  document.getElementById('epiForm')?.dispatchEvent(new Event('input', { bubbles: true }));
}

window.toggleLugarProbable = toggleLugarProbable;
window.copiarDomicilioALugarProbable = copiarDomicilioALugarProbable;