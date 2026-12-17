// On-board features: icons and names, and where bikes and wheelchairs go on fleets whose
// operator publishes it.
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const FEAT_ICON = {
  wifi: I('<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>'),
  power: I('<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>'),
  usb: I('<path d="M12 21V5M12 5l-3 3M12 5l3 3M12 15l-5-3V9M12 13l5-3V8"/><circle cx="12" cy="21" r="1"/><rect x="15.5" y="6" width="3" height="2"/><circle cx="7" cy="8" r="1"/>'),
  ac: I('<path d="M12 2v20M4 6l16 12M20 6L4 18M9 3l3 3 3-3M9 21l3-3 3 3"/>'),
  bike: I('<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-7h5l3 7M10 9l2 7h-6M14 5h2l1 4"/>'),
  access: I('<circle cx="11" cy="4" r="1.6"/><path d="M11 7v6h6l2 6M11 10h5"/><path d="M8 11a5 5 0 1 0 7 6"/>'),
  toilet: I('<path d="M7 3h4v8H7zM5 11h14a7 7 0 0 1-7 7l1 3H8l1-3"/>'),
  quiet: I('<path d="M4 9h4l5-4v14l-5-4H4zM17 9l4 6M21 9l-4 6"/>'),
  first: I('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'),
  seat: I('<path d="M7 3v10h10M7 13l-2 8M17 13v8M7 9h7"/>'),
  busy: I('<circle cx="12" cy="7" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>'),
  buffet: I('<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3c-1 1.2 1 2 0 3.5M11.5 3c-1 1.2 1 2 0 3.5"/>'),
  shop: I('<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>'),
  premium: I('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'),
  atoilet: I('<path d="M7 3h4v8H7zM5 11h14a7 7 0 0 1-7 7l1 3H8l1-3"/><circle cx="18" cy="4" r="1.4"/>'),
};
export const FEAT_NAME = {
  wifi: 'Free Wi-Fi', power: 'Plug sockets', usb: 'USB charging', ac: 'Air conditioning', bike: 'Bike spaces',
  access: 'Wheelchair spaces', toilet: 'Toilets', quiet: 'Quieter coach', first: 'First class', buffet: 'Café bar',
  atoilet: 'Accessible toilet', shop: 'Shop', premium: 'First or Standard Premium',
};
/** Class number from a fleet id ("720/5" -> "720"). */
export const fleetClass = (id) => (String(id || '').match(/^\d{2,3}/) || [''])[0];

