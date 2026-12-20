// ==========================================================================
// DETALLES NAVIDEÑOS SUTILES (SOLO DICIEMBRE)
// Fácil de quitar en enero: basta borrar las 2 líneas de navidad/ en index.html
// ==========================================================================

function crearGuirnaldaLedFina() {
  if (document.querySelector('.navidad-led-strip')) return;
  const header = document.querySelector('.glass-header');
  if (!header || !header.parentNode) return;

  const strip = document.createElement('div');
  strip.className = 'navidad-led-strip';
  strip.setAttribute('aria-hidden', 'true');

  const count = window.innerWidth < 600 ? 18 : 34;
  for (let i = 0; i < count; i++) {
    const bulb = document.createElement('span');
    bulb.className = `navidad-led-bulb c${(i % 4) + 1}`;
    strip.appendChild(bulb);
  }
  header.insertAdjacentElement('afterend', strip);
}

function crearGorritoHeader() {
  const btns = document.querySelectorAll('.form-title-btn, .btn-mobile-title-switcher');
  btns.forEach((btn) => {
    if (btn.querySelector('.navidad-gorrito-header')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'navidad-gorrito-header');
    svg.setAttribute('viewBox', '0 0 40 40');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `
      <path d="M8 27 C10 13, 21 6, 33 13 C28 16, 28 22, 29 27 Z" fill="#d32f2f"/>
      <rect x="6" y="25" width="25" height="6.5" rx="3.2" fill="#ffffff" stroke="#e5e7eb" stroke-width="0.8"/>
      <circle cx="34" cy="14" r="3.8" fill="#ffffff" stroke="#e5e7eb" stroke-width="0.8"/>
    `;
    btn.appendChild(svg);
  });
}

function insertarSvgDetalle(parent, clase, viewBox, innerSvg) {
  if (!parent || parent.querySelector(`.${clase.split(' ')[0]}`)) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', clase);
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = innerSvg;
  parent.appendChild(svg);
}

function crearPequenosDetalles() {
  const svgAcebo = `
    <path d="M28 18 C20 10, 10 10, 6 16 C12 18, 12 24, 8 27 C15 26, 22 24, 28 18 Z" fill="#2e7d32"/>
    <path d="M28 18 C36 10, 46 10, 50 16 C44 18, 44 24, 48 27 C41 26, 34 24, 28 18 Z" fill="#1b5e20"/>
    <circle cx="28" cy="18" r="3.6" fill="#d32f2f"/>
    <circle cx="24" cy="22" r="3.2" fill="#e53935"/>
    <circle cx="32" cy="22" r="3.2" fill="#c62828"/>
  `;

  const svgEsfera = `
    <line x1="20" y1="0" x2="20" y2="7" stroke="#ffd54f" stroke-width="2"/>
    <rect x="16" y="6" width="8" height="4" rx="1.2" fill="#ffb300"/>
    <circle cx="20" cy="19" r="9" fill="#d32f2f"/>
    <path d="M13 17 Q20 22 27 17" fill="none" stroke="#ffd54f" stroke-width="1.8"/>
    <circle cx="17" cy="15" r="2" fill="rgba(255,255,255,0.45)"/>
  `;

  const svgCampana = `
    <path d="M18 4 C12 4, 9 10, 8 18 L5 22 L31 22 L28 18 C27 10, 24 4, 18 4 Z" fill="#ffb300"/>
    <circle cx="18" cy="23.5" r="2.8" fill="#d32f2f"/>
    <path d="M14 5 Q18 2 22 5" fill="none" stroke="#2e7d32" stroke-width="2.5" stroke-linecap="round"/>
  `;

  insertarSvgDetalle(document.getElementById('cardEstablecimiento'), 'navidad-detalle-esquina', '0 0 56 36', svgAcebo);
  insertarSvgDetalle(document.getElementById('cardIdentificacion'), 'navidad-detalle-esquina', '0 0 40 32', svgEsfera);
  insertarSvgDetalle(document.querySelector('#contenedorSppat .sppat-universal-card'), 'navidad-detalle-esquina', '0 0 36 28', svgCampana);
  insertarSvgDetalle(document.querySelector('#contenedorEpicrisis .apple-card'), 'navidad-detalle-esquina', '0 0 56 36', svgAcebo);
}

function crearNieve() {
  if (document.getElementById('navidad-snow-layer')) return;
  const layer = document.createElement('div');
  layer.id = 'navidad-snow-layer';
  layer.setAttribute('aria-hidden', 'true');

  const simbolos = ['•', '◦', '•'];
  const total = window.innerWidth < 600 ? 14 : 24;

  for (let i = 0; i < total; i++) {
    const copo = document.createElement('span');
    copo.className = 'navidad-copo';
    copo.textContent = simbolos[i % simbolos.length];
    copo.style.left = `${(Math.random() * 98).toFixed(1)}vw`;
    copo.style.fontSize = `${(10 + Math.random() * 10).toFixed(0)}px`;
    copo.style.opacity = `${(0.42 + Math.random() * 0.42).toFixed(2)}`;
    copo.style.animationDuration = `${(9 + Math.random() * 9).toFixed(1)}s`;
    copo.style.animationDelay = `${(-Math.random() * 12).toFixed(1)}s`;
    layer.appendChild(copo);
  }
  document.body.appendChild(layer);
}

function crearGiftSvgNavidad() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'navidad-gift-icon');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.marginRight = '5px';
  svg.innerHTML = '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>';
  return svg;
}

