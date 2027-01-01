// js/cloud.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, getDocs, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-storage.js";
import { mostrarLoader, ocultarLoader } from "./ui.js";
import { loadFormData, saveFormData, guardarBorradorLocal, obtenerClaveStorage } from "./storage.js";
import { descargarFichaSegura } from "./api.js";
import { escapeHtml } from "./epiUtils.js";

const firebaseConfig = {
  apiKey: "AIzaSyALa05lAoLN42TzACFNkw1-CEbcdEoKxpM",
  authDomain: "fichas-epi-de871.firebaseapp.com",
  projectId: "fichas-epi-de871",
  storageBucket: "fichas-epi-de871.firebasestorage.app",
  messagingSenderId: "673365081030",
  appId: "1:673365081030:web:6037923fc1ddb8715250c7",
  measurementId: "G-NWTSK6LLZ0"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

let currentUser = null;
let _authInicialResuelto = false;
const _authWaiters = [];

function notificarAuthResuelto() {
  _authInicialResuelto = true;
  while (_authWaiters.length) {
    const fn = _authWaiters.shift();
    try { fn(currentUser); } catch (_) {}
  }
  try {
    window.dispatchEvent(new CustomEvent('cloud-auth-changed', { detail: { user: currentUser } }));
  } catch (_) {}
}

export function esperarAuthInicialCloud(timeoutMs = 2500) {
  if (_authInicialResuelto) return Promise.resolve(currentUser);
  return new Promise((resolve) => {
    let done = false;
    const finish = (u) => { if (!done) { done = true; resolve(u); } };
    _authWaiters.push(finish);
    setTimeout(() => finish(currentUser), timeoutMs);
  });
}

export function obtenerCedulaSesionActual() {
  if (!currentUser) return '';
  if (currentUser.email && currentUser.email.includes('@')) {
    return currentUser.email.split('@')[0].trim();
  }
  return currentUser.uid || '';
}

export function initCloudAuth() {
  onAuthStateChanged(auth, (user) => {
    const btnSave = document.getElementById('btnSaveCloud');
    const btnSaveBottom = document.getElementById('btnSaveCloudBottom'); 
    const btnLoad = document.getElementById('btnLoadCloud');
    const loginText = document.getElementById('loginText');
    const btnLogout = document.getElementById('btnLogout');
    const btnSwitchAccount = document.getElementById('btnSwitchAccount');
    const menuDivider = document.getElementById('menuDivider');

    if (user) {
      currentUser = user;
      const nombreMostrado = user.displayName || user.email.split('@')[0];
      
      if(loginText) loginText.innerText = nombreMostrado;
      
      if(btnLogout) btnLogout.style.display = 'flex';
      if(btnSwitchAccount) btnSwitchAccount.style.display = 'flex';
      if(btnSave) btnSave.style.display = 'flex';
      if(btnSaveBottom) btnSaveBottom.style.display = 'flex';
      if(btnLoad) btnLoad.style.display = 'flex';
      if(menuDivider) menuDivider.style.display = 'block';
      
    } else {
      currentUser = null;
      if(loginText) loginText.innerText = 'Iniciar sesión';
      if(btnLogout) btnLogout.style.display = 'none';
      if(btnSwitchAccount) btnSwitchAccount.style.display = 'none';
      if(btnSave) btnSave.style.display = 'none';
      if(btnSaveBottom) btnSaveBottom.style.display = 'none';
      if(btnLoad) btnLoad.style.display = 'none';
      if(menuDivider) menuDivider.style.display = 'none';
    }
    notificarAuthResuelto();
  });
}

export async function toggleLogin() {
  const menuEl = document.getElementById('menuOpciones');
  if (menuEl) {
    const bsOffcanvas = bootstrap.Offcanvas.getInstance(menuEl);
    if (bsOffcanvas) bsOffcanvas.hide();
  }

  await new Promise(resolve => setTimeout(resolve, 400));

  if (currentUser) {
    const nombreMostrado = currentUser.displayName || currentUser.email.split('@')[0];
    
    const result = await Swal.fire({
      icon: 'info',
      title: 'Sesión Activa',
      text: `Estás conectado como ${nombreMostrado}.`,
      showCancelButton: true,
      confirmButtonText: 'Cambiar Nombre',
      cancelButtonText: 'Cerrar',
      confirmButtonColor: 'var(--apple-blue)'
    });

    if (result.isConfirmed) {
      const { value: nuevoNombre } = await Swal.fire({
        title: 'Actualizar Perfil',
        input: 'text',
        inputLabel: 'Ingresa tu nombre para mostrar en la app',
        inputValue: currentUser.displayName || '',
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--apple-blue)',
        didOpen: () => {
          setTimeout(() => Swal.getInput().focus(), 150);
        }
      });

      if (nuevoNombre) {
        mostrarLoader("Actualizando...");
        await updateProfile(currentUser, { displayName: nuevoNombre });
        document.getElementById('loginText').innerText = nuevoNombre;
        ocultarLoader();
        Swal.fire({ icon: 'success', title: '¡Actualizado!', text: 'Tu nombre ha sido cambiado.', timer: 2000, showConfirmButton: false });
      }
    }
    return;
  }

  const ultimaCedula = localStorage.getItem('epiLastDoctorCedula') || '';
  const { value: cedulaRaw } = await Swal.fire({
    title: 'Acceso de Personal',
    input: 'text',
    inputAttributes: { inputmode: 'numeric', maxlength: '13', autocomplete: 'username' },
    inputLabel: 'Ingrese su número de cédula',
    inputValue: ultimaCedula,
    inputPlaceholder: 'Ej: 1301234567',
    showCancelButton: true,
    confirmButtonText: 'Acceder',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--apple-blue)',
    didOpen: () => {
      setTimeout(() => {
        const inp = Swal.getInput();
        if (inp) { inp.focus(); inp.select(); }
      }, 150);
    }
  });

  const cedulaMedico = String(cedulaRaw || '').trim();
  if (!cedulaMedico || cedulaMedico.length < 9) return;
  localStorage.setItem('epiLastDoctorCedula', cedulaMedico);

  mostrarLoader("Verificando acceso...");
  const email = `${cedulaMedico}@fichasepi.com`; 
  const password = cedulaMedico; 

  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    ocultarLoader();
    const nombre = userCredential.user.displayName || ('Dr. ' + cedulaMedico);
    const medInput = document.getElementById('medico_tratante');
    if (medInput && !medInput.value) {
      medInput.value = nombre;
      medInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    Swal.fire({ icon: 'success', title: `¡Bienvenido(a), ${nombre}!`, timer: 1500, showConfirmButton: false });
  } catch (error) {
    ocultarLoader();
    const code = String(error?.code || '');
    console.error('[cloud auth] signIn error:', code, error?.message || '');

    // Solo ofrecer "Primer Ingreso" si Firebase indica que el usuario no existe / credencial no registrada.
    // Si es bloqueo por dominio/referrer, red, límite de intentos, etc., mostrar el error real.
    const puedeSerNuevo = code === 'auth/user-not-found' || code === 'auth/invalid-credential';
    if (!puedeSerNuevo) {
      Swal.fire({
        icon: 'error',
        title: 'No se pudo iniciar sesión',
        html: `Firebase rechazó el acceso desde este entorno.<br><small class="text-muted"><b>Código:</b> ${escapeHtml(code || 'desconocido')}<br>${escapeHtml(error?.message || '')}</small>`,
        confirmButtonColor: 'var(--apple-blue)'
      });
      return;
    }

    try {
      const { value: nombreMedico } = await Swal.fire({
        title: 'Primer Ingreso',
        text: 'No se encontró una cuenta activa con esa cédula. Si es tu primera vez aquí, escribe tu nombre corto:',
        input: 'text',
        inputPlaceholder: 'Ej: Dr. Zambrano',
        showCancelButton: true,
        confirmButtonText: 'Comenzar',
        confirmButtonColor: 'var(--apple-blue)',
        didOpen: () => {
          setTimeout(() => Swal.getInput().focus(), 150);
        }
      });

      if (!nombreMedico) return;
      mostrarLoader("Creando cuenta...");

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName: nombreMedico });

      const medInput = document.getElementById('medico_tratante');
      if (medInput && !medInput.value) {
        medInput.value = nombreMedico;
        medInput.dispatchEvent(new Event('input', { bubbles: true }));
      }

      ocultarLoader();
      Swal.fire('¡Registrado!', `Bienvenido(a), ${nombreMedico}.`, 'success');
    } catch (err2) {
      ocultarLoader();
      const code2 = String(err2?.code || '');
      console.error('[cloud auth] createUser error:', code2, err2?.message || '');
      if (code2 === 'auth/email-already-in-use') {
        Swal.fire({
          icon: 'warning',
          title: 'La cuenta ya existe',
          html: `Esa cédula <b>sí está registrada</b> en Firebase, pero no permitió iniciar sesión.<br><small class="text-muted"><b>Error inicial:</b> ${escapeHtml(code || 'desconocido')}<br>Puede deberse a contraseña distinta o a un bloqueo temporal. Verifica en Firebase Console → Authentication.</small>`,
          confirmButtonColor: 'var(--apple-blue)'
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Error de acceso',
          html: `No se pudo acceder ni registrar la cuenta.<br><small class="text-muted"><b>Código:</b> ${escapeHtml(code2 || code || 'desconocido')}<br>${escapeHtml(err2?.message || '')}</small>`,
          confirmButtonColor: 'var(--apple-blue)'
        });
      }
    }
  }
}

