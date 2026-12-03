import { COLOR, LABEL, RANK } from './config.js';
import { draw } from './draw.js';
import { S, paths, view } from './state.js';
import { $, esc, fmtRange, norm } from './utils.js';

const svgEl = document.querySelector('.map svg');

export function setZoom(z) {
  S.zoom = Math.max(1, Math.min(4, z));
  if (svgEl) { svgEl.style.width = S.zoom * 100 + '%'; svgEl.style.maxWidth = 'none'; }
}

function showTip(ev, k) {
  const top = (view.status[k] || []).slice().sort((a, b) => RANK[b.c] - RANK[a.c])[0];
  const tip = $('tip');
  const dot = (c) => `<i style="background:${c}"></i>`;
  tip.innerHTML = `<b>${esc(paths[k].dataset.n)}</b>` + (top
    ? `${dot(COLOR[top.c])}${LABEL[top.c]} · ${fmtRange(top.e)}`
    : `${dot(COLOR[''])}${LABEL['']}`);
  tip.style.left = Math.max(90, Math.min(innerWidth - 90, ev.clientX)) + 'px';
  tip.style.top = Math.max(60, ev.clientY) + 'px';
  tip.className = 'show';
  clearTimeout(showTip.timer);
  showTip.timer = setTimeout(hideTip, 2500);
}

function hideTip() { $('tip').className = ''; }

export function initMap() {
  document.querySelectorAll('.map svg path').forEach((p) => {
    if (!p.dataset.n) return;
    const k = norm(p.dataset.n);
    p.dataset.c = p.getAttribute('class') || '';
    paths[k] = p;
    p.onclick = (e) => { S.sel = k; draw(); showTip(e, k); };
    p.onmouseenter = p.onmousemove = (e) => { if (e.pointerType !== 'touch') showTip(e, k); };
    p.onmouseleave = hideTip;
  });
  $('barangays').innerHTML = Object.values(paths).map((p) => `<option value="${esc(p.dataset.n)}">`).join('');
  document.addEventListener('click', (e) => { if (!e.target.closest('path')) hideTip(); });
}
