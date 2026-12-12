// Departures and arrivals at a station, laid out like a travel-planner app's station board.
// Timetable from Trakz; live times from Darwin (departures) and TRUST (both), refreshed every
// 30 seconds while Live is on.
import { state } from './state.js';
import { esc, operatorName, fmtWall, wallNow, wallDate, dateWallMs, storage, MINOR_DELAY_MIN, MAJOR_DELAY_MIN } from './util.js';
import { stationCalls, service, ttIndex } from './timetable.js';
import { ldbDepartures, matchService, departureEntry } from './ldb.js';
import { suggest, trainCat, ICON, PERSON, openTrainInfo } from './route.js';
import { parkMap } from './trainmap.js';

const H = 3_600_000;
const EVERY = 30_000;
const b = {
  el: null, crs: null, mode: storage.get('trakz.boardMode', 'dep'), at: null, span: 2, early: 0,
  calls: [], ldb: {}, trust: {}, msgs: [], open: new Set(), svc: new Map(),
  train: null, pushed: false, scroll: 0, live: storage.get('trakz.boardLive', true), timer: null, tick: null, updated: 0, loading: false, error: null, seq: 0,
};

const center = () => b.at ?? wallNow();
const timeOf = (c) => (b.mode === 'arr' ? c.arrW : c.depW);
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
  if (mode === 'arr' || mode === 'dep') b.mode = mode;
  const code = crs && state.stationByCrs.has(crs) ? crs : storage.get('trakz.boardCrs', null);
  if (code !== b.crs) { b.crs = code; b.at = null; b.span = 2; b.early = 0; b.calls = []; b.ldb = {}; b.trust = {}; b.msgs = []; b.open = new Set(); }
  let key = null;
  try { key = train ? decodeURIComponent(train) : null; } catch { /* bad link */ }
  const leaving = b.train && !key;
  b.train = key;
  if (key) {
    // A train's journey information, opened from a row (or a shared link)
    if (!b.calls.some((x) => x.key === key) && b.crs) await load();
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

const boardHash = () => `#board/${b.crs || ''}${b.mode === 'arr' ? '/arr' : ''}`;

/** Journey information for the open train, with live times when known. */
async function showTrain(quiet) {
  const x = b.calls.find((y) => y.key === b.train);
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
  return `${b.live ? 'Live · ' : ''}updated ${s < 10 ? 'just now' : s < 60 ? `${s} s ago` : `${Math.round(s / 60)} min ago`}`;
}

async function load() {
  const seq = ++b.seq;
  b.loading = true;
  b.error = null;
  render();
  try {
    const { dates = [], ahead = [] } = await ttIndex();
    const all = new Set([...dates, ...ahead]);
    const c = center();
    const want = [wallDate(c - 86_400_000), wallDate(c), wallDate(c + 86_400_000)].filter((d) => all.has(d));
    const calls = await stationCalls(b.crs, want);
    if (seq !== b.seq) return;
    b.calls = calls;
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
  return b.calls.filter((x) => { const t = timeOf(x); return t !== null && t >= from && t <= to; })
    .sort((p, q) => timeOf(p) - timeOf(q));
}

let crsByName = null;
const destCrsOf = (n) => {
  if (!crsByName) { crsByName = new Map(); for (const [c, st] of state.stationByCrs) crsByName.set(st.n, c); }
  return crsByName.get(n) || null;
};

/** Live data for the trains on screen: Darwin for departures, TRUST running data for both. */
async function refresh() {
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
        if (x.depW === null) continue;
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

function busyLevel(s) {
  if (!s) return 0;
  if (s.lc && /^[123]$/.test(String(s.lc))) return Number(s.lc);
  if (Number.isFinite(s.al)) return s.al >= 70 ? 3 : s.al >= 35 ? 2 : 1;
  const ls = (s.fm || []).map((c) => c[2]).filter(Number.isFinite);
  if (!ls.length) return 0;
  const a = ls.reduce((p, q) => p + q, 0) / ls.length;
  return a >= 70 ? 3 : a >= 35 ? 2 : 1;
}
const occ = (n) => (n ? `<span class="occ l${n}" title="${['', 'Low', 'High', 'Very high'][n]} occupancy expected">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">${PERSON}</i>`).join('')}</span>` : '');

function rowHtml(x, i) {
  const st = status(x);
  const open = b.open.has(x.key);
  const other = b.mode === 'dep' ? x.dest : x.origin;
  const l = b.ldb[x.key];
  const plat = l?.plat || x.plat || '';
  const platChanged = l?.plat && x.plat && l.plat !== x.plat;
  const cat = trainCat(x);
  const bus = x.flags.includes('B');
  const svc = b.svc.get(x.key);
  const here = svc ? svc.calls.findIndex((c) => !c.isPass && c.crs === b.crs) : -1;
  const list = svc && here >= 0 ? (b.mode === 'dep' ? svc.calls.slice(here + 1) : svc.calls.slice(0, here)).filter((c) => !c.isPass) : null;
  const via = list ? list.filter((c) => c.name !== other).slice(0, 3).map((c) => c.name).join(', ') : '';
  return `<li class="bd-row ${st?.x ? 'x' : ''} ${open ? 'open' : ''}" style="--i:${Math.min(i, 12)}">
    <button class="bd-main" data-row="${esc(x.key)}" aria-label="Journey information: ${esc(`${fmtWall(timeOf(x))} ${x.atoc || ''} ${x.hc || ''} ${b.mode === 'dep' ? 'to' : 'from'} ${other}`)}">
      <span class="bd-t"><b class="${st?.x ? 'struck' : ''}">${fmtWall(timeOf(x))}</b>${st ? `<em class="${st.cls}">${esc(st.text)}</em>` : ''}</span>
      <span class="bd-mid">
        <span class="bd-top"><span class="db-badge cat-${cat}">${bus ? ICON.bus : ICON.train}<i></i><b>${esc(x.atoc || '')} ${esc(x.hc || '')}</b></span>${occ(busyLevel(l?.s))}</span>
        <span class="bd-dest">${b.mode === 'dep' ? '' : '<small>from </small>'}${esc(other)}</span>
        ${via ? `<span class="bd-via">${b.mode === 'dep' ? 'via' : 'from'} ${esc(via)}</span>` : ''}
        ${st?.reason ? `<span class="bd-warn">${esc(st.reason)}</span>` : ''}
      </span>
      ${plat ? `<span class="bd-pl ${platChanged ? 'changed' : ''}">Pl. ${esc(plat)}</span>` : '<span></span>'}
    </button>
    <button class="bd-exp" data-stops="${esc(x.key)}" aria-expanded="${open}" aria-label="${open ? 'Hide' : 'Show'} calling points"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    ${open ? `<div class="bd-stops" style="--lc:${cat === 'ld' ? 'var(--md-on-surface)' : 'var(--accent)'}">${list ? stopsHtml(x, svc, here, list) : '<p class="bd-load">Loading calling points…</p>'}</div>` : ''}
  </li>`;
}

function stopsHtml(x, svc, here, list) {
  const me = svc.calls[here];
  const rows = b.mode === 'dep' ? [me, ...list] : [...list, me];
  const op = operatorName(x.atoc);
  return `<p class="bd-op">${esc(op || '')}${svc.calls.length ? ` · ${b.mode === 'dep' ? `${list.length} stop${list.length === 1 ? '' : 's'} to ${esc(x.dest)}` : `${list.length} stop${list.length === 1 ? '' : 's'} from ${esc(x.origin)}`}` : ''}</p>
    ${rows.map((c, k) => {
      const t = c === me ? timeOf(x) : (b.mode === 'dep' ? c.arrW ?? c.depW : c.depW ?? c.arrW);
      const end = k === 0 || k === rows.length - 1;
      return `<div class="db-istop bd-is ${c === me ? 'me' : ''} ${end ? 'end' : ''}">
        <div class="db-tc"><span>${t !== null ? fmtWall(t) : ''}</span></div>
        <div class="db-iline" aria-hidden="true"><i></i></div>
        <div class="db-iname">${c.crs && c !== me ? `<a href="#board/${esc(c.crs)}">${esc(c.name)}</a>` : esc(c.name)}</div>
        ${c.plat ? `<span class="db-ipl">Pl. ${esc(c.plat)}</span>` : '<span></span>'}
      </div>`;
    }).join('')}
    <a class="bd-plan" href="#route/${esc(b.crs)}/${esc(destCrsOf(b.mode === 'dep' ? x.dest : x.origin) || '')}">Plan a journey ${b.mode === 'dep' ? 'to' : 'from'} ${esc(b.mode === 'dep' ? x.dest : x.origin)}</a>`;
}

function render() {
  const el = b.el;
  if (!el || b.train) return;
  const st = state.stationByCrs.get(b.crs);
  const c = center();
  const rows = visible();
  const day = new Date(dateWallMs(wallDate(c))).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
  el.innerHTML = `
    <header class="db-head"><div class="db-titles"><h2>${b.mode === 'dep' ? 'Departures' : 'Arrivals'}</h2><p data-updated>${updatedText()}</p></div>
      <label class="bd-live" title="Update automatically every 30 seconds"><input type="checkbox" role="switch" data-act="live" ${b.live ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span class="lb"><i class="${b.live ? 'on' : ''}"></i>Live</span></label></header>
    <div class="bd-wrap">
      <div class="bd-form">
        <label class="cx-field bd-field"><span class="bd-ic">${ICON.pin}</span><input data-end="board" value="${esc(st?.n || '')}" placeholder="Station" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="jp-sugg" aria-label="Station"></label>
        <div class="bd-ctl">
          <div class="jp-seg" role="group" aria-label="Departures or arrivals"><button type="button" data-mode="dep" aria-pressed="${b.mode === 'dep'}">Departures</button><button type="button" data-mode="arr" aria-pressed="${b.mode === 'arr'}">Arrivals</button></div>
          <label class="jp-date cx-date"><span>${b.at === null ? 'Today' : day}</span><input type="date" data-act="day" value="${wallDate(c)}" aria-label="Date"></label>
          <input type="time" class="bd-time" data-act="time" value="${fmtWall(c)}" aria-label="Time (UK)">
          <button type="button" class="cx-btn ${b.at === null ? 'on' : ''}" data-act="now">Now</button>
        </div>
      </div>
      <div class="bd-list">
        ${!b.crs ? '<p class="jp-empty">Choose a station to see its departures and arrivals.</p>'
          : b.loading && !b.calls.length ? '<p class="jp-empty">Loading the timetable…</p>'
          : b.error ? `<p class="jp-empty">Couldn't load this station (${esc(b.error)}).</p>`
          : `${b.msgs.length ? `<div class="bd-msg"><span class="db-ic">${ICON.alert}</span><span>${esc(b.msgs[0])}</span></div>` : ''}
            <div class="cx-dateline"><span>${day}${st ? ` · ${esc(st.n)}` : ''}</span><button type="button" class="cx-btn" data-act="earlier">Earlier</button></div>
            <ul class="bd-rows">${rows.map(rowHtml).join('') || `<li class="jp-empty">No ${b.mode === 'dep' ? 'departures' : 'arrivals'} in this time range.</li>`}</ul>
            <button class="jp-more" data-act="later">Later</button>`}
      </div>
    </div>`;
  wire(el);
}

function wire(el) {
  const inp = el.querySelector('input[data-end="board"]');
  suggest(inp, (code) => {
    if (!code || !state.stationByCrs.has(code)) return;
    storage.set('trakz.boardCrs', code);
    location.hash = `#board/${code}${b.mode === 'arr' ? '/arr' : ''}`;
  }, { railOnly: true });
  el.querySelector('[data-act="live"]').onchange = (e) => {
    b.live = e.target.checked;
    storage.set('trakz.boardLive', b.live);
    schedule();
    if (b.live) refresh().then(render); else render();
  };
  el.querySelectorAll('[data-mode]').forEach((x) => (x.onclick = () => {
    if (b.mode === x.dataset.mode) return;
    b.mode = x.dataset.mode;
    storage.set('trakz.boardMode', b.mode);
    b.open = new Set();
    history.replaceState(null, '', `#board/${b.crs || ''}${b.mode === 'arr' ? '/arr' : ''}`);
    render();
    refresh().then(render);
  }));
  const day = el.querySelector('[data-act="day"]');
  const time = el.querySelector('[data-act="time"]');
  const setAt = () => {
    const [h, m] = (time.value || '00:00').split(':').map(Number);
    b.at = dateWallMs(day.value) + (h * 60 + m) * 60_000;
    b.span = 2; b.early = 0; b.open = new Set();
    load();
  };
  day.onchange = () => { if (day.value) setAt(); };
  day.closest('.jp-date')?.addEventListener('click', (e) => { if (e.target !== day) { e.preventDefault(); try { day.showPicker(); } catch { day.focus(); } } });
  time.onchange = setAt;
  el.querySelector('[data-act="now"]').onclick = () => { b.at = null; b.span = 2; b.early = 0; load(); };
  el.querySelector('[data-act="earlier"]')?.addEventListener('click', () => { b.early += 1; render(); refresh().then(render); });
  el.querySelector('[data-act="later"]')?.addEventListener('click', () => { b.span += 2; render(); refresh().then(render); });
  el.querySelectorAll('[data-row]').forEach((x) => (x.onclick = () => {
    b.scroll = window.scrollY;
    b.pushed = true;
    location.hash = `${boardHash()}${b.mode === 'arr' ? '' : '/dep'}/${encodeURIComponent(x.dataset.row)}`;
  }));
  el.querySelectorAll('[data-stops]').forEach((x) => (x.onclick = async () => {
    const key = x.dataset.stops;
    if (b.open.has(key)) { b.open.delete(key); render(); return; }
    b.open.add(key);
    render();
    if (!b.svc.has(key)) {
      const call = b.calls.find((y) => y.key === key);
      const svc = call ? await service(call.uid, call.date).catch(() => null) : null;
      if (svc) b.svc.set(key, svc);
      render();
    }
  }));
}
