// One stroke and grid across the app. All icon-only buttons supply a text alternative.
const ICONS = {
  home: '<path d="M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z"/>',
  book: '<path d="M12 6C9 4 5 4 2 4v15c3 0 7 0 10 2 3-2 7-2 10-2V4c-3 0-7 0-10 2v15"/>',
  library: '<path d="M3 4v16M7 4v16M11 7v13M15 5l5 15" stroke-width="2.4"/>',
  cards: '<rect x="3" y="7" width="15" height="13" rx="2.5"/><path d="M7 4h11a3 3 0 0 1 3 3v9"/>',
  radar: '<circle cx="12" cy="12" r="9.5"/><path d="M17 12a5 5 0 1 1-5-5M12 12l7-7"/><circle cx="12" cy="12" r="1"/>',
  progress: '<path d="M5 20v-6m7 6V4m7 16V9" stroke-width="2.7"/>',
  settings: '<path d="m10 2-.7 2.4-2.1 1.2-2.4-.5-2.1 3.6L4.4 11v2l-1.7 2.3 2.1 3.6 2.4-.5 2.1 1.2L10 22h4l.7-2.4 2.1-1.2 2.4.5 2.1-3.6-1.7-2.3v-2l1.7-2.3-2.1-3.6-2.4.5-2.1-1.2L14 2z"/><circle cx="12" cy="12" r="3.3"/>',
  'arrow-right': '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'arrow-up-right': '<path d="M5 19 19 5M6 5h13v13"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  x: '<path d="m6 6 12 12M6 18 18 6"/>',
  star: '<path d="m12 2.8 3 6.1 6.8 1-4.9 4.7 1.1 6.7-6-3.2-6 3.2 1.1-6.7-4.9-4.7 6.8-1z"/>',
  sparkles: '<path d="M10 4c1.4 6.4 2.6 7.6 9 9-6.4 1.4-7.6 2.6-9 9-1.4-6.4-2.6-7.6-9-9 6.4-1.4 7.6-2.6 9-9Z" fill="currentColor" stroke-width="1"/><path d="M19 2v6m-3-3h6M4 3v3M2.5 4.5h3"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  filter: '<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  repeat: '<path d="M3 10a9 9 0 0 1 15-4l2.5 2.5m0-5v5h-5M21 14a9 9 0 0 1-15 4l-2.5-2.5m0 5v-5h5"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6M19 5a9 9 0 0 1 0 14"/>',
  play: '<path d="M6 4v16l14-8z" fill="currentColor"/>',
  flame: '<path fill="#ff822d" stroke="none" d="M12 1C13 8 4 8 4 15a8 8 0 0 0 16 0c0-3-1-6-4-8 .4 2 0 3-1 4C16 6 14 3 12 1Z"/><path fill="#ffcd55" stroke="none" d="M12 12c0 3-4 4-4 7a4 4 0 1 0 8 0c0-3-2-5-4-7"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  bolt: '<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  pen: '<path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-3 0h6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'
};
function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}
