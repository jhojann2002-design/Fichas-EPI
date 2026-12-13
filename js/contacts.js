// js/contacts.js
import { toggleElementos, toggleDondeEnfermos } from './formLogic.js';
import { enfocarElementoSeguro } from './ui.js';
import { esFormatoRodriguezZambrano } from './epiUtils.js';

function normalizarParroquiaContacto(parr) {
  const val = String(parr || '').trim();
  return (!val || val === 'Seleccione Parroquia...') ? '' : val;
}

function obtenerParroquiaDefectoContacto() {
  return normalizarParroquiaContacto(document.getElementById('parroquia_residencia')?.value);
}

export function toggleContactoRow(trElement) {
  if (window.innerWidth <= 768) {
    const isExpanded = trElement.classList.contains('expanded');
    document.querySelectorAll('#tablaContactos tbody tr').forEach(r => r.classList.remove('expanded'));
    if (!isExpanded) {
      trElement.classList.add('expanded');
    }
  }
}

export function updSummary(el) {
  const tr = el.closest('tr');
  const nom = tr.querySelector('.c-nombre').value.trim() || 'Nuevo Contacto';
  const rel = tr.querySelector('.c-relacion').value || 'Sin relación';
  const sumName = tr.querySelector('.sum-name');
  const sumRel = tr.querySelector('.sum-rel');
  if (sumName) sumName.textContent = nom;
  if (sumRel) sumRel.textContent = rel;
}

export function agregarContacto() {
  const tbody = document.getElementById('contactsBody');
  const estab = document.getElementById('establecimiento')?.value || '';
  const maxContactos = esFormatoRodriguezZambrano(estab) ? 18 : 12;

  if (tbody.children.length >= maxContactos) { 
    Swal.fire('Límite alcanzado', `Se ha alcanzado el límite máximo de ${maxContactos} contactos para este establecimiento.`, 'warning'); 
    return; 
  }

  const defVal = obtenerParroquiaDefectoContacto();
  const escAttr = (v) => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const rowHTML = `
    <tr onclick="toggleContactoRow(this)">
      <td data-label="Nombre">
        <div class="contact-summary" style="display: none; pointer-events: none;">
          <span class="sum-name">Nuevo Contacto</span>&nbsp;-&nbsp;<span class="sum-rel">Sin relación</span>
        </div>
        <div class="contact-input-wrapper">
          <input type="text" class="form-control c-nombre save-state" maxlength="50" style="font-size:0.85rem" oninput="updSummary(this)" onclick="event.stopPropagation()">
        </div>
      </td>
      <td data-label="Edad"><input type="number" class="form-control c-edad save-state numeric-input" style="font-size:0.85rem" onclick="event.stopPropagation()"></td>
      <td data-label="Sexo">
        <select class="form-select c-sexo save-state" onchange="updRelacion(this)" style="font-size:0.85rem" onclick="event.stopPropagation()">
          <option value="" selected disabled>Sel</option>
          <option value="M">M</option>
          <option value="F">F</option>
        </select>
      </td>
      <td data-label="Relación">
        <select class="form-select c-relacion save-state" style="font-size:0.85rem" onchange="updSummary(this)" onclick="event.stopPropagation()"><option value="" selected disabled>Sel. Sexo</option></select>
      </td>
      <td data-label="Dirección/Teléf"><input type="text" class="form-control c-dir save-state" value="${escAttr(defVal)}" style="font-size:0.85rem" onclick="event.stopPropagation()"></td>
      <td data-label="Lugar">
        <select class="form-select c-lugar save-state" style="font-size:0.85rem" onclick="event.stopPropagation()">
          <option value="CASA">CASA</option>
          <option value="TRABAJO">TRABAJO</option>
          <option value="ESCUELA">ESCUELA</option>
          <option value="OTRO">OTRO</option>
        </select>
      </td>
      <td data-label="¿Enfermó?">
        <select class="form-select c-enfermo save-state" onchange="updCont(this)" style="font-size:0.85rem" onclick="event.stopPropagation()">
          <option value="NO">NO</option>
          <option value="SI">SI</option>
        </select>
      </td>
      <td data-label="Fecha Sínt."><input type="date" class="form-control c-fecha save-state" disabled style="font-size:0.85rem" onclick="event.stopPropagation()"></td>
      <td data-label="Observaciones"><input type="text" class="form-control c-obs save-state" disabled maxlength="45" style="font-size:0.85rem" placeholder="Observaciones (máx. 45 car.)..." onclick="event.stopPropagation()"></td>
      <td data-label="Acción" class="text-center align-middle">
        <button type="button" class="btn btn-sm btn-del-contacto p-1 border-0" onclick="eliminarContacto(this, event)" title="Eliminar este contacto">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
        </button>
      </td>
    </tr>
  `;
  tbody.insertAdjacentHTML('beforeend', rowHTML);
  const trs = tbody.querySelectorAll('tr');
  toggleContactoRow(trs[trs.length - 1]);
}

