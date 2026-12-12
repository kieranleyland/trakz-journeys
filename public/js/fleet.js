// What each type of train usually has on board. No live feed publishes these, so they come from
// each fleet's standard fit and are shown as typical for the class.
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
};
export const FEAT_NAME = {
  wifi: 'Free Wi-Fi', power: 'Plug sockets', usb: 'USB charging', ac: 'Air conditioning', bike: 'Bike spaces',
  access: 'Wheelchair spaces', toilet: 'Toilets', quiet: 'Quiet coach',
};
const MODERN = ['wifi', 'power', 'usb', 'ac', 'bike', 'access', 'toilet'];
const INTERCITY = ['wifi', 'power', 'ac', 'bike', 'access', 'toilet', 'quiet'];
const METRO = ['ac', 'access'];
const FLEET = {
  // Long distance
  390: INTERCITY, 800: INTERCITY, 801: INTERCITY, 802: INTERCITY, 805: [...INTERCITY, 'usb'], 807: [...INTERCITY, 'usb'], 810: [...INTERCITY, 'usb'],
  221: ['wifi', 'ac', 'bike', 'access', 'toilet'], 220: ['wifi', 'ac', 'bike', 'access', 'toilet'],
  222: ['wifi', 'ac', 'bike', 'access', 'toilet'], 745: ['wifi', 'power', 'usb', 'ac', 'bike', 'access', 'toilet'], 397: MODERN,
  // Regional
  720: MODERN, 755: MODERN, 195: MODERN, 331: MODERN, 197: MODERN, 730: MODERN, 701: MODERN, 756: MODERN, 231: MODERN, 769: ['ac', 'bike', 'access', 'toilet'],
  379: ['wifi', 'power', 'ac', 'bike', 'access', 'toilet'], 387: ['ac', 'bike', 'access', 'toilet'], 185: ['wifi', 'ac', 'bike', 'access', 'toilet'],
  700: ['ac', 'bike', 'access', 'toilet'], 717: METRO, 345: METRO, 710: METRO, 378: METRO, 707: METRO, 777: ['usb', 'ac', 'bike', 'access'],
  350: ['ac', 'bike', 'access', 'toilet'], 375: ['ac', 'bike', 'access', 'toilet'], 377: ['ac', 'bike', 'access', 'toilet'],
  444: ['ac', 'bike', 'access', 'toilet'], 450: ['ac', 'bike', 'access', 'toilet'], 458: ['ac', 'bike', 'access', 'toilet'],
  170: ['ac', 'bike', 'access', 'toilet'], 172: ['ac', 'bike', 'access', 'toilet'], 158: ['ac', 'bike', 'access', 'toilet'],
  385: ['wifi', 'power', 'usb', 'ac', 'bike', 'access', 'toilet'], 380: ['ac', 'bike', 'access', 'toilet'],
};
/** Class number from a fleet id ("720/5" -> "720"). */
export const fleetClass = (id) => (String(id || '').match(/^\d{2,3}/) || [''])[0];
/** Typical on-board features for a fleet id, or []. */
export const fleetFeatures = (id) => FLEET[fleetClass(id)] || [];
