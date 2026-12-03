import { ALERT_WITHIN_MIN, MSG } from './config.js';
import { isActive } from './events.js';
import { S, paths } from './state.js';
import { $, fmt, fmtDate, fmtRange, nowAbs, store } from './utils.js';

const BASE_TITLE = document.title;

const untilText = (d) => `${d >= 60 ? Math.floor(d / 60) + 'h ' : ''}${d % 60}m`;

export function renderBanner() {
  const banner = $('banner');
  if (!S.mine || !paths[S.mine]) {
    banner.className = 'hero hidden';
    $('reminder').innerHTML = '';
    document.title = BASE_TITLE;
    return;
  }

  const T = nowAbs();
  let cur = null, next = null;
  S.events.forEach((e) => {
    if (!e._k.includes(S.mine)) return;
    if (isActive(e, T)) cur = cur || e;
    else if (e._s > T && (!next || e._s < next._s)) next = e;
  });

  const name = paths[S.mine].dataset.n;
  const soon = !!next && next._s - T <= ALERT_WITHIN_MIN;
  banner.className = 'hero' + (cur ? ' live' : soon ? ' soon' : '');
  let title = BASE_TITLE;

  if (cur) {
    banner.textContent = `⚠ ${name}: confirmed brownout NOW until ${cur.type === 'emergency' ? 'about ' : ''}${fmt(cur.end)}${cur.type === 'emergency' ? ' (estimated)' : ` (${cur._f - T} min left)`}`;
    title = `⚠ Brownout now · ${name}`;
  } else if (next) {
    const d = next._s - T;
    banner.textContent = `${soon ? '⚠ ' : ''}${name}: confirmed brownout in ${untilText(d)} (${fmtDate(next.date)}, ${fmtRange(next)})`;
    if (soon) title = `⚠ Brownout in ${untilText(d)} · ${name}`;
    if (next.type === 'rotational') {
      const note = document.createElement('div');
      note.className = 'muted'; note.textContent = MSG;
      banner.appendChild(note);
    }
    maybeNotify(name, next, d);
  } else {
    banner.textContent = `${name}: no confirmed brownout listed`;
  }
  document.title = title;

  $('reminder').innerHTML = `<button class="btn${S.remind ? ' a' : ''}" id="remindBtn">Remind me 30 min before${S.remind ? ' (on)' : ''}</button>
    <span class="muted">works while this page is open</span>`;
  $('remindBtn').onclick = toggleReminder;
}

function maybeNotify(name, e, minsLeft) {
  const id = `${e.id}${e.date}${e.start}`;
  if (!S.remind || minsLeft > 30 || S.notified[id] || !window.Notification || Notification.permission !== 'granted') return;
  S.notified[id] = true;
  new Notification(`Brownout in ${minsLeft} min`, { body: `${name} · ${fmtRange(e)}${e.type === 'rotational' ? '. ' + MSG : ''}` });
}

function toggleReminder() {
  if (!window.Notification) { alert('Notifications not supported on this browser'); return; }
  const save = (on) => { S.remind = on; store.set('remind', on ? '1' : '0'); renderBanner(); };
  if (S.remind) save(false);
  else Notification.requestPermission().then((p) => save(p === 'granted'));
}