// Where bikes, wheelchairs, first class, the café bar and accessible toilets are, by coach letter, from operators'
// published seating plans (operator + class -> coach count -> letter -> features). Only fleets with a published plan.
//   Avanti Pendolino and Evero: avantiwestcoast.co.uk seating plans 2026 (Pendolino 9 and 11 coach; Evero 5, 7 and
//     10 coach). premium: "First or Standard Premium" coaches; quiet: Quiet Coach.
//   LNER Azuma: "Azuma Coach Layouts, 5, 9 and 10 coach trains" (LNER2710 seat maps V3). first: first class
//     (K and D are part first, part standard); bikes: bike storage; quiet: the 9 coach train's Quieter Coach.
//   LNER Intercity 225 (class 91 + Mk4): "Intercity 225 Coach Layouts, 7 coach train" (LNER3262). No bike storage shown.
const AZ5 = { E: ['first', 'access', 'atoilet'], D: ['first', 'bike'], B: ['buffet'], A: ['atoilet'] };
const AZ9 = { M: ['first', 'access', 'atoilet'], L: ['first'], K: ['first', 'bike'], H: ['quiet'], G: ['buffet'], A: ['access', 'atoilet'] };
const AZ10 = { M: ['first', 'access', 'atoilet'], K: ['first', 'bike'], G: ['buffet'], F: ['atoilet'], ...AZ5 };
const IC7 = { L: ['first', 'access', 'atoilet'], K: ['first'], H: ['buffet'], F: ['access', 'atoilet'] };
const PEN9 = { A: ['bike', 'quiet'], B: ['access'], C: ['shop'], D: ['access'], H: ['premium'], J: ['premium'], K: ['first', 'access'] };
const PEN11 = { ...PEN9 };
const EV5 = { A: ['access', 'quiet'], B: ['bike', 'shop'], D: ['bike'], J: ['first', 'access'] };
const EV10 = { ...EV5, L: ['access', 'quiet'], M: ['bike', 'shop'], P: ['bike'], K: ['first', 'access'] };
const EV7 = { A: ['access', 'quiet'], B: ['bike'], D: ['shop'], H: ['premium', 'bike'], J: ['first', 'access'] };
//   GWR Intercity Express (80x): GWR Facilities Guide May 2023 (5 and 9 coach; a 10 coach train is two 5s, G-L
//     as A-E). Coach E / L wheelchair spaces are in first class (standard ticket holders are upgraded).
const GW5 = { A: ['quiet', 'atoilet'], B: ['bike'], D: ['first'], E: ['first', 'access', 'atoilet'] };
const GW9 = { A: ['quiet', 'access', 'atoilet'], B: ['bike'], J: ['bike'], K: ['first'], L: ['first', 'access', 'atoilet'] };
const GW10 = { ...GW5, G: GW5.A, H: GW5.B, K: GW5.D, L: GW5.E };
//   Chiltern Explorer (class 68 + five Mk3 coaches): Chiltern's Explorer seat map (bikes in B; first class,
//     wheelchair area and accessible toilet in E). Only matched when the allocation says class 68.
const CH_EXPLORER = { B: ['bike'], E: ['first', 'access', 'atoilet'] };
//   Grand Central class 180 Adelante: GC's seating plan (5 coaches B-F; 10 coaches add G-K). Buffet C, first class E,
//     wheelchair spaces E and F, accessible toilet F. "Usually coach B at the south end and F/K at the north end."
const GC5 = { C: ['buffet'], E: ['first', 'access'], F: ['access', 'atoilet'] };
const GC10 = { ...GC5, H: GC5.C, J: GC5.E, K: GC5.F };
//   Grand Central class 221: GC's seating plan (5 coaches A-E). Bikes and a wheelchair space A, accessible toilets
//     A, B, C and E, buffet D, first class and a wheelchair space E. "Usually Coach E at the South end and A at the North."
const GC221 = { A: ['access', 'bike', 'atoilet'], B: ['atoilet'], C: ['atoilet'], D: ['buffet'], E: ['first', 'access', 'atoilet'] };
//   Hull Trains class 802 Paragon: Hull Trains seating plan 2025 v2 (5 coaches A-E; 10 coaches G-L as A-E), coach A at
//     the Hull end and E / L at the London end. Wheelchair spaces A and E, cycle racks B and D, accessible toilets A, D
//     and E, first class E (and part of D).
const HT5 = { A: ['access', 'atoilet'], B: ['bike'], D: ['first', 'bike', 'atoilet'], E: ['first', 'access', 'atoilet'] };
const HT10 = { ...HT5, G: HT5.A, H: HT5.B, K: HT5.D, L: HT5.E };
//   Lumo class 803: Lumo seat plan V10 (5 coaches A-E, coach A at the London end; 10 coaches G-L as A-E, but which
//     unit leads isn't shown). Wheelchair spaces A; accessible toilets A and E. No bike spaces or first class.
const LD5 = { A: ['access', 'atoilet'], E: ['atoilet'] };
const LD10 = { ...LD5, G: LD5.A, L: LD5.E };
//   Lumo West Coast: Lumo West Coast seat plan V1 (6 coaches A-E and G, coach A at the London end). Wheelchair spaces
//     and accessible toilets A and G.
const LD6 = { A: ['access', 'atoilet'], G: ['access', 'atoilet'] };
//   Greater Anglia 745 (12 coaches A-M, no I): Stadler's Greater Anglia diagrams for the 745/0 Intercity and the
//     745/1 Stansted Express, which have the same coach positions. First class A and B, cafe bar, wheelchair area
//     and accessible toilet C, cycle spaces D, quiet coach M. Greater Anglia's only 12 coach trains are 745s.
const STN = { A: ['first'], B: ['first'], C: ['buffet', 'access', 'atoilet'], D: ['bike'], M: ['quiet'] };
//   TransPennine Express class 185: TPE's seating plan (coaches A-C; a second unit E-G). Bicycle storage A; first
//     class, wheelchair area and accessible toilet C (or G); a toilet in B (or F). TPE's only 3 and 6 coach trains.
const TP185 = { A: ['bike'], C: ['first', 'access', 'atoilet'] };
const TP185X2 = { ...TP185, E: TP185.A, G: TP185.C };
//   TPE Nova 1 (class 802): TPE's seating plan (coaches A-E). First class, wheelchair spaces and accessible toilet E;
//     bicycle storage B and D; toilets A, C and D.
const TP802 = { B: ['bike'], D: ['bike'], E: ['first', 'access', 'atoilet'] };
//   TPE Nova 2 (class 397): TPE's seating plan (coaches A-E). First class, wheelchair spaces and accessible toilet E;
//     bicycle storage A; toilets A and C.
const TP397 = { A: ['bike'], E: ['first', 'access', 'atoilet'] };
const LAYOUT = {
  'TP185': { 3: TP185, 6: TP185X2 },
  'TP802': { 5: TP802 },
  'TP397': { 5: TP397 },
  'TP': { 3: TP185, 6: TP185X2 },
  'LE745': { 12: STN },
  'LE': { 12: STN },
  // Lumo runs only class 803s
  'LD': { 5: LD5, 6: LD6, 10: LD10 },
  // Hull Trains runs only class 802s
  'HT': { 5: HT5, 10: HT10 },
  'GC221': { 5: GC221 },
  'GC180': { 5: GC5, 10: GC10 },
  'CH68': { 5: CH_EXPLORER },
  'GW800': { 5: GW5, 9: GW9, 10: GW10 },
  'GW802': { 5: GW5, 9: GW9, 10: GW10 },
  'VT390': { 9: PEN9, 11: PEN11 },
  'VT805': { 5: EV5, 10: EV10 },
  'VT807': { 7: EV7 },
  'GR800': { 5: AZ5, 9: AZ9, 10: AZ10 },
  'GR801': { 5: AZ5, 9: AZ9, 10: AZ10 },
  'GR91': { 7: IC7 },
  'GR82': { 7: IC7 },
  // No fleet given: LNER's only 5 and 10 coach trains are Azumas, its only 7 coach trains Intercity 225s
  'GR': { 5: AZ5, 7: IC7, 10: AZ10 },
  // GWR's only 5, 9 and 10 coach trains are Intercity Express trains
  'GW': { 5: GW5, 9: GW9, 10: GW10 },
};
/** The plans for an operator and fleet: by sub-class ("745/1"), else class, else the operator's only fleet. */
const layoutFor = (atoc, fleetId) => LAYOUT[`${atoc}${String(fleetId || '').slice(0, 5)}`] || LAYOUT[`${atoc}${fleetClass(fleetId)}`] || LAYOUT[atoc];
/** Features at one coach from the operator's seating plan, or []. */
export function coachLayout(atoc, fleetId, coaches, letter) {
  const k = String(letter || '').toUpperCase();
  return layoutFor(atoc, fleetId)?.[coaches]?.[k] || [];
}

