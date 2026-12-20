// js/ui.js

export function enfocarElementoSeguro(elemento) {
  if (!elemento) return;
  const headerOffset = document.querySelector('.glass-header') ? document.querySelector('.glass-header').offsetHeight : 0;
  const acordeon = elemento.closest('.accordion-collapse');
  
  const hacerScroll = () => {
      setTimeout(() => {
          const rect = elemento.getBoundingClientRect();
          const absoluteTop = window.scrollY + rect.top;
          window.scrollTo({ top: Math.max(0, absoluteTop - headerOffset - 20), behavior: 'smooth' });
          
          setTimeout(() => {
              elemento.focus({ preventScroll: true }); 
          }, 150); 
      }, 400); 
  };

  if (acordeon && !acordeon.classList.contains('show')) {
      const bsCollapse = new bootstrap.Collapse(acordeon, { toggle: false });
      bsCollapse.show();
      acordeon.addEventListener('shown.bs.collapse', hacerScroll, { once: true });
  } else {
      hacerScroll();
  }
}

function inferirTituloLoader(msg) {
  const m = String(msg || '').trim();
  if (!m) return 'Cargando...';
  if (/^(generando|compilando|procesando fichas)/i.test(m)) return 'Generando Documento...';
  if (/^subiendo/i.test(m)) return 'Subiendo archivo...';
  if (/^(guardando|sincronizando)/i.test(m)) return 'Guardando...';
  if (/^(verificando|creando cuenta)/i.test(m)) return 'Verificando acceso...';
  if (/^(borrando|eliminando)/i.test(m)) return 'Eliminando...';
  if (/^actualizando/i.test(m)) return 'Actualizando...';
  if (/^(cargando|descargando|buscando)/i.test(m)) return 'Cargando...';
  return 'Procesando...';
}

export function mostrarLoader(msg, tituloExplicito) { 
  const titleEl = document.getElementById('loader-title');
  if (titleEl) titleEl.innerText = tituloExplicito || inferirTituloLoader(msg);
  const txt = document.getElementById('loader-text');
  if (txt) txt.innerText = msg || "Un momento por favor."; 
  const ldr = document.getElementById('loader');
  if (ldr) ldr.style.display = 'flex'; 
}

export function ocultarLoader() { 
  document.documentElement.classList.remove('app-initializing');
  const ldr = document.getElementById('loader');
  if (ldr) ldr.style.display = 'none'; 
}

export function initTheme() {
  const themeToggleBtn = document.getElementById('themeToggle');
  const moonIcon = document.getElementById('moonIcon');
  const sunIcon = document.getElementById('sunIcon');
  const currentTheme = localStorage.getItem('theme') || 'dark';
  
  if (currentTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.setAttribute('data-bs-theme', 'dark');
    if (moonIcon) moonIcon.style.display = 'none'; 
    if (sunIcon) sunIcon.style.display = 'block';
  } else {
    document.documentElement.setAttribute('data-theme', 'light');
    document.documentElement.setAttribute('data-bs-theme', 'light');
  }
  
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      let theme = document.documentElement.getAttribute('data-theme');
      if (theme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'light');
        document.documentElement.setAttribute('data-bs-theme', 'light');
        localStorage.setItem('theme', 'light');
        if (moonIcon) moonIcon.style.display = 'block'; 
        if (sunIcon) sunIcon.style.display = 'none';
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.documentElement.setAttribute('data-bs-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        if (moonIcon) moonIcon.style.display = 'none'; 
        if (sunIcon) sunIcon.style.display = 'block';
      }
    });
  }
}

let _visorPdfBlobUrlActual = '';

export function debeUsarVisorPdf() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const esMovilUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const esTouchPequeno = Boolean(window.matchMedia && window.matchMedia('(max-width: 768px)').matches && navigator.maxTouchPoints > 0);
  return !(esMovilUA || esTouchPequeno);
}

export function abrirVisorPdf(blob, fileName = 'documento.pdf') {
  if (!blob) return;
  const modalEl = document.getElementById('modalVisorPdf');
  const iframeEl = document.getElementById('visorPdfIframe');
  const tituloEl = document.getElementById('visorPdfTitulo');
  const linkAbrir = document.getElementById('linkVisorPdfAbrir');
  const btnDescargar = document.getElementById('btnVisorPdfDescargar');
  const btnImprimir = document.getElementById('btnVisorPdfImprimir');

  if (!modalEl || !iframeEl || typeof bootstrap === 'undefined') {
    const fallbackUrl = URL.createObjectURL(blob);
    window.open(fallbackUrl, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(fallbackUrl), 60000);
    return;
  }

  if (_visorPdfBlobUrlActual) {
    try { URL.revokeObjectURL(_visorPdfBlobUrlActual); } catch (_) {}
    _visorPdfBlobUrlActual = '';
  }

  const blobUrl = URL.createObjectURL(blob);
  _visorPdfBlobUrlActual = blobUrl;

  if (tituloEl) tituloEl.textContent = fileName;
  iframeEl.src = blobUrl;
  if (linkAbrir) linkAbrir.href = blobUrl;

  if (btnDescargar) {
    btnDescargar.onclick = () => {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { try { document.body.removeChild(a); } catch (_) {} }, 500);
    };
  }

  if (btnImprimir) {
    btnImprimir.onclick = () => {
      try {
        const win = iframeEl.contentWindow;
        if (win) {
          win.focus();
          win.print();
          return;
        }
      } catch (_) {}
      window.open(blobUrl, '_blank', 'noopener');
    };
  }

  if (!modalEl.dataset.visorBound) {
    modalEl.dataset.visorBound = '1';
    modalEl.addEventListener('hidden.bs.modal', () => {
      iframeEl.src = 'about:blank';
      if (_visorPdfBlobUrlActual) {
        try { URL.revokeObjectURL(_visorPdfBlobUrlActual); } catch (_) {}
        _visorPdfBlobUrlActual = '';
      }
    });
  }

  bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

if (typeof window !== 'undefined') {
  window.abrirVisorPdf = abrirVisorPdf;
}