export function agregarContactoRestaurado(c, isFirst) {
  const tbody = document.getElementById('contactsBody');
  const escAttr = (v) => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  
  // Lógica para pre-seleccionar opciones de Relación
  let optionsRelacion = `<option value="" ${!c.relacion ? 'selected disabled' : ''}>Sel. Sexo</option>`;
  if (c.sexo === 'M') {
    ['PADRE', 'HERMANO', 'HIJO', 'TÍO', 'PRIMO', 'SOBRINO', 'ABUELO', 'NIETO', 'ESPOSO', 'SUEGRO', 'YERNO', 'CUÑADO', 'CONCUÑADO', 'PADRASTRO', 'HIJASTRO', 'AMIGO', 'COMPAÑERO', 'OTRO'].forEach(o => {
      optionsRelacion += `<option value="${o}" ${c.relacion === o ? 'selected' : ''}>${o}</option>`;
    });
  } else if (c.sexo === 'F') {
    ['MADRE', 'HERMANA', 'HIJA', 'TÍA', 'PRIMA', 'SOBRINA', 'ABUELA', 'NIETA', 'ESPOSA', 'SUEGRA', 'NUERA', 'CUÑADA', 'CONCUÑADA', 'MADRASTRA', 'HIJASTRA', 'AMIGA', 'COMPAÑERA', 'OTRA'].forEach(o => {
      optionsRelacion += `<option value="${o}" ${c.relacion === o ? 'selected' : ''}>${o}</option>`;
    });
  }

  const dirVal = c.dir !== undefined ? c.dir : (c.direccion || '');
  const esRepAttr = c.es_representante ? ' data-es-representante="true"' : '';
  const repSourceAttr = c.rep_rel_source ? ` data-rep-rel-source="${escAttr(c.rep_rel_source)}"` : '';

  const rowHTML = `
    <tr class="${isFirst ? 'expanded' : ''}"${esRepAttr}${repSourceAttr} onclick="toggleContactoRow(this)">
      <td data-label="Nombre">
        <div class="contact-summary" style="display: none; pointer-events: none;">
          <span class="sum-name">${escAttr(c.nombre) || 'Nuevo Contacto'}</span>&nbsp;-&nbsp;<span class="sum-rel">${escAttr(c.relacion) || 'Sin relación'}</span>
        </div>
        <div class="contact-input-wrapper">
          <input type="text" class="form-control c-nombre save-state" value="${escAttr(c.nombre)}" maxlength="50" style="font-size:0.85rem" oninput="updSummary(this)" onclick="event.stopPropagation()">
        </div>
      </td>
      <td data-label="Edad"><input type="number" class="form-control c-edad save-state numeric-input" value="${escAttr(c.edad)}" style="font-size:0.85rem" onclick="event.stopPropagation()"></td>
      <td data-label="Sexo">
        <select class="form-select c-sexo save-state" onchange="updRelacion(this)" style="font-size:0.85rem" onclick="event.stopPropagation()">
          <option value="" ${!c.sexo ? 'selected disabled' : ''}>Sel</option>
          <option value="M" ${c.sexo === 'M' ? 'selected' : ''}>M</option>
          <option value="F" ${c.sexo === 'F' ? 'selected' : ''}>F</option>
        </select>
      </td>
      <td data-label="Relación">
        <select class="form-select c-relacion save-state" style="font-size:0.85rem" onchange="updSummary(this)" onclick="event.stopPropagation()">
          ${optionsRelacion}
        </select>
      </td>
      <td data-label="Dirección/Teléf"><input type="text" class="form-control c-dir save-state" value="${escAttr(dirVal)}" style="font-size:0.85rem" onclick="event.stopPropagation()"></td>
      <td data-label="Lugar">
        <select class="form-select c-lugar save-state" style="font-size:0.85rem" onclick="event.stopPropagation()">
          <option value="CASA" ${c.lugar === 'CASA' ? 'selected' : ''}>CASA</option>
          <option value="TRABAJO" ${c.lugar === 'TRABAJO' ? 'selected' : ''}>TRABAJO</option>
          <option value="ESCUELA" ${c.lugar === 'ESCUELA' ? 'selected' : ''}>ESCUELA</option>
          <option value="OTRO" ${c.lugar === 'OTRO' ? 'selected' : ''}>OTRO</option>
        </select>
      </td>
      <td data-label="¿Enfermó?">
        <select class="form-select c-enfermo save-state" onchange="updCont(this)" style="font-size:0.85rem" onclick="event.stopPropagation()">
          <option value="NO" ${c.enfermo !== 'SI' ? 'selected' : ''}>NO</option>
          <option value="SI" ${c.enfermo === 'SI' ? 'selected' : ''}>SI</option>
        </select>
      </td>
      <td data-label="Fecha Sínt."><input type="date" class="form-control c-fecha save-state" value="${escAttr(c.enfermo === 'SI' ? c.fecha : '')}" ${c.enfermo !== 'SI' ? 'disabled' : ''} style="font-size:0.85rem" onclick="event.stopPropagation()"></td>
      <td data-label="Observaciones"><input type="text" class="form-control c-obs save-state" value="${escAttr(c.enfermo === 'SI' ? c.obs : '')}" ${c.enfermo !== 'SI' ? 'disabled' : ''} maxlength="45" style="font-size:0.85rem" placeholder="Observaciones (máx. 45 car.)..." onclick="event.stopPropagation()"></td>
      <td data-label="Acción" class="text-center align-middle">
        <button type="button" class="btn btn-sm btn-del-contacto p-1 border-0" onclick="eliminarContacto(this, event)" title="Eliminar este contacto">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
        </button>
      </td>
    </tr>
  `;
  tbody.insertAdjacentHTML('beforeend', rowHTML);
}

