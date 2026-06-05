/* ============================================================
   POST /.netlify/functions/participate
   Receives the form + selected kit. Everyone wins a prize; the
   participant also enters the raffle for the big prize.
   ============================================================ */

const { storage } = require('./_storage');

// All four prizes are eligible for any kit. The selected kit doesn't
// determine the prize — the backend assigns it at random so the
// distribution stays even and tamper-proof.
const PRIZE_CATALOG = {
  1: 'Corazón y pin',
  2: 'Libreta y bolígrafo',
  3: 'Corazón y bolígrafo',
  4: 'Bolsa completa',
};

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
}

function generateRaffleCode() {
  // Format: RB-HEALTH-{3-digit number}{1 letter} — readable, unambiguous.
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const letter = chars[Math.floor(Math.random() * chars.length)];
  const n = Math.floor(Math.random() * 900 + 100);
  return `RB-HEALTH-${n}${letter}`;
}

function pickPrize() {
  // Uniform distribution across the four prizes.
  const id = Math.floor(Math.random() * 4) + 1;
  return { id, name: PRIZE_CATALOG[id] };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  let payload;
  try { payload = JSON.parse(event.body || '{}'); }
  catch { return json(400, { error: 'Invalid JSON' }); }

  const fullName    = String(payload.fullName    || '').trim();
  const email       = String(payload.email       || '').trim().toLowerCase();
  const phone       = String(payload.phone       || '').trim();
  const country     = String(payload.country     || '').trim();
  const selectedKit = Number(payload.selectedKit);

  if (!fullName || !isValidEmail(email) || !phone || !country ||
      !Number.isInteger(selectedKit) || selectedKit < 1 || selectedKit > 4) {
    return json(400, { error: 'Datos incompletos o inválidos.' });
  }

  // Server-side anti-repeat check
  try {
    if (await storage.existsByEmailOrPhone(email, phone)) {
      return json(409, { error: 'Ya registramos tu participación.' });
    }
  } catch (err) {
    console.error('Storage check failed', err);
    return json(500, { error: 'Error al verificar participación.' });
  }

  const prize = pickPrize();
  const raffleCode = generateRaffleCode();

  const ip =
    event.headers['x-nf-client-connection-ip'] ||
    (event.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    null;
  const userAgent = event.headers['user-agent'] || null;

  const participant = {
    fullName, email, phone, country,
    selectedKit,
    prizeId: prize.id,
    prizeName: prize.name,
    raffleCode,
    ip, userAgent,
    createdAt: new Date().toISOString(),
  };

  try {
    const result = await storage.insert(participant);
    if (result.duplicate) {
      return json(409, { error: 'Ya registramos tu participación.' });
    }
  } catch (err) {
    console.error('Storage insert failed', err);
    return json(500, { error: 'No se pudo guardar la participación.' });
  }

  return json(200, {
    selectedKit,
    prizeId: prize.id,
    prizeName: prize.name,
    raffleCode,
  });
};
