// js/visionEngine.js - Cargador diferido con caché persistente para OpenCV.js y DocAligner (ONNX)
// Cero impacto en la carga inicial de la app: solo se descargan la primera vez que se escanea una foto.

const CV_CACHE_NAME = 'fichas-epi-cv-models-v1';

const OPENCV_URLS = [
  'https://docs.opencv.org/4.9.0/opencv.js',
  'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js'
];

const ORT_JS_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js';
const ORT_WASM_DIR = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const DOCALIGNER_MODEL_URL = 'https://huggingface.co/7rplus/pagescan-weights/resolve/main/lcnet100_h_e_bifpn_256_fp32.onnx';

let _opencvPromise = null;
let _ortPromise = null;
let _docAlignerSessionPromise = null;
let _ultimoMotor = 'basico'; // 'docaligner' | 'opencv' | 'basico'

export function setUltimoMotorDeteccion(motor) {
  _ultimoMotor = motor || 'basico';
}

export function obtenerUltimoMotorDeteccion() {
  return _ultimoMotor;
}

export function etiquetaMotorDeteccion(motor = _ultimoMotor) {
  if (motor === 'docaligner') return 'IA · DocAligner';
  if (motor === 'opencv') return 'OpenCV Multi-pass';
  return 'Básico offline';
}

async function fetchConCache(url, onProgress = null) {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CV_CACHE_NAME);
      const hit = await cache.match(url);
      if (hit && hit.ok) {
        return new Uint8Array(await hit.arrayBuffer());
      }
    } catch (_) {}
  }

  const resp = await fetch(url, { mode: 'cors' });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} descargando ${url}`);

  // Guardar copia en Cache API en segundo plano para próximas guardias offline
  const clone = resp.clone();
  const total = Number(resp.headers.get('content-length')) || 0;
  let bytes;
  if (onProgress && resp.body && typeof resp.body.getReader === 'function' && total > 0) {
    const reader = resp.body.getReader();
    const chunks = [];
    let got = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.byteLength;
      onProgress(Math.min(99, Math.round((got / total) * 100)));
    }
    bytes = new Uint8Array(got);
    let off = 0;
    for (const c of chunks) {
      bytes.set(c, off);
      off += c.byteLength;
    }
    onProgress(100);
  } else {
    bytes = new Uint8Array(await resp.arrayBuffer());
  }

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CV_CACHE_NAME);
      await cache.put(url, clone);
    } catch (_) {}
  }
  return bytes;
}

function cargarScriptDesdeBytes(bytes) {
  return new Promise((resolve, reject) => {
    const blob = new Blob([bytes], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    const s = document.createElement('script');
    s.src = blobUrl;
    s.async = true;
    s.onload = () => {
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      resolve();
    };
    s.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      reject(new Error('No se pudo ejecutar el script del motor'));
    };
    document.head.appendChild(s);
  });
}

function cargarScriptDesdeUrl(url) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`No se pudo cargar ${url}`));
    document.head.appendChild(s);
  });
}

function esperarCvRuntimeListo(timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const tick = () => {
      const cv = window.cv;
      // NUNCA llamar cv.then() ni hacer resolve(cv) directamente:
      // Emscripten define Module["then"] y provoca un bucle infinito de microtasks que congela la pestaña.
      if (cv && typeof cv.Mat === 'function' && typeof cv.Canny === 'function') {
        try { delete cv.then; } catch (_) {}
        resolve({ cv });
        return;
      }
      if (Date.now() - t0 > timeoutMs) {
        reject(new Error('Tiempo agotado inicializando OpenCV.js'));
        return;
      }
      setTimeout(tick, 80);
    };
    tick();
  });
}

export function opencvEstaListo() {
  return Boolean(typeof window !== 'undefined' && window.cv && typeof window.cv.Mat === 'function' && typeof window.cv.Canny === 'function');
}

export function asegurarOpenCV(onStatus = null) {
  if (typeof window === 'undefined') return Promise.reject(new Error('Sin navegador'));
  if (opencvEstaListo()) return Promise.resolve({ cv: window.cv });
  if (_opencvPromise) return _opencvPromise;

  _opencvPromise = (async () => {
    let lastErr = null;
    for (const url of OPENCV_URLS) {
      try {
        if (onStatus) onStatus('Descargando motor OpenCV (solo la primera vez)...');
        await cargarScriptDesdeUrl(url);
        if (onStatus) onStatus('Inicializando OpenCV...');
        const wrapped = await esperarCvRuntimeListo(12000);
        return wrapped;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('No se pudo cargar OpenCV.js');
  })().catch((err) => {
    _opencvPromise = null;
    throw err;
  });

  return _opencvPromise;
}

async function asegurarOrt() {
  if (typeof window === 'undefined') throw new Error('Sin navegador');
  if (window.ort && typeof window.ort.InferenceSession?.create === 'function') return window.ort;
  if (_ortPromise) return _ortPromise;

  _ortPromise = (async () => {
    try {
      const bytes = await fetchConCache(ORT_JS_URL);
      await cargarScriptDesdeBytes(bytes);
    } catch (_) {
      await cargarScriptDesdeUrl(ORT_JS_URL);
    }
    if (!window.ort?.InferenceSession?.create) {
      throw new Error('ONNX Runtime Web no disponible');
    }
    window.ort.env.wasm.wasmPaths = ORT_WASM_DIR;
    window.ort.env.wasm.numThreads = 1; // Máxima compatibilidad sin headers COOP/COEP
    return window.ort;
  })().catch((err) => {
    _ortPromise = null;
    throw err;
  });

  return _ortPromise;
}

export function asegurarDocAligner(onStatus = null) {
  if (typeof window === 'undefined') return Promise.reject(new Error('Sin navegador'));
  if (_docAlignerSessionPromise) return _docAlignerSessionPromise;

  _docAlignerSessionPromise = (async () => {
    if (onStatus) onStatus('Preparando motor IA (DocAligner)...');
    const [ort, modelBytes] = await Promise.all([
      asegurarOrt(),
      fetchConCache(DOCALIGNER_MODEL_URL, (pct) => {
        if (onStatus) onStatus(`Descargando IA ligera (${pct}%)...`);
      })
    ]);
    if (onStatus) onStatus('Cargando modelo IA en memoria...');
    const session = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all'
    });
    return { ort, session };
  })().catch((err) => {
    _docAlignerSessionPromise = null;
    throw err;
  });

  return _docAlignerSessionPromise;
}

/**
 * Precarga silenciosa desactivada en la primera apertura para no competir con la subida del usuario
 * ni congelar el hilo principal en móviles lentos. OpenCV/IA se cargan bajo demanda la 1ra vez que se escanea.
 */
export function precalentarMotoresVision() {
  // No-op intencional: lazy load puro bajo demanda en detectarTarjetasEnCanvas
}
