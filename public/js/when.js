// Date and time dialog for wide screens: a calendar month, the time with - / +, Now and Accept, over the page.
// Closing it (X, Escape or outside) keeps the changes, like Accept.
import { esc, fmtWall, wallNow, wallDate, dateWallMs } from './util.js';

const DAY = 86_400_000;
const STEP = 15; // minutes per - / +
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const PREV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
const NEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const MONTH = (y, m) => new Date(Date.UTC(y, m, 1)).toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const SHORT = (y, m) => new Date(Date.UTC(y, m, 1)).toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'short' });

/**
 * openWhen({ title, at, mode, modes: [[key, label], ...] | null, min, max, live: { on, label } | null, onApply })
 * at: wall-clock ms or null (now). onApply({ at, mode, live }) is called once when the dialog closes with changes.
 */
export function openWhen({ title = 'Date and time', at = null, mode = null, modes = null, min = null, max = null, live = null, onApply }) {
  document.querySelector('.wd-back')?.remove();
  const start = at ?? wallNow();
  const s = { date: wallDate(start), mins: Math.floor((start - dateWallMs(wallDate(start))) / 60_000), mode, live: live?.on ?? null, now: at === null, dirty: false };
  const d0 = new Date(dateWallMs(s.date));
  let view = { y: d0.getUTCFullYear(), m: d0.getUTCMonth() };
  const today = wallDate(wallNow());
  const ok = (d) => (!min || d >= min) && (!max || d <= max);

  const back = document.createElement('div');
  back.className = 'wd-back';
  document.body.append(back);
  const prevFocus = document.activeElement;

  const grid = () => {
    const first = Date.UTC(view.y, view.m, 1);
    const lead = (new Date(first).getUTCDay() + 6) % 7; // Monday first
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = wallDate(first + (i - lead) * DAY + 12 * 3_600_000);
      const dt = new Date(dateWallMs(d));
      const other = dt.getUTCMonth() !== view.m;
      if (i >= 35 && other && i % 7 === 0) break; // no all-next-month last row
      cells.push(`<button type="button" class="wd-day ${other ? 'other' : ''} ${d === s.date ? 'sel' : ''} ${d === today ? 'today' : ''}" data-day="${d}" ${ok(d) ? '' : 'disabled'} aria-pressed="${d === s.date}" aria-label="${dt.toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })}">${String(dt.getUTCDate()).padStart(2, '0')}</button>`);
    }
    return cells.join('');
  };
  const hhmm = () => `${String(Math.floor(s.mins / 60)).padStart(2, '0')}:${String(s.mins % 60).padStart(2, '0')}`;
  const draw = () => {
    const pm = view.m ? [view.y, view.m - 1] : [view.y - 1, 11];
    const nm = view.m === 11 ? [view.y + 1, 0] : [view.y, view.m + 1];
    const canPrev = !min || wallDate(Date.UTC(view.y, view.m, 1) - DAY + 12 * 3_600_000) >= min;
    const canNext = !max || wallDate(Date.UTC(...nm, 1) + 12 * 3_600_000) <= max;
    back.innerHTML = `<div class="wd" role="dialog" aria-modal="true" aria-labelledby="wd-title">
      <div class="wd-head"><h2 id="wd-title">${esc(title)}</h2><button type="button" class="wd-x" data-wd="close" aria-label="Close (keeps changes)" title="Close">${X}</button></div>
      ${modes ? `<div class="wd-seg" role="group" aria-label="Departure or arrival">${modes.map(([k, l]) => `<button type="button" data-wdmode="${k}" aria-pressed="${s.mode === k}">${esc(l)}</button>`).join('')}</div>` : ''}
      ${live ? `<label class="wd-live bd-live"><span>${esc(live.label || 'Live')}</span><input type="checkbox" role="switch" data-wd="live" ${s.live ? 'checked' : ''}><span class="sw" aria-hidden="true"></span></label>` : ''}
      <div class="wd-cal">
        <div class="wd-month">
          <button type="button" data-wd="prev" ${canPrev ? '' : 'disabled'} aria-label="Previous month">${PREV}<span>${SHORT(...pm)}</span></button>
          <b>${MONTH(view.y, view.m)}</b>
          <button type="button" data-wd="next" ${canNext ? '' : 'disabled'} aria-label="Next month"><span>${SHORT(...nm)}</span>${NEXT}</button>
        </div>
        <div class="wd-grid">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => `<span class="wd-dow">${x}</span>`).join('')}${grid()}</div>
      </div>
      <div class="wd-time">
        <button type="button" class="wd-step" data-wd="minus" aria-label="${STEP} minutes earlier">−</button>
        <input type="time" data-wd="time" value="${hhmm()}" aria-label="Time">
        <button type="button" class="wd-step" data-wd="plus" aria-label="${STEP} minutes later">+</button>
        <button type="button" class="wd-now" data-wd="now">Now</button>
      </div>
      <button type="button" class="wd-accept" data-wd="accept">Accept</button>
    </div>`;
  };
  const close = (apply = true) => {
    document.removeEventListener('keydown', onKey, true);
    back.remove();
    prevFocus?.focus?.();
    if (apply && s.dirty) onApply({ at: s.now ? null : dateWallMs(s.date) + s.mins * 60_000, mode: s.mode, live: s.live });
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  const touch = () => { s.dirty = true; s.now = false; if (live) s.live = false; }; // a chosen time isn't live
  back.addEventListener('click', (e) => {
    if (e.target === back) { close(); return; }
    const t = e.target.closest('button');
    if (!t || t.disabled) return;
    if (t.dataset.day) { s.date = t.dataset.day; touch(); draw(); return; }
    if (t.dataset.wdmode) { s.mode = t.dataset.wdmode; s.dirty = true; draw(); return; }
    const a = t.dataset.wd;
    if (a === 'close' || a === 'accept') close();
    else if (a === 'prev') { view = view.m ? { y: view.y, m: view.m - 1 } : { y: view.y - 1, m: 11 }; draw(); }
    else if (a === 'next') { view = view.m === 11 ? { y: view.y + 1, m: 0 } : { y: view.y, m: view.m + 1 }; draw(); }
    else if (a === 'minus' || a === 'plus') {
      let m = a === 'plus' ? Math.floor(s.mins / STEP) * STEP + STEP : Math.ceil(s.mins / STEP) * STEP - STEP;
      let d = s.date;
      if (m < 0) { const p = wallDate(dateWallMs(d) - DAY + 12 * 3_600_000); if (ok(p)) { d = p; m += 1440; } else m = 0; }
      if (m >= 1440) { const n = wallDate(dateWallMs(d) + DAY + 12 * 3_600_000); if (ok(n)) { d = n; m -= 1440; } else m = 1440 - STEP; }
      s.date = d; s.mins = m; touch();
      const dt = new Date(dateWallMs(d)); view = { y: dt.getUTCFullYear(), m: dt.getUTCMonth() };
      draw();
    } else if (a === 'now') {
      const n = wallNow();
      s.date = wallDate(n); s.mins = Math.floor((n - dateWallMs(s.date)) / 60_000); s.now = true; s.dirty = true;
      close();
    }
  });
  back.addEventListener('change', (e) => {
    if (e.target.dataset.wd === 'time' && e.target.value) { const [h, m] = e.target.value.split(':').map(Number); s.mins = h * 60 + m; touch(); }
    if (e.target.dataset.wd === 'live') { s.live = e.target.checked; s.dirty = true; }
  });
  draw();
  back.querySelector('.wd-day.sel, .wd-x')?.focus();
}

/** Wide screens get the dialog; phones keep the panel that opens under the row. */
export const whenDialog = () => window.matchMedia('(min-width: 1000px)').matches;