function reemplazarIconosGuardadoNavidad(root = document.body) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('#btnSaveCloud svg, #btnGuardarNuevoRx svg, [onclick*="guardar"] svg').forEach((svg) => {
    const parent = svg.closest('button');
    if (!parent || parent.querySelector('.navidad-gift-icon') || svg.dataset.navGiftReplaced === '1') return;
    svg.dataset.navGiftReplaced = '1';
    svg.style.display = 'none';
    svg.insertAdjacentElement('afterend', crearGiftSvgNavidad());
  });
}

let _obsNavidad = null;

function observarIconosGuardado() {
  if (document.body.classList.contains('modo-grinch')) return;
  reemplazarIconosGuardadoNavidad(document.body);
  if (_obsNavidad) return;
  _obsNavidad = new MutationObserver((mutations) => {
    if (document.body.classList.contains('modo-grinch')) return;
    for (const m of mutations) {
      m.addedNodes.forEach((n) => {
        if (n.nodeType === 1) reemplazarIconosGuardadoNavidad(n);
      });
    }
  });
  _obsNavidad.observe(document.body, { childList: true, subtree: true });
}

function activarDecoracionNavidad() {
  if (document.body.classList.contains('modo-grinch')) return;
  crearGuirnaldaLedFina();
  crearGorritoHeader();
  crearPequenosDetalles();
  crearNieve();
  observarIconosGuardado();
  crearFotoFinalNavidad();
}

function crearBotonModoGrinch() {
  if (document.getElementById('btnModoGrinch')) return;
  const themeBtn = document.getElementById('themeToggle');
  if (!themeBtn || !themeBtn.parentNode) return;

  const btn = document.createElement('button');
  btn.id = 'btnModoGrinch';
  btn.type = 'button';
  btn.className = 'btn-grinch-toggle d-none d-md-inline-flex';

  const grinchSvg = `<svg width="20" height="20" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="17" r="11" fill="#52b788" stroke="#1b4332" stroke-width="1.4"/><path d="M9 10 C12 4, 21 3, 25 9 Z" fill="#d32f2f"/><rect x="8" y="8.5" width="17" height="3.5" rx="1.7" fill="#ffffff"/><circle cx="25.5" cy="8.5" r="2.2" fill="#ffffff"/><path d="M10 14 L14 15.5 M22 14 L18 15.5" stroke="#1b4332" stroke-width="1.6" stroke-linecap="round"/><circle cx="12.2" cy="16.8" r="1.6" fill="#ffd60a"/><circle cx="19.8" cy="16.8" r="1.6" fill="#ffd60a"/><path d="M11 21.5 Q16 25 21 21.5" fill="none" stroke="#1b4332" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  const treeSvg = `<svg width="20" height="20" viewBox="0 0 32 32" aria-hidden="true"><polygon points="16,3 9,13 13,13 7,21 12,21 6,27 26,27 20,21 25,21 19,13 23,13" fill="#2d6a4f" stroke="#1b4332" stroke-width="1.2" stroke-linejoin="round"/><rect x="14" y="27" width="4" height="3.5" rx="0.8" fill="#7f4f24"/><polygon points="16,1.5 17,3.5 19,3.8 17.5,5.2 17.9,7.2 16,6.2 14.1,7.2 14.5,5.2 13,3.8 15,3.5" fill="#ffd60a"/><circle cx="15" cy="15" r="1.3" fill="#e63946"/><circle cx="19" cy="20" r="1.3" fill="#ffd60a"/><circle cx="12" cy="24" r="1.3" fill="#e63946"/></svg>`;

  const btnMenu = document.getElementById('btnModoGrinchMenu');
  const iconMenu = document.getElementById('iconGrinchMenu');
  const txtMenu = document.getElementById('txtGrinchMenu');

  const aplicarEstado = (grinchActivo) => {
    document.body.classList.toggle('modo-grinch', grinchActivo);
    btn.classList.toggle('active', grinchActivo);
    btn.innerHTML = grinchActivo ? grinchSvg : treeSvg;
    btn.title = grinchActivo
      ? 'Modo Grinch activo (vista clásica sin nieve). Clic para reactivar Navidad'
      : 'Modo Grinch: apagar nieve y adornos';
    btn.setAttribute('aria-label', btn.title);
    if (btnMenu) {
      btnMenu.classList.toggle('active', grinchActivo);
      if (iconMenu) iconMenu.innerHTML = grinchActivo ? grinchSvg : treeSvg;
      if (txtMenu) txtMenu.textContent = grinchActivo ? 'Modo Grinch (Sin nieve)' : 'Modo Navidad (Activo)';
    }
    try {
      localStorage.setItem('modoGrinch', grinchActivo ? '1' : '0');
    } catch (_) {}
    if (!grinchActivo) {
      activarDecoracionNavidad();
    }
  };

  let inicial = false;
  try {
    inicial = localStorage.getItem('modoGrinch') === '1';
  } catch (_) {}
  aplicarEstado(inicial);

  const toggleGrinch = () => {
    aplicarEstado(!document.body.classList.contains('modo-grinch'));
  };
  btn.addEventListener('click', toggleGrinch);
  if (btnMenu) btnMenu.addEventListener('click', toggleGrinch);

  themeBtn.insertAdjacentElement('afterend', btn);
}

function crearFotoFinalNavidad() {
  if (document.getElementById('navidad-bottom-banner')) return;
  const actions = document.querySelector('.action-buttons-container');
  if (!actions) return;

  const box = document.createElement('div');
  box.id = 'navidad-bottom-banner';
  box.innerHTML = `<img src="./navidad/elfos_navidad.png" alt="¡Feliz Navidad! ¡No me HOHOHO dan!" loading="lazy" decoding="async">`;
  actions.insertAdjacentElement('afterend', box);
}

function iniciarNavidad() {
  crearBotonModoGrinch();
  activarDecoracionNavidad();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarNavidad);
} else {
  iniciarNavidad();
}
