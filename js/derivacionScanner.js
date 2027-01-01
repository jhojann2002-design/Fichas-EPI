// js/derivacionScanner.js - Lectura PDF.js (lazy, ordenada Y/X) y motor híbrido pro de escaneo:
// DocAligner IA ONNX (individuales difíciles) + OpenCV.js multi-pasada (grupales 2–6 cédulas + SSC) + fallback JS puro offline.
import {
  asegurarOpenCV,
  asegurarDocAligner,
  setUltimoMotorDeteccion,
  obtenerUltimoMotorDeteccion,
  etiquetaMotorDeteccion
} from './visionEngine.js';

export { obtenerUltimoMotorDeteccion, etiquetaMotorDeteccion };

const PDFJS_VERSION = '3.11.174';
const PDFJS_SCRIPT_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.js`;
const PDFJS_WORKER_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;

const MAX_DIMENSION_FOTO = 1800;

let _pdfJsPromise = null;

function cargarScriptOnce(url, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${url}"]`);
    if (existing && existing.dataset.loaded === '1') {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    const timer = setTimeout(() => {
      reject(new Error(`Tiempo de espera agotado al cargar ${url}`));
    }, timeoutMs);
    script.onload = () => {
      clearTimeout(timer);
      script.dataset.loaded = '1';
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error(`No se pudo cargar ${url}`));
    };
    document.head.appendChild(script);
  });
}

export async function cargarPdfJs() {
  if (typeof window !== 'undefined' && window.pdfjsLib) {
    if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
    }
    return window.pdfjsLib;
  }
  if (!_pdfJsPromise) {
    _pdfJsPromise = (async () => {
      await cargarScriptOnce(PDFJS_SCRIPT_URL, 20000);
      if (!window.pdfjsLib) throw new Error('PDF.js no se inicializó correctamente');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      return window.pdfjsLib;
    })().catch((err) => {
      _pdfJsPromise = null;
      throw err;
    });
  }
  return _pdfJsPromise;
}

/**
 * Extrae texto de un PDF reconstruyendo filas visuales (agrupando por Y y ordenando por X),
 * evitando que las columnas de formularios tabulares (053, IESS) se mezclen.
 */
export async function extraerTextoPdfOrdenado(arrayBuffer) {
  const pdfjsLib = await cargarPdfJs();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
  const pdf = await loadingTask.promise;
  const paginas = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const items = (tc.items || [])
      .map(it => ({
        str: String(it.str || ''),
        x: it.transform ? it.transform[4] : 0,
        y: it.transform ? it.transform[5] : 0,
        w: it.width || 0
      }))
      .filter(it => it.str.trim().length > 0);

    items.sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));

    const filas = [];
    for (const it of items) {
      let fila = filas.find(f => Math.abs(f.y - it.y) <= 4.5);
      if (!fila) {
        fila = { y: it.y, items: [] };
        filas.push(fila);
      }
      fila.items.push(it);
    }

    filas.sort((a, b) => b.y - a.y);
    const textoPag = filas
      .map(f => {
        f.items.sort((a, b) => a.x - b.x);
        let out = '';
        let prevEnd = null;
        for (const it of f.items) {
          if (prevEnd !== null) {
            const gap = it.x - prevEnd;
            out += gap > 14 ? '  ' : ' ';
          }
          out += it.str.trim();
          prevEnd = it.x + (it.w || it.str.length * 4.5);
        }
        return out.trim();
      })
      .filter(Boolean)
      .join('\n');
    paginas.push(textoPag);
  }

  return paginas.join('\n\n');
}

/**
 * Renderiza miniaturas JPEG ligeras de las páginas de un PDF usando PDF.js (lazy).
 * Retorna Array de dataUrls JPEG.
 */
export async function renderizarMiniaturasPdf(bytesOrBuffer, { maxPages = 3, maxWidth = 380 } = {}) {
  if (!bytesOrBuffer) return [];
  const pdfjsLib = await cargarPdfJs();
  const data = bytesOrBuffer instanceof Uint8Array
    ? bytesOrBuffer.slice(0)
    : new Uint8Array(bytesOrBuffer.slice(0));
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const total = Math.min(pdf.numPages || 0, maxPages);
  const out = [];

  for (let p = 1; p <= total; p++) {
    const page = await pdf.getPage(p);
    const vpBase = page.getViewport({ scale: 1 });
    const scale = Math.min(1.6, Math.max(0.25, maxWidth / Math.max(1, vpBase.width)));
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    out.push(canvas.toDataURL('image/jpeg', 0.8));
  }
  return out;
}

// Compatibilidad: ya no se requiere OpenCV WASM pesado
export async function cargarOpenCv() {
  return null;
}

/**
 * Carga una foto (JPG, PNG, WEBP, BMP, etc.) respetando orientación EXIF (iPhone)
 * y redimensionándola a máx. 1800 px para evitar consumo excesivo de memoria en celulares.
 */
export async function cargarImagenSegura(fileOrBlob, maxDim = MAX_DIMENSION_FOTO) {
  let bitmap = null;
  if (typeof createImageBitmap === 'function') {
    try {
      bitmap = await createImageBitmap(fileOrBlob, { imageOrientation: 'from-image' });
    } catch (_) {
      bitmap = null;
    }
  }

  let srcW = 0;
  let srcH = 0;
  let drawSource = null;
  let objectUrl = null;

  try {
    if (bitmap) {
      srcW = bitmap.width;
      srcH = bitmap.height;
      drawSource = bitmap;
    } else {
      objectUrl = URL.createObjectURL(fileOrBlob);
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = objectUrl;
      });
      srcW = img.naturalWidth || img.width;
      srcH = img.naturalHeight || img.height;
      drawSource = img;
    }

    const scale = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(drawSource, 0, 0, w, h);
    return canvas;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export function rotarCanvas90(canvas, direccion = 1) {
  const out = document.createElement('canvas');
  out.width = canvas.height;
  out.height = canvas.width;
  const ctx = out.getContext('2d');
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((direccion >= 0 ? 1 : -1) * Math.PI / 2);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return out;
}

export function ordenarEsquinas(pts) {
  if (!Array.isArray(pts) || pts.length !== 4) return pts;
  const sum = pts.map(p => p.x + p.y);
  const diff = pts.map(p => p.y - p.x);
  const tl = pts[sum.indexOf(Math.min(...sum))];
  const br = pts[sum.indexOf(Math.max(...sum))];
  const tr = pts[diff.indexOf(Math.min(...diff))];
  const bl = pts[diff.indexOf(Math.max(...diff))];
  return [
    { x: tl.x, y: tl.y },
    { x: tr.x, y: tr.y },
    { x: br.x, y: br.y },
    { x: bl.x, y: bl.y }
  ];
}

