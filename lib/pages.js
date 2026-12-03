// Server-rendered admin pages: /results (ratings) and /check (feed vs. VECO advisory).
import crypto from 'node:crypto';
import { ADMIN_KEY, readRows } from './store.js';
import { fetchOutages, isConfirmed } from './outages.js';

const TZ = 'Asia/Manila';
export const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const fmtTime = (sec, seconds = false) => new Intl.DateTimeFormat('sv-SE', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), hourCycle: 'h23',
}).format(new Date(sec * 1000));

const sameKey = (a, b) => {
  const da = crypto.createHash('sha256').update(a).digest();
  const db = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, db);
};

const csvCell = (v) => { const s = String(v ?? ''); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export async function resultsPage(params) {
  if (ADMIN_KEY === 'change-me') return { status: 503, type: 'text/plain', body: 'Set the ADMIN_KEY environment variable first.' };
  const key = params.get('key') || '';
  if (!sameKey(ADMIN_KEY, key)) return { status: 403, type: 'text/plain', body: 'Forbidden' };

  const all = await readRows('feedback.jsonl');
  const rounds = [...new Set(all.map((r) => r.round).filter((r) => r !== undefined))];
  const round = params.get('round') || '';
  const rows = all
    .filter((r) => r.stars != null && (round === '' || (r.round ?? '') === round))
    .sort((a, b) => b.ts - a.ts);

  if (params.get('format') === 'csv') {
    const lines = [['time', 'round', 'stars', 'device'], ...rows.map((r) => [fmtTime(r.ts), r.round, r.stars, r.device ?? ''])];
    return {
      status: 200, type: 'text/csv; charset=utf-8',
      headers: { 'Content-Disposition': 'attachment; filename="ratings.csv"' },
      body: lines.map((l) => l.map(csvCell).join(',')).join('\n') + '\n',
    };
  }

  const n = rows.length;
  const avg = n ? Math.round((rows.reduce((s, r) => s + Number(r.stars), 0) / n) * 100) / 100 : '–';
  const dist = {};
  rows.forEach((r) => { dist[r.stars] = (dist[r.stars] || 0) + 1; });
  const since = Date.now() / 1000 - 86400;
  const crowd24 = (await readRows('crowd.jsonl', since)).length;
  const q = 'key=' + encodeURIComponent(key);

  const bars = [5, 4, 3, 2, 1].map((v) => {
    const c = dist[v] || 0;
    return `  <tr><td>${v} ★</td><td><span class="bar" style="width:${n ? Math.round((c / n) * 240) : 0}px"></span> ${c}</td></tr>`;
  }).join('\n');

  const body = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ratings</title>
<style>
body{font:15px/1.45 system-ui,sans-serif;max-width:560px;margin:0 auto;padding:16px;color:#111}
h1{font-size:1.2rem}.stats{display:flex;gap:10px;flex-wrap:wrap}.stat{border:1px solid #d4d4d4;border-radius:8px;padding:10px 14px;min-width:120px}
.stat b{display:block;font-size:1.5rem}.bar{background:#e59400;height:10px;border-radius:5px;display:inline-block;vertical-align:middle}
td{padding:3px 8px}.m{color:#666;font-size:.8rem}a{color:#1a6ed8}
</style></head><body>
<h1>Prototype ratings</h1>
<p class="m">Round: <a href="${h('?' + q)}">all</a>${rounds.map((r) => ` · <a href="${h('?' + q + '&round=' + encodeURIComponent(r))}">${h(r)}</a>`).join('')}
 · <a href="${h('?' + q + '&round=' + encodeURIComponent(round) + '&format=csv')}">Download CSV</a></p>
<div class="stats">
  <div class="stat"><b>★ ${avg}</b>average (of 5)</div>
  <div class="stat"><b>${n}</b>ratings</div>
  <div class="stat"><b>${crowd24}</b>crowd reports (24h)</div>
</div>
<table>
${bars}
</table>
</body></html>`;
  return { status: 200, type: 'text/html; charset=utf-8', headers: { 'X-Robots-Tag': 'noindex' }, body };
}

// ---------- /check ----------
const FROM = '2026-11-29';
const TO = '2026-12-05';
const REFERENCE = [
  ['2026-11-29', '07:00', '16:00', ['Binaliw']],
  ['2026-11-30', '07:00', '17:00', ['Inayawan']],
  ['2026-12-01', '09:00', '17:00', ['Tisa']],
  ['2026-12-02', '09:00', '17:00', ['Labangon']],
  ['2026-12-02', '08:00', '14:00', ['Guadalupe']],
  ['2026-12-03', '05:30', '13:30', ['Camputhaw']],
  ['2026-12-05', '06:00', '12:00', ['Ermita', 'Pahina Central']],
];

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const isObj = (v) => v !== null && typeof v === 'object';

function eventAreas(e) {
  const areas = Array.isArray(e.areas) ? [...e.areas] : [];
  for (const g of (Array.isArray(e.groups) ? e.groups : [])) {
    if (isObj(g) && Array.isArray(g.areas)) areas.push(...g.areas);
  }
  return areas.map(norm);
}
const hasArea = (e, names) => { const have = eventAreas(e); return names.some((n) => have.includes(norm(n))); };
const isCebuCity = (e) => (Array.isArray(e.groups) ? e.groups : []).some((g) => isObj(g) && String(g.label ?? '').toLowerCase().includes('cebu city'));
const flags = (e) =>
  `type=${e.type ?? '?'} · status=${e.status ?? '?'} · confirmed=${JSON.stringify(e.confirmed ?? null)} · tentative=${JSON.stringify(e.tentative ?? null)} · shown on tracker: ${isConfirmed(e) && (e.status ?? '') !== 'cancelled' ? 'YES' : 'NO'}`;

export async function checkPage() {
  const result = await fetchOutages();
  const all = result?.events ?? [];
  const inRange = all.filter((e) => isObj(e) && (e.date ?? '') >= FROM && (e.date ?? '') <= TO);
  const dates = all.filter(isObj).map((e) => e.date).filter(Boolean).sort();
  const latest = dates.length ? dates[dates.length - 1] : 'none';

  const used = new Set();
  const rows = REFERENCE.map(([date, start, end, areas]) => {
    const exact = [], sameDay = [];
    inRange.forEach((e, i) => {
      if ((e.date ?? '') !== date || !hasArea(e, areas)) return;
      if ((e.start ?? '') === start && (e.end ?? '') === end) { exact.push(i); used.add(i); } else sameDay.push(i);
    });
    return [date, start, end, areas.join(', '), exact, sameDay];
  });
  const extras = inRange.filter((e, i) => !used.has(i) && isCebuCity(e));

  const rowHtml = rows.map(([date, start, end, area, exact, sameDay]) => {
    let cell;
    if (exact.length) cell = `<span class="ok">MATCH</span>${exact.map((i) => `<small>${h(flags(inRange[i]))}</small>`).join('')}`;
    else if (sameDay.length) cell = `<span class="warn">DIFFERENT TIME</span>${sameDay.map((i) => `<small>${h(`${inRange[i].start ?? '?'} – ${inRange[i].end ?? '?'} · ${flags(inRange[i])}`)}</small>`).join('')}`;
    else cell = '<span class="bad">MISSING</span>';
    return `<tr>\n    <td>${h(date)}</td>\n    <td>${h(`${start} – ${end}`)}</td>\n    <td>${h(area)}</td>\n    <td>${cell}</td>\n</tr>`;
  }).join('\n');

  const extraHtml = !extras.length ? '<p class="ok">None.</p>' : `<table>
<tr><th>Date</th><th>Time</th><th>Title</th><th>Flags</th></tr>
${extras.map((e) => `<tr>\n    <td>${h(e.date ?? '')}</td>\n    <td>${h(`${e.start ?? '?'} – ${e.end ?? '?'}`)}</td>\n    <td>${h(e.title ?? '')}</td>\n    <td>${h(flags(e))}</td>\n</tr>`).join('\n')}
</table>`;

  const body = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Feed check</title>
<style>
body { font: 14px/1.45 system-ui, sans-serif; margin: 16px; max-width: 980px; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 20px; }
th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; vertical-align: top; }
.ok { color: #0a7a3d; font-weight: 700; }
.bad { color: #c0261a; font-weight: 700; }
.warn { color: #b36b00; font-weight: 700; }
small { color: #666; display: block; }
</style>
</head>
<body>
<h1>Feed check · ${h(FROM)} to ${h(TO)}</h1>
<p>
    Events in feed: <b>${all.length}</b> · in this date range: <b>${inRange.length}</b> ·
    latest date in feed: <b>${h(latest)}</b> ·
    ${result?.stale ? '<span class="bad">stale cache</span>' : 'fetched fresh'}
    (${result ? h(fmtTime(result.updated, true)) : 'feed unavailable'})
</p>

<h2>Cebu City items in the VECO advisory</h2>
<table>
<tr><th>Date</th><th>Time</th><th>Area</th><th>In your feed?</th></tr>
${rowHtml}
</table>

<h2>Cebu City items in your feed that are not in the advisory</h2>
${extraHtml}

<p><small>Reference: Visayan Electric advisory “Service Interruption: November 29–December 5, 2026”. Delete api/check.js and its rewrite in vercel.json after checking.</small></p>
</body>
</html>`;
  return { status: 200, type: 'text/html; charset=utf-8', headers: { 'X-Robots-Tag': 'noindex' }, body };
}
