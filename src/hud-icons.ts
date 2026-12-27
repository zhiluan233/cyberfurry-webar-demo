// Single-colour tool glyphs and two-tone illustrations for the game controls.
const lines: Record<string, string> = {
  audio: '<path d="M11 4 5.8 8H3v8h2.8l5.2 4zM15 8.4a5 5 0 0 1 0 7.2M18 5a9 9 0 0 1 0 14"/>',
  silent: '<path d="M11 4 5.8 8H3v8h2.8l5.2 4zM16 10l5 5m0-5-5 5"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  ar: '<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M12 5.8 6.5 9v6l5.5 3.2 5.5-3.2V9zM7 9.4l5 2.9 5-2.9m-5 2.9v5"/>',
  debug: '<path d="m10 2-.7 2.1-2 .9-2.2-.6-2 3.5 1.5 1.8v4.5L3 16.1l2.1 3.5 2.2-.6 2 .9.7 2.1h4l.7-2.1 2-.9 2.2.6 2-3.5-1.5-1.9V9.7L21 8l-2.1-3.6-2.2.6-2-.9L14 2z"/><circle cx="12" cy="12" r="3.4"/>',
  help: '<circle cx="12" cy="12" r="9.25"/><path d="M9 9a3 3 0 1 1 4.4 2.7Q12 12.4 12 14m0 3v.1"/>',
  replay: '<path d="M4.5 10a8 8 0 1 1 .35 5M4.5 4v6h6"/>',
  play: '<path fill="currentColor" d="M6.5 4.5v15l13-7.5z"/>',
  pause: '<path stroke-width="4" d="M8 6v12m8-12v12"/>',
  focus: '<circle cx="12" cy="12" r="4"/><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"/>',
  follow: '<path d="M16 14a4 4 0 1 0-8 0m12-4c4 3 1 7-7 8H8m-2-8c-4 2-4 5-1 6m6 5-3-3 3-3"/><circle cx="12" cy="6" r="2.8"/>',
  face: '<circle cx="12" cy="12" r="9.4"/><path d="M8.8 9v1m6.4-1v1m-7 4a4.5 4.5 0 0 0 7.6 0"/>',
  camera: '<path d="M3 9q0-2 2-2h2l2-3h6l2 3h2q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z"/><circle cx="12" cy="13" r="4"/>',
  pin: '<path d="M20 10c0 5.1-8 11.4-8 11.4S4 15.1 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  more: '<path stroke-width="4" d="M5 12h.01M12 12h.01M19 12h.01"/>',
  jump: '<path d="m5 10 7-6 7 6M5 18l7-6 7 6" stroke-width="3.1"/>',
  up: '<path fill="currentColor" d="M5 15.5 12 8l7 7.5Z"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  moon: '<path fill="#8c83ff" stroke="#8c83ff" d="M20 15.3A9.1 9.1 0 0 1 8.7 4 9.1 9.1 0 1 0 20 15.3Z"/><path d="M17 4v5m-2.5-2.5h5" stroke="#ffb436"/>',
  sun: '<circle fill="#ffbc27" stroke="#ffb02e" cx="12" cy="12" r="4.8"/><path stroke="#ff9b15" stroke-width="2.4" d="M12 1.5v2m0 17v2m-10.5-10.5h2m17 0h2M4.6 4.6 6 6m12 12 1.4 1.4M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  paw: '<g fill="currentColor" stroke="none"><ellipse cx="4.4" cy="9.7" rx="2.65" ry="3.45" transform="rotate(-24 4.4 9.7)"/><ellipse cx="9.25" cy="5.45" rx="2.55" ry="3.55" transform="rotate(-8 9.25 5.45)"/><ellipse cx="15.6" cy="5.55" rx="2.65" ry="3.55" transform="rotate(12 15.6 5.55)"/><ellipse cx="20.2" cy="10.3" rx="2.5" ry="3.4" transform="rotate(24 20.2 10.3)"/><path d="M5 17q4-6.5 7-6.5t7.1 6.5c2.4 4.2-1.6 5.9-4.6 4.8q-2.4-.9-5 0C6 23 2.5 21 5 17"/></g>',
};