export async function confirmarCerrarSesion() {
  const { isConfirmed } = await Swal.fire({
    title: '¿Cerrar sesión?',
    text: "Tendrás que volver a ingresar tu cédula la próxima vez para acceder a tus fichas.",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: 'var(--apple-red)',
    cancelButtonColor: 'var(--apple-text-muted)',
    confirmButtonText: 'Sí, cerrar sesión',
    cancelButtonText: 'Cancelar'
  });

  if (isConfirmed) {
    await signOut(auth);
    Swal.fire({ icon: 'info', title: 'Sesión cerrada', timer: 1500, showConfirmButton: false });
  }
}

export async function cambiarCuentaNube() {
  if (currentUser) {
    await signOut(auth);
  }
  await toggleLogin();
}

const PACIENTES_CACHE_KEY = 'epiPacientesCacheLocal';

function leerMapaPacientesLocal() {
  try {
    const raw = localStorage.getItem(PACIENTES_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

function guardarMapaPacientesLocal(mapa) {
  try {
    const entries = Object.entries(mapa || {});
    if (entries.length > 500) {
      entries.sort((a, b) => (b[1]?.actualizadoEn || '').localeCompare(a[1]?.actualizadoEn || ''));
      const recortado = Object.fromEntries(entries.slice(0, 500));
      localStorage.setItem(PACIENTES_CACHE_KEY, JSON.stringify(recortado));
    } else {
      localStorage.setItem(PACIENTES_CACHE_KEY, JSON.stringify(mapa));
    }
  } catch (_) {}
}

export function recopilarDemograficosPacienteDOM() {
  if (typeof document === 'undefined') return null;
  const g = id => (document.getElementById(id)?.value || '').trim();
  const cedula = g('cedula');
  if (!/^\d{10}$/.test(cedula)) return null;

  const primer_apellido = g('primer_apellido').toUpperCase();
  const segundo_apellido = g('segundo_apellido').toUpperCase();
  const primer_nombre = g('primer_nombre').toUpperCase();
  const segundo_nombre = g('segundo_nombre').toUpperCase();
  const paciente_nombre_completo = (g('paciente_nombre_completo') || [primer_apellido, segundo_apellido, primer_nombre, segundo_nombre].filter(Boolean).join(' ')).toUpperCase();
  if (!paciente_nombre_completo && !primer_apellido) return null;

  const modoAct = window.modoAppActual || 'epi';
  const c1 = g(modoAct === 'f008' ? 'f008_calle_principal' : (modoAct === 'sppat' ? 'sppat_calle_principal' : '')).toUpperCase();
  const c2 = g(modoAct === 'f008' ? 'f008_calle_secundaria' : (modoAct === 'sppat' ? 'sppat_calle_secundaria' : '')).toUpperCase();
  const refDir = g(modoAct === 'f008' ? 'f008_referencia_dir' : (modoAct === 'sppat' ? 'sppat_referencia_dir' : '')).toUpperCase();
  const dirUnida = [
    (c1 && c2) ? `${c1} Y ${c2}` : (c1 || c2),
    refDir
  ].filter(Boolean).join('. ') || g('direccion').toUpperCase();

  return {
    cedula,
    historia_clinica: g('historia_clinica'),
    paciente_nombre_completo,
    primer_apellido,
    segundo_apellido,
    primer_nombre,
    segundo_nombre,
    fecha_nacimiento: g('fecha_nacimiento'),
    sexo: g('sexo').toUpperCase(),
    telefono: g('telefono'),
    nacionalidad: (g('nacionalidad') || 'ECUATORIANA').toUpperCase(),
    prov_residencia: g('prov_residencia').toUpperCase(),
    canton_residencia: g('canton_residencia').toUpperCase(),
    parroquia_residencia: g('parroquia_residencia').toUpperCase(),
    direccion: dirUnida,
    calle_principal: c1,
    calle_secundaria: c2,
    referencia_dir: refDir,
    estado_civil: g('estado_civil').toUpperCase(),
    etnia: g('etnia').toUpperCase(),
    escolaridad: g('escolaridad').toUpperCase(),
    estado_nivel_educacion: g('estado_nivel_educacion').toUpperCase(),
    tipo_empresa_trabajo: g('tipo_empresa_trabajo').toUpperCase(),
    ocupacion: g('ocupacion').toUpperCase(),
    actualizadoEn: new Date().toISOString()
  };
}

export async function guardarPacienteEnCache() {
  const payload = recopilarDemograficosPacienteDOM();
  if (!payload) return false;

  // En Epicrisis los campos sociodemográficos extendidos están ocultos; no sobrescribirlos con vacío.
  // Para campos visibles del módulo actual, permitir que un campo borrado limpie el valor previo en caché.
  const modoAct = (typeof window !== 'undefined' && window.modoAppActual) || 'epi';
  const ocultosEnEpicrisis = new Set([
    'telefono', 'nacionalidad', 'prov_residencia', 'canton_residencia', 'parroquia_residencia',
    'direccion', 'calle_principal', 'calle_secundaria', 'referencia_dir',
    'estado_civil', 'etnia', 'escolaridad', 'estado_nivel_educacion', 'tipo_empresa_trabajo', 'ocupacion'
  ]);
  const soloEn008Sppat = new Set(['calle_principal', 'calle_secundaria', 'referencia_dir', 'estado_nivel_educacion', 'tipo_empresa_trabajo']);
  const filtrado = {};
  Object.entries(payload).forEach(([k, v]) => {
    if (v === '') {
      if (modoAct === 'epicrisis' && ocultosEnEpicrisis.has(k)) return;
      if (modoAct === 'epi' && soloEn008Sppat.has(k)) return;
    }
    filtrado[k] = v;
  });

  const mapa = leerMapaPacientesLocal();
  mapa[payload.cedula] = { ...(mapa[payload.cedula] || {}), ...filtrado };
  guardarMapaPacientesLocal(mapa);

  if (typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      await setDoc(doc(db, 'pacientes_cache', payload.cedula), filtrado, { merge: true });
    } catch (_) {}
  }
  return true;
}

function normalizarPayloadDesdeDatosFicha(cedula, d = {}) {
  const c = String(cedula || d.cedula || '').trim();
  if (!/^\d{10}$/.test(c) || !d) return null;

  const primer_apellido = String(d.primer_apellido || '').trim().toUpperCase();
  const segundo_apellido = String(d.segundo_apellido || '').trim().toUpperCase();
  const primer_nombre = String(d.primer_nombre || '').trim().toUpperCase();
  const segundo_nombre = String(d.segundo_nombre || '').trim().toUpperCase();
  const paciente_nombre_completo = String(
    d.paciente_nombre_completo ||
    [primer_apellido, segundo_apellido, primer_nombre, segundo_nombre].filter(Boolean).join(' ')
  ).trim().toUpperCase();

  if (!paciente_nombre_completo && !primer_apellido) return null;

  const c1 = String(d.calle_principal || d.f008_calle_principal || d.sppat_calle_principal || '').trim().toUpperCase();
  const c2 = String(d.calle_secundaria || d.f008_calle_secundaria || d.sppat_calle_secundaria || '').trim().toUpperCase();
  const refDir = String(d.referencia_dir || d.f008_referencia_dir || d.sppat_referencia_dir || '').trim().toUpperCase();
  const dirNorm = String(d.direccion || '').trim().toUpperCase() || [
    (c1 && c2) ? `${c1} Y ${c2}` : (c1 || c2),
    refDir
  ].filter(Boolean).join('. ');

  return {
    cedula: c,
    historia_clinica: String(d.historia_clinica || '').trim(),
    paciente_nombre_completo,
    primer_apellido,
    segundo_apellido,
    primer_nombre,
    segundo_nombre,
    fecha_nacimiento: String(d.fecha_nacimiento || '').trim(),
    sexo: String(d.sexo || '').trim().toUpperCase(),
    telefono: String(d.telefono || '').trim(),
    nacionalidad: String(d.nacionalidad || 'ECUATORIANA').trim().toUpperCase(),
    prov_residencia: String(d.prov_residencia || '').trim().toUpperCase(),
    canton_residencia: String(d.canton_residencia || '').trim().toUpperCase(),
    parroquia_residencia: String(d.parroquia_residencia || '').trim().toUpperCase(),
    direccion: dirNorm,
    calle_principal: c1,
    calle_secundaria: c2,
    referencia_dir: refDir,
    estado_civil: String(d.estado_civil || '').trim().toUpperCase(),
    etnia: String(d.etnia || '').trim().toUpperCase(),
    escolaridad: String(d.escolaridad || '').trim().toUpperCase(),
    estado_nivel_educacion: String(d.estado_nivel_educacion || '').trim().toUpperCase(),
    tipo_empresa_trabajo: String(d.tipo_empresa_trabajo || '').trim().toUpperCase(),
    ocupacion: String(d.ocupacion || '').trim().toUpperCase(),
    actualizadoEn: d.fecha_sincronizacion || d.actualizadoEn || new Date().toISOString()
  };
}

function combinarCamposNoVacios(base = {}, extra = {}) {
  const out = { ...(base || {}) };
  Object.entries(extra || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      out[k] = v;
    }
  });
  return out;
}