export function esquinasPorDefecto(width, height, margen = 0.06) {
  const mx = width * margen;
  const my = height * margen;
  return [
    { x: mx, y: my },
    { x: width - mx, y: my },
    { x: width - mx, y: height - my },
    { x: mx, y: height - my }
  ];
}

function defaultTarjetasGrupales(width, height, cantidad = 2) {
  const n = Math.min(3, Math.max(2, cantidad));
  const res = [];
  const gap = height * 0.03;
  const slotH = (height - gap * (n + 1)) / n;
  const mx = width * 0.08;
  for (let i = 0; i < n; i++) {
    const y0 = gap + i * (slotH + gap);
    const y1 = y0 + slotH;
    res.push([
      { x: mx, y: y0 },
      { x: width - mx, y: y0 },
      { x: width - mx, y: y1 },
      { x: mx, y: y1 }
    ]);
  }
  return res;
}

// ---------- Utilidades de visión por computador en JS puro (Sobel + Hull + RDP + Calipers) ----------

function blurGray3x3(gray, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = y > 0 ? y - 1 : 0;
    const y1 = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const x0 = x > 0 ? x - 1 : 0;
      const x1 = x < w - 1 ? x + 1 : w - 1;
      const sum =
        gray[y0 * w + x0] + 2 * gray[y0 * w + x] + gray[y0 * w + x1] +
        2 * gray[y * w + x0] + 4 * gray[y * w + x] + 2 * gray[y * w + x1] +
        gray[y1 * w + x0] + 2 * gray[y1 * w + x] + gray[y1 * w + x1];
      out[y * w + x] = (sum + 8) >> 4;
    }
  }
  return out;
}

function sobelMagnitude(gray, w, h) {
  const grad = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    const r0 = (y - 1) * w;
    const r1 = y * w;
    const r2 = (y + 1) * w;
    for (let x = 1; x < w - 1; x++) {
      const gx =
        -gray[r0 + x - 1] + gray[r0 + x + 1]
        - 2 * gray[r1 + x - 1] + 2 * gray[r1 + x + 1]
        - gray[r2 + x - 1] + gray[r2 + x + 1];
      const gy =
        -gray[r0 + x - 1] - 2 * gray[r0 + x] - gray[r0 + x + 1]
        + gray[r2 + x - 1] + 2 * gray[r2 + x] + gray[r2 + x + 1];
      const mag = Math.round(Math.sqrt(gx * gx + gy * gy) * 0.35);
      grad[r1 + x] = mag > 255 ? 255 : mag;
    }
  }
  return grad;
}

function dilateBinary(src, w, h, rad = 1) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - rad);
    const y1 = Math.min(h - 1, y + rad);
    for (let x = 0; x < w; x++) {
      if (src[y * w + x]) { out[y * w + x] = 1; continue; }
      const x0 = Math.max(0, x - rad);
      const x1 = Math.min(w - 1, x + rad);
      let hit = 0;
      for (let yy = y0; yy <= y1 && !hit; yy++) {
        const off = yy * w;
        for (let xx = x0; xx <= x1; xx++) {
          if (src[off + xx]) { hit = 1; break; }
        }
      }
      out[y * w + x] = hit;
    }
  }
  return out;
}

function erodeBinary(src, w, h, rad = 1) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - rad);
    const y1 = Math.min(h - 1, y + rad);
    for (let x = 0; x < w; x++) {
      if (!src[y * w + x]) continue;
      const x0 = Math.max(0, x - rad);
      const x1 = Math.min(w - 1, x + rad);
      let ok = 1;
      for (let yy = y0; yy <= y1 && ok; yy++) {
        const off = yy * w;
        for (let xx = x0; xx <= x1; xx++) {
          if (!src[off + xx]) { ok = 0; break; }
        }
      }
      out[y * w + x] = ok;
    }
  }
  return out;
}

function morphClose(src, w, h, rad = 2) {
  return erodeBinary(dilateBinary(src, w, h, rad), w, h, rad);
}

function medianaArray(arr) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return s[s.length >> 1];
}

function convexHull(pts) {
  if (pts.length <= 3) return pts.slice();
  const sorted = pts.slice().sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function areaPoligono(pts) {
  if (!pts || pts.length < 3) return 0;
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) * 0.5;
}

function distPuntoSegmento(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdpCerrado(hull, eps) {
  const n = hull.length;
  if (n <= 4) return hull.slice();
  const rec = (pts, start, end, out) => {
    let maxD = -1;
    let idx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = distPuntoSegmento(pts[i], pts[start], pts[end]);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps && idx !== -1) {
      rec(pts, start, idx, out);
      out.push(pts[idx]);
      rec(pts, idx, end, out);
    }
  };
  // Elegir el par más lejano en el hull como anclas
  let a = 0; let b = 0; let best = -1;
  for (let i = 0; i < n; i++) {
    const opp = (i + (n >> 1)) % n;
    const d = Math.hypot(hull[i].x - hull[opp].x, hull[i].y - hull[opp].y);
    if (d > best) { best = d; a = i; b = opp; }
  }
  const ring = [];
  for (let k = 0; k < n; k++) ring.push(hull[(a + k) % n]);
  const split = (b - a + n) % n;
  const out = [ring[0]];
  rec(ring, 0, split, out);
  out.push(ring[split]);
  rec(ring.concat([ring[0]]), split, n, out);
  return out;
}

function minAreaRectFromHull(hull) {
  if (!hull || hull.length < 3) return null;
  let bestArea = Infinity;
  let bestPts = null;
  const n = hull.length;
  for (let i = 0; i < n; i++) {
    const p1 = hull[i];
    const p2 = hull[(i + 1) % n];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const ux = dx / len;
    const uy = dy / len;
    const vx = -uy;
    const vy = ux;
    let minU = Infinity; let maxU = -Infinity;
    let minV = Infinity; let maxV = -Infinity;
    for (let j = 0; j < n; j++) {
      const pu = hull[j].x * ux + hull[j].y * uy;
      const pv = hull[j].x * vx + hull[j].y * vy;
      if (pu < minU) minU = pu;
      if (pu > maxU) maxU = pu;
      if (pv < minV) minV = pv;
      if (pv > maxV) maxV = pv;
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area < bestArea) {
      bestArea = area;
      bestPts = [
        { x: ux * minU + vx * minV, y: uy * minU + vy * minV },
        { x: ux * maxU + vx * minV, y: uy * maxU + vy * minV },
        { x: ux * maxU + vx * maxV, y: uy * maxU + vy * maxV },
        { x: ux * minU + vx * maxV, y: uy * minU + vy * maxV }
      ];
    }
  }
  return bestPts;
}