// Avanti's coach letters from the north end (its "Where to stand" poster: coach A is at the north end)
const AVANTI_LETTERS = { '390': { 9: 'ABCDEFHJK', 11: 'ABCDEFUGHJK' }, '805': { 5: 'ABCDJ', 10: 'ABCDJLMNPK' }, '807': { 7: 'ABCDEHJ' } };
/** Avanti coach letters, north end first, for a fleet and coach count, or null. */
export function avantiLetters(fleetId, coaches) {
  const byCount = AVANTI_LETTERS[fleetClass(fleetId)] || null;
  if (byCount) return byCount[coaches] ? [...byCount[coaches]] : null;
  // No fleet given: the coach count alone says which train (9 and 11 Pendolino, 5 and 10 Evero 805, 7 Evero 807)
  const any = Object.values(AVANTI_LETTERS).find((m) => m[coaches]);
  return any ? [...any[coaches]] : null;
}
/** Avanti layout for a coach count when no fleet is given. */
export const avantiFleetFor = (coaches) => ({ 9: '390', 11: '390', 5: '805', 10: '805', 7: '807' }[coaches] || '');

/** The whole letter plan for an operator, fleet and coach count: [[letter, features]] in letter order, or null. */
export function layoutPlan(atoc, fleetId, coaches) {
  const m = layoutFor(atoc, fleetId)?.[coaches];
  return m ? Object.entries(m).sort(([a], [b]) => a.localeCompare(b)) : null;
}

