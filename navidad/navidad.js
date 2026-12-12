// ==========================================================================
// AMBIENTE NAVIDEÑO (SOLO DICIEMBRE) — FÁCIL DE QUITAR EN ENERO
// ==========================================================================

function crearGuirnalda() {
  if (document.querySelector('.navidad-guirnalda')) return;
  const header = document.querySelector('.glass-header');
  if (!header || !header.parentNode) return;

  const guirnalda = document.createElement('div');
  guirnalda.className = 'navidad-guirnalda';
  guirnalda.setAttribute('aria-hidden', 'true');

  const colores = ['rojo', 'verde', 'dorado', 'azul'];
  const cantidad = window.innerWidth < 600 ? 14 : 26;
  for (let i = 0; i < cantidad; i++) {
    const foco = document.createElement('span');
    foco.className = `navidad-bombillo ${colores[i % colores.length]}`;
    guirnalda.appendChild(foco);
  }
  header.insertAdjacentElement('afterend', guirnalda);
}

function crearNieve() {
  if (document.getElementById('navidad-snow-layer')) return;
  const layer = document.createElement('div');
  layer.id = 'navidad-snow-layer';
  layer.setAttribute('aria-hidden', 'true');

  const simbolos = ['❄', '❅', '❆', '•'];
  const total = window.innerWidth < 600 ? 14 : 24;

  for (let i = 0; i < total; i++) {
    const copo = document.createElement('span');
    copo.className = 'navidad-copo';
    copo.textContent = simbolos[i % simbolos.length];
    copo.style.left = `${(Math.random() * 98).toFixed(1)}vw`;
    copo.style.fontSize = `${(10 + Math.random() * 11).toFixed(0)}px`;
    copo.style.opacity = `${(0.45 + Math.random() * 0.45).toFixed(2)}`;
    copo.style.animationDuration = `${(8 + Math.random() * 9).toFixed(1)}s`;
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
        <p>Modo Guardia Navideña activado ✨</p>
      </div>
      <div class="navidad-modal-fotos">
        <div class="navidad-foto-box">
          <img src="./navidad/elfos.png" alt="Equipo de elfos en turno de Navidad">
        </div>
        <div class="navidad-foto-box meme">
          <img src="./navidad/no_me_hohodan.jpg" alt="No me HO-HO-HOdan">
        </div>
      </div>
      <div class="navidad-modal-footer">
        <div class="navidad-modal-frase">
          Llena tus fichas rápido y sin estrés, que Santa tampoco quiere hacer horas extras en emergencia. 🚑🎁
        </div>
        <button type="button" class="navidad-btn-entrar">¡A trabajar, elfos! 🎄</button>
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
  overlay.querySelector('.navidad-btn-entrar')?.addEventListener('click', cerrar);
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
  crearGuirnalda();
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
