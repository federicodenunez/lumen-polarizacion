const $ = id => document.getElementById(id);
const paths = {
  camera:'M4 7h3l2-3h6l2 3h3a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2V9a2 2 0 012-2ZM16 13a4 4 0 11-8 0 4 4 0 018 0Z',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v4a2 2 0 002 2h14a2 2 0 002-2v-4',
  download:'M12 3v13m-5-5 5 5 5-5M3 15v4a2 2 0 002 2h14a2 2 0 002-2v-4',
  layers:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
  scan:'M3 8V5a2 2 0 012-2h3m8 0h3a2 2 0 012 2v3m0 8v3a2 2 0 01-2 2h-3m-8 0H5a2 2 0 01-2-2v-3M2 12h20',
  settings:'M9.5 4l.7-2h3.6l.7 2 2 1.2 2.2-.4 1.9 3.3-1.4 1.6v4.6l1.4 1.6-1.9 3.3-2.2-.4-2 1.2-.7 2h-3.6l-.7-2-2-1.2-2.2.4-1.9-3.3 1.4-1.6V9.7L3.4 8.1l1.9-3.3 2.2.4zM15.3 12a3.3 3.3 0 11-6.6 0 3.3 3.3 0 016.6 0Z',
  sliders:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 11-4 0 2 2 0 014 0ZM17 12a2 2 0 11-4 0 2 2 0 014 0ZM11 18a2 2 0 11-4 0 2 2 0 014 0Z',
  grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  help:'M22 12a10 10 0 11-20 0 10 10 0 0120 0ZM9 9a3.1 3.1 0 116 1c-.6 1.7-3 1.5-3 4m0 3v.1',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  collapse:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  lock:'M6.5 10h11A1.5 1.5 0 0119 11.5v8a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 015 19.5v-8A1.5 1.5 0 016.5 10ZM8 10V7a4 4 0 018 0v3m-4 5v1',
  playcircle:'M22 12a10 10 0 11-20 0 10 10 0 0120 0ZM10 8.5l5.5 3.5-5.5 3.5Z',
  close:'M5 5l14 14M5 19 19 5', check:'m4 12 5 5L20 6',
  plus:'M12 4v16M4 12h16', arrow:'M4 12h16m-6-6 6 6-6 6',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  tag:'M3 3h9l10 10-9 9L3 12zM9 7.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0Z',
  edit:'m15 5 4 4M4 20l4-1L21 6l-4-4L4 15z',
  back:'M20 12H4m6-6-6 6 6 6'
};
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
document.querySelectorAll('[data-i]').forEach(el => el.outerHTML=icon(el.dataset.i));
const escapeText = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