// Transport for Wales: what each unit has on board, from TfW's fleet accessibility specification (V1, 2026).
// Per unit: wheelchair spaces, accessible toilets, other toilets, cycle spaces (flex: flexible space).
const TFW = {
  '150': { wc: 2, at: 1, cyc: 4 },
  '153': { wc: 3, at: 1 },
  '158': { wc: 2, at: 1, t: 1, cyc: 2 },
  '230': { wc: 2, at: 1, cyc: 4, flex: true },
  '197': { 2: { wc: 2, at: 1, cyc: 2, flex: true }, 3: { wc: 2, at: 1, t: 1, cyc: 4, flex: true } },
  '231': { wc: 2, at: 1, cyc: 9, flex: true },
  '756': { 3: { wc: 2, at: 1, cyc: 6, flex: true }, 4: { wc: 2, at: 1, cyc: 9, flex: true } },
  '398': { wc: 2, at: 0, cyc: 6, flex: true, none: true },
};
/** TfW's on-board facts for one unit: [[feature, words]], or []. */
export function tfwUnitFacts(fleetId, cars) {
  const e = TFW[fleetClass(fleetId)];
  const f = e && (e.wc !== undefined ? e : e[cars]);
  if (!f) return [];
  const n = (k, one, many) => `${k === 1 ? 'One' : k} ${k === 1 ? one : many}`;
  return [
    ['access', n(f.wc, 'wheelchair space', 'wheelchair spaces')],
    f.at ? ['atoilet', n(f.at, 'accessible toilet', 'accessible toilets')] : null,
    f.t ? ['toilet', n(f.t, 'other toilet (not wheelchair accessible)', 'other toilets (not wheelchair accessible)')] : null,
    f.none ? ['toilet', 'No toilets on board'] : null,
    f.cyc ? ['bike', f.flex ? `Flexible space for ${f.cyc} cycles` : n(f.cyc, 'cycle space', 'cycle spaces')] : null,
  ].filter(Boolean);
}

/** Grand Central coach letters, south end first (180: coach B usually south; 221: coach E usually south), or []. */
const GC_SOUTH_FIRST = { '180': { 5: 'BCDEF', 10: 'BCDEFGHIJK' }, '221': { 5: 'EDCBA' } };
/** Hull Trains coach letters, Hull end first, or []. */
export const htLetters = (coaches) => ({ 5: 'ABCDE', 10: 'ABCDEGHJKL' }[coaches] || '').split('').filter(Boolean);
export const gcLetters = (fleetId, coaches) => (GC_SOUTH_FIRST[fleetClass(fleetId)]?.[coaches] || '').split('').filter(Boolean);

// Greater Anglia class 755 (Stadler's Greater Anglia diagrams). Passenger coaches only (the engine car isn't one).
//   755/3: wheelchair area, accessible toilet and toilets in the middle coach (the same whichever way round);
//     cycle spaces in one end coach.
//   755/4: cycle spaces in one end coach; wheelchair area, accessible toilet and toilets in the coach next to it.
/** GA 755 unit facts: { middle: features of the middle coach or null, words: [[feature, words]] }, or null. */
export function ga755(fleetId, cars) {
  const f = String(fleetId || '');
  if (/^755\/3/.test(f) || (fleetClass(f) === '755' && cars === 3)) {
    return { middle: ['access', 'atoilet'], words: [['access', 'Wheelchair area and accessible toilet in the middle coach'], ['bike', 'Cycle spaces in one of the end coaches']] };
  }
  // 720 (Alstom's Greater Anglia diagram, 5 coaches; c2c's 720s have the same layout): wheelchair areas and accessible toilet in one end coach, cycle
  // spaces and a toilet in the second coach from the other end
  if (fleetClass(f) === '720' && cars === 5) {
    return { middle: null, words: [['access', 'Wheelchair areas and accessible toilet in one of the end coaches'], ['bike', 'Cycle spaces and a toilet in the second coach from the other end']] };
  }
  if (/^755\/4/.test(f) || (fleetClass(f) === '755' && cars === 4)) {
    return { middle: null, words: [['bike', 'Cycle spaces in one of the end coaches'], ['access', 'Wheelchair area, accessible toilet and toilets in the coach next to the cycle spaces']] };
  }
  return null;
}

