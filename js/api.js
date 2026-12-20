// js/api.js
// Orquestador de catálogos, inicialización y descarga de Fichas EPI (delegando PDF a epiPdf.js y Excel a epiExcel.js)
import { API_URL } from './constants.js';
import { mostrarLoader, ocultarLoader, enfocarElementoSeguro, abrirVisorPdf, debeUsarVisorPdf } from './ui.js';
import { setCatData, catData, fillCantones, fillParroquias, getVal, recopilarDatos, calcularZonaDistrito, actualizarFormatoSegunEstablecimiento } from './formLogic.js';
import { loadFormData } from './storage.js';
import { registrarFichaGenerada, mostrarModalEstadisticas } from './counter.js';
import { registrarMedicoAlExportar } from './medicos.js';
import { calcularSemanaEpidemiologica, splitDireccion, esFormatoRodriguezZambrano } from './epiUtils.js';
import { aplanarFormularioSeguro, generarPdfFichaEpi } from './epiPdf.js';
import { procesarFichaEpiExcelLocalmente } from './epiExcel.js';
import { cargarCatalogoCie10Local, buscarCie10 } from './epicrisis.js';

export { calcularSemanaEpidemiologica, splitDireccion, aplanarFormularioSeguro };

export function initApiListeners() {
  const devSig = document.getElementById('devSignature');
  if (devSig) {
    devSig.addEventListener('dblclick', () => {
      mostrarModalEstadisticas();
    });

    // Soporte para doble toque rápido en pantallas táctiles / móviles
    let lastTap = 0;
    devSig.addEventListener('touchend', (e) => {
      const currentTime = new Date().getTime();
      const tapLength = currentTime - lastTap;
      if (tapLength < 400 && tapLength > 0) {
        e.preventDefault();
        mostrarModalEstadisticas();
      }
      lastTap = currentTime;
    });
  }
}