function sincronizarOtrosEnfermosDesdeContactos(permitirApagarManual = false) {
  let enfermos = 0;
  document.querySelectorAll('.c-enfermo').forEach(s => { if (s.value === 'SI') enfermos++; });
  const selectOtrosEnf = document.getElementById('otros_enfermos');
  if (!selectOtrosEnf) return;
  if (enfermos > 0) {
    selectOtrosEnf.value = 'SI';
    toggleDondeEnfermos('SI');
  } else if (permitirApagarManual && !document.querySelector('input[name="rad_donde"]:checked')) {
    selectOtrosEnf.value = 'NO';
    toggleDondeEnfermos('NO');
  }
}

function obtenerSexoYRelacionRepresentante(parentesco) {
  const rel = String(parentesco || 'MADRE').toUpperCase();
  const pacienteSexo = document.getElementById('sexo')?.value || '';
  switch (rel) {
    case 'PADRE': return { sexo: 'M', relOpt: 'PADRE' };
    case 'MADRE': return { sexo: 'F', relOpt: 'MADRE' };
    case 'ESPOSO/A':
      return pacienteSexo === 'FEMENINO'
        ? { sexo: 'M', relOpt: 'ESPOSO' }
        : { sexo: 'F', relOpt: 'ESPOSA' };
    case 'HIJO/A': return { sexo: 'M', relOpt: 'HIJO' };
    case 'HERMANO/A': return { sexo: 'F', relOpt: 'HERMANA' };
    case 'REPRESENTANTE':
    case 'OTRO/A':
    default:
      return { sexo: 'F', relOpt: 'OTRA' };
  }
}

