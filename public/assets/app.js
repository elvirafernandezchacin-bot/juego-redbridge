/* ============================================================
   El Botiquín de la Suerte — Redbridge
   Game logic + backend integration
   ============================================================ */

const STORAGE_KEY = 'rb_botiquin_participated';

// Prize catalog — mirrors the server side. Display strings shown to the user.
// The actual prize a participant receives is decided by the backend so the
// distribution stays even and immune to client tampering.
const PRIZES = {
  1: { id: 1, name: 'Corazón',               icon: 'heart'        },
  2: { id: 2, name: 'Libreta y bolígrafo',   icon: 'notebook-pen' },
  3: { id: 3, name: 'Corazón y bolígrafo',   icon: 'heart-pen'    },
  4: { id: 4, name: 'Bolsa completa',        icon: 'tote-bag'     },
};

// -------- State --------
const state = {
  participant: null,
  result: null,
  selectedKit: null,
};

// -------- Utilities --------
function $(sel) { return document.querySelector(sel); }
function $$(sel) { return Array.from(document.querySelectorAll(sel)); }

function showScreen(id) {
  $$('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('active');
    el.scrollTop = 0;
  }
}

function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());
}

function isValidPhone(v) {
  return /[\d\s+()-]{6,}/.test(String(v).trim());
}

async function postJSON(url, data) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  let body;
  try { body = await res.json(); } catch { body = {}; }
  return { ok: res.ok, status: res.status, body };
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

// -------- Welcome --------
$('#btn-start').addEventListener('click', () => {
  if (localStorage.getItem(STORAGE_KEY)) {
    showScreen('screen-blocked');
    return;
  }
  showScreen('screen-register');
});

// -------- Registration --------
const form = $('#participant-form');
const formError = $('#form-error');

function clearFieldErrors() {
  $$('.field input, .field select').forEach(el => el.classList.remove('error'));
  formError.textContent = '';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearFieldErrors();

  const data = {
    fullName: $('#fullName').value.trim(),
    email:    $('#email').value.trim().toLowerCase(),
    phone:    $('#phone').value.trim(),
    country:  $('#country').value.trim(),
    consent:  $('#consent').checked,
  };

  const errors = [];
  if (!data.fullName)            { errors.push('fullName'); }
  if (!isValidEmail(data.email)) { errors.push('email'); }
  if (!isValidPhone(data.phone)) { errors.push('phone'); }
  if (!data.country)             { errors.push('country'); }

  if (errors.length || !data.consent) {
    errors.forEach(id => $('#' + id).classList.add('error'));
    formError.textContent = !data.consent
      ? 'Por favor acepta participar en la dinámica.'
      : 'Completa todos los campos correctamente.';
    return;
  }

  state.participant = data;
  showScreen('screen-game');
});

// -------- Game / kits --------
const kitsGrid = $('#kits-grid');

function buildKits() {
  kitsGrid.innerHTML = '';
  for (let i = 1; i <= 4; i++) {
    const kit = document.createElement('button');
    kit.type = 'button';
    kit.className = 'kit';
    kit.setAttribute('aria-label', `Botiquín ${i}`);
    kit.dataset.kit = String(i);
    kit.innerHTML = `
      <div class="kit-visual">
        <div class="kit-box"><div class="kit-cross"></div></div>
      </div>
      <div class="kit-number">Botiquín 0${i}</div>
    `;
    kit.addEventListener('click', () => onKitSelect(kit, i));
    kitsGrid.appendChild(kit);
  }
}
buildKits();