export function initData(dataStr) {
  setCatData(JSON.parse(dataStr));
  const instSelect = document.getElementById('institucion');
  const fragInst = document.createDocumentFragment();
  const optBaseInst = document.createElement('option');
  optBaseInst.value = ""; optBaseInst.text = "Seleccione Institución...";
  optBaseInst.selected = true; optBaseInst.disabled = true;
  fragInst.appendChild(optBaseInst);

  catData.instituciones_lista.forEach(i => {
    const opt = document.createElement('option');
    opt.value = i;
    const up = String(i || '').toUpperCase();
    opt.text = up.includes('SEGURIDAD SOCIAL')
      ? 'IESS'
      : (up.includes('MINISTERIO DE SALUD') ? 'MSP' : i);
    fragInst.appendChild(opt);
  });
  instSelect.innerHTML = ""; instSelect.appendChild(fragInst);

  instSelect.addEventListener('change', e => {
    const inst = e.target.value; const estabSelect = document.getElementById('establecimiento');
    document.getElementById('prov_establecimiento').value = ''; document.getElementById('canton_establecimiento').value = ''; document.getElementById('parroquia_establecimiento').value = '';
    const fragEstab = document.createDocumentFragment();
    let o = document.createElement('option'); o.value = ""; o.text = "Seleccione Establecimiento..."; o.selected = true; o.disabled = true;
    fragEstab.appendChild(o);
    if (inst && catData.unidades[inst]) {
      [...catData.unidades[inst]].sort((a, b) => a.nombre.localeCompare(b.nombre)).forEach((u) => {
        let opt = document.createElement('option'); opt.value = u.nombre; opt.text = u.nombre; fragEstab.appendChild(opt);
      });
    }
    estabSelect.innerHTML = ""; estabSelect.appendChild(fragEstab);
    actualizarFormatoSegunEstablecimiento();
  });

  document.getElementById('establecimiento').addEventListener('change', e => {
    const inst = document.getElementById('institucion').value;
    if (inst && e.target.value && catData.unidades[inst]) {
      const u = catData.unidades[inst].find(item => item.nombre === e.target.value);
      if (u) {
        document.getElementById('prov_establecimiento').value = u.provincia || "";
        document.getElementById('canton_establecimiento').value = u.canton || "";
        document.getElementById('parroquia_establecimiento').value = u.parroquia || "";
        
        calcularZonaDistrito(u.provincia, u.canton);
      }
    }
    actualizarFormatoSegunEstablecimiento();
  });

  let provs = Object.keys(catData.ubicaciones);
  const topProvs = ["MANABI", "SANTO DOMINGO DE LOS TSÁCHILAS", "GUAYAS", "LOS RÍOS", "SANTA ELENA"];
  provs = provs.filter(p => !topProvs.includes(p)).sort();
  topProvs.reverse().forEach(tp => { if (catData.ubicaciones[tp]) provs.unshift(tp); });

  const provSelect = document.getElementById('prov_residencia');
  const fragProv = document.createDocumentFragment();
  let op = document.createElement('option'); op.value = ""; op.text = "Seleccione Provincia..."; op.selected = true; op.disabled = true;
  fragProv.appendChild(op);
  provs.forEach(p => { let opt = document.createElement('option'); opt.value = p; opt.text = p; fragProv.appendChild(opt); });
  provSelect.innerHTML = ""; provSelect.appendChild(fragProv);

  provSelect.addEventListener('change', e => fillCantones(e.target.value));
  document.getElementById('canton_residencia').addEventListener('change', e => fillParroquias(provSelect.value, e.target.value));
  document.getElementById('parroquia_residencia').addEventListener('change', e => {
    document.querySelectorAll('.c-dir').forEach(inp => { if (!inp.value) inp.value = e.target.value; });
  });

  const topCIE = [
    "A90 - DENGUE CLASICO", "A91 - DENGUE HEMORRAGICO", "A90 - DENGUE CON SIGNOS DE ALARMA",
    "A90 - DENGUE SIN SIGNOS DE ALARMA", "A91 - DENGUE GRAVE", "A279 - LEPTOSPIROSIS NO ESPECIFICADA"
  ];
  const baseCieList = [...topCIE];
  if (catData.cie10 && Array.isArray(catData.cie10)) {
    const seenBase = new Set(topCIE.map(c => c.toUpperCase()));
    const cieFiltrado = catData.cie10.filter(c => {
      const cUp = c.toUpperCase();
      return !seenBase.has(cUp) && !cUp.includes('DENGUE') && !cUp.includes('LEPTOSPIROSIS');
    }).sort();
    baseCieList.push(...cieFiltrado);
  }

  const cieSelect = document.getElementById('diagnostico_cie10');
  const fragCie = document.createDocumentFragment();
  const optCieVacio = document.createElement('option');
  optCieVacio.value = "";
  optCieVacio.text = "Buscar diagnóstico...";
  fragCie.appendChild(optCieVacio);
  baseCieList.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.text = c;
    fragCie.appendChild(opt);
  });
  cieSelect.innerHTML = "";
  cieSelect.appendChild(fragCie);

  const lugSelect = document.getElementById('lugar_tratamiento');
  const fragLug = document.createDocumentFragment();
  let optLug = document.createElement('option'); optLug.value = ""; optLug.text = "-- Seleccione --"; optLug.selected = true; fragLug.appendChild(optLug);
  if (catData.lugares_tratamiento && catData.lugares_tratamiento.length > 0) {
    catData.lugares_tratamiento.forEach(lt => { let opt = document.createElement('option'); opt.value = lt; opt.text = lt; fragLug.appendChild(opt); });
  }
  lugSelect.innerHTML = ""; lugSelect.appendChild(fragLug);

  const normTextoCie = (s) => String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  // Buscador CIE-10 EPI: mantiene topCIE (Dengue / Leptospirosis) al principio y consulta todo cie10.json (>14,000 códigos) al escribir
  window.tomSelectCie10 = new TomSelect("#diagnostico_cie10", {
    create: false,
    maxOptions: 100,
    dropdownParent: 'body',
    loadThrottle: 90,
    shouldLoad: (query) => normTextoCie(query).length >= 1,
    load: async (query, callback) => {
      try {
        await cargarCatalogoCie10Local();
        const encontrados = buscarCie10(query, 80) || [];
        const baseSeen = new Set(baseCieList.map(x => x.toUpperCase()));
        const extras = [];
        for (const item of encontrados) {
          const code = (item.cFmt || item.c || '').toUpperCase();
          const desc = (item.d || '').toUpperCase();
          const label = code && desc ? `${code} - ${desc}` : (code || desc);
          if (!label) continue;
          const key = label.toUpperCase();
          if (baseSeen.has(key)) continue;
          baseSeen.add(key);
          extras.push({ value: label, text: label });
        }
        callback(extras);
      } catch (err) {
        console.warn('Error buscando en catálogo CIE-10 completo:', err);
        callback([]);
      }
    },
    score: (search) => {
      const q = normTextoCie(search);
      const qNoDot = q.replace(/\./g, '').replace(/\s+/g, '');
      return (item) => {
        if (!q) return 1;
        const txt = normTextoCie(item.text || item.value);
        const txtNoDot = txt.replace(/\./g, '');
        if (!txt.includes(q) && (!qNoDot || !txtNoDot.includes(qNoDot))) return 0;
        const isTop = topCIE.some(t => t.toUpperCase() === String(item.value || '').toUpperCase());
        if (txt.startsWith(q)) return isTop ? 120 : 100;
        return isTop ? 95 : 70;
      };
    },
    onDropdownOpen: function() {
      cargarCatalogoCie10Local().catch(() => {});
      if (window.innerWidth <= 768) {
        setTimeout(() => { this.control.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 250);
      }
    },
    onChange: function(value) {
      if (window.revisarCie10ParaTB) window.revisarCie10ParaTB(value);
    }
  });

  loadFormData();

  ocultarLoader();
}