function aproximarCuadrilateroDesdeHull(hull) {
  if (!hull || hull.length < 4) return minAreaRectFromHull(hull);
  let perim = 0;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    perim += Math.hypot(b.x - a.x, b.y - a.y);
  }
  // Barrido rápido buscando simplificación exacta de 4 vértices convexos
  let bestQuad = null;
  const hullArea = Math.max(1, areaPoligono(hull));
  for (let f = 0.015; f <= 0.11; f += 0.008) {
    const approx = rdpCerrado(hull, perim * f);
    if (approx.length === 4) {
      const qa = areaPoligono(approx);
      if (qa >= hullArea * 0.78 && qa <= hullArea * 1.18) {
        bestQuad = approx;
        break;
      }
    }
  }
  return bestQuad || minAreaRectFromHull(hull);
}

function puntuarCuadrilatero(quad, compArea, totalArea, tipo = 'cedula') {
  const q = ordenarEsquinas(quad);
  const qArea = Math.max(1, areaPoligono(q));
  const wTop = Math.hypot(q[1].x - q[0].x, q[1].y - q[0].y);
  const wBot = Math.hypot(q[2].x - q[3].x, q[2].y - q[3].y);
  const hLeft = Math.hypot(q[3].x - q[0].x, q[3].y - q[0].y);
  const hRight = Math.hypot(q[2].x - q[1].x, q[2].y - q[1].y);
  const wAvg = (wTop + wBot) * 0.5;
  const hAvg = (hLeft + hRight) * 0.5;
  if (wAvg < 8 || hAvg < 8) return -1;

  // Penalizar ángulos alejados de 90°
  let cosPenalty = 0;
  for (let i = 0; i < 4; i++) {
    const prev = q[(i + 3) % 4];
    const cur = q[i];
    const next = q[(i + 1) % 4];
    const v1x = prev.x - cur.x; const v1y = prev.y - cur.y;
    const v2x = next.x - cur.x; const v2y = next.y - cur.y;
    const denom = Math.max(1e-6, Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y));
    const c = Math.abs((v1x * v2x + v1y * v2y) / denom);
    cosPenalty += c;
  }
  const rectScore = Math.max(0.1, 1 - cosPenalty * 0.45);
  const fillScore = Math.min(1, compArea / qArea);
  if (fillScore < 0.48) return -1;

  // Relación de aspecto (simétrica horizontal/vertical)
  const ar = Math.max(wAvg / hAvg, hAvg / wAvg);
  let targetAr = 1.586; // Cédula ecuatoriana ID-1
  let arTol = 0.65;
  if (tipo === 'carnet') { targetAr = 1.52; arTol = 0.85; }
  else if (tipo === 'libre') { targetAr = 1.414; arTol = 1.05; }
  const arDiff = Math.abs(ar - targetAr);
  const arScore = Math.max(0.2, 1 - Math.max(0, arDiff - 0.15) / arTol);

  const areaFrac = qArea / Math.max(1, totalArea);
  return areaFrac * (0.45 + rectScore * 0.35 + fillScore * 0.2) * (0.55 + arScore * 0.45);
}

function bboxQuad(q) {
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (const p of q) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function iouBbox(a, b) {
  const ix0 = Math.max(a.minX, b.minX);
  const iy0 = Math.max(a.minY, b.minY);
  const ix1 = Math.min(a.maxX, b.maxX);
  const iy1 = Math.min(a.maxY, b.maxY);
  const iw = Math.max(0, ix1 - ix0);
  const ih = Math.max(0, iy1 - iy0);
  const inter = iw * ih;
  if (inter <= 0) return 0;
  const areaA = Math.max(1, (a.maxX - a.minX) * (a.maxY - a.minY));
  const areaB = Math.max(1, (b.maxX - b.minX) * (b.maxY - b.minY));
  return inter / (areaA + areaB - inter);
}

function extraerCandidatosDeMascara(mask, w, h, { modo, tipo, minAreaFrac, maxAreaFrac }) {
  const n = w * h;
  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  const minArea = n * minAreaFrac;
  const maxArea = n * maxAreaFrac;
  const out = [];

  for (let p = 0; p < n; p++) {
    if (!mask[p] || visited[p]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = p;
    visited[p] = 1;

    let count = 0;
    let sumX = 0;
    let sumY = 0;
    let minX = w; let maxX = 0; let minY = h; let maxY = 0;
    const borderPts = [];

    while (head < tail) {
      const cur = queue[head++];
      const x = cur % w;
      const y = (cur - x) / w;
      count++;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      let esBorde = (x === 0 || x === w - 1 || y === 0 || y === h - 1);
      if (x > 0) {
        const nb = cur - 1;
        if (mask[nb]) { if (!visited[nb]) { visited[nb] = 1; queue[tail++] = nb; } } else esBorde = true;
      }
      if (x < w - 1) {
        const nb = cur + 1;
        if (mask[nb]) { if (!visited[nb]) { visited[nb] = 1; queue[tail++] = nb; } } else esBorde = true;
      }
      if (y > 0) {
        const nb = cur - w;
        if (mask[nb]) { if (!visited[nb]) { visited[nb] = 1; queue[tail++] = nb; } } else esBorde = true;
      }
      if (y < h - 1) {
        const nb = cur + w;
        if (mask[nb]) { if (!visited[nb]) { visited[nb] = 1; queue[tail++] = nb; } } else esBorde = true;
      }
      if (esBorde) borderPts.push({ x, y });
    }

    if (count < minArea || count > maxArea || borderPts.length < 12) continue;
    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;
    if (count / Math.max(1, boxW * boxH) < 0.34) continue;

    // Submuestrear ligeramente borderPts si es gigante para mantener convexHull instantáneo
    const strideB = borderPts.length > 500 ? Math.ceil(borderPts.length / 500) : 1;
    const sampled = strideB > 1 ? borderPts.filter((_, i) => i % strideB === 0) : borderPts;
    const hull = convexHull(sampled);
    const quad = aproximarCuadrilateroDesdeHull(hull);
    if (!quad || quad.length !== 4) continue;

    const score = puntuarCuadrilatero(quad, count, n, tipo);
    if (score <= 0) continue;
    out.push({
      area: count,
      score,
      bbox: bboxQuad(quad),
      cx: sumX / count,
      cy: sumY / count,
      corners: ordenarEsquinas(quad)
    });
  }
  return out;
}

/**
 * Rellena el interior de los contornos cerrados por bordes Sobel marcando el fondo exterior desde los 4 márgenes.
 * Permite detectar tarjetas claras sobre fondo claro (donde la distancia RGB falla).
 */
function maskInteriorDesdeBordes(grad, w, h, thrGrad) {
  const n = w * h;
  const edge = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (grad[p] >= thrGrad) edge[p] = 1;
  }
  const barrier = dilateBinary(edge, w, h, 2);

  // Flood-fill del exterior desde los 4 bordes
  const exterior = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const seed = (x, y) => {
    const idx = y * w + x;
    if (!barrier[idx] && !exterior[idx]) {
      exterior[idx] = 1;
      queue[tail++] = idx;
    }
  };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
  while (head < tail) {
    const cur = queue[head++];
    const x = cur % w;
    const y = (cur - x) / w;
    if (x > 0 && !barrier[cur - 1] && !exterior[cur - 1]) { exterior[cur - 1] = 1; queue[tail++] = cur - 1; }
    if (x < w - 1 && !barrier[cur + 1] && !exterior[cur + 1]) { exterior[cur + 1] = 1; queue[tail++] = cur + 1; }
    if (y > 0 && !barrier[cur - w] && !exterior[cur - w]) { exterior[cur - w] = 1; queue[tail++] = cur - w; }
    if (y < h - 1 && !barrier[cur + w] && !exterior[cur + w]) { exterior[cur + w] = 1; queue[tail++] = cur + w; }
  }

  const interior = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (!exterior[p]) interior[p] = 1;
  }
  return morphClose(interior, w, h, 1);
}