function tieneSociodemograficosCompletos(obj) {
  return Boolean(obj && obj.estado_civil && obj.etnia && obj.escolaridad && obj.ocupacion);
}

export async function buscarPacientePorCedulaCache(cedula) {
  const c = String(cedula || '').trim();
  if (!/^\d{10}$/.test(c)) return null;

  const mapa = leerMapaPacientesLocal();
  let resultado = mapa[c] ? { ...mapa[c] } : null;

  try {
    const borradores = JSON.parse(localStorage.getItem('epiBorradoresLocales') || '[]');
    const b = borradores.find(item => String(item?.cedula || '').trim() === c && item?.data);
    const normB = b?.data ? normalizarPayloadDesdeDatosFicha(c, b.data) : null;
    if (normB) {
      resultado = resultado ? combinarCamposNoVacios(normB, resultado) : normB;
    }
  } catch (_) {}

  if (typeof navigator !== 'undefined' && navigator.onLine) {
    if (!resultado || !tieneSociodemograficosCompletos(resultado)) {
      try {
        const snap = await getDoc(doc(db, 'pacientes_cache', c));
        if (snap.exists()) {
          const remote = snap.data();
          resultado = resultado ? combinarCamposNoVacios(resultado, remote) : remote;
        }
      } catch (_) {}
    }

    // Si aún faltan campos (o es un registro antiguo en caché), consultar fichas previas del usuario en Firestore
    const requiereBackfill = !resultado || (!tieneSociodemograficosCompletos(resultado) && !resultado.sociodemograficosBackfilled);
    if (requiereBackfill && currentUser?.uid) {
      try {
        const idsPosibles = [`epi_${c}`, `sppat_${c}`, `f008_${c}`, `epicrisis_${c}`, c];
        const snaps = await Promise.all(
          idsPosibles.map(id => getDoc(doc(db, `usuarios/${currentUser.uid}/fichas/${id}`)).catch(() => null))
        );
        const docsValidos = snaps
          .filter(s => s && s.exists())
          .map(s => normalizarPayloadDesdeDatosFicha(c, s.data()))
          .filter(Boolean);

        if (docsValidos.length > 0) {
          docsValidos.sort((a, b) => (a.actualizadoEn || '').localeCompare(b.actualizadoEn || ''));
          let combinado = resultado || { cedula: c };
          docsValidos.forEach(item => {
            combinado = combinarCamposNoVacios(combinado, item);
          });
          combinado.sociodemograficosBackfilled = true;
          resultado = combinado;
          setDoc(doc(db, 'pacientes_cache', c), combinado, { merge: true }).catch(() => {});
        } else if (resultado) {
          resultado.sociodemograficosBackfilled = true;
        }
      } catch (_) {}
    }
  }

  if (resultado) {
    mapa[c] = resultado;
    guardarMapaPacientesLocal(mapa);
  }
  return resultado;
}

const FIRESTORE_CHUNK_CHARS = 550000; // ~550 KB por documento (límite Firestore: 1 MB)
const DERIV_SHARED_COLLECTION = 'derivaciones_compartidas';
const CAPTURAS_SESION_COLLECTION = 'capturas_sesion';

