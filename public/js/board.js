// Departures and arrivals at a station, laid out like a travel-planner app's station board.
// Timetable from Trakz; live times from Darwin (departures) and TRUST (both), refreshed every
// 30 seconds while Live is on.
import { state } from './state.js';
import { esc, operatorName, fmtWall, wallNow, wallDate, dateWallMs, toWall, ukOffsetMs, storage, MINOR_DELAY_MIN, MAJOR_DELAY_MIN } from './util.js';
import { isStop, ensurePlace } from './places.js';
import { stationCalls, stationOthers, ttIndex } from './timetable.js';
import { ldbDepartures, matchService, departureEntry, terminates } from './ldb.js';
import { suggest, trainCat, ICON, PERSON, openTrainInfo, kindHeader, svcIcon, svcName, shorterThanPlanned, loadC2c, c2cShort } from './route.js';
import { parkMap } from './trainmap.js';
import { openWhen, whenDialog } from './when.js';

const H = 3_600_000;
const EVERY = 30_000;
const b = {
  el: null, crs: null, mode: storage.get('trakz.boardMode', 'dep'), at: null, span: 2, early: 0,
  calls: [], ldb: {}, trust: {}, msgs: [], panel: null, filter: { via: null, op: null }, viaAt: null, others: [],
  show: { pax: true, bus: true, pass: false, freight: false, ecs: false, ...storage.get('trakz.boardShow', {}) },
  train: null, pushed: false, scroll: 0, live: storage.get('trakz.boardLive', true), timer: null, tick: null, updated: 0, loading: false, error: null, seq: 0,
};

const center = () => b.at ?? wallNow();
const timeOf = (c) => c.passW ?? (b.mode === 'arr' ? c.arrW : c.depW);
/** Kind of movement, for the "show" settings. */
const kindOf = (x) => (x.flags.includes('F') ? 'freight' : x.flags.includes('E') ? 'ecs' : x.passW !== null && x.passW !== undefined ? 'pass' : x.flags.includes('B') ? 'bus' : 'pax');
const SHOW = [['pax', 'Passenger trains'], ['bus', 'Rail replacement buses'], ['pass', 'Passing trains'], ['freight', 'Freight trains'], ['ecs', 'Not in service']];
const wantOthers = () => b.show.pass || b.show.freight;
const lateCls = (v) => (v >= MAJOR_DELAY_MIN ? 'late' : v >= MINOR_DELAY_MIN ? 'warn' : 'ok');

export function closeBoard() {
  clearInterval(b.timer);
  clearInterval(b.tick);
  b.timer = null;
  b.tick = null;
  b.el = null;
}

export async function openBoard(el, crs, mode, train) {
  b.el = el;
  if (mode === 'arr' || mode === 'dep') { b.mode = mode; storage.set('trakz.boardMode', mode); }
  const saved = storage.get('trakz.boardCrs', null);
  const known = (c) => c && (state.stationByCrs.has(c) || (isStop(c) && ensurePlace(c)));
  const code = known(crs) ? crs : known(saved) ? saved : null;
  if (code !== b.crs) { b.crs = code; b.at = null; b.span = 2; b.early = 0; b.calls = []; b.ldb = {}; b.trust = {}; b.consist = {}; b.stopRows = []; b.stopName = null; b.msgs = []; b.filter = { via: null, op: null }; b.viaAt = null; b.panel = null; b.others = []; }
  let key = null;
  try { key = train ? decodeURIComponent(train) : null; } catch { /* bad link */ }
  const leaving = b.train && !key;
  b.train = key;
  if (key) {
    // A train's journey information, opened from a row (or a shared link)
    if (![...b.calls, ...b.others].some((x) => x.key === key) && b.crs) await load();
    schedule();
    if (b.train === key) await showTrain(false);
    return;
  }
  parkMap();
  if (leaving && b.calls.length) {
    // Back from a train: the board as it was, where it was
    render();
    window.scrollTo(0, b.scroll);
    schedule();
    refresh().then(render);
    return;
  }
  b.pushed = false;
  render();
  window.scrollTo(0, 0);
  if (b.crs) await load();
  schedule();
}

const crsHash = (c) => (c ? (isStop(c) ? encodeURIComponent(c) : c) : '');
const boardHash = () => `#board/${crsHash(b.crs)}${b.mode === 'arr' ? '/arr' : ''}`;