// Per unit, for operators whose plans have no coach letters we can place: only positions that are the same whichever
// way round go on the coach strip (pos: coach index in the unit -> features); the rest is said in words.
//   South Western Railway: SWR's train accessibility diagrams.
const SWR = "South Western Railway's accessibility diagrams";
const XC = "CrossCountry's seating plans";
const XC_ENDS = { 0: ['access', 'atoilet'] };
const UNIT_PLAN = {
  SW: {
    '450': { 4: { pos: { 0: ['first'], 3: ['first'] }, words: [['first', 'First class at the cab end of both end coaches'], ['access', 'Wheelchair spaces and accessible toilet in one of the middle coaches'], ['toilet', 'A toilet in the other middle coach']] } },
    '458': { 4: { pos: {}, words: [['access', 'Wheelchair spaces and accessible toilet in one of the middle coaches'], ['toilet', 'A toilet in the other middle coach']] } },
    '444': { 5: { pos: {}, words: [['first', 'First class in one of the end coaches'], ['access', 'Wheelchair spaces and accessible toilet in the coach next to first class'], ['toilet', 'Toilets in the three middle coaches; none in the end coach without first class']] } },
    '159': { 3: { pos: {}, words: [['first', 'First class, wheelchair spaces and accessible toilet in one of the end coaches'], ['toilet', 'Toilets in the other two coaches']] } },
    '158': { 2: { pos: {}, words: [['first', 'First class, wheelchair spaces and accessible toilet in one coach'], ['toilet', 'A toilet in the other coach']] } },
    '701': {
      5: { pos: { 2: ['access', 'atoilet'] }, words: [['access', 'Wheelchair spaces and accessible toilet in the middle coach'], ['toilet', 'No other toilets · standard class only']] },
      10: { pos: { 2: ['access', 'atoilet'], 7: ['access', 'atoilet'] }, words: [['access', 'Wheelchair spaces and accessible toilets in the third coach from each end'], ['toilet', 'No other toilets · standard class only']] },
    },
  },
  //   CrossCountry Voyagers (coaches A, B, C, D, F; a 220 has no B) and Turbostars (A, B, C; a 2 coach one A and C).
  //     Both end coaches of a Voyager have a wheelchair space and accessible toilet; first class is in coach A. The
  //     feed gives every 221 as 221/1, so for 221s only what CrossCountry's two Voyager plans agree on is shown.
  XC: {
    '220': { 4: { pos: { ...XC_ENDS, 3: XC_ENDS[0] }, words: [['first', 'First class in one of the end coaches (coach A)'], ['access', 'Wheelchair space and accessible toilet in both end coaches'], ['bike', 'Bike storage in the coach next to the end coach without first class (coach D)'], ['toilet', 'A toilet in the coach next to first class (coach C)']] } },
    '221': { 5: { pos: { ...XC_ENDS, 4: XC_ENDS[0] }, words: [['first', 'First class in one of the end coaches (coach A)'], ['access', 'Wheelchair space and accessible toilet in both end coaches'], ['bike', 'Bike storage in coach D or F, at the end without first class, depending on the unit'], ['toilet', 'Toilets in coaches B and C, next to first class']] } },
    '170': {
      3: { pos: {}, words: [['access', 'Wheelchair spaces, bike storage and accessible toilet in one of the end coaches (coach C)'], ['toilet', 'A toilet in the other end coach (coach A)']] },
      2: { pos: {}, words: [['access', 'Wheelchair spaces, bike storage and accessible toilet in one coach (coach C)'], ['toilet', 'A toilet in the other coach (coach A)']] },
    },
  },
};
/** Unit facts for an operator, fleet and unit length: { pos, words, src }, or null. */
export function unitPlan(atoc, fleetId, cars) {
  const p = UNIT_PLAN[atoc]?.[fleetClass(fleetId)]?.[cars];
  return p ? { ...p, src: atoc === 'XC' ? XC : SWR } : null;
}