/**
 * Detecta si un candidato rectangular agrupa en realidad 2 tarjetas pegadas (lado a lado o apiladas)
 * buscando un valle claro de gradiente/tinta en la banda central [36%..64%] (fondo entre bordes).
 * Si encuentra un valle fuerte y ambas mitades tienen proporción de tarjeta/carnet válida, lo divide en 2.
 */
function dividirSiSonDosTarjetas(cand, grad, w, h, tipo = 'cedula') {
  const b = cand.bbox;
  const x0 = Math.max(0, Math.floor(b.minX));
  const y0 = Math.max(0, Math.floor(b.minY));
  const x1 = Math.min(w - 1, Math.ceil(b.maxX));
  const y1 = Math.min(h - 1, Math.ceil(b.maxY));
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  if (bw < 36 || bh < 36) return [cand];

  const totalArea = w * h;
  const probarEje = (eje) => {
    const largo = eje === 'vertical' ? bw : bh;
    const perp = eje === 'vertical' ? bh : bw;
    // Evitar partir una sola tarjeta muy alargada
    const mitadAr = Math.max((largo * 0.48) / perp, perp / (largo * 0.48));
    if (mitadAr > 2.35) return null;

    const prof = new Float32Array(largo);
    const padPerp = Math.floor(perp * 0.08);
    const pStart = padPerp;
    const pEnd = perp - padPerp;
    const pCnt = Math.max(1, pEnd - pStart);
    for (let i = 0; i < largo; i++) {
      let s = 0;
      if (eje === 'vertical') {
        const x = x0 + i;
        for (let py = pStart; py < pEnd; py++) s += grad[(y0 + py) * w + x];
      } else {
        const y = y0 + i;
        const row = y * w;
        for (let px = pStart; px < pEnd; px++) s += grad[row + x0 + px];
      }
      prof[i] = s / pCnt;
    }

    // Buscar el mínimo suavizado dentro de [36%..64%]
    const sMin = Math.floor(largo * 0.36);
    const sMax = Math.ceil(largo * 0.64);
    let bestPos = -1;
    let bestVal = Infinity;
    for (let i = sMin; i <= sMax; i++) {
      const v = (prof[Math.max(0, i - 1)] + prof[i] + prof[Math.min(largo - 1, i + 1)]) / 3;
      if (v < bestVal) { bestVal = v; bestPos = i; }
    }
    if (bestPos < 0) return null;

    // Medir energía promedio de ambas mitades (sin márgenes extremos)
    let sumL = 0; let cntL = 0;
    for (let i = Math.floor(largo * 0.08); i < bestPos - 3; i++) { sumL += prof[i]; cntL++; }
    let sumR = 0; let cntR = 0;
    for (let i = bestPos + 4; i < Math.ceil(largo * 0.92); i++) { sumR += prof[i]; cntR++; }
    const avgL = cntL > 0 ? sumL / cntL : 0;
    const avgR = cntR > 0 ? sumR / cntR : 0;
    const avgRef = Math.min(avgL, avgR);
    if (avgRef < 6) return null;

    // Valle significativo: energía en el centro <= 45% de la mitad más suave
    const valleyRatio = bestVal / avgRef;
    if (valleyRatio > 0.45) return null;

    // Ajustar ligeramente los bordes internos evitando incluir el espacio vacío
    const splitA = Math.max(bestPos - 2, Math.floor(largo * 0.30));
    const splitB = Math.min(bestPos + 2, Math.ceil(largo * 0.70));
    const mkSub = (a0, a1) => {
      const subBox = eje === 'vertical'
        ? { minX: x0 + a0, minY: y0, maxX: x0 + a1, maxY: y1 }
        : { minX: x0, minY: y0 + a0, maxX: x1, maxY: y0 + a1 };
      const sw = subBox.maxX - subBox.minX + 1;
      const sh = subBox.maxY - subBox.minY + 1;
      const area = sw * sh;
      if (area < totalArea * 0.018) return null;
      const q = [
        { x: subBox.minX, y: subBox.minY },
        { x: subBox.maxX, y: subBox.minY },
        { x: subBox.maxX, y: subBox.maxY },
        { x: subBox.minX, y: subBox.maxY }
      ];
      return {
        area,
        score: puntuarCuadrilatero(q, area * 0.92, totalArea, tipo) * 1.15,
        bbox: subBox,
        cx: (subBox.minX + subBox.maxX) * 0.5,
        cy: (subBox.minY + subBox.maxY) * 0.5,
        corners: q
      };
    };

    const c1 = mkSub(0, splitA);
    const c2 = mkSub(splitB, largo - 1);
    if (!c1 || !c2 || c1.score <= 0 || c2.score <= 0) return null;
    return { valleyRatio, parts: [c1, c2] };
  };

  // En SSC/carnets o tarjetas juntas casi cuadradas, probar ambos ejes y elegir el corte más limpio
  const vSplit = probarEje('vertical');
  const hSplit = probarEje('horizontal');
  if (vSplit && hSplit) return vSplit.valleyRatio <= hSplit.valleyRatio ? vSplit.parts : hSplit.parts;
  if (vSplit) return vSplit.parts;
  if (hSplit) return hSplit.parts;
  return [cand];
}

function refinarCandidatosConSplit(todos, grad, w, h, modo, tipo) {
  if (modo !== 'grupal') return todos;
  const expanded = [];
  for (const c of todos) {
    const ar = Math.max(
      (c.bbox.maxX - c.bbox.minX) / Math.max(1, c.bbox.maxY - c.bbox.minY),
      (c.bbox.maxY - c.bbox.minY) / Math.max(1, c.bbox.maxX - c.bbox.minX)
    );
    // Solo intentar dividir candidatos anchos/altos/cuadrados sospechosos de ser 2 tarjetas juntas
    if (ar < 1.52 || ar > 2.4 || tipo === 'carnet') {
      const partes = dividirSiSonDosTarjetas(c, grad, w, h, tipo);
      if (partes.length === 2) {
        expanded.push(...partes);
        continue;
      }
    }
    expanded.push(c);
  }
  return expanded;
}

