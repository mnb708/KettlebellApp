// Small shared helpers for building screens.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const kgText = (kg) => (kg == null ? 'Bodyweight' : `${kg} kg`);

export const sideText = (side) => (side === 'L' ? 'Left' : side === 'R' ? 'Right' : '');

// Local date and time like 2026-12-26T17:05, so dates follow the clock on the wall.
export function localStamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function niceDate(stamp) {
  const [y, m, d] = stamp.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
