/* ============================================================
   GET /.netlify/functions/admin-list
   Returns all participants. Protected by ADMIN_PASSWORD env var.
   ============================================================ */

const { storage, normalize } = require('./_storage');

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    return json(500, { error: 'ADMIN_PASSWORD env var is not configured.' });
  }

  const auth = event.headers.authorization || event.headers.Authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token || token !== adminPassword) {
    return json(401, { error: 'No autorizado' });
  }

  try {
    const records = await storage.list();
    return json(200, { participants: normalize(records) });
  } catch (err) {
    console.error('admin-list failed', err);
    return json(500, { error: 'Error al cargar los datos.' });
  }
};