function bytesToBase64Cloud(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function bytesToDataUrl(bytes, mime = 'image/jpeg') {
  return `data:${mime};base64,${bytesToBase64Cloud(bytes)}`;
}

function base64ToBytesCloud(b64) {
  const bin = atob(String(b64 || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function dataUrlToBase64Cloud(dataUrl) {
  const s = String(dataUrl || '');
  const idx = s.indexOf(',');
  return idx >= 0 ? s.slice(idx + 1) : s;
}

async function subirArchivosChunkedCol(colPathParts, items = []) {
  const archivosCloud = {};
  const errores = [];
  const nuevosIds = new Set();
  const colRef = collection(db, ...colPathParts);

  // Limpiar después cualquier fragmento huérfano que ya no exista en este expediente
  let idsPrevios = [];
  try {
    const prevSnap = await getDocs(colRef);
    prevSnap.forEach(d => idsPrevios.push(d.id));
  } catch (_) {}

  for (const item of items) {
    try {
      const b64 = item.bytes instanceof Uint8Array
        ? bytesToBase64Cloud(item.bytes)
        : (item.dataUrl ? dataUrlToBase64Cloud(item.dataUrl) : '');
      if (!b64) continue;

      const totalChunks = Math.ceil(b64.length / FIRESTORE_CHUNK_CHARS);
      for (let i = 0; i < totalChunks; i++) {
        const chunkId = `${item.key}_c${i}`;
        const chunkData = b64.slice(i * FIRESTORE_CHUNK_CHARS, (i + 1) * FIRESTORE_CHUNK_CHARS);
        await setDoc(doc(db, ...colPathParts, chunkId), {
          data: chunkData,
          idx: i,
          total: totalChunks,
          key: item.key,
          actualizadoEn: new Date().toISOString()
        });
        nuevosIds.add(chunkId);
      }

      archivosCloud[item.key] = {
        backend: 'firestore',
        tipo: item.tipo,
        mime: item.contentType || (item.tipo === 'pdf' ? 'application/pdf' : 'image/jpeg'),
        name: item.name || item.pathSuffix || `${item.key}.${item.tipo === 'pdf' ? 'pdf' : 'jpg'}`,
        width: item.width || null,
        height: item.height || null,
        pageCount: item.pageCount || null,
        chunks: totalChunks
      };
    } catch (err) {
      errores.push(`${item.name || item.key}: ${err?.code || err?.message || 'error'}`);
    }
  }

  // Borrar fragmentos antiguos que ya no forman parte del registro actual
  await Promise.all(
    idsPrevios
      .filter(id => !nuevosIds.has(id))
      .map(id => deleteDoc(doc(db, ...colPathParts, id)).catch(() => {}))
  );

  return { archivosCloud, errores };
}

async function descargarArchivosChunkedCol(colPathParts, archivosCloud = {}) {
  const out = {};
  const entries = Object.entries(archivosCloud || {});
  await Promise.all(entries.map(async ([key, meta]) => {
    if (!meta) return;
    try {
      if (meta.backend === 'firestore' || Number(meta.chunks) > 0) {
        const total = Math.max(1, Number(meta.chunks) || 1);
        const snaps = await Promise.all(
          Array.from({ length: total }, (_, i) =>
            getDoc(doc(db, ...colPathParts, `${key}_c${i}`))
          )
        );
        if (snaps.some(s => !s.exists())) return;
        const b64 = snaps.map(s => String(s.data()?.data || '')).join('');
        if (!b64) return;
        if (meta.tipo === 'pdf') {
          out[key] = {
            tipo: 'pdf',
            bytes: base64ToBytesCloud(b64),
            mime: meta.mime || 'application/pdf',
            name: meta.name || `${key}.pdf`,
            pageCount: meta.pageCount || null
          };
        } else {
          const mime = meta.mime || 'image/jpeg';
          out[key] = {
            tipo: 'img',
            dataUrl: `data:${mime};base64,${b64}`,
            mime,
            name: meta.name || `${key}.jpg`,
            width: meta.width || null,
            height: meta.height || null
          };
        }
      } else if (meta.storagePath) {
        const url = await getDownloadURL(ref(storage, meta.storagePath));
        const resp = await fetch(url);
        if (!resp.ok) return;
        const bytes = new Uint8Array(await resp.arrayBuffer());
        if (meta.tipo === 'pdf') {
          out[key] = { tipo: 'pdf', bytes, mime: meta.mime || 'application/pdf', name: meta.name || `${key}.pdf`, pageCount: meta.pageCount || null };
        } else {
          out[key] = { tipo: 'img', dataUrl: bytesToDataUrl(bytes, meta.mime || 'image/jpeg'), mime: meta.mime || 'image/jpeg', name: meta.name || `${key}.jpg`, width: meta.width || null, height: meta.height || null };
        }
      }
    } catch (_) {}
  }));
  return out;
}

async function limpiarArchivosChunkedCol(colPathParts) {
  try {
    const snap = await getDocs(collection(db, ...colPathParts));
    const dels = [];
    snap.forEach(d => dels.push(deleteDoc(doc(db, ...colPathParts, d.id)).catch(() => {})));
    await Promise.all(dels);
  } catch (_) {}
}

async function subirArchivosDerivacionNube(cedula, items = []) {
  return subirArchivosChunkedCol([DERIV_SHARED_COLLECTION, cedula, 'archivos'], items);
}

async function descargarArchivosDerivacionNube(cedula, archivosCloud = {}) {
  return descargarArchivosChunkedCol([DERIV_SHARED_COLLECTION, cedula, 'archivos'], archivosCloud);
}

// ---------- Salas temporales QR PC <-> Celular en vivo (onSnapshot) ----------

function generarTokenCaptura() {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export function usuarioCloudAutenticado() {
  return Boolean(currentUser);
}

export async function crearSesionCapturaMovil({ modulo = 'derivacion', cedula = '', slotsMeta = [] } = {}) {
  if (!currentUser) {
    throw new Error('Debes iniciar sesión con tu cédula para usar la subida por QR.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Necesitas conexión a internet para sincronizar fotos desde el celular.');
  }
  const token = generarTokenCaptura();
  const ahora = Date.now();
  const payload = {
    modulo: modulo === 'sppat' ? 'sppat' : 'derivacion',
    cedula: String(cedula || '').trim(),
    slotsMeta: Array.isArray(slotsMeta) ? slotsMeta : [],
    uid: currentUser.uid,
    creadoPor: currentUser.displayName || obtenerCedulaSesionActual(),
    creadoEn: new Date(ahora).toISOString(),
    expiraEn: new Date(ahora + 2 * 60 * 60 * 1000).toISOString(),
    activa: true
  };
  await setDoc(doc(db, CAPTURAS_SESION_COLLECTION, token), payload);
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const url = `${baseUrl}?captura=${encodeURIComponent(token)}`;
  return { token, url };
}

export function escucharSesionCapturaMovil(token, onItemRecibido) {
  if (!token) return () => {};
  const colRef = collection(db, CAPTURAS_SESION_COLLECTION, String(token), 'items');
  return onSnapshot(colRef, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added' || change.type === 'modified') {
        if (typeof onItemRecibido === 'function') {
          onItemRecibido(change.doc.id, change.doc.data());
        }
      }
    });
  }, (err) => {
    console.warn('[cloud] onSnapshot captura:', err?.code || err?.message || err);
  });
}

export async function obtenerSesionCapturaMovil(token) {
  const t = String(token || '').trim();
  if (!t) return null;
  const docSnap = await getDoc(doc(db, CAPTURAS_SESION_COLLECTION, t));
  if (!docSnap.exists()) return null;
  const meta = docSnap.data();
  if (meta.expiraEn && new Date(meta.expiraEn).getTime() < Date.now()) {
    return { expirada: true, meta, items: {} };
  }
  const items = {};
  try {
    const itemsSnap = await getDocs(collection(db, CAPTURAS_SESION_COLLECTION, t, 'items'));
    itemsSnap.forEach(d => { items[d.id] = d.data(); });
  } catch (_) {}
  return { expirada: false, meta, items };
}

export async function subirItemCapturaMovil(token, slotKey, payload = {}) {
  if (!currentUser) throw new Error('Inicia sesión con tu cédula primero.');
  const t = String(token || '').trim();
  const key = String(slotKey || '').trim();
  if (!t || !key) throw new Error('Token o slot inválido.');
  const dataUrl = String(payload.dataUrl || '');
  if (!dataUrl) throw new Error('Imagen vacía.');
  if (dataUrl.length > 900000) {
    throw new Error('La imagen pesa demasiado para enviarla en 1 mensaje. Intenta con menor resolución.');
  }
  await setDoc(doc(db, CAPTURAS_SESION_COLLECTION, t, 'items', key), {
    dataUrl,
    width: payload.width || null,
    height: payload.height || null,
    filtro: payload.filtro || 'color',
    label: payload.label || key,
    meta: payload.meta || null,
    subidoPor: currentUser.displayName || obtenerCedulaSesionActual(),
    actualizadoEn: new Date().toISOString()
  });
  return true;
}

export async function cerrarYLimpiarSesionCapturaMovil(token) {
  const t = String(token || '').trim();
  if (!t) return;
  try {
    await limpiarArchivosChunkedCol([CAPTURAS_SESION_COLLECTION, t, 'items']);
    await deleteDoc(doc(db, CAPTURAS_SESION_COLLECTION, t)).catch(() => {});
  } catch (_) {}
}

export async function obtenerResumenDerivacionCompartida(cedula) {
  const c = String(cedula || '').trim();
  if (!/^\d{10}$/.test(c)) return null;
  if (!currentUser || (typeof navigator !== 'undefined' && !navigator.onLine)) return null;
  try {
    const snap = await getDoc(doc(db, DERIV_SHARED_COLLECTION, c));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      cedula: c,
      nombrePaciente: d.drv_nombre_px || '',
      guardadoPor: d.guardadoPor || '',
      fecha: d.fecha_sincronizacion || '',
      totalArchivos: Object.keys(d.archivosCloud || {}).length
    };
  } catch (_) {
    return null;
  }
}