/** Journey information for the open train, with live times when known. */
async function showTrain(quiet) {
  const x = [...b.calls, ...b.others].find((y) => y.key === b.train);
  if (!x || !b.el) { b.train = null; render(); return; }
  await openTrainInfo(b.el, x, {
    crs: b.crs, mode: b.mode, lv: b.mode === 'dep' ? b.ldb[x.key] : null, trust: b.trust[x.key], quiet,
    onBack: () => { if (b.pushed) history.back(); else location.hash = boardHash(); },
  });
}

function schedule() {
  clearInterval(b.timer);
  clearInterval(b.tick);
  b.timer = null;
  if (b.live && b.crs) b.timer = setInterval(() => { if (document.visibilityState === 'visible') refresh().then(() => (b.train ? showTrain(true) : render())); }, EVERY);
  // Keep "updated N s ago" honest
  b.tick = setInterval(() => { const t = b.el?.querySelector('[data-updated]'); if (t) t.textContent = updatedText(); }, 5_000);
}

function updatedText() {
  if (!b.updated) return b.live ? 'Live: connecting…' : 'Timetable';
  const s = Math.round((Date.now() - b.updated) / 1000);
  return `Updated ${s < 10 ? 'just now' : s < 60 ? `${s} s ago` : `${Math.round(s / 60)} min ago`}`;
}

async function load() {
  const seq = ++b.seq;
  b.loading = true;
  b.error = null;
  render();
  if (isStop(b.crs)) {
    await loadStop(seq);
    b.loading = false;
    if (seq === b.seq) render();
    return;
  }
  try {
    const { dates = [], ahead = [] } = await ttIndex();
    const all = new Set([...dates, ...ahead]);
    const c = center();
    const want = [wallDate(c - 86_400_000), wallDate(c), wallDate(c + 86_400_000)].filter((d) => all.has(d));
    const [calls, others] = await Promise.all([stationCalls(b.crs, want, { ecs: true }), wantOthers() ? stationOthers(b.crs, want).catch(() => []) : []]);
    if (seq !== b.seq) return;
    b.calls = calls;
    b.others = others;
    b.loading = false;
    render();
    await refresh();
  } catch (err) {
    b.error = err.message || 'unavailable';
  }
  b.loading = false;
  if (seq === b.seq) render();
}

function visible() {
  const c = center();
  const from = c - 10 * 60_000 - b.early * H;
  const to = c + b.span * H;
  const { via, op } = b.filter;
  return [...b.calls, ...(wantOthers() ? b.others : [])].filter((x) => {
    const t = timeOf(x);
    if (t === null || t === undefined || t < from || t > to) return false;
    if (!b.show[kindOf(x)]) return false;
    if (op && x.atoc !== op) return false;
    if (via && b.viaAt) { const v = b.viaAt.get(x.key); if (v === undefined || v === null || (b.mode === 'dep' ? v <= t : v >= t)) return false; }
    return true;
  })
    .sort((p, q) => timeOf(p) - timeOf(q));
}

let crsByName = null;
const destCrsOf = (n) => {
  if (!crsByName) { crsByName = new Map(); for (const [c, st] of state.stationByCrs) crsByName.set(st.n, c); }
  return crsByName.get(n) || null;
};

// ---- Metro, tram, bus and ferry stops (Transitous) ----
const STOP_KINDS = [['bus', 'Buses', /BUS|COACH/], ['tram', 'Trams', /TRAM|LIGHT_RAIL|CABLE|FUNICULAR|AERIAL/], ['metro', 'Underground and metro', /SUBWAY|METRO/], ['ferry', 'Ferries', /FERRY/]];
const stopKind = (m) => (STOP_KINDS.find(([, , re]) => re.test(m || '')) || STOP_KINDS[0])[0];
b.stopShow = { bus: true, tram: true, metro: true, ferry: true, ...storage.get('trakz.stopShow', {}) };
const utcOfWall = (w) => w - ukOffsetMs(w - ukOffsetMs(w));

