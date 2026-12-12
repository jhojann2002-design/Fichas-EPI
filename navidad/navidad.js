// ==========================================================================
// AMBIENTE NAVIDEÑO ELEGANTE & FESTIVO (SOLO DICIEMBRE)
// Fácil de quitar en enero: basta borrar las 2 líneas de navidad/ en index.html
// ==========================================================================

function crearGuirnaldaPino() {
  if (document.querySelector('.navidad-guirnalda-wrap')) return;
  const header = document.querySelector('.glass-header');
  if (!header || !header.parentNode) return;

  const wrap = document.createElement('div');
  wrap.className = 'navidad-guirnalda-wrap';
  wrap.setAttribute('aria-hidden', 'true');

  // Segmentos repetibles de guirnalda de pino con esferas y luces cálidas
  const segmentos = 10;
  let inner = '';
  for (let i = 0; i < segmentos; i++) {
    const x = i * 140;
    const delayCls = ['d1', 'd2', 'd3', 'd4'][i % 4];
    const orbColor = i % 2 === 0 ? '#e53935' : '#ffb300';
    const bulbColor = i % 3 === 0 ? '#ffd54f' : (i % 3 === 1 ? '#ff5252' : '#69f0ae');
    inner += `
      <g transform="translate(${x},0)">
        <path d="M0,4 Q35,16 70,5 Q105,16 140,4" fill="none" stroke="#1b5e20" stroke-width="7" stroke-linecap="round"/>
        <path d="M0,3 Q35,15 70,4 Q105,15 140,3" fill="none" stroke="#2e7d32" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 4"/>
        <circle cx="35" cy="18" r="5.5" fill="${orbColor}" stroke="#fff3e0" stroke-width="0.8"/>
        <circle cx="105" cy="17" r="4.5" fill="${i % 2 === 0 ? '#ffd54f' : '#e53935'}" stroke="#fff3e0" stroke-width="0.8"/>
        <circle class="nav-luz ${delayCls}" cx="70" cy="10" r="3.5" fill="${bulbColor}" style="color:${bulbColor};"/>
        <circle class="nav-luz d2" cx="14" cy="9" r="2.8" fill="#ffd54f" style="color:#ffd54f;"/>
      </g>
    `;
  }

  wrap.innerHTML = `<svg class="navidad-guirnalda-svg" viewBox="0 0 1400 32" preserveAspectRatio="none">${inner}</svg>`;
  header.insertAdjacentElement('afterend', wrap);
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

function crearAceboTarjetas() {
  const card = document.getElementById('cardEstablecimiento');
  if (!card || card.querySelector('.navidad-acebo-card')) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'navidad-acebo-card');
  svg.setAttribute('viewBox', '0 0 56 36');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <path d="M28 18 C20 10, 10 10, 6 16 C12 18, 12 24, 8 27 C15 26, 22 24, 28 18 Z" fill="#2e7d32"/>
    <path d="M28 18 C36 10, 46 10, 50 16 C44 18, 44 24, 48 27 C41 26, 34 24, 28 18 Z" fill="#1b5e20"/>
    <circle cx="28" cy="18" r="3.6" fill="#d32f2f"/>
    <circle cx="24" cy="22" r="3.2" fill="#e53935"/>
    <circle cx="32" cy="22" r="3.2" fill="#c62828"/>
  `;
  card.appendChild(svg);
}

function generarSvgArbol(idSuffix) {
  return `
    <svg viewBox="0 0 160 240" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <!-- Tronco -->
      <rect x="68" y="196" width="24" height="32" rx="3" fill="#6d4c41"/>
      <!-- Capas del árbol -->
      <polygon points="80,28 32,96 128,96" fill="#1b5e20"/>
      <polygon points="80,62 22,144 138,144" fill="#2e7d32"/>
      <polygon points="80,104 12,202 148,202" fill="#1b5e20"/>
      <!-- Guirnalda dorada -->
      <path d="M46,84 Q80,98 114,84" fill="none" stroke="#ffd54f" stroke-width="2.5" stroke-dasharray="4 3"/>
      <path d="M34,132 Q80,150 126,132" fill="none" stroke="#ffd54f" stroke-width="2.8" stroke-dasharray="4 3"/>
      <path d="M24,186 Q80,204 136,186" fill="none" stroke="#ffd54f" stroke-width="3" stroke-dasharray="4 3"/>
      <!-- Estrella -->
      <polygon class="nav-estrella-glow" points="80,6 85,19 99,19 88,27 92,40 80,32 68,40 72,27 61,19 75,19" fill="#ffd700" stroke="#fff8e1" stroke-width="1"/>
      <!-- Esferas y luces -->
      <circle cx="72" cy="68" r="5" fill="#e53935"/>
      <circle cx="92" cy="76" r="4.5" fill="#ffb300"/>
      <circle cx="58" cy="116" r="5.5" fill="#ffb300"/>
      <circle cx="98" cy="122" r="5.5" fill="#e53935"/>
      <circle cx="78" cy="108" r="4.5" fill="#4fc3f7"/>
      <circle cx="48" cy="172" r="6" fill="#e53935"/>
      <circle cx="82" cy="166" r="5.5" fill="#ffb300"/>
      <circle cx="114" cy="176" r="6" fill="#e53935"/>
      <circle class="nav-luz d1" cx="62" cy="86" r="3.2" fill="#fff176" style="color:#fff176;"/>
      <circle class="nav-luz d2" cx="84" cy="134" r="3.4" fill="#ff8a80" style="color:#ff8a80;"/>
      <circle class="nav-luz d3" cx="66" cy="186" r="3.4" fill="#80d8ff" style="color:#80d8ff;"/>
      <circle class="nav-luz d4" cx="102" cy="154" r="3.2" fill="#fff176" style="color:#fff176;"/>
      <!-- Regalos en la base -->
      <rect x="24" y="210" width="28" height="24" rx="3" fill="#d32f2f"/>
      <rect x="35" y="210" width="6" height="24" fill="#ffd54f"/>
      <rect x="24" y="219" width="28" height="5" fill="#ffd54f"/>
      <rect x="108" y="214" width="26" height="20" rx="3" fill="#0288d1"/>
      <rect x="118" y="214" width="6" height="20" fill="#ff5252"/>
      <rect x="108" y="221" width="26" height="4.5" fill="#ff5252"/>
    </svg>
  `;
}

function crearArbolesNavidad() {
  if (document.querySelector('.navidad-arbol-corner')) return;

  const izq = document.createElement('div');
  izq.className = 'navidad-arbol-corner izq';
  izq.setAttribute('aria-hidden', 'true');
  izq.innerHTML = generarSvgArbol('izq');

  const der = document.createElement('div');
  der.className = 'navidad-arbol-corner der';
  der.setAttribute('aria-hidden', 'true');
  der.innerHTML = generarSvgArbol('der');

  document.body.appendChild(izq);
  document.body.appendChild(der);
}

function crearNieve() {
  if (document.getElementById('navidad-snow-layer')) return;
  const layer = document.createElement('div');
  layer.id = 'navidad-snow-layer';
  layer.setAttribute('aria-hidden', 'true');

  const simbolos = ['❄', '❅', '•'];
  const total = window.innerWidth < 600 ? 12 : 20;

  for (let i = 0; i < total; i++) {
    const copo = document.createElement('span');
    copo.className = 'navidad-copo';
    copo.textContent = simbolos[i % simbolos.length];
    copo.style.left = `${(Math.random() * 98).toFixed(1)}vw`;
    copo.style.fontSize = `${(9 + Math.random() * 10).toFixed(0)}px`;
    copo.style.opacity = `${(0.4 + Math.random() * 0.45).toFixed(2)}`;
    copo.style.animationDuration = `${(9 + Math.random() * 9).toFixed(1)}s`;
    copo.style.animationDelay = `${(-Math.random() * 12).toFixed(1)}s`;
    layer.appendChild(copo);
  }
  document.body.appendChild(layer);
}

function abrirModalNavidad() {
  if (document.getElementById('modalNavidadOverlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'modalNavidadOverlay';
  overlay.innerHTML = `
    <div class="navidad-modal-card" role="dialog" aria-modal="true" aria-label="Saludo de Navidad">
      <div class="navidad-modal-banner">
        <button type="button" class="navidad-modal-close" aria-label="Cerrar">✕</button>
        <h4>🎅 ¡Feliz Navidad! Y por favor… ¡No me HO-HO-HOdan! 🎄</h4>
      </div>
      <div class="navidad-elfos-stage">
        <img src="./navidad/elfos.png" alt="Equipo de elfos en turno de Navidad">
      </div>
    </div>
  `;

  const cerrar = () => {
    overlay.remove();
    try {
      sessionStorage.setItem('navidad_saludo_visto', '1');
    } catch (_) {}
  };

  overlay.querySelector('.navidad-modal-close')?.addEventListener('click', cerrar);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) cerrar();
  });

  document.body.appendChild(overlay);
}

function crearBotonNavidad() {
  if (document.querySelector('.navidad-fab')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'navidad-fab';
  btn.title = 'Ver saludo navideño';
  btn.innerHTML = '<span>🎄</span><span class="d-none d-sm-inline">Feliz Navidad</span>';
  btn.addEventListener('click', abrirModalNavidad);
  document.body.appendChild(btn);
}

function iniciarNavidad() {
  crearGuirnaldaPino();
  crearGorritoHeader();
  crearAceboTarjetas();
  crearArbolesNavidad();
  crearNieve();
  crearBotonNavidad();

  let yaVisto = false;
  try {
    yaVisto = sessionStorage.getItem('navidad_saludo_visto') === '1';
  } catch (_) {}

  if (!yaVisto) {
    setTimeout(abrirModalNavidad, 450);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarNavidad);
} else {
  iniciarNavidad();
}
