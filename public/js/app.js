// Trakz Journeys: a standalone UK journey planner. Trains and live times come from Trakz.
import { isStop, ensurePlace } from './places.js';
import { state, on, TRAKZ } from './state.js';
import { getJSON, storage } from './util.js';
import { openRoute, setPage, modeBtn } from './route.js';
import { openBoard, closeBoard } from './board.js';
import { applyDesign, currentDesign, openDesigns, setMode, currentMode } from './designs.js';

// Light / dark chosen on Trakz's live map comes across in the link (?mode=)
{
  const q = new URLSearchParams(location.search);
  const m = q.get('mode');
  if (/^(auto|light|dark)$/.test(m || '')) {
    try { localStorage.setItem('trakz.mode', JSON.stringify(m)); } catch { /* unavailable */ }
    q.delete('mode');
    history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
  }
}
applyDesign(currentDesign().id);
// ...and goes back with links to Trakz
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="https://trakz.pages.dev"]');
  if (!a) return;
  const u = new URL(a.href);
  u.searchParams.set('mode', document.documentElement.dataset.design === 'daylight' ? currentMode() : document.documentElement.dataset.theme);
  a.href = u.toString();
}, true);
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-act="designs"]')) openDesigns();
  const m = e.target.closest('[data-act="mode"]');
  if (m) setMode(m.dataset.to);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('designs').hidden = true; });
const designParam = new URLSearchParams(location.search).get('design');
if (designParam) applyDesign(designParam);

const body = document.getElementById('page-body');
const banner = document.getElementById('banner');

let toastTimer = 0;
on('toast', (text) => {
  banner.textContent = text;
  banner.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (banner.hidden = true), 3500);
});
// Trains and stations open in Trakz (live positions, departures)
on('open-service', ({ uid, date }) => window.open(`${TRAKZ}/#service/${encodeURIComponent(uid)}/${date}`, '_blank', 'noopener'));
on('select-station', ({ crs }) => { location.hash = `#board/${crs}`; });
on('back', () => show());
on('close-panel', () => {});

let opened = false;
function show() {
  const [kind, a, b, c] = location.hash.slice(1).split('?')[0].split('/');
  const ok = (c) => {
    if (!c) return undefined;
    let code = c;
    try { code = decodeURIComponent(c); } catch { /* keep as is */ }
    if (isStop(code)) return ensurePlace(code) ? code : undefined;
    return state.stationByCrs.has(code.toUpperCase()) ? code.toUpperCase() : undefined;
  };
  const page = kind === 'trips' ? 'trips' : kind === 'board' ? 'board' : 'search';
  // Departures and Arrivals are separate tabs: the board's mode picks which is lit
  const tab = page !== 'board' ? page : b === 'arr' || b === 'dep' ? b : storage.get('trakz.boardMode', 'dep');
  document.querySelectorAll('.db-tabbar [data-page]').forEach((x) => x.classList.toggle('on', x.dataset.page.split(' ').includes(tab)));
  if (page === 'board') {
    setPage('board');
    if (!opened) { openRoute(body, {}); opened = true; }
    let code = a || '';
    try { code = decodeURIComponent(code); } catch { /* keep as is */ }
    openBoard(body, isStop(code) ? (ensurePlace(code) ? code : null) : code.toUpperCase() || null, b, c);
    return;
  }
  closeBoard();
  if (!opened || (kind === 'route' && a)) { openRoute(body, kind === 'route' ? { from: ok(a), to: ok(b) } : {}); opened = true; }
  setPage(page);
}

async function start() {
  try {
    state.stations = await getJSON('/data/stations.json');
  } catch {
    body.innerHTML = '<p class="jp-empty">Couldn\'t load the station list. Check your connection and reload.</p>';
    return;
  }
  state.stationByCrs = new Map(state.stations.map((s) => [s.c, s]));
  show();
  window.addEventListener('hashchange', show);
}
start();
// Notifications for saved journeys need a service worker on phones (it caches nothing)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// Light / dark switch in the header (wide screens), right of Live map
const tabMode = () => { const el = document.getElementById('tabmode'); if (el) el.innerHTML = modeBtn(); };
tabMode();
window.addEventListener('themechange', tabMode);
