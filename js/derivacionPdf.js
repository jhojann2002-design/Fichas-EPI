// js/derivacionPdf.js - Ensamblado A4 (Cédulas, Hoja SSC, PDFs escaneados firmados + membrete seguro) usando pdf-lib local
import { asegurarPdfLib, limpiarParaWinAnsi } from './epicrisis.js';
import { construirMembreteDerivacion, construirNombreAdjuntoDerivacion, normalizarFechaISO } from './derivacion.js';

export const A4_W = 595.28;
export const A4_H = 841.89;
const FRANJA_MEMBRETE_H = 24;

function dataUrlToUint8Array(dataUrl) {
  const str = String(dataUrl || '');
  const idx = str.indexOf(',');
  const b64 = idx >= 0 ? str.slice(idx + 1) : str;
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return Uint8Array.from(Buffer.from(b64, 'base64'));
}

async function embeberImagen(pdfDoc, imgRef) {
  if (!imgRef) return null;
  let bytes;
  let esPng = false;
  if (typeof imgRef === 'string') {
    esPng = /^data:image\/png/i.test(imgRef);
    bytes = dataUrlToUint8Array(imgRef);
  } else if (imgRef instanceof Uint8Array) {
    bytes = imgRef;
    esPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  } else if (imgRef instanceof ArrayBuffer) {
    bytes = new Uint8Array(imgRef);
    esPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  } else if (imgRef.bytes) {
    bytes = imgRef.bytes instanceof Uint8Array ? imgRef.bytes : new Uint8Array(imgRef.bytes);
    esPng = String(imgRef.mime || '').includes('png') || (bytes[0] === 0x89 && bytes[1] === 0x50);
  } else if (imgRef.dataUrl) {
    esPng = /^data:image\/png/i.test(imgRef.dataUrl);
    bytes = dataUrlToUint8Array(imgRef.dataUrl);
  }
  if (!bytes || !bytes.length) return null;
  return esPng ? pdfDoc.embedPng(bytes) : pdfDoc.embedJpg(bytes);
}

