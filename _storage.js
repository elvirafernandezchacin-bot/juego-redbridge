/* ============================================================
   Storage layer
   Default: Netlify Blobs (zero external setup, works on Netlify)
   Alternative: Supabase — set SUPABASE_URL + SUPABASE_SERVICE_KEY
   ============================================================ */

const USE_SUPABASE = !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);

/* ------------------------------------------------------------
   Netlify Blobs implementation
   ------------------------------------------------------------ */
async function blobsStore() {
  const { getStore } = await import('@netlify/blobs');
  return getStore({ name: 'rb-botiquin', consistency: 'strong' });
}

const blobsImpl = {
  async list() {
    const store = await blobsStore();
    const idx = await store.get('index', { type: 'json' });
    return Array.isArray(idx) ? idx : [];
  },
  async existsByEmailOrPhone(email, phone) {
    const all = await this.list();
    return all.some(p =>
      (email && p.email && p.email === email) ||
      (phone && p.phone && p.phone === phone)
    );
  },
  async countByPrize() {
    const all = await this.list();
    const counts = {};
    for (const p of all) {
      if (p.prizeId != null) counts[p.prizeId] = (counts[p.prizeId] || 0) + 1;
    }
    return counts;
  },
  async insert(participant) {
    const store = await blobsStore();
    const all = await this.list();
    // Race-safe-enough for an event activation: re-check uniqueness right before write
    const collision = all.some(p =>
      p.email === participant.email || p.phone === participant.phone
    );
    if (collision) {
      const existing = all.find(p =>
        p.email === participant.email || p.phone === participant.phone
      );
      return { duplicate: true, existing };
    }
    const next = [participant, ...all];
    await store.setJSON('index', next);
    return { duplicate: false, record: participant };
  },
};

/* ------------------------------------------------------------
   Supabase implementation (optional)
   Table schema in supabase-schema.sql
   ------------------------------------------------------------ */
async function supabaseFetch(path, options = {}) {
  const url = `${process.env.SUPABASE_URL}/rest/v1/${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      apikey: process.env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...options.headers,
    },
  });
  const text = await res.text();
  let body; try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const err = new Error(`Supabase ${res.status}: ${typeof body === 'string' ? body : JSON.stringify(body)}`);
    err.status = res.status; err.body = body;
    throw err;
  }
  return body;
}

const supabaseImpl = {
  async list() {
    return supabaseFetch('participants?select=*&order=created_at.desc');
  },
  async existsByEmailOrPhone(email, phone) {
    const orFilter = `or=(email.eq.${encodeURIComponent(email)},phone.eq.${encodeURIComponent(phone)})`;
    const rows = await supabaseFetch(`participants?select=id&${orFilter}&limit=1`);
    return Array.isArray(rows) && rows.length > 0;
  },
  async countByPrize() {
    // Fetch just the prize_id column and count locally. For event-scale
    // datasets (hundreds of rows) this is cheap and avoids 4 round-trips.
    const rows = await supabaseFetch('participants?select=prize_id&prize_id=not.is.null');
    const counts = {};
    for (const r of rows) {
      if (r.prize_id != null) counts[r.prize_id] = (counts[r.prize_id] || 0) + 1;
    }
    return counts;
  },
  async insert(participant) {
    try {
      const rows = await supabaseFetch('participants', {
        method: 'POST',
        body: JSON.stringify({
          full_name: participant.fullName,
          email: participant.email,
          phone: participant.phone,
          country: participant.country,
          selected_kit: participant.selectedKit,
          prize_id: participant.prizeId,
          prize_name: participant.prizeName,
          raffle_code: participant.raffleCode,
          ip: participant.ip,
          user_agent: participant.userAgent,
          created_at: participant.createdAt,
        }),
      });
      return { duplicate: false, record: rows[0] };
    } catch (err) {
      // 23505 = unique violation
      if (err.status === 409 || (err.body && JSON.stringify(err.body).includes('23505'))) {
        return { duplicate: true };
      }
      throw err;
    }
  },
};

/* ------------------------------------------------------------
   Normalization for admin endpoint
   ------------------------------------------------------------ */
function normalize(records) {
  return records.map(r => ({
    fullName:    r.fullName    ?? r.full_name,
    email:       r.email,
    phone:       r.phone,
    country:     r.country,
    selectedKit: r.selectedKit ?? r.selected_kit,
    prizeId:     r.prizeId     ?? r.prize_id,
    prizeName:   r.prizeName   ?? r.prize_name,
    raffleCode:  r.raffleCode  ?? r.raffle_code,
    ip:          r.ip,
    createdAt:   r.createdAt   ?? r.created_at,
  }));
}

module.exports = {
  storage: USE_SUPABASE ? supabaseImpl : blobsImpl,
  normalize,
  backend: USE_SUPABASE ? 'supabase' : 'blobs',
};
