// trakz-journeys.pages.dev has moved to trakz.pages.dev. The front page (and the old service worker) are
// served here so saved journeys can come along; every other address goes straight to the same one there.
export async function onRequest(ctx) {
  const u = new URL(ctx.request.url);
  if (u.pathname === '/' || u.pathname === '/index.html' || u.pathname === '/sw.js') return ctx.next();
  return Response.redirect(`https://trakz.pages.dev${u.pathname}${u.search}`, 301);
}
