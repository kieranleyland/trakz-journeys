// Timetables, stations and live departures come from Trakz (trakz.pages.dev), which builds them.
// Fetched server-side so the browser stays on one origin; Cloudflare caches the answers.
const ORIGIN = 'https://trakz.pages.dev';
export async function proxy({ request }, ttl) {
  const u = new URL(request.url);
  const r = await fetch(ORIGIN + u.pathname + u.search, { cf: { cacheTtl: ttl, cacheEverything: true } });
  const h = new Headers(r.headers);
  h.set('cache-control', `public, max-age=${ttl}`);
  h.delete('set-cookie');
  return new Response(r.body, { status: r.status, headers: h });
}