function dibujarEnCaja(page, img, x, y, boxW, boxH) {
  const natW = img.width || 1;
  const natH = img.height || 1;
  const scale = Math.min(boxW / natW, boxH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const drawX = x + (boxW - drawW) / 2;
  const drawY = y + (boxH - drawH) / 2;
  page.drawImage(img, { x: drawX, y: drawY, width: drawW, height: drawH });
}

function dibujarBandaMembrete(page, fontBold, rgb, textoMembrete) {
  const limpio = limpiarParaWinAnsi(textoMembrete).replace(/\n/g, ' ').trim();
  if (!limpio) return;
  const { width, height } = page.getSize();
  page.drawRectangle({
    x: 0,
    y: height - FRANJA_MEMBRETE_H,
    width,
    height: FRANJA_MEMBRETE_H,
    color: rgb(1, 1, 1)
  });
  let fs = 8.5;
  const maxW = width - 36;
  while (fs > 5.5 && fontBold.widthOfTextAtSize(limpio, fs) > maxW) {
    fs = Number((fs - 0.25).toFixed(2));
  }
  const tw = fontBold.widthOfTextAtSize(limpio, fs);
  page.drawText(limpio, {
    x: Math.max(18, (width - tw) / 2),
    y: height - 15.5,
    size: fs,
    font: fontBold,
    color: rgb(0.12, 0.16, 0.24)
  });
  page.drawLine({
    start: { x: 24, y: height - FRANJA_MEMBRETE_H + 1 },
    end: { x: width - 24, y: height - FRANJA_MEMBRETE_H + 1 },
    thickness: 0.5,
    color: rgb(0.75, 0.78, 0.84)
  });
}

/**
 * Añade una hoja A4 con las cédulas en 2 columnas (Anverso | Reverso) x 1, 2 o 3 filas.
 * Mantiene el layout oficial de referencia (media_1798420617142_111bb7bd.jpg).
 */
export async function agregarHojaCedulasAPdf(pdfDoc, filasCedulas = [], { membrete = '', mostrarEtiquetas = false, lib } = {}) {
  const { StandardFonts, rgb } = lib || await asegurarPdfLib();
  const filasValidas = (Array.isArray(filasCedulas) ? filasCedulas : [])
    .filter(f => f && (f.anverso || f.reverso))
    .slice(0, 3);
  if (filasValidas.length === 0) return null;

  const page = pdfDoc.addPage([A4_W, A4_H]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const topReservado = membrete ? FRANJA_MEMBRETE_H + 12 : 28;
  const bottomMargen = 28;
  const sideMargen = 28;
  const colGap = 18;
  const rowGap = filasValidas.length === 3 ? 28 : (filasValidas.length === 2 ? 42 : 0);

  const availW = A4_W - sideMargen * 2;
  const colW = (availW - colGap) / 2; // ~260.6 pt
  const labelH = mostrarEtiquetas ? 14 : 0;
  const availH = A4_H - topReservado - bottomMargen;

  const maxCardHByRows = (availH - rowGap * (filasValidas.length - 1)) / filasValidas.length - labelH;
  const cardAspect = 85.6 / 53.98;
  const maxCardW = filasValidas.length === 1 ? Math.min(colW, 275) : Math.min(colW, 258);
  const cardH = Math.min(maxCardHByRows, maxCardW / cardAspect * (filasValidas.length === 3 ? 1.15 : 1.05));
  const totalBlockH = filasValidas.length * (cardH + labelH) + (filasValidas.length - 1) * rowGap;
  const startTopY = A4_H - topReservado - Math.max(0, (availH - totalBlockH) / 2);

  for (let i = 0; i < filasValidas.length; i++) {
    const fila = filasValidas[i];
    const rowTopY = startTopY - i * (cardH + labelH + rowGap);
    if (mostrarEtiquetas && fila.etiqueta) {
      const etq = limpiarParaWinAnsi(fila.etiqueta).toUpperCase();
      page.drawText(etq, {
        x: sideMargen + 2,
        y: rowTopY - 9,
        size: 7.5,
        font: fontBold,
        color: rgb(0.32, 0.36, 0.44)
      });
    }
    const cardY = rowTopY - labelH - cardH;
    const imgAnv = await embeberImagen(pdfDoc, fila.anverso);
    const imgRev = await embeberImagen(pdfDoc, fila.reverso);
    if (imgAnv) dibujarEnCaja(page, imgAnv, sideMargen, cardY, colW, cardH);
    if (imgRev) dibujarEnCaja(page, imgRev, sideMargen + colW + colGap, cardY, colW, cardH);
  }

  if (membrete) {
    dibujarBandaMembrete(page, fontBold, rgb, membrete);
  }
  return page;
}

/**
 * Añade una hoja A4 de Seguro Social Campesino (SSC) fiel al ejemplo oficial:
 *   Arriba (2 cols): Carnet SSC Anverso | Carnet SSC Reverso (vertical)
 *   Abajo: Comprobante / Factura de pago SSC (horizontal)
 */
export async function agregarHojaSscAPdf(pdfDoc, { carnetAnverso, carnetReverso, comprobantePago } = {}, { membrete = '', lib } = {}) {
  if (!carnetAnverso && !carnetReverso && !comprobantePago) return null;
  const { StandardFonts, rgb } = lib || await asegurarPdfLib();
  const page = pdfDoc.addPage([A4_W, A4_H]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const topReservado = membrete ? FRANJA_MEMBRETE_H + 22 : 42;
  const bottomMargen = 36;
  const sideMargen = 36;
  const colGap = 24;
  const rowGap = 28;
  const availW = A4_W - sideMargen * 2;
  const availH = A4_H - topReservado - bottomMargen;

  const hasCarnet = Boolean(carnetAnverso || carnetReverso);
  const hasComp = Boolean(comprobantePago);

  const topBoxH = hasCarnet ? (hasComp ? availH * 0.57 : availH) : 0;
  const botBoxH = hasComp ? (hasCarnet ? availH - topBoxH - rowGap : availH) : 0;

  if (hasCarnet) {
    const colW = (availW - colGap) / 2;
    const carnetY = A4_H - topReservado - topBoxH;
    const imgAnv = await embeberImagen(pdfDoc, carnetAnverso);
    const imgRev = await embeberImagen(pdfDoc, carnetReverso);
    if (imgAnv) dibujarEnCaja(page, imgAnv, sideMargen, carnetY, colW, topBoxH);
    if (imgRev) dibujarEnCaja(page, imgRev, sideMargen + colW + colGap, carnetY, colW, topBoxH);
  }

  if (hasComp) {
    const imgComp = await embeberImagen(pdfDoc, comprobantePago);
    if (imgComp) {
      const compY = bottomMargen;
      const compW = Math.min(availW, 430);
      const compX = sideMargen + (hasCarnet ? 0 : (availW - compW) / 2);
      dibujarEnCaja(page, imgComp, compX, compY, compW, botBoxH);
    }
  }

  if (membrete) {
    dibujarBandaMembrete(page, fontBold, rgb, membrete);
  }
  return page;
}

/**
 * Embebe un PDF externo (posiblemente escaneado con /Rotate 90/270 o tamaño Carta/Oficio)
 * normalizándolo en páginas A4 con una franja blanca limpia arriba (~24 pt) para el membrete,
 * evitando tapar jamás firmas, sellos o encabezados.
 */
export async function agregarPdfNormalizadoAPdf(destDoc, pdfBytes, { membrete = '', lib } = {}) {
  const { PDFDocument, StandardFonts, rgb, degrees } = lib || await asegurarPdfLib();
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const fontBold = await destDoc.embedFont(StandardFonts.HelveticaBold);
  const srcPages = srcDoc.getPages();
  const embeddedPages = await destDoc.embedPages(srcPages);

  for (let i = 0; i < srcPages.length; i++) {
    const srcPage = srcPages[i];
    const emb = embeddedPages[i];
    const rotRaw = srcPage.getRotation()?.angle || 0;
    const rot = ((rotRaw % 360) + 360) % 360;
    const esRot90o270 = rot === 90 || rot === 270;
    const box = (typeof srcPage.getCropBox === 'function' ? srcPage.getCropBox() : null) || srcPage.getMediaBox();
    const rawW = box.width || srcPage.getWidth();
    const rawH = box.height || srcPage.getHeight();
    const visW = esRot90o270 ? rawH : rawW;
    const visH = esRot90o270 ? rawW : rawH;
    const esApaisado = visW > visH * 1.1;

    const outW = esApaisado ? A4_H : A4_W;
    const outH = esApaisado ? A4_W : A4_H;
    const page = destDoc.addPage([outW, outH]);

    const topPad = membrete ? FRANJA_MEMBRETE_H + 6 : 8;
    const availW = outW - 16;
    const availH = outH - topPad - 8;
    const scale = Math.min(availW / visW, availH / visH);
    const drawVisW = visW * scale;
    const drawVisH = visH * scale;
    const offsetX = 8 + (availW - drawVisW) / 2;
    const offsetY = 8 + (availH - drawVisH) / 2;

    if (rot === 0) {
      page.drawPage(emb, {
        x: offsetX,
        y: offsetY,
        width: rawW * scale,
        height: rawH * scale
      });
    } else if (rot === 90) {
      page.drawPage(emb, {
        x: offsetX + drawVisW,
        y: offsetY,
        width: rawW * scale,
        height: rawH * scale,
        rotate: degrees(90)
      });
    } else if (rot === 180) {
      page.drawPage(emb, {
        x: offsetX + drawVisW,
        y: offsetY + drawVisH,
        width: rawW * scale,
        height: rawH * scale,
        rotate: degrees(180)
      });
    } else if (rot === 270) {
      page.drawPage(emb, {
        x: offsetX,
        y: offsetY + drawVisH,
        width: rawW * scale,
        height: rawH * scale,
        rotate: degrees(270)
      });
    }

    if (membrete) {
      dibujarBandaMembrete(page, fontBold, rgb, membrete);
    }
  }
}

export async function agregarImagenPaginaA4(destDoc, imgRef, { membrete = '', lib } = {}) {
  const { StandardFonts, rgb } = lib || await asegurarPdfLib();
  const img = await embeberImagen(destDoc, imgRef);
  if (!img) return null;
  const fontBold = await destDoc.embedFont(StandardFonts.HelveticaBold);
  const esApaisado = img.width > img.height * 1.15;
  const outW = esApaisado ? A4_H : A4_W;
  const outH = esApaisado ? A4_W : A4_H;
  const page = destDoc.addPage([outW, outH]);
  const topPad = membrete ? FRANJA_MEMBRETE_H + 10 : 18;
  dibujarEnCaja(page, img, 18, 18, outW - 36, outH - topPad - 18);
  if (membrete) {
    dibujarBandaMembrete(page, fontBold, rgb, membrete);
  }
  return page;
}

/**
 * Crea un PDF desde un texto plano (ej. Certificado de Calificación IESS pegado) como respaldo limpio.
 */
export async function agregarTextoCertificadoAPdf(destDoc, texto, { membrete = '', lib } = {}) {
  const { StandardFonts, rgb } = lib || await asegurarPdfLib();
  const src = limpiarParaWinAnsi(String(texto || '')).trim();
  if (!src) return null;
  const page = destDoc.addPage([A4_W, A4_H]);
  const fontReg = await destDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await destDoc.embedFont(StandardFonts.HelveticaBold);

  let y = A4_H - (membrete ? FRANJA_MEMBRETE_H + 40 : 54);
  page.drawText('CERTIFICADO DE CALIFICACION DE ATENCION IESS (TEXTO COPIADO)', {
    x: 42,
    y,
    size: 11,
    font: fontBold,
    color: rgb(0.05, 0.25, 0.55)
  });
  y -= 22;

  for (const lineaRaw of src.split('\n')) {
    const ln = lineaRaw.trim();
    if (!ln) { y -= 8; continue; }
    if (y < 48) break;
    let cur = ln.slice(0, 110);
    page.drawText(cur, {
      x: 42,
      y,
      size: 9.5,
      font: /^[A-ZÁÉÍÓÚÑ\s]{4,}:?$/.test(ln) ? fontBold : fontReg,
      color: rgb(0.12, 0.12, 0.14)
    });
    y -= 14;
  }

  if (membrete) {
    dibujarBandaMembrete(page, fontBold, rgb, membrete);
  }
  return page;
}

async function agregarArchivoAdjuntoAPdf(destDoc, adjunto, opts) {
  if (!adjunto) return;
  if (adjunto.tipo === 'imgs' && Array.isArray(adjunto.pages)) {
    for (const pg of adjunto.pages) {
      if (pg && (pg.dataUrl || pg.bytes)) {
        await agregarImagenPaginaA4(destDoc, pg.dataUrl || pg, opts);
      }
    }
    return;
  }
  const esPdf = adjunto.tipo === 'pdf' || String(adjunto.mime || '').includes('pdf');
  if (esPdf && adjunto.bytes) {
    await agregarPdfNormalizadoAPdf(destDoc, adjunto.bytes, opts);
  } else if (adjunto.dataUrl || adjunto.bytes) {
    await agregarImagenPaginaA4(destDoc, adjunto.dataUrl || adjunto, opts);
  }
}

/**
 * Compila un PDF de Derivación completo o individual (ej. solo REFERENCIA, solo EPICRISIS, solo PRELACION).
 * Orden por defecto: 053 -> Epicrisis -> Cédulas -> Carnet y Pago SSC -> Certificado de calificación IESS.
 * Retorna { bytes, blob?, fileName, pageCount }.
 */
export async function compilarPdfDerivacion(opciones = {}, pdfLibOverride = null) {
  const lib = pdfLibOverride || await asegurarPdfLib();
  const { PDFDocument } = lib;
  const pdfDoc = await PDFDocument.create();

  const nombrePx = opciones.nombrePaciente || 'PACIENTE';
  const fechaIso = normalizarFechaISO(opciones.fechaActualizacion) || opciones.fechaActualizacion || new Date().toISOString().slice(0, 10);
  const fechasPorTipo = opciones.fechasPorTipo || {};
  const fechaDe = (tipo) => normalizarFechaISO(fechasPorTipo[tipo]) || fechaIso;
  const membretar = opciones.membretar !== false;
  const tipoSalida = opciones.tipoSalida || 'PRELACION';
  const mb = (tipo) => (membretar ? construirMembreteDerivacion(nombrePx, tipo, fechaDe(tipo)) : '');

  const orden = Array.isArray(opciones.secciones) && opciones.secciones.length > 0
    ? opciones.secciones
    : ['referencia053', 'epicrisis', 'cedulas', 'ssc', 'calificacion'];

  for (const sec of orden) {
    // Solo 053 (REFERENCIA) y Epicrisis (EPICRISIS) llevan membrete superior.
    // Cédulas, Carnet/Pago SSC y Calificación IESS van limpias sin membrete ni palabra PRELACION.
    if (sec === 'cedulas' && Array.isArray(opciones.filasCedulas) && opciones.filasCedulas.some(f => f && (f.anverso || f.reverso))) {
      await agregarHojaCedulasAPdf(pdfDoc, opciones.filasCedulas, {
        membrete: '',
        mostrarEtiquetas: Boolean(opciones.mostrarEtiquetasCedulas),
        lib
      });
    } else if (sec === 'calificacion') {
      if (opciones.calificacionIess) {
        await agregarArchivoAdjuntoAPdf(pdfDoc, opciones.calificacionIess, { membrete: '', lib });
      } else if (opciones.calificacionIessTexto) {
        await agregarTextoCertificadoAPdf(pdfDoc, opciones.calificacionIessTexto, { membrete: '', lib });
      }
    } else if (sec === 'ssc' && opciones.ssc) {
      await agregarHojaSscAPdf(pdfDoc, opciones.ssc, { membrete: '', lib });
    } else if (sec === 'referencia053' && opciones.referencia053) {
      await agregarArchivoAdjuntoAPdf(pdfDoc, opciones.referencia053, { membrete: mb('REFERENCIA'), lib });
    } else if (sec === 'epicrisis' && opciones.epicrisis) {
      await agregarArchivoAdjuntoAPdf(pdfDoc, opciones.epicrisis, { membrete: mb('EPICRISIS'), lib });
    } else if (sec === 'rx' && opciones.rx) {
      await agregarArchivoAdjuntoAPdf(pdfDoc, opciones.rx, { membrete: mb('RX'), lib });
    } else if (sec === 'ekg' && opciones.ekg) {
      await agregarArchivoAdjuntoAPdf(pdfDoc, opciones.ekg, { membrete: mb('EKG'), lib });
    } else if (sec === 'imagen' && opciones.imagen) {
      await agregarArchivoAdjuntoAPdf(pdfDoc, opciones.imagen, { membrete: mb('IMAGEN'), lib });
    }
  }

  const pageCount = pdfDoc.getPageCount();
  if (pageCount === 0) {
    throw new Error('No hay documentos cargados para generar el PDF.');
  }
  const bytes = await pdfDoc.save();
  const fileName = construirNombreAdjuntoDerivacion(nombrePx, tipoSalida, fechaDe(tipoSalida), 'pdf');
  const blob = typeof Blob !== 'undefined' ? new Blob([bytes], { type: 'application/pdf' }) : null;
  return { bytes, blob, fileName, pageCount };
}