// The larger icons use a 40-unit grid so they stay legible at mobile sizes.
const art: Record<string, string> = {
  actors: `<path stroke="#c46225" fill="#ff942f" d="M9 30q-1 8 10 7l9-2 5 3-2-8Z"/>
    <path fill="#9cbddf" stroke="#39547d" d="M5 20Q1 11 4 3q4 0 11 8h10q7-8 11-8 3 8-1 17Z"/>
    <path fill="#f59491" d="M6 7q-1 2 1 11l5-5Zm28 0q1 2-1 11l-5-5Z"/>
    <path fill="#fffcf5" stroke="#425588" d="M7 21Q4 10 20 9t13 12l5 2-4 2 3 2-6 1 1 2q-13 8-24 0l1-2-6-1 3-2-4-2Z"/>
    <path fill="#dceaff" stroke="#6884af" stroke-width="1.3" d="M4 19q3-10 13-10 0-4-3-5 6 0 7 5 11 0 14 11l-10-5-6 7-2-7Q9 19 4 19Z"/>
    <path fill="#43cbd8" d="m18 10-4 6-5 1q3-4 9-7"/>
    <path stroke="#222c58" stroke-width="5" d="M13 21v2m14-2v2"/><path stroke="#1ccecf" stroke-width="3" d="M13 23v1m14-1v1"/>
    <path fill="#293550" d="M17.8 26h4.4q-2 5-4.4 0Z"/><path stroke="#fca6a2" d="M9 26h1m20 0h1"/><path stroke="#ffc559" d="m33 13 4 1"/>`,
  wardrobe: `<path fill="#a590ff" stroke="#6346ce" d="m3 12 10-6q7 4 14 0l10 6-4 9-5-2v14q-8 2-16 0V19l-5 2z"/>
    <path fill="#f5e9ff" stroke="#7651ea" d="M13 6q7 4 14 0a7 7 0 0 1-14 0Z"/><path stroke="#7248d1" stroke-width="3" d="m6 13 3 6m25-6-3 6M13 30h14"/><path fill="#fff1bd" d="m20 15 2.3 4.3 4.3 1.7-4.3 1.8L20 27l-2.3-4.2-4.3-1.8 4.3-1.7Z"/>`,
  sandbox: `<path fill="#edac68" stroke="#a35e35" d="m4 14 16-8 16 8v13l-16 8-16-8Z"/>
    <path fill="#c07c4a" d="m20 21 15-7v12l-15 8z"/><path fill="#3ac589" stroke="#12865d" d="m4 14 16-9 16 9v6l-7 4-3-1-6 5-9-5v-2l-7-2Z"/>
    <path fill="#9bea63" d="m5 14 15-8 15 8-15 8Z"/><path stroke="#329560" d="m13 11 4 2m7 2 3-1m-8 3 2 1"/><path stroke="#ffe2ac" d="m9 25 2 1m4 2 1 .5"/>`,
  theater: `<path fill="#fa7489" stroke="#c03865" d="M5 8h30v26H5z"/><path fill="#843968" d="M20 11q8 12 12 14l-3 8H11l-3-8q7-4 12-14Z"/>
    <path stroke="#be3158" d="M10 10v8m20-8v8"/><path stroke="#ffba35" stroke-width="4" d="M4 7h32M5 23h5m20 0h5"/>
    <path fill="#ffe482" stroke="#fe9e2f" stroke-width="1.4" d="m20 12 2.4 5.2 5.6.7-4.1 3.9.9 5.6-4.8-2.8-4.8 2.8.9-5.6-4.1-3.9 5.6-.7Z"/>`,
  studio: `<path fill="#66b9ff" stroke="#2868c9" d="M3 15q0-4 4-4h5l3-5h10l3 5h5q4 0 4 4v13q0 5-5 5H8q-5 0-5-5z"/><path stroke="#2a79da" stroke-width="5" d="M6 19h28"/>
    <circle fill="#e3f6ff" stroke="#2967c4" cx="20" cy="21" r="9"/><circle fill="#364884" cx="20" cy="21" r="6"/><circle fill="#fff" cx="18" cy="19" r="2.3"/><path stroke="#fff4b9" stroke-width="2.6" d="M7 15h2"/>`,
  wave: `<g transform="rotate(-22 20 20)"><path fill="#ffcb59" stroke="#d87b24" d="M10 21V10q2-4 4 0v8-12q2-4 4 0v11V5q2-4 4 0v12V8q3-4 4 0l.2 14 3-5q3-3 5 0L30 29q-5 10-14 6-6-2-6-14Z"/><path stroke="#e99424" d="M26 22q-6 0-6 6"/></g><path stroke="#e89629" d="M9 28q0 4 5 7M28 4l3 5m2-6 2 4"/>`,
  heart: `<path fill="#ff7795" stroke="#e3446a" d="M20 34C12 28 4 23 4 15A8.5 8.5 0 0 1 20 11a8.5 8.5 0 0 1 16 4c0 8-8 13-16 19Z"/><path stroke="#ffdae5" stroke-width="3.5" d="M9 16q0-4 4-4"/><path fill="#ffc32f" stroke="#fff" stroke-width="1.5" d="m30 20 2.8 5 5.2 2.6-5.2 2.4-2.8 5-2.5-5-5.5-2.4 5.5-2.6Z"/>`,
  star: `<path fill="#ffca38" stroke="#ee9214" d="m20 4 5.3 10.2 11.2 1.7-8.3 7.9 1.9 11.5-10.1-5.5-10.1 5.5 1.9-11.5-8.3-7.9 11.2-1.7Z"/><path stroke="#88512a" stroke-width="2.6" d="M16 20v1m8-1v1"/><path stroke="#96465a" d="M18 24q2 2.5 4 0"/><path stroke="#ff9d35" d="m6 6 3 4m23 0 3-4"/>`,
};

export function icon(key: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const illustration = Object.hasOwn(art, key);
  svg.setAttribute('viewBox', illustration ? '0 0 40 40' : '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', illustration ? 'none' : 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-linecap', 'round');
  svg.classList.add(illustration ? 'illustration' : 'glyph');
  svg.innerHTML = illustration ? art[key] : lines[key];
  return svg;
}
