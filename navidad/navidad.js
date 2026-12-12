// ==========================================================================
// DETALLES NAVIDEÑOS SUTILES (SOLO DICIEMBRE)
// Fácil de quitar en enero: basta borrar las 2 líneas de navidad/ en index.html
// ==========================================================================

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

  // 1. Establecimiento de Salud (acebo)
  insertarSvgDetalle(document.getElementById('cardEstablecimiento'), 'navidad-detalle-esquina', '0 0 56 36', svgAcebo);

  // 2. Identificación / Datos del Paciente (esferita discreta)
  insertarSvgDetalle(document.getElementById('cardIdentificacion'), 'navidad-detalle-esquina', '0 0 40 32', svgEsfera);

  // 3. Tarjeta Universal de SPPAT (campanita)
  const sppatUniv = document.querySelector('#contenedorSppat .sppat-universal-card');
  insertarSvgDetalle(sppatUniv, 'navidad-detalle-esquina', '0 0 36 28', svgCampana);

  // 4. Primera tarjeta de Epicrisis (acebo)
  const epiCard = document.querySelector('#contenedorEpicrisis .apple-card');
  insertarSvgDetalle(epiCard, 'navidad-detalle-esquina', '0 0 56 36', svgAcebo);
}

function crearNieve() {
  if (document.getElementById('navidad-snow-layer')) return;
  const layer = document.createElement('div');
  layer.id = 'navidad-snow-layer';
  layer.setAttribute('aria-hidden', 'true');

  const simbolos = ['❄', '❅', '•'];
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

function crearFotoFinalNavidad() {
  if (document.getElementById('navidad-bottom-banner')) return;
  const actions = document.querySelector('.action-buttons-container');
  if (!actions) return;

  const box = document.createElement('div');
  box.id = 'navidad-bottom-banner';
  box.innerHTML = `
    <div class="navidad-bottom-texto">
      <div class="navidad-bottom-titulo">🎄 ¡FELIZ NAVIDAD! 🎅</div>
      <div class="navidad-bottom-sub">✨ ¡No me HO-HO-HO dan! ✨</div>
    </div>
    <img src="./navidad/elfos.png" alt="¡Feliz Navidad! ¡No me HO-HO-HO dan!" loading="lazy">
  `;
  actions.insertAdjacentElement('afterend', box);
}

function iniciarNavidad() {
  crearGorritoHeader();
  crearPequenosDetalles();
  crearNieve();
  crearFotoFinalNavidad();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarNavidad);
} else {
  iniciarNavidad();
}