export async function obtenerBlobDocumento(formato) {
  const esTuberculosis = getVal('tb_requiere_ficha') === 'SI';
  const datosObj = JSON.parse(recopilarDatos());
  datosObj.formato = formato;

  if (formato === 'excel') {
    const aCed = (datosObj.cedula || 'SIN_CI').trim();
    const aApe = (datosObj.primer_apellido || 'PACIENTE').trim().toUpperCase();
    const aNom = (datosObj.primer_nombre || '').trim().toUpperCase();
    const fileNameLocal = `FichasEPI_${aCed}_${aApe}_${aNom}.xlsx`;

    // El registro estadístico se envía una sola vez vía registrarFichaGenerada al completar la descarga

    try {
      const blobLocal = await procesarFichaEpiExcelLocalmente(datosObj);
      return { blob: blobLocal, fileName: fileNameLocal };
    } catch (errLocal) {
      if (!esFormatoRodriguezZambrano(datosObj.establecimiento)) {
        throw errLocal;
      }
      console.warn('Fallback a generación remota de Excel:', errLocal);
      if (!datosObj.requestId) {
        datosObj.requestId = `epi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      }
      const payloadFinal = JSON.stringify(datosObj);
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: payloadFinal
      });
      const text = await response.text();
      const res = JSON.parse(text);
      if (!res || !res.success) throw new Error(res.error || "Error desconocido del servidor al generar Excel");
      const byteCharacters = atob(res.base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
      const byteArray = new Uint8Array(byteNumbers);
      return { blob: new Blob([byteArray], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName: res.fileName || fileNameLocal };
    }
  }

  if (formato === 'pdf') {
    return await generarPdfFichaEpi(datosObj, esTuberculosis);
  }
}

export async function descargarFichaSegura(formato = 'pdf', retornarBlob = false, soloVistaPrevia = false) {
  if (!getVal('cedula') || !getVal('primer_apellido') || !getVal('primer_nombre')) { 
    Swal.fire('Falta información', 'Por favor, ingrese Cédula, Primer Apellido y Primer Nombre.', 'warning'); 
    return; 
  }

  const camposRecomendados = [
    { id: 'institucion', label: 'Institución Notificadora' },
    { id: 'establecimiento', label: 'Establecimiento de Salud' },
    { id: 'fecha_atencion', label: 'Fecha de Atención' },
    { id: 'diagnostico_cie10', label: 'Diagnóstico CIE-10' },
    { id: 'fecha_nacimiento', label: 'Fecha de Nacimiento' },
    { id: 'sexo', label: 'Sexo del Paciente' }
  ];

  const faltantes = camposRecomendados.filter(c => !getVal(c.id));
  if (!retornarBlob && faltantes.length > 0) {
    const listaHtml = faltantes.map(f => `<li><b>${f.label}</b></li>`).join('');
    const confirmacion = await Swal.fire({
      icon: 'warning',
      title: 'Campos recomendados incompletos',
      html: `Los siguientes campos clave para la ficha oficial están vacíos:<br><ul class="text-start mt-2 mb-3" style="font-size: 0.88rem; max-height: 160px; overflow-y: auto;">${listaHtml}</ul>¿Deseas generar el documento de todos modos?`,
      showCancelButton: true,
      confirmButtonText: 'Sí, generar de todos modos',
      cancelButtonText: 'Completar datos',
      confirmButtonColor: 'var(--apple-blue)',
      cancelButtonColor: 'var(--apple-text-muted)'
    });

    if (!confirmacion.isConfirmed) {
      const primerFaltante = document.getElementById(faltantes[0].id);
      if (primerFaltante) enfocarElementoSeguro(primerFaltante);
      return;
    }
  }

  const esTuberculosis = getVal('tb_requiere_ficha') === 'SI';
  
  if(!retornarBlob) {
      mostrarLoader(formato === 'excel' ? "Generando Excel localmente..." : (esTuberculosis ? "Procesando Fichas EPI y TB..." : "Generando PDF localmente..."));
  }

  try {
    const aCed = getVal('cedula').trim(); 
    const aApe = getVal('primer_apellido').trim().toUpperCase(); 
    const aNom = getVal('primer_nombre').trim().toUpperCase();
    
    const { blob, fileName } = await obtenerBlobDocumento(formato);
    const nFinal = fileName || `FichasEPI_${aCed}_${aApe}_${aNom}.${formato === 'excel' ? 'xlsx' : 'pdf'}`;
    
    if (retornarBlob) {
        return blob;
    }

    const usarVisor = formato === 'pdf' && (soloVistaPrevia || debeUsarVisorPdf());
    if (!usarVisor) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nFinal;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { document.body.removeChild(a); } catch (_) {}
        URL.revokeObjectURL(url);
      }, 2500);
    }

    // Registro seguro en contador local y telemetría
    try {
      const requiereTb = getVal('tb_requiere_ficha') === 'SI';
      registrarFichaGenerada({
        modo: 'epi',
        subtipo: requiereTb ? 'tb' : 'epi',
        formato: formato,
        paciente: `${aApe} ${aNom}`.trim(),
        primer_apellido: aApe,
        primer_nombre: aNom,
        cedula: aCed,
        establecimiento: getVal('establecimiento') || 'HOSPITAL GENERAL PORTOVIEJO',
        institucion: getVal('institucion') || 'IESS',
        medico: getVal('medico_tratante') || '',
        diagnostico: getVal('diagnostico_cie10') || ''
      });
      window.guardarPacienteEnCache?.();
      const medNomEpi = (getVal('medico_tratante') || '').trim();
      if (medNomEpi) {
        registrarMedicoAlExportar({
          nombreCompleto: medNomEpi,
          cargo: getVal('medico_cargo') || 'MEDICO',
          institucion: getVal('institucion') || '',
          establecimiento: getVal('establecimiento') || ''
        });
      }
    } catch (eCnt) {
      console.warn('Aviso en contador EPI:', eCnt);
    }

    ocultarLoader();
    if (usarVisor) {
      abrirVisorPdf(blob, nFinal);
    } else {
      Swal.fire({ icon: 'success', title: '¡Documento Generado!', timer: 3000, showConfirmButton: false });
    }
  } catch (err) {
    if (!retornarBlob) ocultarLoader(); 
    if (retornarBlob) {
      throw err;
    } else {
      Swal.fire('Error', err.message, 'error'); 
    }
  }
}

window.descargarFichaSegura = descargarFichaSegura;