/**
 * Núcleo puro de detección de tarjetas a partir de un buffer RGBA (compatible con Node.js y navegador).
 * Combina: (A) distancia cromática robusta al perímetro + cierre morfológico,
 *          (B) interior cerrado por gradiente Sobel y
 *          (C) separador de tarjetas fusionadas por valle de proyección en modo grupal.
 */
export function detectarTarjetasDesdeRGBA(rgba, w, h, { modo = 'individual', maxTarjetas = 3, tipo = 'cedula' } = {}) {
  const n = w * h;
  if (!rgba || rgba.length < n * 4 || w < 16 || h < 16) {
    return modo === 'grupal' ? defaultTarjetasGrupales(w, h, 2) : [esquinasPorDefecto(w, h)];
  }

  // 1. Escala de grises + desenfoque 3x3 + Sobel
  const grayRaw = new Uint8Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    grayRaw[p] = Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]);
  }
  const gray = blurGray3x3(grayRaw, w, h);
  const grad = sobelMagnitude(gray, w, h);

  // 2. Mediana robusta del color de fondo a partir de los 4 bordes exteriores
  const rs = []; const gs = []; const bs = [];
  const stepX = Math.max(1, Math.floor(w / 45));
  const stepY = Math.max(1, Math.floor(h / 45));
  const sampleBg = (x, y) => {
    const i = (y * w + x) * 4;
    rs.push(rgba[i]); gs.push(rgba[i + 1]); bs.push(rgba[i + 2]);
  };
  for (let x = 0; x < w; x += stepX) { sampleBg(x, 1); sampleBg(x, h - 2); }
  for (let y = 0; y < h; y += stepY) { sampleBg(1, y); sampleBg(w - 2, y); }
  const bgR = medianaArray(rs);
  const bgG = medianaArray(gs);
  const bgB = medianaArray(bs);

  // 3. Máscara A: distancia de color + umbral adaptativo + cierre morfológico
  const dists = new Uint8Array(n);
  let sumDist = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const dr = rgba[i] - bgR;
    const dg = rgba[i + 1] - bgG;
    const db = rgba[i + 2] - bgB;
    const d = Math.min(255, Math.round(Math.sqrt(dr * dr + dg * dg + db * db)));
    dists[p] = d;
    sumDist += d;
  }
  const meanDist = sumDist / n;
  const thrColor = Math.max(18, Math.min(60, meanDist * 0.88));
  const maskColorRaw = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (dists[p] > thrColor) maskColorRaw[p] = 1;
  }
  const maskColor = morphClose(maskColorRaw, w, h, modo === 'grupal' ? 1 : 2);

  // 4. Máscara B: interior delimitado por bordes Sobel (umbral adaptativo por percentil de gradiente)
  const histG = new Uint32Array(256);
  for (let p = 0; p < n; p++) histG[grad[p]]++;
  let accG = 0;
  let thrGrad = 26;
  for (let g = 255; g >= 10; g--) {
    accG += histG[g];
    if (accG >= n * 0.08) { thrGrad = Math.max(18, Math.min(58, g)); break; }
  }
  const maskEdges = maskInteriorDesdeBordes(grad, w, h, thrGrad);

  const minAreaFrac = modo === 'grupal' ? 0.022 : 0.09;
  const maxAreaFrac = modo === 'grupal' ? 0.65 : 0.92;
  const candColor = extraerCandidatosDeMascara(maskColor, w, h, { modo, tipo, minAreaFrac, maxAreaFrac });
  const candEdges = extraerCandidatosDeMascara(maskEdges, w, h, { modo, tipo, minAreaFrac, maxAreaFrac });
  const todos = refinarCandidatosConSplit(candColor.concat(candEdges), grad, w, h, modo, tipo);

  if (todos.length === 0) {
    return modo === 'grupal' ? defaultTarjetasGrupales(w, h, 2) : [esquinasPorDefecto(w, h)];
  }

  // 5. Ordenar por puntuación geométrica + IoU NMS (permite tarjetas apiladas verticalmente sin fusionarlas)
  todos.sort((a, b) => b.score - a.score);
  const limite = modo === 'grupal' ? maxTarjetas : 1;
  const elegidas = [];
  for (const c of todos) {
    const solapa = elegidas.some(e => iouBbox(e.bbox, c.bbox) > 0.22);
    if (!solapa) {
      elegidas.push(c);
      if (elegidas.length >= limite) break;
    }
  }

  if (modo === 'individual' && elegidas.length === 1 && elegidas[0].area > n * 0.89) {
    return [esquinasPorDefecto(w, h, 0.04)];
  }

  elegidas.sort((a, b) => (Math.abs(a.cy - b.cy) > h * 0.12 ? a.cy - b.cy : a.cx - b.cx));
  return elegidas.map(e => e.corners.map(p => ({ x: Math.max(0, Math.min(w - 1, p.x)), y: Math.max(0, Math.min(h - 1, p.y)) })));
}

// ---------- Motor 1: OpenCV.js 4.x multi-pasada (lazy-loaded, excelente para grupales 2–6 cédulas) ----------

function extraerQuadsDesdeCvMask(cv, binMat, w, h, { minArea, maxArea, tipo }) {
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  const out = [];
  try {
    cv.findContours(binMat, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
    const totalArea = w * h;
    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i);
      try {
        const area = cv.contourArea(cnt);
        if (area < minArea || area > maxArea) continue;
        const hull = new cv.Mat();
        try {
          cv.convexHull(cnt, hull, false, true);
          const hullArea = Math.max(1, cv.contourArea(hull));
          if (area / hullArea < 0.62) continue;

          const peri = cv.arcLength(hull, true);
          let quad = null;
          for (const epsF of [0.02, 0.032, 0.045, 0.06]) {
            const approx = new cv.Mat();
            try {
              cv.approxPolyDP(hull, approx, epsF * peri, true);
              if (approx.rows === 4 && cv.isContourConvex(approx)) {
                const d = approx.data32S;
                const pts = [
                  { x: d[0], y: d[1] },
                  { x: d[2], y: d[3] },
                  { x: d[4], y: d[5] },
                  { x: d[6], y: d[7] }
                ];
                const qa = areaPoligono(pts);
                if (qa >= hullArea * 0.78 && qa <= hullArea * 1.18) {
                  quad = pts;
                  break;
                }
              }
            } finally {
              approx.delete();
            }
          }
          if (!quad) {
            const rr = cv.minAreaRect(hull);
            const rPts = cv.RotatedRect.points(rr);
            quad = rPts.map(p => ({ x: p.x, y: p.y }));
          }
          const score = puntuarCuadrilatero(quad, area, totalArea, tipo);
          if (score <= 0) continue;
          const ord = ordenarEsquinas(quad);
          const box = bboxQuad(ord);
          out.push({
            area,
            score,
            bbox: box,
            cx: ord.reduce((a, p) => a + p.x, 0) / 4,
            cy: ord.reduce((a, p) => a + p.y, 0) / 4,
            corners: ord
          });
        } finally {
          hull.delete();
        }
      } finally {
        cnt.delete();
      }
    }
  } finally {
    contours.delete();
    hierarchy.delete();
  }
  return out;
}

