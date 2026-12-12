// Where one train is now: picks it out of Trakz's live map snapshot (/api/map), so the browser
// doesn't download every train in the country. ?uid=C12345&date=2026-12-12
const ORIGIN = 'https://trakz.pages.dev';
const FIELDS = ['id', 'descr', 'lat', 'lon', 'precision', 'location', 'area', 'updated', 'platform', 'signal', 'v', 'x', 'uid', 'runDate', 'trainId', 'due', 'heading'];

export async function onRequestGet({ request }) {
  const u = new URL(request.url);
  const uid = u.searchParams.get('uid') || '';
  const date = u.searchParams.get('date') || '';
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=15' } });
  if (!/^[A-Z0-9 ]{1,8}$/i.test(uid) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'bad request' }, 400);
  const r = await fetch(`${ORIGIN}/api/map`, { cf: { cacheTtl: 15, cacheEverything: true } });
  if (!r.ok) return json({ error: `upstream ${r.status}` }, 502);
  const data = await r.json();
  for (const a of data.trains || []) {
    if (a[12] !== uid || (a[13] && a[13] !== date)) continue;
    const t = Object.fromEntries(FIELDS.map((k, i) => [k, a[i] ?? null]));
    if (t.lat === null || t.lon === null) continue;
    return json({ found: true, train: t });
  }
  return json({ found: false });
}