/** Departures (or arrivals) at a stop, from the time on the board on, as far as the board reaches. */
async function loadStop(seq = b.seq) {
  const st = state.stationByCrs.get(b.crs);
  if (!st) return;
  const c = center();
  const from = c - 10 * 60_000 - b.early * H;
  const to = c + b.span * H;
  const rows = [];
  let t = from;
  try {
    // Up to a few pages: each answer covers at least two hours or 60 services
    for (let k = 0; k < 4 && t < to; k++) {
      const r = await fetch(`/api/stoptimes?at=${st.la},${st.lo}&name=${encodeURIComponent(st.n.split(',')[0])}&time=${new Date(utcOfWall(t)).toISOString()}${b.mode === 'arr' ? '&arr=1' : ''}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `error ${r.status}`);
      if (d.stop?.name) b.stopName = d.stop.name;
      const got = (d.list || []).map((x) => ({ ...x, w: toWall(Date.parse(x.t)), rw: x.rt ? toWall(Date.parse(x.rt)) : null }));
      if (!got.length) break;
      rows.push(...got);
      const last = Math.max(...got.map((x) => x.w));
      if (last <= t) break;
      t = last + 60_000;
    }
    if (seq !== b.seq) return;
    const seen = new Set();
    b.stopRows = rows.filter((x) => { const k = `${x.route}|${x.head}|${x.t}`; if (seen.has(k)) return false; seen.add(k); return true; }).sort((p, q) => p.w - q.w);
    b.updated = Date.now();
  } catch (err) {
    if (seq === b.seq) b.error = err.message || 'unavailable';
  }
}

function stopVisible() {
  const c = center();
  const from = c - 10 * 60_000 - b.early * H;
  const to = c + b.span * H;
  return (b.stopRows || []).filter((x) => x.w >= from && x.w <= to && b.stopShow[stopKind(x.mode)]);
}

const STOP_ICON = { bus: ICON.bus, tram: ICON.tram, metro: ICON.tube, ferry: ICON.ferry };
function stopRowHtml(x, i) {
  const late = x.rw !== null ? Math.round((x.rw - x.w) / 60_000) : null;
  const kind = stopKind(x.mode);
  const chip = x.colour ? `style="--tc:${esc(x.colour)};--ti:${esc(x.text || '#fff')}"` : '';
  return `<li class="bd-row ${x.x ? 'x' : ''}" style="--i:${Math.min(i, 12)}">
    <div class="bd-main">
      <span class="bd-t"><b class="${x.x ? 'struck' : ''}">${fmtWall(x.w)}</b>${!x.x && late !== null ? `<em class="${lateCls(late)}">${fmtWall(x.rw)}</em>` : ''}</span>
      <span class="bd-mid">
        <span class="bd-top"><span class="bd-mode cat-stop-${kind}" ${chip}>${STOP_ICON[kind]}</span><span class="bd-name">${esc(x.route || (kind === 'ferry' ? 'Ferry' : ''))}</span>${x.agency ? `<span class="bd-tag">${esc(x.agency)}</span>` : ''}</span>
        <span class="bd-dest">${x.head ? `${b.mode === 'dep' ? 'to' : 'from'} ${esc(x.head)}` : ''}</span>
        ${x.x ? '<span class="bd-warn"><span class="bd-alert x" aria-hidden="true">✕</span>Cancelled</span>' : ''}
      </span>
      <span class="bd-pl">${x.track ? esc(/^\d/.test(x.track) || x.track.length <= 3 ? `Stop ${x.track}` : x.track) : ''}</span>
    </div>
  </li>`;
}

/** Live data for the trains on screen: Darwin for departures, TRUST running data for both. */
async function refresh() {
  if (isStop(b.crs)) { await loadStop(); return; }
  const crs = b.crs;
  const calls = visible();
  if (!crs || !calls.length) return;
  const c = center();
  const now = wallNow();
  const jobs = [];
  if (b.mode === 'dep' && c + b.span * H > now - 2 * H && c - H < now + 4 * H) {
    jobs.push(ldbDepartures(crs, c - 10 * 60_000 - b.early * H, c + b.span * H).then((got) => {
      if (!got || crs !== b.crs) return;
      b.msgs = got.msgs;
      for (const x of calls) {
        if (x.depW === null || x.passW != null) continue;
        const s = matchService(got.services, x.depW, x.dest, destCrsOf);
        const e = departureEntry(s);
        if (e) b.ldb[x.key] = { ...e, s };
      }
    }).catch(() => {}));
  }
  const near = calls.filter((x) => Math.abs(timeOf(x) - now) < 3 * H).map((x) => x.key);
  if (near.length) {
    jobs.push(fetch(`/api/trust?keys=${encodeURIComponent(near.slice(0, 150).join(','))}`).then((r) => (r.ok ? r.json() : {})).then((got) => {
      if (crs === b.crs) Object.assign(b.trust, got || {});
    }).catch(() => {}));
    if (calls.some((x) => x.atoc === 'CC')) jobs.push(loadC2c());
    // Units allocated (a shorter train than planned is busier)
    jobs.push(fetch(`/api/consist?keys=${encodeURIComponent(near.slice(0, 150).join(','))}`).then((r) => (r.ok ? r.json() : {})).then((got) => {
      if (crs === b.crs) Object.assign(b.consist ||= {}, got || {});
    }).catch(() => {}));
  }
  await Promise.all(jobs);
  if (crs === b.crs) b.updated = Date.now();
}

/** What to show under the scheduled time: {text, cls, late, x}. */
function status(x) {
  const sched = timeOf(x);
  if (x.flags.includes('C')) return { text: 'Cancelled', cls: 'bad', x: true };
  const l = b.mode === 'dep' ? b.ldb[x.key] : null;
  if (l?.x) return { text: 'Cancelled', cls: 'bad', x: true, reason: l.reason };
  const t = b.trust[x.key];
  const sx = state.stationByCrs.get(b.crs)?.sx || [];
  for (const s of sx) {
    const seen = t?.seen?.[s];
    const actual = seen && (b.mode === 'dep' ? seen.d ?? seen.p : seen.a ?? seen.p);
    if (actual) { const late = Math.round((actual - sched) / 60_000); return { text: fmtWall(actual), cls: lateCls(late), done: true, late }; }
  }
  if (l) {
    if (l.delayed) return { text: 'Delayed', cls: 'late', reason: l.reason };
    return { text: fmtWall(sched + (l.late || 0) * 60_000), cls: lateCls(l.late || 0), late: l.late || 0, reason: (l.late || 0) >= 5 ? l.reason : null, done: l.done };
  }
  if (t?.x) return { text: 'Cancelled', cls: 'bad', x: true };
  if (t && Number.isFinite(t.v)) return { text: fmtWall(sched + Math.max(0, t.v) * 60_000), cls: lateCls(t.v), late: t.v };
  return null;
}

function busyLevel(s, x) {
  const short = !!x && x.depW !== null && (shorterThanPlanned(b.consist?.[x.key], x.depW) || c2cShort(x));
  let n = 0;
  if (s?.lc && /^[123]$/.test(String(s.lc))) n = Number(s.lc);
  else if (Number.isFinite(s?.al)) n = s.al >= 90 ? 4 : s.al >= 70 ? 3 : s.al >= 35 ? 2 : 1;
  else {
    const ls = (s?.fm || []).map((c) => c[2]).filter(Number.isFinite);
    if (ls.length) { const a = ls.reduce((p, q) => p + q, 0) / ls.length; n = a >= 90 ? 4 : a >= 70 ? 3 : a >= 35 ? 2 : 1; }
  }
  // Shorter than planned: one level busier (at least medium)
  return short ? Math.min(4, Math.max(n + 1, 2)) : n;
}
const occ = (n) => (n ? `<span class="occ l${n}" title="${['', 'Low occupancy', 'Medium occupancy', 'High occupancy', 'Exceptionally high demand'][n]} expected">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">${PERSON}</i>`).join('')}${n === 4 ? '<b class="occ-x" aria-hidden="true">!</b>' : ''}</span>` : '');

function rowHtml(x, i) {
  const st = status(x);
  const other = b.mode === 'dep' ? x.dest : x.origin;
  const l = b.ldb[x.key];
  const plat = l?.plat || x.plat || '';
  const platChanged = l?.plat && x.plat && l.plat !== x.plat;
  const kind = kindOf(x);
  const cat = kind === 'freight' ? 'frt' : kind === 'ecs' ? 'ecs' : trainCat(x);
  const tag = kind === 'freight' ? 'Freight' : kind === 'ecs' ? 'Not in service' : '';
  const passing = x.passW !== null && x.passW !== undefined;
  const what = `${fmtWall(timeOf(x))} ${svcName(x)} ${b.mode === 'dep' ? 'to' : 'from'} ${other}`;
  return `<li class="bd-row ${st?.x ? 'x' : ''} ${passing || kind === 'freight' || kind === 'ecs' ? 'other' : ''}" style="--i:${Math.min(i, 12)}">
    <button class="bd-main" data-row="${esc(x.key)}" aria-label="Journey information: ${esc(what)}">
      <span class="bd-t"><b class="${st?.x ? 'struck' : ''}">${fmtWall(timeOf(x))}</b>${st && !st.x ? `<em class="${st.cls} ${/\d/.test(st.text) ? '' : 'word'}">${esc(st.text)}</em>` : ''}</span>
      <span class="bd-mid">
        <span class="bd-top"><span class="bd-mode cat-${cat}">${svcIcon(x)}</span><span class="bd-name">${kind === 'freight' || kind === 'ecs' ? esc(x.hc || '') : esc(svcName(x))}</span>${tag ? `<span class="bd-tag">${tag}</span>` : ''}${passing ? '<span class="bd-tag">Passes</span>' : ''}${occ(busyLevel(l?.s, x))}</span>
        <span class="bd-dest">${passing ? `${esc(x.origin)} to ${esc(x.dest)}` : `${b.mode === 'dep' ? 'to' : 'from'} ${esc(other)}`}</span>
        ${(() => { const t = b.mode === 'dep' && !st?.x ? terminates(l?.s) : null; return t ? `<span class="bd-warn"><span class="bd-alert" aria-hidden="true">!</span>${t.here ? 'Terminates here' : `Terminates at ${esc(t.name)}`}</span>` : ''; })()}
        ${st?.x ? `<span class="bd-warn"><span class="bd-alert x" aria-hidden="true">✕</span>Stop cancelled</span>`
          : st?.reason ? `<span class="bd-warn"><span class="bd-alert" aria-hidden="true">!</span>${esc(st.reason)}</span>` : ''}
      </span>
      <span class="bd-pl ${platChanged ? 'changed' : ''}">${plat ? `Pl. ${esc(plat)}` : ''}</span>
    </button>
  </li>`;
}

const CAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
const SLIDERS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h10M17 7h4M3 17h4M11 17h10"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

function filterText() {
  const f = [];
  if (b.filter.via) f.push(`${b.mode === 'dep' ? 'Calls at' : 'From'} ${state.stationByCrs.get(b.filter.via)?.n || b.filter.via}`);
  if (b.filter.op) f.push(operatorName(b.filter.op) || b.filter.op);
  const on = SHOW.filter(([k]) => b.show[k]);
  const std = b.show.pax && b.show.bus && !b.show.pass && !b.show.freight && !b.show.ecs;
  const short = { pax: 'Passenger', bus: 'Buses', pass: 'Passing', freight: 'Freight', ecs: 'Not in service' };
  if (!std) {
    const extra = ['pass', 'freight', 'ecs'].filter((k) => b.show[k]).map((k) => short[k]);
    f.push(b.show.pax && b.show.bus ? `All + ${extra.join(', ')}` : on.length ? on.map(([k]) => short[k]).join(', ') : 'Nothing');
  }
  return f.length ? f.join(' · ') : 'All';
}

function stopFilterText() {
  const on = STOP_KINDS.filter(([k]) => b.stopShow[k]);
  return on.length === STOP_KINDS.length ? 'All' : on.length ? on.map(([, n]) => n.split(' ')[0]).join(', ') : 'Nothing';
}

function render() {
  const el = b.el;
  if (!el || b.train) return;
  const st = state.stationByCrs.get(b.crs);
  const c = center();
  const stop = isStop(b.crs);
  const rows = stop ? stopVisible() : visible();
  const dayOf = (w) => new Date(dateWallMs(wallDate(w))).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  const when = `${b.at === null || wallDate(c) === wallDate(wallNow()) ? 'Today' : new Date(dateWallMs(wallDate(c))).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })}, ${fmtWall(c)}`;
  const ops = [...new Set(b.calls.map((x) => x.atoc).filter(Boolean))].sort((p, q) => (operatorName(p) || p).localeCompare(operatorName(q) || q));
  el.innerHTML = `
    ${kindHeader(b.mode, '', b.crs)}
    <div class="db-search"><div class="db-search-form">
      <div class="jp-form bd-form jp-dbform">
        <label class="bd-field"><input data-end="board" value="${esc(st?.n || '')}" placeholder="Station" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="jp-sugg" aria-label="Station"></label>
        <button type="button" class="bd-opt" data-whendlg aria-haspopup="dialog"><span class="bd-oi">${CAL}</span><span>Date/Time</span><b>${b.live ? 'Live' : esc(when)}</b><span class="bd-chev">${CHEV}</span></button>
        <button type="button" class="bd-opt" data-panel="filter" aria-expanded="${b.panel === 'filter'}"><span class="bd-oi">${SLIDERS}</span><span>Filter</span><b>${esc(stop ? stopFilterText() : filterText())}</b><span class="bd-chev ${b.panel === 'filter' ? 'open' : ''}">${CHEV}</span></button>
        ${b.panel === 'filter' && stop ? `<div class="bd-panel"><fieldset class="bd-show"><legend>Show</legend>${STOP_KINDS.map(([k, n]) => `<label class="bd-tog"><span>${n}</span><input type="checkbox" role="switch" data-stopshow="${k}" ${b.stopShow[k] ? 'checked' : ''}><span class="sw" aria-hidden="true"></span></label>`).join('')}</fieldset></div>`
        : b.panel === 'filter' ? `<div class="bd-panel">
          <label>${b.mode === 'dep' ? 'Calling at' : 'Coming from'}<input data-end="via" value="${esc(state.stationByCrs.get(b.filter.via)?.n || '')}" placeholder="Any station" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="jp-sugg"></label>
          <label>Operator<select data-act="op"><option value="">All operators</option>${ops.map((o) => `<option value="${esc(o)}" ${o === b.filter.op ? 'selected' : ''}>${esc(operatorName(o) || o)}</option>`).join('')}</select></label>
          <fieldset class="bd-show"><legend>Show</legend>${SHOW.map(([k, n]) => `<label class="bd-tog"><span>${n}</span><input type="checkbox" role="switch" data-show="${k}" ${b.show[k] ? 'checked' : ''}><span class="sw" aria-hidden="true"></span></label>`).join('')}</fieldset>
          ${b.filter.via || b.filter.op ? '<button type="button" class="bd-clear" data-act="clear">Clear filters</button>' : ''}
        </div>` : ''}
      </div></div>
      <div class="db-search-results"><div class="jp-results bd-list">
        <div class="bd-dateline"><span>${esc(dayOf(c))}</span><button type="button" class="bd-btn" data-act="now">Now</button><button type="button" class="bd-btn" data-act="earlier">Earlier</button></div>
        ${!b.crs ? '<p class="jp-empty">Choose a station to see its departures and arrivals.</p>'
          : b.loading && !(stop ? b.stopRows?.length : b.calls.length) ? '<p class="jp-empty">Loading the timetable…</p>'
          : b.error ? `<p class="jp-empty">Couldn't load this ${stop ? 'stop' : 'station'} (${esc(b.error)}).</p>`
          : stop ? `<ul class="bd-rows">${rows.map(stopRowHtml).join('') || `<li class="jp-empty">No ${b.mode === 'dep' ? 'departures' : 'arrivals'} found at this stop in this time range.</li>`}</ul>
            <p class="bd-src">Bus, tram and metro times from <a href="https://transitous.org" target="_blank" rel="noopener">Transitous</a>; live where the operator shares them.</p>
            <button class="jp-more" data-act="later">Later</button>`
          : `${b.msgs.length ? `<div class="bd-msg"><span class="db-ic">${ICON.alert}</span><span>${esc(b.msgs[0])}</span></div>` : ''}
            <ul class="bd-rows">${rows.map(rowHtml).join('') || `<li class="jp-empty">No ${b.mode === 'dep' ? 'departures' : 'arrivals'}${b.filter.via || b.filter.op ? ' match the filter' : ''} in this time range.</li>`}</ul>
            <button class="jp-more" data-act="later">Later</button>`}
      </div></div>
    </div>`;
  wire(el);
}

/** Times the trains on the board call at the filter station: key -> wall time. */
async function loadVia() {
  b.viaAt = null;
  const via = b.filter.via;
  if (!via) return;
  const { dates = [], ahead = [] } = await ttIndex();
  const all = new Set([...dates, ...ahead]);
  const c = center();
  const want = [wallDate(c - 86_400_000), wallDate(c), wallDate(c + 86_400_000)].filter((d) => all.has(d));
  const calls = await stationCalls(via, want).catch(() => []);
  if (via !== b.filter.via) return;
  b.viaAt = new Map(calls.map((y) => [y.key, b.mode === 'dep' ? y.arrW ?? y.depW : y.depW ?? y.arrW]));
}

function wire(el) {
  const inp = el.querySelector('input[data-end="board"]');
  suggest(inp, (code) => {
    if (!code || !state.stationByCrs.has(code)) return;
    storage.set('trakz.boardCrs', code);
    location.hash = `#board/${crsHash(code)}${b.mode === 'arr' ? '/arr' : ''}`;
  });
  el.querySelectorAll('[data-stopshow]').forEach((t) => (t.onchange = () => {
    b.stopShow[t.dataset.stopshow] = t.checked;
    storage.set('trakz.stopShow', b.stopShow);
    render();
  }));
  const liveSw = el.querySelector('[data-act="live"]'); // in the Date/Time panel, when open
  if (liveSw) liveSw.onchange = (e) => {
    b.live = e.target.checked;
    storage.set('trakz.boardLive', b.live);
    schedule();
    if (b.live) refresh().then(render); else render();
  };
  el.querySelectorAll('[data-mode]').forEach((x) => (x.onclick = async () => {
    if (b.mode === x.dataset.mode) return;
    b.mode = x.dataset.mode;
    storage.set('trakz.boardMode', b.mode);
    history.replaceState(null, '', boardHash());
    if (isStop(b.crs)) { b.stopRows = []; load(); return; }
    render();
    if (b.filter.via) { await loadVia(); render(); }
    refresh().then(render);
  }));
  el.querySelector('[data-whendlg]')?.addEventListener('click', () => openWhen({
    title: whenDialog() ? 'Date and time' : 'Date / time', at: b.at, live: { on: b.live, label: 'Live (updates every 30 seconds)' },
    onApply: ({ at, live: lv }) => {
      if (lv !== b.live) { b.live = lv; storage.set('trakz.boardLive', b.live); schedule(); }
      b.at = at; b.span = 2; b.early = 0;
      load().then(async () => { if (b.filter.via) { await loadVia(); render(); } });
    },
  }));
  el.querySelectorAll('[data-panel]').forEach((x) => (x.onclick = () => { b.panel = b.panel === x.dataset.panel ? null : x.dataset.panel; render(); }));
  const day = el.querySelector('[data-act="day"]');
  const time = el.querySelector('[data-act="time"]');
  const setAt = () => {
    const [h, m] = (time?.value || fmtWall(center())).split(':').map(Number);
    b.at = dateWallMs(day?.value || wallDate(center())) + (h * 60 + m) * 60_000;
    b.span = 2; b.early = 0;
    load().then(async () => { if (b.filter.via) { await loadVia(); render(); } });
  };
  if (day) day.onchange = () => { if (day.value) setAt(); };
  if (time) time.onchange = setAt;
  const via = el.querySelector('input[data-end="via"]');
  if (via) {
    suggest(via, async (code) => {
      if (!code || !state.stationByCrs.has(code)) return;
      b.filter.via = code;
      render();
      await loadVia();
      render();
    }, { railOnly: true });
  }
  el.querySelectorAll('[data-show]').forEach((t) => (t.onchange = async () => {
    b.show[t.dataset.show] = t.checked;
    storage.set('trakz.boardShow', b.show);
    if (wantOthers() && !b.others.length && b.calls.length) {
      const c = center();
      const { dates = [] } = await ttIndex();
      b.others = await stationOthers(b.crs, [wallDate(c - 86_400_000), wallDate(c), wallDate(c + 86_400_000)].filter((d) => dates.includes(d))).catch(() => []);
    }
    render();
    refresh().then(render);
  }));
  const op = el.querySelector('[data-act="op"]');
  if (op) op.onchange = () => { b.filter.op = op.value || null; render(); };
  el.querySelector('[data-act="clear"]')?.addEventListener('click', () => { b.filter = { via: null, op: null }; b.viaAt = null; render(); });
  el.querySelector('[data-act="now"]').onclick = () => { b.at = null; b.span = 2; b.early = 0; load().then(async () => { if (b.filter.via) { await loadVia(); render(); } }); };
  el.querySelector('[data-act="earlier"]').onclick = () => { b.early += 1; render(); refresh().then(render); };
  el.querySelector('[data-act="later"]')?.addEventListener('click', () => { b.span += 2; render(); refresh().then(render); });
  el.querySelectorAll('[data-row]').forEach((x) => (x.onclick = () => {
    b.scroll = window.scrollY;
    b.pushed = true;
    location.hash = `${boardHash()}${b.mode === 'arr' ? '' : '/dep'}/${encodeURIComponent(x.dataset.row)}`;
  }));
}
