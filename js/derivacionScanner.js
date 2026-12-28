// js/derivacionScanner.js - Lectura PDF.js (lazy, ordenada Y/X) y escáner real de fotos en Canvas 2D puro
// 100% client-side, CERO OpenCV WASM pesado (sin congelamientos ni crashes en PC/móvil), CERO IA generativa.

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

/**
 * Detector ultrarrápido de bordes de tarjetas en Canvas 2D puro (< 25 ms, ~1 MB RAM).
 * Estima el color de fondo desde los 4 bordes, segmenta componentes conexos por distancia de color
 * y extrae las 4 esquinas extremas de las 1, 2 o 3 tarjetas más grandes.
 */
export async function detectarTarjetasEnCanvas(canvas, { modo = 'individual', maxTarjetas = 3 } = {}) {
  try {
    const maxWork = 260;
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

    // 1. Mediana aproximada del fondo a partir del perímetro exterior
    let sr = 0; let sg = 0; let sb = 0; let sc = 0;
    const muestrear = (x, y) => {
      const i = (y * w + x) * 4;
      sr += data[i]; sg += data[i + 1]; sb += data[i + 2]; sc++;
    };
    for (let x = 0; x < w; x += 2) {
      muestrear(x, 1);
      muestrear(x, h - 2);
    }
    for (let y = 0; y < h; y += 2) {
      muestrear(1, y);
      muestrear(w - 2, y);
    }
    const bgR = sr / Math.max(1, sc);
    const bgG = sg / Math.max(1, sc);
    const bgB = sb / Math.max(1, sc);

    // 2. Distancia de color contra fondo
    const n = w * h;
    const dists = new Uint8Array(n);
    let sumDist = 0;
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const dr = data[i] - bgR;
      const dg = data[i + 1] - bgG;
      const db = data[i + 2] - bgB;
      const d = Math.min(255, Math.round(Math.sqrt(dr * dr + dg * dg + db * db)));
      dists[p] = d;
      sumDist += d;
    }
    const meanDist = sumDist / n;
    const thr = Math.max(18, Math.min(62, meanDist * 0.92));

    const mask = new Uint8Array(n);
    for (let p = 0; p < n; p++) {
      if (dists[p] > thr) mask[p] = 1;
    }

    // 3. Componentes conexos con BFS iterativo (sin recursión, imposible desbordar stack)
    const visited = new Uint8Array(n);
    const queue = new Int32Array(n);
    const minArea = n * (modo === 'grupal' ? 0.032 : 0.12);
    const maxArea = n * (modo === 'grupal' ? 0.58 : 0.95);
    const candidatos = [];

    for (let p = 0; p < n; p++) {
      if (!mask[p] || visited[p]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = p;
      visited[p] = 1;

      let count = 0;
      let sumX = 0;
      let sumY = 0;
      let minSum = 1e9; let maxSum = -1e9;
      let minDiff = 1e9; let maxDiff = -1e9;
      let tl = null; let br = null; let tr = null; let bl = null;
      let minX = w; let maxX = 0; let minY = h; let maxY = 0;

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

        const s = x + y;
        const df = y - x;
        if (s < minSum) { minSum = s; tl = { x, y }; }
        if (s > maxSum) { maxSum = s; br = { x, y }; }
        if (df < minDiff) { minDiff = df; tr = { x, y }; }
        if (df > maxDiff) { maxDiff = df; bl = { x, y }; }

        if (x > 0) {
          const nb = cur - 1;
          if (mask[nb] && !visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
        }
        if (x < w - 1) {
          const nb = cur + 1;
          if (mask[nb] && !visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
        }
        if (y > 0) {
          const nb = cur - w;
          if (mask[nb] && !visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
        }
        if (y < h - 1) {
          const nb = cur + w;
          if (mask[nb] && !visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
        }
      }

      if (count < minArea || count > maxArea) continue;
      const boxW = maxX - minX + 1;
      const boxH = maxY - minY + 1;
      const fillRatio = count / Math.max(1, boxW * boxH);
      if (fillRatio < 0.35) continue;

      const corners = fillRatio > 0.72 && tl && tr && br && bl
        ? ordenarEsquinas([
          { x: tl.x * inv, y: tl.y * inv },
          { x: tr.x * inv, y: tr.y * inv },
          { x: br.x * inv, y: br.y * inv },
          { x: bl.x * inv, y: bl.y * inv }
        ])
        : [
          { x: minX * inv, y: minY * inv },
          { x: maxX * inv, y: minY * inv },
          { x: maxX * inv, y: maxY * inv },
          { x: minX * inv, y: maxY * inv }
        ];

      candidatos.push({
        area: count,
        cx: (sumX / count) * inv,
        cy: (sumY / count) * inv,
        corners
      });
    }

    if (candidatos.length === 0) {
      return modo === 'grupal'
        ? defaultTarjetasGrupales(canvas.width, canvas.height, 2)
        : [esquinasPorDefecto(canvas.width, canvas.height)];
    }

    candidatos.sort((a, b) => b.area - a.area);
    const limite = modo === 'grupal' ? maxTarjetas : 1;
    const elegidas = [];
    for (const c of candidatos) {
      const solapa = elegidas.some(e => Math.hypot(e.cx - c.cx, e.cy - c.cy) < Math.min(canvas.width, canvas.height) * 0.09);
      if (!solapa) {
        elegidas.push(c);
        if (elegidas.length >= limite) break;
      }
    }

    // Si en modo individual el recorte cubre casi toda la foto, dar un pequeño margen editable
    if (modo === 'individual' && elegidas.length === 1 && elegidas[0].area > n * 0.88) {
      return [esquinasPorDefecto(canvas.width, canvas.height, 0.04)];
    }

    elegidas.sort((a, b) => (Math.abs(a.cy - b.cy) > canvas.height * 0.12 ? a.cy - b.cy : a.cx - b.cx));
    return elegidas.map(e => e.corners);
  } catch (_) {
    return modo === 'grupal'
      ? defaultTarjetasGrupales(canvas.width, canvas.height, 2)
      : [esquinasPorDefecto(canvas.width, canvas.height)];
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