export function sincronizarContactoRepresentante({ activo, nombre, relacion, parroquia, legacyDirTel } = {}) {
  const tbody = document.getElementById('contactsBody');
  if (!tbody) return;

  let repRow = tbody.querySelector('tr[data-es-representante="true"]');
  if (!activo) {
    if (repRow) {
      const estabaEnfermo = repRow.querySelector('.c-enfermo')?.value === 'SI';
      repRow.removeAttribute('data-es-representante');
      repRow.removeAttribute('data-rep-rel-source');
      if (tbody.children.length <= 1) {
        repRow.querySelectorAll('input').forEach(inp => inp.value = '');
        repRow.querySelectorAll('select').forEach(sel => sel.selectedIndex = 0);
        const inpDirReset = repRow.querySelector('.c-dir');
        if (inpDirReset) inpDirReset.value = obtenerParroquiaDefectoContacto();
        const sumName = repRow.querySelector('.sum-name');
        const sumRel = repRow.querySelector('.sum-rel');
        if (sumName) sumName.textContent = 'Nuevo Contacto';
        if (sumRel) sumRel.textContent = 'Sin relación';
        const fecha = repRow.querySelector('.c-fecha');
        const obs = repRow.querySelector('.c-obs');
        if (fecha) { fecha.value = ''; fecha.disabled = true; }
        if (obs) { obs.value = ''; obs.disabled = true; }
      } else {
        repRow.remove();
      }
      if (estabaEnfermo) sincronizarOtrosEnfermosDesdeContactos(true);
    }
    return;
  }

  const nomClean = String(nombre || '').trim();
  const defaultDir = parroquia !== undefined
    ? normalizarParroquiaContacto(parroquia)
    : obtenerParroquiaDefectoContacto();
  const relKey = String(relacion || 'MADRE').toUpperCase();
  const { sexo, relOpt } = obtenerSexoYRelacionRepresentante(relKey);

  if (!repRow) {
    const firstRow = tbody.children.length === 1 ? tbody.children[0] : null;
    const isStarterEmpty = firstRow &&
      !firstRow.querySelector('.c-nombre')?.value?.trim() &&
      !firstRow.querySelector('.c-edad')?.value?.trim() &&
      !firstRow.querySelector('.c-sexo')?.value &&
      !firstRow.querySelector('.c-relacion')?.value;
    if (isStarterEmpty) {
      repRow = firstRow;
      repRow.dataset.esRepresentante = 'true';
    } else {
      const estab = document.getElementById('establecimiento')?.value || '';
      const maxContactos = esFormatoRodriguezZambrano(estab) ? 18 : 12;
      if (tbody.children.length >= maxContactos) {
        const chkRep = document.getElementById('rep_en_contactos');
        if (chkRep) chkRep.checked = false;
        if (typeof Swal !== 'undefined') {
          Swal.fire('Límite alcanzado', `No se puede agregar al representante porque se alcanzó el límite máximo de ${maxContactos} contactos.`, 'warning');
        }
        return;
      }
      agregarContactoRestaurado({
        nombre: nomClean, edad: '', sexo, relacion: relOpt,
        dir: defaultDir, lugar: 'CASA', enfermo: 'NO', fecha: '', obs: '',
        es_representante: true, rep_rel_source: relKey
      }, false);
      repRow = tbody.querySelector('tr[data-es-representante="true"]');
    }
  }

  if (!repRow) return;
  const inpNom = repRow.querySelector('.c-nombre');
  if (inpNom) inpNom.value = nomClean;
  const inpDir = repRow.querySelector('.c-dir');
  if (inpDir) {
    const dirActual = String(inpDir.value || '').trim();
    const esLegadoCompleto = Boolean(legacyDirTel) && dirActual === String(legacyDirTel).trim();
    if (!dirActual || esLegadoCompleto) {
      inpDir.value = defaultDir;
    }
  }
  const selLugar = repRow.querySelector('.c-lugar');
  if (selLugar) selLugar.value = 'CASA';

  const pacienteSexo = document.getElementById('sexo')?.value || '';
  const expectedRelSource = relKey === 'ESPOSO/A' ? `${relKey}_${pacienteSexo}` : relKey;
  if (repRow.dataset.repRelSource !== expectedRelSource) {
    const selSexo = repRow.querySelector('.c-sexo');
    if (selSexo) {
      selSexo.value = sexo;
      updRelacion(selSexo);
    }
    const selRel = repRow.querySelector('.c-relacion');
    if (selRel) selRel.value = relOpt;
    repRow.dataset.repRelSource = expectedRelSource;
  }

  if (inpNom) updSummary(inpNom);
}