export async function cargarDerivacionCompartida(cedula, opts = {}) {
  const c = String(cedula || '').trim();
  if (!/^\d{10}$/.test(c)) {
    Swal.fire('Cédula inválida', 'Ingresa una cédula de 10 dígitos para buscar la derivación en la nube.', 'info');
    return false;
  }
  if (!currentUser) {
    Swal.fire('Inicia sesión', 'Debes iniciar sesión con tu cédula para cargar derivaciones compartidas de la nube.', 'info');
    return false;
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    Swal.fire('Sin conexión', 'Necesitas conexión a internet para consultar derivaciones en la nube.', 'warning');
    return false;
  }

  mostrarLoader('Buscando derivación en la nube...', `Paciente C.I. ${c}`);
  try {
    const snap = await getDoc(doc(db, DERIV_SHARED_COLLECTION, c));
    if (!snap.exists()) {
      ocultarLoader();
      if (!opts.silencioso) {
        Swal.fire({ icon: 'info', title: 'No encontrada', text: `No hay derivación compartida en la nube para ${c}.`, timer: 2400, showConfirmButton: false });
      }
      return false;
    }
    const data = snap.data();
    const totalArch = Object.keys(data.archivosCloud || {}).length;
    if (opts.confirmar) {
      ocultarLoader();
      const fechaTxt = data.fecha_sincronizacion
        ? new Date(data.fecha_sincronizacion).toLocaleString('es-EC', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        : '';
      const r = await Swal.fire({
        icon: 'question',
        title: 'Derivación encontrada en la nube',
        html: `<b>${escapeHtml(data.drv_nombre_px || c)}</b><br><small class="text-muted">${data.guardadoPor ? `Guardada por <b>${escapeHtml(data.guardadoPor)}</b>` : 'Guardada'}${fechaTxt ? ` · ${escapeHtml(fechaTxt)}` : ''}<br>Incluye <b>${totalArch}</b> archivo(s) adjunto(s) (cédulas, 053, epicrisis, etc.).</small>`,
        showCancelButton: true,
        confirmButtonText: 'Cargar todo',
        cancelButtonText: 'Ahora no',
        confirmButtonColor: '#0891b2'
      });
      if (!r.isConfirmed) return false;
      mostrarLoader('Descargando derivación y adjuntos...', `${totalArch} archivo(s)`);
    }

    const archivosMap = await descargarArchivosDerivacionNube(c, data.archivosCloud || {});
    if (typeof window.cambiarModoApp === 'function' && window.modoAppActual !== 'derivacion') {
      window.cambiarModoApp('derivacion');
    }
    if (typeof window.aplicarSnapshotDerivacionDesdeNube === 'function') {
      await window.aplicarSnapshotDerivacionDesdeNube(data, archivosMap);
    }
    ocultarLoader();
    Swal.fire({
      icon: 'success',
      title: 'Derivación cargada',
      text: `Se restauraron datos y ${Object.keys(archivosMap).length} archivo(s) desde la nube.`,
      timer: 2200,
      showConfirmButton: false
    });
    return true;
  } catch (err) {
    ocultarLoader();
    console.error('[cloud] cargarDerivacionCompartida:', err);
    Swal.fire('Error', 'No se pudo cargar la derivación: ' + (err?.code || err?.message || err), 'error');
    return false;
  }
}

export async function guardarFichaNube() {
  const modo = window.modoAppActual || 'epi';
  const cedulaRaw = modo === 'derivacion'
    ? (document.getElementById('drv_cedula')?.value || document.getElementById('cedula')?.value || '').trim()
    : (document.getElementById('cedula')?.value || '').trim();
  const esSdF008 = modo === 'f008' && (document.getElementById('f008_tipo_doc')?.value || '').toUpperCase() === 'SD';
  if (!cedulaRaw && !esSdF008) return Swal.fire('Falta Cédula', 'Ingrese el número de cédula del paciente antes de guardar.', 'warning');
  const cedula = cedulaRaw || 'SD';
  if (modo === 'derivacion' && !/^\d{10}$/.test(cedula)) {
    return Swal.fire('Cédula inválida', 'Para guardar la derivación en la nube (compartida entre guardias), la cédula del paciente debe tener exactamente 10 dígitos.', 'warning');
  }

  // Si no hay conexión a internet, se guarda automáticamente en borradores locales
  if (!navigator.onLine) {
    guardarBorradorLocal();
    Swal.fire({
      icon: 'info',
      title: 'Modo Offline (Sin Internet)',
      html: 'No tienes conexión a internet en este momento.<br>La ficha se guardó de forma segura en tus <b>Borradores Locales</b> en este dispositivo y podrás sincronizarla cuando recuperes señal.',
      confirmButtonColor: 'var(--apple-blue)'
    });
    return;
  }

  if (!currentUser) return Swal.fire('Atención', 'Debes iniciar sesión primero con tu cédula.', 'warning');

  const menuEl = document.getElementById('menuOpciones');
  if (menuEl) {
    const bsOffcanvas = bootstrap.Offcanvas.getInstance(menuEl);
    if(bsOffcanvas) bsOffcanvas.hide();
  }

  mostrarLoader(modo === 'derivacion' ? "Guardando derivación y adjuntos en la nube..." : "Guardando datos en la nube...");
  try {
    if (modo === 'derivacion') {
      if (typeof window.obtenerSnapshotDerivacionParaNube !== 'function') {
        throw new Error('El módulo de Derivación no está listo.');
      }
      const snap = window.obtenerSnapshotDerivacionParaNube();
      const { archivosCloud, errores } = await subirArchivosDerivacionNube(cedula, snap.items);
      const docId = `derivacion_${cedula}`;
      const payloadDeriv = {
        _modoFormulario: 'derivacion',
        compartida: true,
        cedula,
        drv_nombre_px: snap.nombrePaciente || snap.formData?.drv_nombre_px || '',
        primer_apellido: snap.epicrisisData?.primer_apellido || '',
        primer_nombre: snap.epicrisisData?.primer_nombre || '',
        formDataDerivacion: snap.formData || {},
        epicrisisFormData: snap.epicrisisData || null,
        archivosCloud,
        guardadoPor: currentUser.displayName || currentUser.email?.split('@')[0] || '',
        guardadoPorCedula: obtenerCedulaSesionActual(),
        fecha_sincronizacion: new Date().toISOString()
      };
      // Guardar en colección compartida (accesible entre guardias por cédula) y en Mis Fichas del médico
      await Promise.all([
        setDoc(doc(db, DERIV_SHARED_COLLECTION, cedula), payloadDeriv),
        setDoc(doc(db, `usuarios/${currentUser.uid}/fichas/${docId}`), payloadDeriv)
      ]);
      ocultarLoader();
      if (errores.length > 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Datos guardados (adjuntos parciales)',
          html: `Los textos y datos del expediente se guardaron para todas las guardias, pero <b>${errores.length}</b> archivo(s) no se pudieron guardar en Firestore.<br><small class="text-muted">Tus fotos y PDFs siguen guardados localmente en este equipo.<br>${escapeHtml(errores[0])}</small>`
        });
      } else {
        const nArch = Object.keys(archivosCloud).length;
        Swal.fire('¡Guardado para todas las guardias!', `Derivación y ${nArch} archivo(s) guardados en la nube. Cualquier compañero podrá cargarlos ingresando la cédula ${cedula}.`, 'success');
      }
      return;
    }

    saveFormData(modo);
    const savedData = localStorage.getItem(obtenerClaveStorage(modo));
    if(!savedData) throw new Error("No hay datos para guardar.");

    const datosObj = JSON.parse(savedData);
    datosObj._modoFormulario = modo;
    datosObj.fecha_sincronizacion = new Date().toISOString(); 
    
    // Almacenar con clave compuesta por modo (${modo}_${cedula}) para no sobrescribir entre EPI, SPPAT y Epicrisis
    const docId = `${modo}_${cedula}`;
    let sppatErrores = [];
    if (modo === 'sppat' && typeof window.obtenerSnapshotCedulasSppatParaNube === 'function') {
      if (typeof window.inicializarCedulasSppat === 'function') {
        await window.inicializarCedulasSppat();
      }
      const sppatSnap = window.obtenerSnapshotCedulasSppatParaNube();
      if (sppatSnap && Array.isArray(sppatSnap.items)) {
        const { archivosCloud, errores } = await subirArchivosChunkedCol(
          ['usuarios', currentUser.uid, 'fichas', docId, 'archivos'],
          sppatSnap.items
        );
        datosObj.sppatCedulasMeta = sppatSnap.meta || null;
        datosObj.sppatCedulasCloud = archivosCloud;
        sppatErrores = errores;
      }
    }
    const docRef = doc(db, `usuarios/${currentUser.uid}/fichas/${docId}`);
    await setDoc(docRef, datosObj);
    guardarPacienteEnCache().catch(() => {});

    ocultarLoader();
    if (sppatErrores.length > 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Guardado (cédulas parciales)',
        html: `Los datos del SPPAT se guardaron, pero ${sppatErrores.length} foto(s) de cédula no se pudieron subir.<br><small class="text-muted">${escapeHtml(sppatErrores[0])}</small>`
      });
    } else {
      const nCeds = datosObj.sppatCedulasCloud ? Object.keys(datosObj.sppatCedulasCloud).length : 0;
      const msgExtra = modo === 'sppat' && nCeds > 0 ? ` (incluye ${nCeds} foto(s) de cédula)` : '';
      Swal.fire('¡Guardado!', `Los datos de la ficha se guardaron al instante${msgExtra}.`, 'success');
    }
  } catch (error) {
    ocultarLoader();
    Swal.fire('Error', 'No se pudo guardar la ficha: ' + error.message, 'error');
  }
}