async function detectarConOpenCV(canvas, { modo = 'individual', maxTarjetas = 3, tipo = 'cedula', onStatus = null } = {}) {
  const { cv } = await asegurarOpenCV(onStatus);
  const maxWork = 560;
  const scale = Math.min(1, maxWork / Math.max(canvas.width, canvas.height, 1));
  const w = Math.max(24, Math.round(canvas.width * scale));
  const h = Math.max(24, Math.round(canvas.height * scale));
  const inv = 1 / scale;

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);

  // Calcular mapa de gradiente para el separador de tarjetas pegadas
  const grayArr = new Uint8Array(w * h);
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    grayArr[p] = Math.round(0.299 * imgData.data[i] + 0.587 * imgData.data[i + 1] + 0.114 * imgData.data[i + 2]);
  }
  const gradMap = sobelMagnitude(blurGray3x3(grayArr, w, h), w, h);

  const mats = [];
  const track = (m) => { mats.push(m); return m; };
  try {
    const src = track(cv.matFromImageData(imgData));
    const gray = track(new cv.Mat());
    const eq = track(new cv.Mat());
    const blur = track(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);

    // CLAHE mejora contraste local en fotos hospitalarias con sombras/sábanas blancas
    const claheFn = typeof cv.createCLAHE === 'function' ? () => cv.createCLAHE(2.2, new cv.Size(8, 8)) : () => new cv.CLAHE(2.2, new cv.Size(8, 8));
    try {
      const clahe = track(claheFn());
      clahe.apply(gray, eq);
    } catch (_) {
      gray.copyTo(eq);
    }
    cv.GaussianBlur(eq, blur, new cv.Size(5, 5), 0);

    const k3 = track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
    const k5 = track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5)));
    const minArea = w * h * (modo === 'grupal' ? 0.022 : 0.08);
    const maxArea = w * h * (modo === 'grupal' ? 0.65 : 0.94);
    const optsQ = { minArea, maxArea, tipo };

    const todos = [];

    // Pasada 1: Canny fino + cierre mínimo (mantiene separadas tarjetas muy cercanas)
    const e1 = track(new cv.Mat());
    const c1 = track(new cv.Mat());
    cv.Canny(blur, e1, 35, 110);
    cv.morphologyEx(e1, c1, cv.MORPH_CLOSE, k3);
    todos.push(...extraerQuadsDesdeCvMask(cv, c1, w, h, optsQ));

    // Pasada 2: Canny fuerte + cierre medio (supera brillos y reflejos del plástico)
    const e2 = track(new cv.Mat());
    const c2 = track(new cv.Mat());
    cv.Canny(blur, e2, 58, 165);
    cv.morphologyEx(e2, c2, cv.MORPH_CLOSE, k5);
    todos.push(...extraerQuadsDesdeCvMask(cv, c2, w, h, optsQ));

    // Pasada 3: Umbral adaptativo Gaussiano (ideal para tarjetas claras sobre sábana blanca / sombras)
    const adapt = track(new cv.Mat());
    const aClose = track(new cv.Mat());
    cv.adaptiveThreshold(blur, adapt, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, 31, 9);
    cv.morphologyEx(adapt, aClose, cv.MORPH_CLOSE, k3);
    todos.push(...extraerQuadsDesdeCvMask(cv, aClose, w, h, optsQ));

    // Pasada 4: Saturación HSV + Otsu (destaca cédula a color sobre escritorio blanco/gris/madera)
    const rgb = track(new cv.Mat());
    const hsv = track(new cv.Mat());
    const chs = track(new cv.MatVector());
    cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
    cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
    cv.split(hsv, chs);
    const sat = track(chs.get(1));
    const satBin = track(new cv.Mat());
    const satClose = track(new cv.Mat());
    cv.GaussianBlur(sat, sat, new cv.Size(5, 5), 0);
    cv.threshold(sat, satBin, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    cv.morphologyEx(satBin, satClose, cv.MORPH_CLOSE, k3);
    todos.push(...extraerQuadsDesdeCvMask(cv, satClose, w, h, optsQ));

    if (todos.length === 0) return null;

    // Separar automáticamente si algún candidato fusionó 2 tarjetas pegadas
    const refinados = refinarCandidatosConSplit(todos, gradMap, w, h, modo, tipo);
    refinados.sort((a, b) => b.score - a.score);

    const limite = modo === 'grupal' ? maxTarjetas : 1;
    const elegidas = [];
    for (const c of refinados) {
      const solapa = elegidas.some(e => iouBbox(e.bbox, c.bbox) > 0.22);
      if (!solapa) {
        elegidas.push(c);
        if (elegidas.length >= limite) break;
      }
    }
    if (elegidas.length === 0) return null;
    if (modo === 'individual' && elegidas[0].area > w * h * 0.90) return null;

    elegidas.sort((a, b) => (Math.abs(a.cy - b.cy) > h * 0.12 ? a.cy - b.cy : a.cx - b.cx));
    return elegidas.map(e => e.corners.map(p => ({
      x: Math.max(0, Math.min(canvas.width - 1, p.x * inv)),
      y: Math.max(0, Math.min(canvas.height - 1, p.y * inv))
    })));
  } finally {
    // Liberar estrictamente toda la memoria WASM de OpenCV para evitar leaks/crashes
    for (let i = mats.length - 1; i >= 0; i--) {
      try { mats[i]?.delete?.(); } catch (_) {}
    }
  }
}

// ---------- Motor 2: DocAligner IA ONNX (lcnet100 · ~4.8 MB lazy, excelente en mano/sábana/sombras) ----------

