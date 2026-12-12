// Five designs for the same layout: palette, typeface and corner style. Stored per device.
import { storage } from './util.js';

export const DESIGNS = [
  { id: 'midnight', name: 'Midnight', note: 'Dark navy, Inter', theme: 'dark', font: 'Inter:wght@400;500;600;700;800',
    bg: '#262B34', ink: '#F1F3F6', rt: '#86D36F', plat: '#1C46B8', platInk: '#fff', badge: '#F4F5F7', badgeInk: '#13161C', accent: '#A996FF', accentInk: '#13161C', r: 4, face: 'Inter' },
  { id: 'daylight', name: 'Daylight', note: 'Light and crisp, Source Sans', theme: 'light', font: 'Source+Sans+3:wght@400;500;600;700;800',
    bg: '#FFFFFF', ink: '#161A21', rt: '#1B873F', plat: '#0B3D91', platInk: '#fff', badge: '#161A21', badgeInk: '#fff', accent: '#0A5BD3', accentInk: '#fff', r: 4, face: '"Source Sans 3"' },
  { id: 'signal', name: 'Signal', note: 'High contrast, extra legible', theme: 'dark', font: 'Atkinson+Hyperlegible:wght@400;700',
    bg: '#151515', ink: '#FFFFFF', rt: '#4ADE80', plat: '#FFD400', platInk: '#000', badge: '#FFD400', badgeInk: '#000', accent: '#FFD400', accentInk: '#000', r: 2, face: '"Atkinson Hyperlegible"' },
  { id: 'platform', name: 'Platform', note: 'Deep blue with orange, Lexend', theme: 'dark', font: 'Lexend:wght@400;500;600;700;800',
    bg: '#15243A', ink: '#F3F6FA', rt: '#5DD39E', plat: '#FF7A1A', platInk: '#0D1828', badge: '#F3F6FA', badgeInk: '#0D1828', accent: '#FF7A1A', accentInk: '#0D1828', r: 8, face: 'Lexend' },
  { id: 'paper', name: 'Paper', note: 'Warm and calm, serif headings', theme: 'light', font: 'Fraunces:opsz,wght@9..144,500;9..144,700&family=Source+Sans+3:wght@400;500;600;700;800',
    bg: '#FFFDF8', ink: '#2A251F', rt: '#2E7D32', plat: '#2A251F', platInk: '#FFFDF8', badge: '#2A251F', badgeInk: '#FFFDF8', accent: '#8A4B2A', accentInk: '#FFFDF8', r: 3, face: 'Fraunces' },
];

export const DEFAULT_DESIGN = 'daylight';
export const currentDesign = () => DESIGNS.find((d) => d.id === storage.get('trakz.design', DEFAULT_DESIGN)) || DESIGNS[1];

// Light / dark: Daylight follows the device setting unless chosen here. The other designs keep their own.
export const MODES = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']];
export const currentMode = () => storage.get('trakz.mode', 'auto');
const dark = window.matchMedia('(prefers-color-scheme: dark)');
function themeFor(d) {
  if (d.id !== 'daylight') return d.theme;
  const m = currentMode();
  return m === 'auto' ? (dark.matches ? 'dark' : 'light') : m;
}
dark.addEventListener('change', () => applyDesign(currentDesign().id));
export function setMode(m) { storage.set('trakz.mode', m); applyDesign(currentDesign().id); }

export function applyDesign(id) {
  const d = DESIGNS.find((x) => x.id === id) || DESIGNS[1];
  storage.set('trakz.design', d.id);
  const html = document.documentElement;
  html.dataset.design = d.id;
  const before = html.dataset.theme;
  html.dataset.theme = themeFor(d);
  if (before !== html.dataset.theme) window.dispatchEvent(new Event('themechange'));
  const link = document.getElementById('design-font');
  const href = `https://fonts.googleapis.com/css2?family=${d.font}&display=swap`;
  if (link && link.getAttribute('href') !== href) link.setAttribute('href', href);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--band').trim() || '#13161C');
}

const preview = (d) => `
  <span class="pv" style="background:${d.bg};color:${d.ink};font-family:${d.face},sans-serif">
    <span class="pv-row"><span><span class="pv-t">09:15</span> <span class="pv-rt" style="color:${d.rt}">09:17</span></span>
      <span class="pv-pl" style="background:${d.plat};color:${d.platInk};border-radius:${d.r}px">Pl. 8</span></span>
    <span class="pv-badge" style="background:${d.badge};color:${d.badgeInk};border-radius:${d.r}px">GN 1T69</span>
    <span class="pv-btn" style="background:${d.accent};color:${d.accentInk};border-radius:${d.r}px">Search</span>
  </span>`;

export function openDesigns() {
  const sheet = document.getElementById('designs');
  const cur = currentDesign().id;
  sheet.innerHTML = `<div class="db-sheet-body" role="dialog" aria-modal="true" aria-label="Choose a design">
    <h2>Choose a design</h2>
    <p>Same layout, different look. Saved on this device.</p>
    <div class="db-modes" role="group" aria-label="Light or dark (Daylight)"><span>Daylight appearance</span>${MODES.map(([m, label]) => `<button data-mode-pick="${m}" aria-pressed="${currentMode() === m}">${label}</button>`).join('')}</div>
    <div class="db-designs">${DESIGNS.map((d) => `
      <button class="db-design" data-design="${d.id}" aria-pressed="${d.id === cur}">${preview(d)}<span class="nm">${d.name}<small>${d.note}</small></span></button>`).join('')}
    </div>
  </div>`;
  sheet.hidden = false;
  sheet.onclick = (e) => {
    const m = e.target.closest('[data-mode-pick]');
    if (m) { applyDesign('daylight'); setMode(m.dataset.modePick); openDesigns(); return; }
    const b = e.target.closest('[data-design]');
    if (b) { applyDesign(b.dataset.design); openDesigns(); return; }
    if (e.target === sheet) sheet.hidden = true;
  };
}