export async function sincronizarBorradoresNube() {
  if (!navigator.onLine) {
    return Swal.fire('Sin conexión', 'Necesitas conexión a internet para sincronizar tus fichas locales a la nube.', 'warning');
  }
  if (!currentUser) {
    return Swal.fire('Iniciar sesión', 'Debes iniciar sesión con tu cédula médica para subir fichas a tu cuenta.', 'info');
  }

  let borradores = [];
  try {
    borradores = JSON.parse(localStorage.getItem('epiBorradoresLocales') || '[]');
  } catch(e) {
    borradores = [];
  }

  if (borradores.length === 0) {
    return Swal.fire('Sin borradores', 'No tienes borradores locales pendientes en este equipo.', 'info');
  }

  mostrarLoader(`Sincronizando ${borradores.length} ficha(s)...`);
  let sincronizados = 0;
  let errores = 0;

  for (const b of borradores) {
    try {
      const ced = (b.cedula || b.data?.cedula || '').trim();
      if (!ced || ced === 'Sin-CI') continue;
      const modoBorrador = b.modo || b.data?._modoFormulario || 'epi';
      const docId = `${modoBorrador}_${ced}`;
      const docRef = doc(db, `usuarios/${currentUser.uid}/fichas/${docId}`);
      const datosObj = {
        ...(b.data || {}),
        _modoFormulario: modoBorrador,
        fecha_sincronizacion: new Date().toISOString()
      };
      await setDoc(docRef, datosObj);
      sincronizados++;
    } catch(err) {
      errores++;
    }
  }

  ocultarLoader();
  Swal.fire({
    icon: 'success',
    title: '¡Sincronización Exitosa!',
    html: `Se sincronizaron <b>${sincronizados}</b> ficha(s) a tu cuenta en la nube.${errores > 0 ? `<br><small class="text-danger">${errores} no se pudieron sincronizar.</small>` : ''}`,
    confirmButtonColor: 'var(--apple-blue)'
  });
}