function decodificarSalidaDocAligner(tensor, origW, origH) {
  if (!tensor || !tensor.data || !tensor.dims) return null;
  const dims = tensor.dims;
  const data = tensor.data;

  // Caso A: Heatmap [1, 4, H, W]
  if (dims.length === 4 && dims[1] === 4) {
    const hmH = dims[2];
    const hmW = dims[3];
    const stride = hmH * hmW;
    const pts = [];
    for (let c = 0; c < 4; c++) {
      const off = c * stride;
      let maxV = -Infinity;
      let maxI = 0;
      for (let i = 0; i < stride; i++) {
        const v = data[off + i];
        if (v > maxV) { maxV = v; maxI = i; }
      }
      if (maxV < 0.20) return null; // Confianza insuficiente -> caer a OpenCV
      const py = (maxI / hmW) | 0;
      const px = maxI % hmW;
      // Centroide sub-píxel en ventana 5x5 alrededor del pico
      let sx = 0; let sy = 0; let sw = 0;
      for (let y = Math.max(0, py - 2); y <= Math.min(hmH - 1, py + 2); y++) {
        for (let x = Math.max(0, px - 2); x <= Math.min(hmW - 1, px + 2); x++) {
          const wv = Math.max(0, data[off + y * hmW + x] - maxV * 0.3);
          sx += x * wv;
          sy += y * wv;
          sw += wv;
        }
      }
      const fx = sw > 0 ? sx / sw : px;
      const fy = sw > 0 ? sy / sw : py;
      pts.push({
        x: Math.max(0, Math.min(origW - 1, (fx / Math.max(1, hmW - 1)) * origW)),
        y: Math.max(0, Math.min(origH - 1, (fy / Math.max(1, hmH - 1)) * origH))
      });
    }
    return ordenarEsquinas(pts);
  }

  // Caso B: Regresión directa [1, 8] o [1, 4, 2]
  if (data.length === 8) {
    const pts = [];
    for (let i = 0; i < 4; i++) {
      let x = data[i * 2];
      let y = data[i * 2 + 1];
      if (x <= 1.2 && y <= 1.2) { x *= origW; y *= origH; }
      pts.push({ x: Math.max(0, Math.min(origW - 1, x)), y: Math.max(0, Math.min(origH - 1, y)) });
    }
    return ordenarEsquinas(pts);
  }

  return null;
}

async function detectarConDocAligner(canvas, { tipo = 'cedula', onStatus = null } = {}) {
  const { ort, session } = await asegurarDocAligner(onStatus);
  const size = 256;
  const work = document.createElement('canvas');
  work.width = size;
  work.height = size;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, size, size);
  const rgba = ctx.getImageData(0, 0, size, size).data;

  // Normalizar CHW RGB float32 [0..1]
  const plane = size * size;
  const chw = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    const p = i * 4;
    chw[i] = rgba[p] / 255;
    chw[plane + i] = rgba[p + 1] / 255;
    chw[2 * plane + i] = rgba[p + 2] / 255;
  }

  const inputName = session.inputNames?.[0] || 'img';
  const tensor = new ort.Tensor('float32', chw, [1, 3, size, size]);
  const results = await session.run({ [inputName]: tensor });
  const outName = session.outputNames?.[0];
  const outTensor = results[outName] || Object.values(results)[0];
  const pts = decodificarSalidaDocAligner(outTensor, canvas.width, canvas.height);
  if (!pts || pts.length !== 4) return null;

  const qArea = areaPoligono(pts);
  const totalArea = canvas.width * canvas.height;
  if (qArea < totalArea * 0.06 || qArea > totalArea * 0.98) return null;
  if (puntuarCuadrilatero(pts, qArea, totalArea, tipo) <= 0) return null;
  return [pts];
}

/**
 * Motor híbrido pro de detección de bordes de tarjetas:
 *  - motorForzado: 'auto' | 'opencv' | 'ia' | 'basico'
 *  - Modo 'individual' / 'carnet' (auto): intenta DocAligner IA ONNX -> OpenCV.js multi-pasada -> JS puro.
 *  - Modo 'grupal' (auto): usa OpenCV.js multi-pasada + separador de tarjetas pegadas -> JS puro.
 */
export async function detectarTarjetasEnCanvas(
  canvas,
  { modo = 'individual', maxTarjetas = 3, tipo = 'cedula', motorForzado = 'auto', onStatus = null } = {}
) {
  const esOnline = typeof navigator === 'undefined' ? false : navigator.onLine;
  const hayCache = typeof caches !== 'undefined';

  // 1. Si se pide IA o es modo individual/carnet en 'auto'
  const intentarIA = motorForzado === 'ia' || (motorForzado === 'auto' && modo !== 'grupal' && (esOnline || hayCache));
  if (intentarIA && modo !== 'grupal') {
    try {
      const iaRes = await detectarConDocAligner(canvas, { tipo, onStatus });
      if (iaRes && iaRes.length > 0) {
        setUltimoMotorDeteccion('docaligner');
        return iaRes;
      }
    } catch (err) {
      console.warn('[scanner] DocAligner fallback -> OpenCV:', err?.message || err);
    }
  }

  // 2. OpenCV.js multi-pasada (motor principal para grupales y respaldo pro para individuales)
  const intentarCv = motorForzado === 'opencv' || motorForzado === 'auto' || motorForzado === 'ia';
  if (intentarCv && (esOnline || hayCache)) {
    try {
      const cvRes = await detectarConOpenCV(canvas, { modo, maxTarjetas, tipo, onStatus });
      if (cvRes && cvRes.length > 0) {
        setUltimoMotorDeteccion('opencv');
        return cvRes;
      }
    } catch (err) {
      console.warn('[scanner] OpenCV fallback -> JS básico:', err?.message || err);
    }
  }

  // 3. Respaldo puro JS offline (Sobel + color + cierre + convex hull + valley split)
  setUltimoMotorDeteccion('basico');
  try {
    const maxWork = 420;
    const scale = Math.min(1, maxWork / Math.max(canvas.width, canvas.height, 1));
    const w = Math.max(16, Math.round(canvas.width * scale));
    const h = Math.max(16, Math.round(canvas.height * scale));
    const inv = 1 / scale;

    const work = document.createElement('canvas');
    work.width = w;
    work.height = h;
    const ctx = work.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    const cards = detectarTarjetasDesdeRGBA(data, w, h, { modo, maxTarjetas, tipo });
    return cards.map(pts => pts.map(p => ({ x: p.x * inv, y: p.y * inv })));
  } catch (_) {
    return modo === 'grupal'
      ? defaultTarjetasGrupales(canvas.width, canvas.height, 2)
      : [esquinasPorDefecto(canvas.width, canvas.height)];
  }
}

/**
 * Imán suave a bordes (puro JS): busca el gradiente Sobel máximo dentro de un vecindario ±radio px.
 */
export function ajustarEsquinaDesdeRGBA(rgba, w, h, pt, radio = 18) {
  const cx = Math.round(pt.x);
  const cy = Math.round(pt.y);
  const x0 = Math.max(1, cx - radio);
  const y0 = Math.max(1, cy - radio);
  const x1 = Math.min(w - 2, cx + radio);
  const y1 = Math.min(h - 2, cy + radio);

  let bestScore = -1;
  let bestX = pt.x;
  let bestY = pt.y;
  const lum = (x, y) => {
    const i = (y * w + x) * 4;
    return 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  };
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const gx = -lum(x - 1, y - 1) + lum(x + 1, y - 1) - 2 * lum(x - 1, y) + 2 * lum(x + 1, y) - lum(x - 1, y + 1) + lum(x + 1, y + 1);
      const gy = -lum(x - 1, y - 1) - 2 * lum(x, y - 1) - lum(x + 1, y - 1) + lum(x - 1, y + 1) + 2 * lum(x, y + 1) + lum(x + 1, y + 1);
      const mag = Math.hypot(gx, gy);
      if (mag < 110) continue;
      // Favorecer bordes fuertes cerca del dedo/cursor
      const d = Math.hypot(x - pt.x, y - pt.y);
      const score = mag / (1 + d * 0.08);
      if (score > bestScore) {
        bestScore = score;
        bestX = x;
        bestY = y;
      }
    }
  }
  return { x: bestX, y: bestY };
}

