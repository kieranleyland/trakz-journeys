// Other operators' own data (Rail Data Marketplace), as tables built by Trakz:
//   /data/tp-loads.json  TransPennine Express passenger counts: average people on board leaving each stop, by day
//   /data/se-loads.json  Southeastern passenger counts (same layout as Greater Anglia's)
//   /data/wmt-plan.json  West Midlands Trains / London Northwestern planned formation and capacity at each stop
// Matched only on the exact headcode, station and departure time: nothing is inferred.

const tables = {};
const get = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const DAYS = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const hhmm = (w) => new Date(w).toISOString().slice(11, 16);
const dow = (w) => (new Date(w).getUTCDay() + 6) % 7;

/** Load the table for this operator's trains (once). */
export function loadOps(atoc) {
  const k = { TP: 'tp', LM: 'wmt', SE: 'se' }[atoc];
  if (!k) return Promise.resolve();
  tables[k] ??= get({ tp: '/data/tp-loads.json', wmt: '/data/wmt-plan.json', se: '/data/se-loads.json' }[k]).then((d) => { opsData[k] = d; });
  return tables[k];
}
export const opsData = { tp: null, wmt: null, se: null };

/** TransPennine Express: { people, fleet, few, day } leaving `crs` at wall time `depW`, or null. */
export function tpLoad(hc, crs, depW) {
  const e = opsData.tp?.l?.[`${hc}|${crs}|${hhmm(depW)}`];
  if (!e || !Number.isFinite(depW)) return null;
  const i = dow(depW);
  if (e[0][i] === null || e[0][i] === undefined) return null;
  return { people: e[0][i], fleet: e[1], few: Boolean(e[2] & (1 << i)), day: DAYS[i] };
}

/** West Midlands Trains: { name, cars, seats, total } planned leaving `crs` at `depW`, or null. */
export function wmtPlan(hc, crs, depW) {
  const d = opsData.wmt;
  const e = d?.l?.[`${hc}|${crs}|${hhmm(depW)}`];
  if (!e || !Number.isFinite(depW)) return null;
  const i = e[[2, 0, 0, 0, 0, 0, 1][new Date(depW).getUTCDay()]]; // weekday, Saturday, Sunday
  const f = d.f[i];
  if (!f) return null;
  return { name: f[0].replace(/\+/g, ' + '), cars: f[1], seats: f[2], total: f[3], file: d.file };
}

/** Southeastern: { people, seats, few, from, to, day } leaving `crs` at `depW`, or null. */
export function seLoad(hc, crs, depW) {
  const d = opsData.se;
  const e = d?.l?.[`${hc}|${crs}|${hhmm(depW)}`];
  if (!e || !Number.isFinite(depW)) return null;
  const i = dow(depW);
  if (e[0][i] === null || e[0][i] === undefined) return null;
  return { people: e[0][i], seats: e[1] || null, few: Boolean(e[2] & (1 << i)), from: d.from, to: d.to, day: DAYS[i] };
}
