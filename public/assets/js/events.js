import { ALIASES, COLOR, LABEL, RANK } from './config.js';
import { S, paths } from './state.js';
import { dayNum, norm, toMin, todayStr } from './utils.js';

export const isActive = (e, T) => T >= e._s && T < e._f;

export const classify = (e, T) => {
  if (T >= e._f) return 'done';
  return T >= e._s ? 'on' : 'next';
};

export const bestClass = (list) => list.reduce((b, x) => (RANK[x.c] > RANK[b] ? x.c : b), '');

export const touchesDay = (e, d) => e._s < (dayNum(d) + 1) * 1440 && e._f > dayNum(d) * 1440;

export const futureOf = (pred) => S.events
  .filter((e) => e.date > todayStr() && pred(e))
  .sort((a, b) => a._s - b._s);

export const tagHtml = (e, T) => {
  const c = classify(e, T);
  return `<span class="tag" style="background:${COLOR[c]}">${LABEL[c]}</span>`;
};

function mapKey(area, groupLabel) {
  let k = norm(area);
  if (k === 'basak' && groupLabel === 'Cebu City') k = 'basakpardo';
  k = ALIASES[k] || k;
  return paths[k] ? k : null;
}

export function indexEvents() {
  S.events.forEach((e) => {
    const s = toMin(e.start), f = toMin(e.end);
    e._s = dayNum(e.date) * 1440 + s;
    e._f = e._s + (f <= s ? f + 1440 : f) - s;
    e._k = []; e._o = [];
    (e.groups || []).forEach((g) => (g.areas || []).forEach((a) => {
      const k = mapKey(a, g.label);
      const list = k ? e._k : e._o, v = k || a;
      if (!list.includes(v)) list.push(v);
    }));
  });
}