export function ajustarEsquinaABorde(canvas, pt, radio = 18) {
  if (!canvas || !pt) return pt;
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return ajustarEsquinaDesdeRGBA(data, canvas.width, canvas.height, pt, radio);
  } catch (_) {
    return pt;
  }
}

// ---------- Transformación de perspectiva en JavaScript puro ----------

function distancia(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function resolverSistemaLineal8(A, b) {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const diag = M[col][col];
    if (Math.abs(diag) < 1e-10) return null;
    for (let c = col; c <= n; c++) M[col][c] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map(row => row[n]);
}

function calcularHomografia(dstPts, srcPts) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const x = dstPts[i].x;
    const y = dstPts[i].y;
    const u = srcPts[i].x;
    const v = srcPts[i].y;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return resolverSistemaLineal8(A, b);
}

function warpPerspectiveJs(srcCanvas, corners, outW, outH) {
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  const dCtx = out.getContext('2d');
  const srcImg = sCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
  const dstImg = dCtx.createImageData(outW, outH);
  const sData = srcImg.data;
  const dData = dstImg.data;
  const sw = srcCanvas.width;
  const sh = srcCanvas.height;

  const h = calcularHomografia(
    [{ x: 0, y: 0 }, { x: outW - 1, y: 0 }, { x: outW - 1, y: outH - 1 }, { x: 0, y: outH - 1 }],
    corners
  );
  if (!h) {
    dCtx.drawImage(srcCanvas, 0, 0, outW, outH);
    return out;
  }

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const denom = h[6] * x + h[7] * y + 1;
      const sx = (h[0] * x + h[1] * y + h[2]) / denom;
      const sy = (h[3] * x + h[4] * y + h[5]) / denom;
      const di = (y * outW + x) * 4;
      if (sx >= 0 && sx < sw - 1 && sy >= 0 && sy < sh - 1) {
        const x0 = sx | 0;
        const y0 = sy | 0;
        const fx = sx - x0;
        const fy = sy - y0;
        const i00 = (y0 * sw + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;
        for (let c = 0; c < 3; c++) {
          const top = sData[i00 + c] * (1 - fx) + sData[i10 + c] * fx;
          const bot = sData[i01 + c] * (1 - fx) + sData[i11 + c] * fx;
          dData[di + c] = top * (1 - fy) + bot * fy;
        }
        dData[di + 3] = 255;
      } else {
        dData[di] = 255;
        dData[di + 1] = 255;
        dData[di + 2] = 255;
        dData[di + 3] = 255;
      }
    }
  }
  dCtx.putImageData(dstImg, 0, 0);
  return out;
}

function aplicarFiltroCanvas(canvas, filtro) {
  if (!filtro || filtro === 'original') return canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;

  if (filtro === 'color') {
    const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) {
      const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      hist[lum]++;
    }
    const total = d.length / 4;
    let pLow = 0; let pHigh = 255; let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= total * 0.02) { pLow = i; break; }
    }
    acc = 0;
    for (let i = 255; i >= 0; i--) {
      acc += hist[i];
      if (acc >= total * 0.05) { pHigh = i; break; }
    }
    const range = Math.max(40, pHigh - pLow);
    const scale = 255 / range;
    for (let i = 0; i < d.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        let v = (d[i + c] - pLow) * scale;
        if (v > 215) v = 215 + (v - 215) * 1.45;
        d[i + c] = Math.max(0, Math.min(255, Math.round(v)));
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  if (filtro === 'bn') {
    const w = canvas.width;
    const h = canvas.height;
    const gray = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      gray[p] = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    }
    const stride = w + 1;
    const integ = new Float64Array(stride * (h + 1));
    for (let y = 1; y <= h; y++) {
      let rowSum = 0;
      for (let x = 1; x <= w; x++) {
        rowSum += gray[(y - 1) * w + (x - 1)];
        integ[y * stride + x] = integ[(y - 1) * stride + x] + rowSum;
      }
    }
    const rad = Math.max(12, Math.round(Math.min(w, h) * 0.035));
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - rad);
      const y1 = Math.min(h - 1, y + rad);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - rad);
        const x1 = Math.min(w - 1, x + rad);
        const cnt = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum = integ[(y1 + 1) * stride + (x1 + 1)]
          - integ[y0 * stride + (x1 + 1)]
          - integ[(y1 + 1) * stride + x0]
          + integ[y0 * stride + x0];
        const mean = sum / cnt;
        const val = gray[y * w + x];
        const ratio = val / Math.max(1, mean);
        let out = ratio >= 0.94 ? 255 : Math.max(0, Math.min(255, Math.round((ratio - 0.35) / (0.94 - 0.35) * 245)));
        if (out > 235) out = 255;
        const idx = (y * w + x) * 4;
        d[idx] = out;
        d[idx + 1] = out;
        d[idx + 2] = out;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  return canvas;
}

/**
 * Recorta y corrige perspectiva de una tarjeta usando las 4 esquinas indicadas.
 * - tipo: 'cedula' (1011x638 px), 'carnet' (proporción real respetada), 'libre' (proporción real).
 * - filtro: 'color' | 'bn' | 'original'
 * Retorna { dataUrl (JPEG 0.85), width, height }.
 */
export async function recortarYProcesarTarjeta(srcCanvas, rawCorners, { tipo = 'cedula', filtro = 'color' } = {}) {
  const corners = ordenarEsquinas(rawCorners);
  const wEst = Math.max(distancia(corners[0], corners[1]), distancia(corners[3], corners[2]));
  const hEst = Math.max(distancia(corners[0], corners[3]), distancia(corners[1], corners[2]));

  let outW;
  let outH;
  if (tipo === 'cedula') {
    outW = 1011;
    outH = 638;
  } else {
    const maxLado = 1100;
    const scale = Math.min(1, maxLado / Math.max(wEst, hEst, 1));
    outW = Math.max(120, Math.round(wEst * scale));
    outH = Math.max(120, Math.round(hEst * scale));
  }

  const outCanvas = warpPerspectiveJs(srcCanvas, corners, outW, outH);
  aplicarFiltroCanvas(outCanvas, filtro);
  return {
    dataUrl: outCanvas.toDataURL('image/jpeg', 0.85),
    width: outW,
    height: outH
  };
}