export async function cargarFichaNube() {
  if (!currentUser) return Swal.fire('Atención', 'Debes iniciar sesión primero', 'warning');
  
  const menuEl = document.getElementById('menuOpciones');
  if (menuEl) {
    const bsOffcanvas = bootstrap.Offcanvas.getInstance(menuEl);
    if(bsOffcanvas) bsOffcanvas.hide();
  }

  mostrarLoader("Buscando tus fichas...");
  try {
    const fichasRef = collection(db, `usuarios/${currentUser.uid}/fichas`);
    const querySnapshot = await getDocs(fichasRef);
    
    ocultarLoader();

    if (querySnapshot.empty) {
      return Swal.fire('Sin registros', 'Aún no tienes fichas guardadas en la nube.', 'info');
    }

    const fichasArray = [];
    const mapaLocal = leerMapaPacientesLocal();
    let cacheActualizado = false;
    querySnapshot.forEach((docData) => {
      const d = docData.data();
      fichasArray.push({ id: docData.id, ...d });
      if (d?._modoFormulario === 'derivacion' || docData.id.startsWith('derivacion_')) return;
      const cedDoc = String(d?.cedula || docData.id.replace(/^(epi|sppat|f008|epicrisis)_/, '')).trim();
      const norm = normalizarPayloadDesdeDatosFicha(cedDoc, d);
      if (norm) {
        const prev = mapaLocal[norm.cedula];
        const merged = prev ? combinarCamposNoVacios(prev, norm) : norm;
        if (!prev || JSON.stringify(prev) !== JSON.stringify(merged)) {
          mapaLocal[norm.cedula] = merged;
          cacheActualizado = true;
        }
      }
    });
    if (cacheActualizado) guardarMapaPacientesLocal(mapaLocal);

    fichasArray.sort((a, b) => new Date(b.fecha_sincronizacion || 0) - new Date(a.fecha_sincronizacion || 0));

    let htmlContent = `
      <div class="mb-3">
        <input type="text" id="filtroFichasNube" class="form-control" placeholder="Buscar por cédula o nombre..." style="border-radius: 8px;">
      </div>
      <div id="listaFichasNubeCont" class="list-group text-start" style="max-height: 400px; overflow-y: auto;">
    `;

    fichasArray.forEach((data) => {
      const cedVisible = String(data.cedula || data.id || '').replace(/^(epi|sppat|f008|epicrisis|derivacion)_/, '') || data.id;
      const modoDoc = (data._modoFormulario || (/^(epi|sppat|f008|epicrisis|derivacion)_/.exec(data.id)?.[1]) || 'epi').toLowerCase();
      const modoLabel = modoDoc === 'sppat' ? 'SPPAT' : (modoDoc === 'f008' ? 'FORM. 008' : (modoDoc === 'epicrisis' ? 'EPICRISIS' : (modoDoc === 'derivacion' ? 'DERIVACIÓN' : 'EPI')));
      const badgeBg = modoDoc === 'sppat' ? '#ff453a' : (modoDoc === 'f008' ? '#6f42c1' : (modoDoc === 'epicrisis' ? '#28a745' : (modoDoc === 'derivacion' ? '#0891b2' : 'var(--apple-blue)')));
      const nombre = (data.drv_nombre_px || `${data.primer_apellido || ''} ${data.primer_nombre || ''}`).trim() || 'Sin Nombre';
      const fecha = data.fecha_sincronizacion ? new Date(data.fecha_sincronizacion).toLocaleDateString() + ' ' + new Date(data.fecha_sincronizacion).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      const busquedaSafe = escapeHtml(`${data.id} ${cedVisible} ${modoLabel} ${nombre}`.toLowerCase());
      const idSafe = escapeHtml(String(data.id || '').replace(/['"\\]/g, ''));
      
      htmlContent += `
        <div class="list-group-item item-ficha-nube flex-column align-items-start mb-2 p-3" data-busqueda="${busquedaSafe}" style="border-radius: 8px; border: 1px solid var(--apple-border); background: var(--apple-subcard-bg);">
          <div class="d-flex justify-content-between align-items-center w-100 mb-2">
            <div style="line-height: 1.3;">
              <div class="d-flex align-items-center gap-2">
                <strong style="color: var(--apple-blue); font-size: 1.05rem;">C.I: ${escapeHtml(cedVisible)}</strong>
                <span class="badge text-white" style="background:${badgeBg}; font-size:0.66rem;">${escapeHtml(modoLabel)}</span>
              </div>
              <span style="color: var(--apple-text); font-size: 0.95rem;">${escapeHtml(nombre)}</span>
              ${fecha ? `<br><small style="color: var(--apple-text-muted); font-size: 0.8rem;">Guardada: ${escapeHtml(fecha)}</small>` : ''}
            </div>
            <div class="d-flex gap-2">
              <button class="btn btn-sm d-flex align-items-center justify-content-center" style="background: rgba(255, 59, 48, 0.1); color: var(--apple-red); border-radius: 8px; width: 36px; height: 36px; border: 1px solid rgba(255, 59, 48, 0.2);" onclick="eliminarFichaNube('${idSafe}')" title="Eliminar Ficha">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              </button>
            </div>
          </div>
          <div class="d-flex gap-2 pt-3 mt-2" style="border-top: 1px solid var(--apple-border);">
            <button class="btn btn-sm d-flex align-items-center justify-content-center gap-2 flex-grow-1" style="background: var(--apple-input-bg); color: var(--apple-text); border: 1px solid var(--apple-border); border-radius: 6px; font-weight: 500;" onclick="cargarFichaEspecifica('${idSafe}')">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              Editar
            </button>
            <button class="btn btn-sm d-flex align-items-center justify-content-center gap-2 text-white flex-grow-1" style="background: #e53935; border-radius: 6px; font-weight: 500;" onclick="cargarYDescargarPDF('${idSafe}')">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              Descargar PDF
            </button>
          </div>
        </div>
      `;
    });
    htmlContent += '</div>';

    Swal.fire({
      title: 'Mis Fichas Guardadas',
      html: htmlContent,
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonText: 'Cerrar',
      cancelButtonColor: 'var(--apple-text-muted)',
      width: '550px',
      didOpen: () => {
        const filtro = document.getElementById('filtroFichasNube');
        if (filtro) {
          filtro.addEventListener('input', (e) => {
            const q = e.target.value.toLowerCase().trim();
            document.querySelectorAll('.item-ficha-nube').forEach(item => {
              const texto = item.getAttribute('data-busqueda') || '';
              item.style.display = texto.includes(q) ? '' : 'none';
            });
          });
        }
      }
    });
  } catch (error) {
    ocultarLoader();
    Swal.fire('Error', 'Hubo un problema cargando la lista: ' + error.message, 'error');
  }
}

// NUEVA FUNCIÓN: Carga los datos y genera el PDF automáticamente
export async function cargarYDescargarPDF(docId) {
  Swal.close();
  mostrarLoader("Cargando datos para PDF...");
  try {
    const docElegido = await getDoc(doc(db, `usuarios/${currentUser.uid}/fichas/${docId}`));
    if (!docElegido.exists()) {
      ocultarLoader();
      Swal.fire('No encontrada', 'La ficha ya no existe en la nube.', 'warning');
      return;
    }

    const data = docElegido.data();
    const modoDestino = data._modoFormulario || (/^(epi|sppat|f008|epicrisis|derivacion)_/.exec(docId)?.[1]) || 'epi';
    if (modoDestino === 'derivacion') {
      const cedDeriv = String(data.cedula || docId).replace(/^derivacion_/, '');
      const archivosMap = await descargarArchivosDerivacionNube(cedDeriv, data.archivosCloud || {});
      if (typeof window.cambiarModoApp === 'function' && window.modoAppActual !== 'derivacion') {
        window.cambiarModoApp('derivacion');
      }
      if (typeof window.aplicarSnapshotDerivacionDesdeNube === 'function') {
        await window.aplicarSnapshotDerivacionDesdeNube(data, archivosMap);
      }
      ocultarLoader();
      if (typeof window.exportarPdfDerivacion === 'function') {
        await window.exportarPdfDerivacion('COMBINADO');
      }
      return;
    }
    localStorage.setItem(obtenerClaveStorage(modoDestino), JSON.stringify(data));
    if (typeof window.cambiarModoApp === 'function' && window.modoAppActual !== modoDestino) {
      window.cambiarModoApp(modoDestino);
    } else {
      loadFormData(modoDestino);
    }

    if (modoDestino === 'sppat' && (data.sppatCedulasCloud || data.sppatCedulasMeta) && typeof window.aplicarSnapshotCedulasSppatDesdeNube === 'function') {
      const sppatMap = await descargarArchivosChunkedCol(
        ['usuarios', currentUser.uid, 'fichas', docId, 'archivos'],
        data.sppatCedulasCloud || {}
      );
      await window.aplicarSnapshotCedulasSppatDesdeNube(data.sppatCedulasMeta || {}, sppatMap);
    }

    // Ocultar el spinner antes de ejecutar la validación/descarga para no bloquear posibles alertas Swal
    await new Promise(resolve => setTimeout(resolve, 400));
    ocultarLoader();

    if (modoDestino === 'sppat' && typeof window.descargarExpedienteSppat === 'function') {
      await window.descargarExpedienteSppat();
    } else if (modoDestino === 'f008' && typeof window.descargarSolo008 === 'function') {
      await window.descargarSolo008();
    } else if (modoDestino === 'epicrisis' && typeof window.descargarEpicrisisSegura === 'function') {
      await window.descargarEpicrisisSegura('pdf');
    } else {
      await descargarFichaSegura('pdf', false);
    }
  } catch (error) {
    ocultarLoader();
    Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
  }
}

export async function cargarFichaEspecifica(docId) {
  Swal.close();
  mostrarLoader("Descargando formulario...");
  try {
    const docElegido = await getDoc(doc(db, `usuarios/${currentUser.uid}/fichas/${docId}`));
    if (!docElegido.exists()) {
      ocultarLoader();
      Swal.fire('No encontrada', 'La ficha ya no existe en la nube.', 'warning');
      return;
    }
    const data = docElegido.data();
    const modoDestino = data._modoFormulario || (/^(epi|sppat|f008|epicrisis|derivacion)_/.exec(docId)?.[1]) || 'epi';
    const cedVisible = String(data.cedula || docId).replace(/^(epi|sppat|f008|epicrisis|derivacion)_/, '');
    if (modoDestino === 'derivacion') {
      const archivosMap = await descargarArchivosDerivacionNube(cedVisible, data.archivosCloud || {});
      if (typeof window.cambiarModoApp === 'function' && window.modoAppActual !== 'derivacion') {
        window.cambiarModoApp('derivacion');
      }
      if (typeof window.aplicarSnapshotDerivacionDesdeNube === 'function') {
        await window.aplicarSnapshotDerivacionDesdeNube(data, archivosMap);
      }
      ocultarLoader();
      const nArch = Object.keys(archivosMap).length;
      Swal.fire('¡Cargado!', `Derivación de ${cedVisible} restaurada (${nArch} archivo(s)).`, 'success');
      return;
    }
    localStorage.setItem(obtenerClaveStorage(modoDestino), JSON.stringify(data));
    if (typeof window.cambiarModoApp === 'function' && window.modoAppActual !== modoDestino) {
      window.cambiarModoApp(modoDestino);
    } else {
      loadFormData(modoDestino);
    }
    let extraSppat = '';
    if (modoDestino === 'sppat' && (data.sppatCedulasCloud || data.sppatCedulasMeta) && typeof window.aplicarSnapshotCedulasSppatDesdeNube === 'function') {
      const sppatMap = await descargarArchivosChunkedCol(
        ['usuarios', currentUser.uid, 'fichas', docId, 'archivos'],
        data.sppatCedulasCloud || {}
      );
      await window.aplicarSnapshotCedulasSppatDesdeNube(data.sppatCedulasMeta || {}, sppatMap);
      const n = Object.keys(sppatMap).length;
      if (n > 0) extraSppat = ` y ${n} foto(s) de cédula`;
    }
    ocultarLoader();
    Swal.fire('¡Cargado!', `Ficha web de ${cedVisible}${extraSppat} restaurada correctamente.`, 'success');
  } catch (error) {
    ocultarLoader();
    Swal.fire('Error', 'No se pudo descargar la ficha: ' + error.message, 'error');
  }
}

export async function eliminarFichaNube(docId) {
  const cedVisible = String(docId).replace(/^(epi|sppat|f008|epicrisis|derivacion)_/, '');
  const { isConfirmed } = await Swal.fire({
    title: '¿Estás seguro?',
    text: `Se borrarán los datos de la ficha de ${cedVisible} permanentemente.`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: 'var(--apple-red)',
    cancelButtonColor: 'var(--apple-text-muted)',
    confirmButtonText: 'Sí, borrar',
    cancelButtonText: 'Cancelar'
  });

  if (isConfirmed) {
    mostrarLoader("Borrando registro...");
    try {
      const docRef = doc(db, `usuarios/${currentUser.uid}/fichas/${docId}`);
      if (String(docId).startsWith('derivacion_')) {
        try {
          const snap = await getDoc(docRef);
          const ac = snap.exists() ? (snap.data()?.archivosCloud || {}) : {};
          await Promise.all(Object.values(ac).map(m => m?.storagePath ? deleteObject(ref(storage, m.storagePath)).catch(() => {}) : null));
        } catch (_) {}
      } else if (String(docId).startsWith('sppat_')) {
        await limpiarArchivosChunkedCol(['usuarios', currentUser.uid, 'fichas', docId, 'archivos']);
      }
      await deleteDoc(docRef);

      ocultarLoader();
      Swal.fire({ icon: 'success', title: 'Borrada', text: 'La ficha ha sido eliminada.', timer: 1500, showConfirmButton: false });
      setTimeout(cargarFichaNube, 1500);
    } catch (error) {
      ocultarLoader();
      Swal.fire('Error', 'No se pudo borrar: ' + error.message, 'error');
    }
  }
}

export async function leerDocumentoCompartido(coleccion, docId) {
  if (!coleccion || !docId) return null;
  const docSnap = await getDoc(doc(db, String(coleccion), String(docId)));
  return docSnap.exists() ? docSnap.data() : null;
}

export async function guardarDocumentoCompartido(coleccion, docId, payload, options = { merge: true }) {
  if (!coleccion || !docId || !payload) return false;
  await setDoc(doc(db, String(coleccion), String(docId)), payload, options || { merge: true });
  return true;
}

window.toggleLogin = toggleLogin;
window.guardarFichaNube = guardarFichaNube;
window.cargarFichaNube = cargarFichaNube;
window.confirmarCerrarSesion = confirmarCerrarSesion;
window.cambiarCuentaNube = cambiarCuentaNube;
window.cargarFichaEspecifica = cargarFichaEspecifica;
window.eliminarFichaNube = eliminarFichaNube;
// IMPORTANTE: Exponer la nueva función para que el HTML del modal la pueda invocar
window.cargarYDescargarPDF = cargarYDescargarPDF;
window.sincronizarBorradoresNube = sincronizarBorradoresNube;
window.guardarPacienteEnCache = guardarPacienteEnCache;
window.buscarPacientePorCedulaCache = buscarPacientePorCedulaCache;
window.obtenerResumenDerivacionCompartida = obtenerResumenDerivacionCompartida;
window.cargarDerivacionCompartida = cargarDerivacionCompartida;
window.usuarioCloudAutenticado = usuarioCloudAutenticado;
window.esperarAuthInicialCloud = esperarAuthInicialCloud;
window.crearSesionCapturaMovil = crearSesionCapturaMovil;
window.escucharSesionCapturaMovil = escucharSesionCapturaMovil;
window.obtenerSesionCapturaMovil = obtenerSesionCapturaMovil;
window.subirItemCapturaMovil = subirItemCapturaMovil;
window.cerrarYLimpiarSesionCapturaMovil = cerrarYLimpiarSesionCapturaMovil;