export function eliminarContacto(btn, e) {
  if (e) e.stopPropagation();
  const tr = btn.closest('tr');
  if (!tr) return;
  const tbody = document.getElementById('contactsBody');
  const estabaEnfermo = tr.querySelector('.c-enfermo')?.value === 'SI';

  if (tr.dataset.esRepresentante === 'true') {
    const chkRep = document.getElementById('rep_en_contactos');
    if (chkRep) chkRep.checked = false;
    tr.removeAttribute('data-es-representante');
    tr.removeAttribute('data-rep-rel-source');
  }

  if (tbody.children.length <= 1) {
    tr.querySelectorAll('input').forEach(inp => inp.value = '');
    tr.querySelectorAll('select').forEach(sel => sel.selectedIndex = 0);
    const sumName = tr.querySelector('.sum-name');
    const sumRel = tr.querySelector('.sum-rel');
    if (sumName) sumName.textContent = 'Nuevo Contacto';
    if (sumRel) sumRel.textContent = 'Sin relación';
    const fecha = tr.querySelector('.c-fecha');
    const obs = tr.querySelector('.c-obs');
    if (fecha) { fecha.value = ''; fecha.disabled = true; }
    if (obs) { obs.value = ''; obs.disabled = true; }
  } else {
    tr.remove();
  }

  if (estabaEnfermo) {
    sincronizarOtrosEnfermosDesdeContactos(true);
  }

  document.getElementById('epiForm')?.dispatchEvent(new Event('input', { bubbles: true }));
}

export function updRelacion(sel) {
  const row = sel.closest('tr'); const relSelect = row.querySelector('.c-relacion');
  const fragRel = document.createDocumentFragment();
  let op = document.createElement('option'); op.value = ""; op.text = "Seleccione..."; op.selected = true; op.disabled = true; fragRel.appendChild(op);

  if (sel.value === 'M') {
    ['PADRE', 'HERMANO', 'HIJO', 'TÍO', 'PRIMO', 'SOBRINO', 'ABUELO', 'NIETO', 'ESPOSO', 'SUEGRO', 'YERNO', 'CUÑADO', 'CONCUÑADO', 'PADRASTRO', 'HIJASTRO', 'AMIGO', 'COMPAÑERO', 'OTRO'].forEach(o => fragRel.appendChild(new Option(o, o)));
  } else if (sel.value === 'F') {
    ['MADRE', 'HERMANA', 'HIJA', 'TÍA', 'PRIMA', 'SOBRINA', 'ABUELA', 'NIETA', 'ESPOSA', 'SUEGRA', 'NUERA', 'CUÑADA', 'CONCUÑADA', 'MADRASTRA', 'HIJASTRA', 'AMIGA', 'COMPAÑERA', 'OTRA'].forEach(o => fragRel.appendChild(new Option(o, o)));
  }
  relSelect.innerHTML = ""; relSelect.appendChild(fragRel);
  updSummary(sel);
}

export function updCont(sel) {
  const row = sel.closest('tr');
  const isSi = sel.value === 'SI';
  toggleElementos([row.querySelector('.c-fecha'), row.querySelector('.c-obs')], isSi);
  if (!isSi) {
    const fInp = row.querySelector('.c-fecha');
    if (fInp) fInp.value = '';
    const obsInp = row.querySelector('.c-obs');
    if (obsInp) obsInp.value = '';
  }

  sincronizarOtrosEnfermosDesdeContactos(true);
}

// CRÍTICO: Exponer funciones a Window para los eventos inline inyectados
window.toggleContactoRow = toggleContactoRow;
window.updSummary = updSummary;
window.agregarContacto = agregarContacto;
window.agregarContactoRestaurado = agregarContactoRestaurado;
window.eliminarContacto = eliminarContacto;
window.updRelacion = updRelacion;
window.updCont = updCont;
window.sincronizarContactoRepresentante = sincronizarContactoRepresentante;