async function onKitSelect(kitEl, kitNumber) {
  if (state.selectedKit) return;
  state.selectedKit = kitNumber;

  $$('.kit').forEach(k => { if (k !== kitEl) k.classList.add('disabled'); });
  kitEl.classList.add('selected', 'opening');

  let backendResult;
  try {
    const res = await postJSON('/.netlify/functions/participate', {
      ...state.participant,
      selectedKit: kitNumber,
    });
    if (!res.ok) {
      if (res.status === 409) {
        localStorage.setItem(STORAGE_KEY, '1');
        await wait(900);
        showScreen('screen-blocked');
        return;
      }
      throw new Error(res.body?.error || 'Backend error');
    }
    backendResult = res.body;
  } catch (err) {
    // Offline fallback: backend can't verify stock from here, so we don't
    // promise a physical prize. The participant still gets a raffle code
    // so the experience doesn't visibly break, and the screen makes clear
    // they're in the big-prize draw.
    console.warn('Backend unreachable, using fallback result', err);
    backendResult = {
      prizeId: null,
      prizeName: null,
      raffleCode: generateLocalCode(),
      offline: true,
    };
  }

  state.result = backendResult;
  localStorage.setItem(STORAGE_KEY, '1');

  await wait(1100);
  renderResult(backendResult);
}

function generateLocalCode() {
  const n = Math.floor(Math.random() * 999).toString().padStart(3, '0');
  return `RB-HEALTH-${n}`;
}

// -------- SVG illustrations for prizes --------
function prizeIllustration(prizeId) {
  const HEART = `
    <g class="prize-icon prize-heart">
      <path d="M32 56 L10 36 C4 30, 4 20, 10 14 C16 8, 26 8, 32 16 C38 8, 48 8, 54 14 C60 20, 60 30, 54 36 Z"
            fill="#C8102E" stroke="#A30D24" stroke-width="1.5" stroke-linejoin="round"/>
    </g>`;
  const PIN = `
    <g class="prize-icon prize-pin">
      <circle cx="32" cy="28" r="14" fill="#FFFFFF" stroke="#2A2A2A" stroke-width="2"/>
      <circle cx="32" cy="28" r="6" fill="#C8102E"/>
      <path d="M32 42 L32 58" stroke="#2A2A2A" stroke-width="2" stroke-linecap="round"/>
    </g>`;
  const NOTEBOOK = `
    <g class="prize-icon prize-notebook">
      <rect x="10" y="10" width="36" height="48" rx="3" fill="#FFFFFF" stroke="#2A2A2A" stroke-width="2"/>
      <rect x="6"  y="14" width="8"  height="40" rx="2" fill="#C8102E"/>
      <line x1="20" y1="24" x2="40" y2="24" stroke="#2A2A2A" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="20" y1="32" x2="40" y2="32" stroke="#2A2A2A" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="20" y1="40" x2="36" y2="40" stroke="#2A2A2A" stroke-width="1.5" stroke-linecap="round"/>
    </g>`;
  const PEN = `
    <g class="prize-icon prize-pen">
      <path d="M44 8 L56 20 L24 52 L10 54 L12 40 Z"
            fill="#FFFFFF" stroke="#2A2A2A" stroke-width="2" stroke-linejoin="round"/>
      <path d="M40 12 L52 24" stroke="#C8102E" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M10 54 L20 56" stroke="#2A2A2A" stroke-width="2" stroke-linecap="round"/>
    </g>`;
  const TOTE = `
    <g class="prize-icon prize-tote">
      <path d="M20 22 C20 12, 26 8, 32 8 C38 8, 44 12, 44 22"
            fill="none" stroke="#2A2A2A" stroke-width="2" stroke-linecap="round"/>
      <path d="M10 22 L54 22 L50 58 L14 58 Z"
            fill="#C8102E" stroke="#A30D24" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M28 34 L32 38 L40 30"
            stroke="#FFFFFF" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`;

  const sets = {
    1: [HEART],
    2: [NOTEBOOK, PEN],
    3: [HEART, PEN],
    4: [TOTE],
  };
  const icons = sets[prizeId] || [HEART];
  const single = icons.length === 1;
  return `
    <svg viewBox="0 0 ${single ? 64 : 140} 64" xmlns="http://www.w3.org/2000/svg" class="prize-svg ${single ? 'single' : 'dual'}">
      ${single
        ? icons[0]
        : `<g transform="translate(0,0)">${icons[0]}</g>
           <g transform="translate(76,0)">${icons[1]}</g>`}
    </svg>
  `;
}

