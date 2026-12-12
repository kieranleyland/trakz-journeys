# Trakz Journeys

A UK journey planner: National Rail trains with live times and platforms, up to one change,
Tube / DLR / Elizabeth line connections across London with live TfL times, and bus or tram
links between nearby stations elsewhere (e.g. Manchester Piccadilly to Victoria).

A companion to [Trakz](https://trakz.pages.dev/) (live train map and departure boards), which
builds the timetables and live data this site uses.

## How it works

- Static site in `public/` (plain ES modules, no build step), hosted on Cloudflare Pages.
- `functions/tt`, `functions/data`, `functions/api/ldb`: pass timetable files, the station list
  and live departures through from trakz.pages.dev, so the browser talks to one origin.
- `functions/api/tfl`: TfL Unified API (journeys, arrivals, line status). Optional Pages secret
  `TFL_APP_KEY` for higher rate limits.
- `functions/api/local.js`: bus and tram options from [Transitous](https://transitous.org), only fetched
  when someone opens a connection's details, cached for 5 minutes.
- `functions/api/trust.js`: live running data for a train's journey information, from Trakz.
- `public/tube/network.json`: offline Tube graph for planning, built by `scripts/build-tube.mjs`.

## Deploying

Pushes to `main` deploy with GitHub Actions. Add these repository secrets
(Settings → Secrets and variables → Actions): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
and optionally `TFL_APP_KEY`.

## Data and credits

- Train timetables: Network Rail (SCHEDULE), live times: National Rail Darwin, via Trakz.
- Tube network: [tubemaps](https://github.com/nicola/tubemaps) datasets (ISC licence).
- Bus and tram routing: [Transitous](https://transitous.org/sources/) (community-run, open data;
  see their sources page for the data used).
- Live Tube data: Powered by TfL Open Data. Contains OS data © Crown copyright and database rights.
- Route maps: [MapLibre GL](https://maplibre.org) with [OpenFreeMap](https://openfreemap.org) tiles (© OpenMapTiles, © OpenStreetMap contributors);
  track geometry from OpenStreetMap and live train positions, both via Trakz.

## Licence

MIT, see [LICENSE](LICENSE).
