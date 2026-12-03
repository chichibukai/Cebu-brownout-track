export const jsonOut = (res, status, body, headers = {}) => {
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.status(status).json(body);
};

// Vercel parses JSON bodies into req.body; accept only plain objects.
export function postedJson(req, res) {
  if (req.method !== 'POST') { jsonOut(res, 405, { error: 'POST only' }); return null; }
  let data = req.body;
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
  if (!data || typeof data !== 'object' || Array.isArray(data)) { jsonOut(res, 400, { error: 'Invalid request' }); return null; }
  return data;
}

export function sendPage(res, r) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', r.type);
  for (const [k, v] of Object.entries(r.headers || {})) res.setHeader(k, v);
  res.status(r.status).send(r.body);
}