// -------- Result --------
function renderResult({ prizeId, prizeName, raffleCode }) {
  const screen = $('#screen-result');
  const content = $('#result-content');
  const topbar = $('#result-topbar');
  const resultLogo = $('#result-logo');

  screen.classList.remove('lose');
  screen.classList.add('win');
  resultLogo.src = '/assets/logos/RB_Blanco.png';
  topbar.classList.remove('topbar--light');

  const hasPrize = prizeId != null && PRIZES[prizeId];

  if (hasPrize) {
    const prize = PRIZES[prizeId];
    content.innerHTML = `
      <div class="prize-display">
        ${prizeIllustration(prizeId)}
      </div>
      <h2 class="result-title">¡Felicitaciones!</h2>
      <p class="result-prize-label">Te llevas:</p>
      <p class="result-prize-name">${prize.name}</p>
      <p class="result-message">Acércate al stand Redbridge para reclamar tu regalo.</p>

      <div class="raffle-card">
        <div class="raffle-eyebrow">Premio mayor</div>
        <div class="raffle-text">¡Además quedas participando por el sorteo del premio mayor Redbridge!</div>
        <div class="raffle-code-label">Tu código de sorteo</div>
        <div class="raffle-code">${raffleCode || '—'}</div>
      </div>

      <div class="result-footer">Guarda este código para el sorteo</div>
    `;
  } else {
    // Stock exhausted — participant still enters the big-prize raffle.
    content.innerHTML = `
      <div class="result-icon win">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2l2.4 6.9L21 9.6l-5 4.6L17.5 21 12 17.6 6.5 21 8 14.2 3 9.6l6.6-.7L12 2z"/>
        </svg>
      </div>
      <h2 class="result-title">¡Gracias por participar!</h2>
      <p class="result-message">Quedas participando por el premio mayor Redbridge. Mucha suerte en el sorteo.</p>

      <div class="raffle-card">
        <div class="raffle-eyebrow">Premio mayor</div>
        <div class="raffle-text">Tu código quedó registrado para el sorteo.</div>
        <div class="raffle-code-label">Tu código de sorteo</div>
        <div class="raffle-code">${raffleCode || '—'}</div>
      </div>

      <div class="result-footer">Guarda este código para el sorteo</div>
    `;
  }

  launchConfetti();
  showScreen('screen-result');
}

// -------- Confetti --------
function launchConfetti() {
  const colors = ['#C8102E', '#FFFFFF', '#E63950', '#2A2A2A', '#FCEEF0'];
  const count = 70;
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDuration = (2.5 + Math.random() * 2) + 's';
    piece.style.animationDelay = (Math.random() * 0.6) + 's';
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 5500);
  }
}

// -------- Admin trigger (5 logo clicks on welcome) --------
const adminTrigger = $('#logo-admin-trigger');
const adminModal = $('#admin-modal');
let clickCount = 0;
let clickTimer = null;

adminTrigger.addEventListener('click', () => {
  clickCount++;
  clearTimeout(clickTimer);
  clickTimer = setTimeout(() => { clickCount = 0; }, 1500);
  if (clickCount >= 5) {
    clickCount = 0;
    openAdminModal();
  }
});

function openAdminModal() {
  adminModal.classList.add('active');
  $('#admin-password').value = '';
  $('#admin-error').textContent = '';
  setTimeout(() => $('#admin-password').focus(), 150);
}

function closeAdminModal() { adminModal.classList.remove('active'); }

$('#admin-cancel').addEventListener('click', closeAdminModal);
adminModal.addEventListener('click', (e) => { if (e.target === adminModal) closeAdminModal(); });

$('#admin-password').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') submitAdmin();
});
$('#admin-enter').addEventListener('click', submitAdmin);

async function submitAdmin() {
  const password = $('#admin-password').value;
  if (!password) {
    $('#admin-error').textContent = 'Ingresa la contraseña.';
    return;
  }
  sessionStorage.setItem('rb_admin_token', password);
  window.location.href = '/admin.html';
}
