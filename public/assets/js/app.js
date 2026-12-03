import { initCrowd, loadCrowd } from './crowd.js';
import { load } from './data.js';
import { draw } from './draw.js';
import { initFeedback } from './feedback.js';
import { initMap, setZoom } from './map.js';
import { S, paths } from './state.js';
import { goDay } from './tabs.js';
import { $, norm, nowMin, todayStr } from './utils.js';

initMap();

$('search').onchange = function () {
  const v = norm(this.value);
  const k = paths[v] ? v : Object.keys(paths).find((x) => x.includes(v));
  if (v && k) { S.sel = k; draw(); paths[k].scrollIntoView?.({ block: 'center', inline: 'center' }); }
};
$('future').onclick  = (ev) => { const row = ev.target.closest('[data-d]'); if (row) goDay(row.dataset.d); };
$('zoomIn').onclick  = () => setZoom(S.zoom + .5);
$('zoomOut').onclick = () => setZoom(S.zoom - .5);
$('slider').oninput  = () => { S.live = false; draw(); };
$('liveBtn').onclick = () => { S.day = todayStr(); S.live = true; $('slider').value = nowMin(); load(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { load(); loadCrowd(); } });

$('slider').value = nowMin();
initCrowd();
initFeedback();
load();
loadCrowd();
setInterval(load, 60000);
setInterval(loadCrowd, 60000);
