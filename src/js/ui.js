import { getState, navigate, openVerification } from './store.js';

export function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SVG_PATHS = {
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  sliders: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  fileCheck: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  shieldCheck: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  shieldAlert: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  packageCheck: '<path d="m16 16 2 2 4-4"/><path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14"/><path d="m7.5 4.27 9 5.15"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" x2="12" y1="22" y2="12"/>',
  pkg: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.7 4.7a2 2 0 0 0 2 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>',
  fileUp: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M12 12v6"/><path d="m15 15-3-3-3 3"/>',
  train: '<rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><path d="M8 15h.01"/><path d="M16 15h.01"/>',
  ship: '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M12 10v4"/><path d="M12 2v3"/>',
  plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  alertCircle: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  factory: '<path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1"/><path d="M12 18h1"/><path d="M7 18h1"/>',
  mapPin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
};

export function icon(name, size = 16, cls = '', strokeWidth = 2) {
  const inner = SVG_PATHS[name] || '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="${esc(cls)}">${inner}</svg>`;
}

export function initialsOf(name) {
  return String(name || '')
    .replace(/&/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

export function avatarHtml(initials, hue = 152, size = 36, ring = false) {
  const fs = size <= 28 ? 11 : 12;
  const shadow = ring ? 'box-shadow:0 0 0 2px var(--cb-bg);' : '';
  return `<span class="cb-av" aria-hidden="true" style="--h:${hue};width:${size}px;height:${size}px;font-size:${fs}px;${shadow}">${esc(initials)}</span>`;
}

export function deltaHtml(v, label, points = false) {
  const down = v < 0;
  const txt =
    label ??
    (points ? `${Math.abs(v * 100).toFixed(1)} pt` : `${Math.abs(v * 100).toFixed(1)}%`);
  return `<span class="cb-delta ${down ? 'is-down' : ''}">${icon('arrowUp', 12, '', 2.4)}<span class="sr-only">${down ? 'down ' : 'up '}</span>${esc(txt)}</span>`;
}

export function infoDotHtml(text) {
  return `<span class="cb-faint inline-grid place-items-center rounded-full" tabindex="0" role="note" aria-label="${esc(text)}" title="${esc(text)}">${icon('info', 14)}</span>`;
}

export function riseTitleHtml(text) {
  const words = String(text).split(' ');
  let n = 0;
  const html = words
    .map((w, wi) => {
      const chars = [...w]
        .map((c) => {
          const idx = n++;
          return `<span class="cb-char-rise" style="--cb-c:${idx}">${esc(c)}</span>`;
        })
        .join('');
      return `<span aria-hidden="true"><span class="inline-block overflow-hidden pb-[.08em] align-top -mb-[.08em]">${chars}</span>${wi < words.length - 1 ? ' ' : ''}</span>`;
    })
    .join('');
  return `<h1 aria-label="${esc(text)}" class="text-[26px] font-semibold leading-[1.06] tracking-[-0.025em] lg:text-[clamp(26px,2.2vw,34px)]">${html}</h1>`;
}

export function odometerHtml(value, decimals = 1) {
  const s = Number(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const cols = [...s]
    .map((ch) => {
      if (/\d/.test(ch)) {
        const d = Number(ch);
        return `<span class="inline-block h-[1.3em] w-[.6em] overflow-hidden text-center"><span class="flex flex-col transition-transform duration-700 ease-out" style="transform:translateY(${-d * 1.3}em)">${'0123456789'
          .split('')
          .map((n) => `<span class="h-[1.3em]">${n}</span>`)
          .join('')}</span></span>`;
      }
      return `<span>${esc(ch)}</span>`;
    })
    .join('');
  return `<span class="inline-flex h-[1.3em] overflow-hidden leading-[1.3]" aria-hidden="true">${cols}</span>`;
}

export function miniBarsHtml(values) {
  const max = Math.max(...values, 1);
  return `<span class="flex h-[42px] items-stretch gap-[5px]">${values
    .map((v, i) => {
      const yPct = (1 - Math.min(1, (v * 0.92) / (max || 1))) * 100;
      const bg = i === values.length - 1 ? 'var(--cb-primary)' : 'var(--cb-c2)';
      return `<span class="cb-well relative w-[13px] overflow-hidden rounded-[5px]"><span class="absolute inset-0 rounded-[5px] transition-transform duration-700 ease-out" style="background:${bg};transform:translateY(${yPct}%)"></span></span>`;
    })
    .join('')}</span>`;
}

let uidCounter = 0;
export function uid(prefix = 'ct') {
  uidCounter += 1;
  return `${prefix}${uidCounter}`;
}

export function miniSparkHtml(values) {
  const gid = uid('spk');
  const safe = values.filter(Number.isFinite);
  const lo = Math.min(...safe);
  const hi = Math.max(...safe, lo + 1);
  const xy = safe.map((v, i) => [
    4 + i * (76 / (safe.length - 1)),
    34 - ((v - lo) / (hi - lo)) * 28,
  ]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const end = xy[xy.length - 1];
  return `<svg viewBox="0 0 84 40" class="h-10 w-[84px] overflow-visible"><defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--cb-c1);stop-opacity:0.28"/><stop offset="1" style="stop-color:var(--cb-c1);stop-opacity:0"/></linearGradient></defs>${line ? `<path d="${line} L80 40 L4 40 Z" fill="url(#${gid})"/><path d="${line}" fill="none" stroke="var(--cb-c1)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : ''}${end ? `<circle cx="${end[0]}" cy="${end[1]}" r="3.2" fill="var(--cb-surface)" stroke="var(--cb-c1)" stroke-width="2.2"/>` : ''}</svg>`;
}

export function miniRingHtml(share) {
  const hasShare = Number.isFinite(share);
  const clamped = hasShare ? Math.max(0, Math.min(1, share)) : 0;
  const r = 17;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped);
  return `<span class="relative h-[46px] w-[46px] inline-block"><svg viewBox="0 0 44 44" class="h-full w-full -rotate-90"><circle cx="22" cy="22" r="${r}" fill="none" stroke-width="5" stroke="var(--cb-well)"/>${hasShare ? `<circle cx="22" cy="22" r="${r}" fill="none" stroke-width="5" stroke="var(--cb-c3)" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>` : ''}</svg><b class="absolute inset-0 grid place-items-center text-[11px] font-semibold">${hasShare ? `${Math.round(clamped * 100)}%` : ''}</b></span>`;
}

export function equaliserHtml(values) {
  return `<span class="flex h-[42px] items-stretch gap-[3px]">${values
    .map((v, i) => {
      const yPct = (1 - Math.min(1, v)) * 100;
      const bg = i === values.length - 1 ? 'var(--cb-primary)' : 'var(--cb-c2)';
      return `<span class="cb-well relative w-[5px] overflow-hidden rounded-[3px]"><span class="absolute inset-0 rounded-[3px]" style="background:${bg};transform:translateY(${yPct}%)"></span></span>`;
    })
    .join('')}</span>`;
}

const GAUGE_TICKS = 31;
const GAUGE_ARC = 'M30 125 A90 90 0 0 1 210 125';
const TICK_LINES = Array.from({ length: GAUGE_TICKS }, (_, i) => {
  const a = Math.PI - (i / (GAUGE_TICKS - 1)) * Math.PI;
  const r1 = 104;
  const r2 = i % 5 === 0 ? 113 : 109;
  return {
    x1: (120 + r1 * Math.cos(a)).toFixed(2),
    y1: (125 - r1 * Math.sin(a)).toFixed(2),
    x2: (120 + r2 * Math.cos(a)).toFixed(2),
    y2: (125 - r2 * Math.sin(a)).toFixed(2),
  };
});

export function gaugeHtml(score, deltaPoints) {
  const gid = uid('gauge');
  const hasScore = Number.isFinite(score);
  const pct = hasScore ? Math.max(0, Math.min(100, score)) / 100 : 0;
  const arcLen = Math.PI * 90;
  const dashOffset = arcLen * (1 - pct);
  const lit = Math.round(pct * (GAUGE_TICKS - 1));
  const kx = (120 + 90 * Math.cos(Math.PI - pct * Math.PI)).toFixed(2);
  const ky = (125 - 90 * Math.sin(Math.PI - pct * Math.PI)).toFixed(2);

  return `
    <div class="relative mx-auto mt-0.5 w-full max-w-[280px]">
      <svg viewBox="0 0 240 136" class="block h-auto w-full overflow-visible" role="img" aria-label="${hasScore ? `Sustainability score ${score} of 100` : 'Sustainability score unavailable'}">
        <defs>
          <linearGradient id="${gid}" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style="stop-color:var(--cb-c2)"/>
            <stop offset=".55" style="stop-color:var(--cb-c1)"/>
            <stop offset="1" style="stop-color:var(--cb-c4)"/>
          </linearGradient>
        </defs>
        <g>${TICK_LINES.map(
          (t, i) =>
            `<line x1="${t.x1}" y1="${t.y1}" x2="${t.x2}" y2="${t.y2}" stroke="var(--cb-primary)" stroke-width="2" stroke-linecap="round" style="opacity:${i <= lit ? 0.85 : 0.14}"/>`
        ).join('')}</g>
        <path d="${GAUGE_ARC}" fill="none" stroke="var(--cb-well)" stroke-width="16" stroke-linecap="round"/>
        ${hasScore ? `<path d="${GAUGE_ARC}" fill="none" stroke="url(#${gid})" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arcLen.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}"/><circle r="10" cx="${kx}" cy="${ky}" fill="var(--cb-surface)" stroke="var(--cb-primary)" stroke-width="3"/><circle r="4" cx="${kx}" cy="${ky}" fill="var(--cb-primary)"/>` : ''}
      </svg>
      <div class="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <p class="flex items-center gap-1.5">
          <b class="text-[34px] font-semibold leading-none tracking-[-0.035em]">${hasScore ? score : '—'}</b>
          ${hasScore && Number.isFinite(deltaPoints) ? `<span class="cb-delta ${deltaPoints < 0 ? 'is-down' : ''}">${icon('arrowUp', 12, '', 2.4)}${deltaPoints >= 0 ? '+' : '−'}${Math.abs(deltaPoints)}</span>` : ''}
        </p>
        <small class="cb-faint text-xs">of 100 peer-relative</small>
      </div>
    </div>
  `;
}

export function segmentedHtml({ id, items, value, label, small = false, tabs = false, counts = {} }) {
  const idx = Math.max(
    0,
    items.findIndex((x) => x.id === value)
  );
  const wCalc = `calc((100% - 6px) / ${items.length})`;
  const buttons = items
    .map((it) => {
      const on = it.id === value;
      const n = counts[it.id];
      const badge =
        n !== undefined
          ? `<span class="min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] transition-colors ${on ? 'bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]' : 'cb-well cb-faint'}">${n}</span>`
          : '';
      return `<button type="button" data-seg-id="${esc(it.id)}" ${tabs ? `role="tab" aria-selected="${on}"` : `aria-pressed="${on}"`} tabindex="${tabs && !on ? -1 : 0}" class="relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors ${small ? 'h-7 px-[11px] text-xs' : 'h-8 px-3.5 text-[12.5px]'} ${on ? '' : 'cb-muted hover:text-[var(--cb-text)]'}">${esc(it.label)}${badge}</button>`;
    })
    .join('');

  return `<div id="${esc(id)}" role="${tabs ? 'tablist' : 'group'}" aria-label="${esc(label)}" class="cb-well relative inline-grid auto-cols-fr grid-flow-col rounded-full p-[3px]"><span class="pointer-events-none absolute inset-y-[3px] left-[3px]" style="width:${wCalc}" aria-hidden="true"><span data-seg-thumb class="block h-full rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15 transition-transform duration-300 ease-out" style="transform:translateX(${idx * 100}%)"></span></span>${buttons}</div>`;
}

export function bindSegmented(rootEl, onChange) {
  if (!rootEl) return;
  const btns = Array.from(rootEl.querySelectorAll('[data-seg-id]'));
  rootEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seg-id]');
    if (!btn) return;
    onChange(btn.dataset.segId);
  });
  rootEl.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const cur = btns.findIndex((b) => b === document.activeElement);
    const base = cur >= 0 ? cur : 0;
    const nextIdx = (base + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length;
    const target = btns[nextIdx];
    if (target) {
      onChange(target.dataset.segId);
      target.focus();
    }
  });
}

export function pillTabsHtml({ id, items, value, label, variant = 'ink' }) {
  const ink = variant === 'ink';
  const row = (copy) =>
    items
      .map((it) => {
        const on = it.id === value;
        const countBadge =
          it.count !== undefined
            ? `<span class="min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-4 ${copy ? (ink ? 'bg-white/20 [.cb[data-theme=dark]_&]:bg-black/15' : 'cb-well') : 'cb-well'}">${it.count}</span>`
            : '';
        const trail = it.trail || '';
        const cls = `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold ${ink ? 'px-3.5 py-2 text-[13.5px]' : 'px-[15px] py-2 text-[13.5px]'}`;
        if (copy) {
          return `<span class="${cls}">${esc(it.label)}${countBadge}${trail}</span>`;
        }
        return `<button type="button" data-pill-tab="${esc(it.id)}" ${on ? 'aria-current="page"' : ''} class="${cls} relative z-[1] transition-colors ${ink ? (on ? '' : 'hover:bg-[var(--cb-well)]') : on ? '' : 'cb-muted hover:text-[var(--cb-text)]'}">${esc(it.label)}${countBadge}${trail}</button>`;
      })
      .join('');

  return `<nav id="${esc(id)}" aria-label="${esc(label)}" class="cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full ${ink ? 'bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim)]' : 'bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim),var(--cb-shadow)] backdrop-blur-md'}"><div data-pill-track class="relative flex w-max gap-0.5 p-1">${row(false)}<span data-pill-clip aria-hidden="true" class="pointer-events-none absolute inset-0 z-[2] flex gap-0.5 p-1 transition-[clip-path,opacity] duration-300 ease-out ${ink ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]' : 'bg-[var(--cb-glass-3)] [.cb[data-theme=dark]_&]:bg-white/15'}" style="opacity:0">${row(true)}</span></div></nav>`;
}

export function initPillTabs(navEl, activeValue, onSelect) {
  if (!navEl) return;
  const track = navEl.querySelector('[data-pill-track]');
  const clipEl = navEl.querySelector('[data-pill-clip]');
  if (!track || !clipEl) return;

  const place = () => {
    const activeBtn = activeValue ? track.querySelector(`[data-pill-tab="${activeValue}"]`) : null;
    if (!activeBtn || !activeBtn.offsetWidth) {
      clipEl.style.opacity = '0';
      return;
    }
    const W = track.scrollWidth;
    const H = track.offsetHeight;
    const L = activeBtn.offsetLeft;
    const R = W - (activeBtn.offsetLeft + activeBtn.offsetWidth);
    const T = activeBtn.offsetTop;
    const B = H - (activeBtn.offsetTop + activeBtn.offsetHeight);
    clipEl.style.clipPath = `inset(${T}px ${R}px ${B}px ${L}px round 999px)`;
    clipEl.style.opacity = '1';
  };

  requestAnimationFrame(place);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(place);
    ro.observe(track);
  }
  navEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pill-tab]');
    if (!btn) return;
    onSelect(btn.dataset.pillTab, btn);
  });
}

export function runCountUps(rootEl) {
  if (!rootEl) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  rootEl.querySelectorAll('[data-count]').forEach((el) => {
    const target = parseFloat(el.dataset.count || '0');
    const decimals = el.dataset.decimals !== undefined ? parseInt(el.dataset.decimals, 10) : 0;
    const suffix = el.dataset.suffix || '';
    const formatNum = (val) =>
      `${val.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;
    if (reduce) {
      el.textContent = formatNum(target);
      return;
    }
    const duration = 700;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = formatNum(target * eased);
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = formatNum(target);
    };
    requestAnimationFrame(tick);
  });
}

export function openSheet({ title, bodyHtml, footerHtml = '', onMount }) {
  const existing = document.getElementById('cb-active-sheet');
  if (existing) existing.remove();
  const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const root = document.createElement('div');
  root.id = 'cb-active-sheet';
  root.className = 'fixed inset-0 z-[70]';
  root.innerHTML = `
    <div data-sheet-backdrop class="absolute inset-0 bg-[rgba(14,24,32,.28)] backdrop-blur-[6px] [.cb[data-theme=dark]_&]:bg-black/60"></div>
    <div role="dialog" aria-modal="true" aria-label="${esc(title)}" class="cb-float cb-sheet-panel absolute bottom-3 right-3 top-3 flex w-[min(460px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none">
      <div class="flex items-center gap-2.5 border-b border-[var(--cb-line)] px-[22px] py-5">
        <h2 class="text-[20px] font-bold tracking-[-0.02em]">${esc(title)}</h2>
        <button type="button" data-sheet-close aria-label="Close" class="cb-muted ml-auto grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]">${icon('x', 18)}</button>
      </div>
      <div data-sheet-body class="cb-scroll grid flex-1 content-start gap-[18px] overflow-y-auto p-[22px]">${bodyHtml}</div>
      ${footerHtml ? `<div data-sheet-footer class="flex items-center justify-end gap-2 border-t border-[var(--cb-line)] px-[22px] py-3.5 max-sm:pb-[max(14px,env(safe-area-inset-bottom))]">${footerHtml}</div>` : ''}
    </div>
  `;

  const host = document.querySelector('.cb') || document.body;
  host.appendChild(root);

  const close = () => {
    window.removeEventListener('keydown', onKey);
    root.remove();
    prevFocus?.focus?.();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  window.addEventListener('keydown', onKey);
  root.querySelector('[data-sheet-backdrop]')?.addEventListener('click', close);
  root.querySelector('[data-sheet-close]')?.addEventListener('click', close);
  window.setTimeout(() => root.querySelector('[data-sheet-close]')?.focus(), 40);

  if (onMount) onMount(root, close);
  return close;
}

export function renderPublicHeaderHtml({ activeRoute = '', isAuthenticated = false } = {}) {
  const navItems = [
    { id: 'methodology', label: 'Methodology' },
    { id: 'directory', label: 'Directory' },
    { id: 'verify', label: 'Verification' },
  ];
  const linksHtml = navItems
    .map((item) => {
      const active = activeRoute === item.id;
      return `<button type="button" data-nav="${item.id}" ${active ? 'aria-current="page" style="color:var(--ct-ink);font-weight:600;"' : ''} class="ct-nav-link">${esc(item.label)}</button>`;
    })
    .join('');

  return `
    <header class="ct-nav-header">
      <div class="ct-container ct-nav-inner">
        <button type="button" data-nav="landing" class="ct-brand" aria-label="CarbonTrack home">
          <span class="ct-brand-mark" aria-hidden="true">${icon('leaf', 15)}</span>
          <span>CarbonTrack</span>
        </button>

        <nav class="ct-nav-links" aria-label="Public navigation">
          ${linksHtml}
        </nav>

        <div class="ct-nav-actions">
          <button type="button" data-nav="${isAuthenticated ? 'dashboard' : 'landing'}" class="ct-btn ct-btn-primary">
            ${isAuthenticated ? 'Open Dashboard →' : 'Sign In'}
          </button>
        </div>

        <button type="button" id="ct-pub-mobile-btn" class="ct-mobile-toggle" aria-expanded="false" aria-controls="ct-pub-mobile-drawer" aria-label="Toggle navigation menu">
          ${icon('menu', 19)}
        </button>
      </div>

      <div id="ct-pub-mobile-drawer" class="ct-mobile-drawer">
        ${linksHtml}
        <button type="button" data-nav="${isAuthenticated ? 'dashboard' : 'landing'}" class="ct-btn ct-btn-primary" style="width:100%;margin-top:6px;">
          ${isAuthenticated ? 'Open Dashboard →' : 'Sign In'}
        </button>
      </div>
    </header>
  `;
}

export function bindPublicHeader(root) {
  if (!root) return;
  const toggleBtn = root.querySelector('#ct-pub-mobile-btn');
  const drawer = root.querySelector('#ct-pub-mobile-drawer');
  if (toggleBtn && drawer) {
    toggleBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('is-open');
      toggleBtn.setAttribute('aria-expanded', String(open));
    });
    drawer.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        drawer.classList.remove('is-open');
        toggleBtn.setAttribute('aria-expanded', 'false');
      });
    });
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
          drawer.classList.remove('is-open');
          toggleBtn.setAttribute('aria-expanded', 'false');
          toggleBtn.focus();
        }
      },
      { passive: true }
    );
  }
}

export function renderSiteFooterHtml() {
  return `
    <footer class="ct-footer-advanced mt-auto">
      <div class="ct-container">
        <div class="ct-footer-grid">
          <div>
            <button type="button" data-foot-home class="ct-brand">
              <span class="ct-brand-mark" aria-hidden="true">${icon('leaf', 15)}</span>
              <span>CarbonTrack</span>
            </button>
            <p class="ct-footer-desc">
              Deterministic Scope 3 Category 4 &amp; 9 transport emissions reporting for SME suppliers and enterprise procurement teams.
            </p>
            <div class="ct-status-pill">
              <span class="ct-status-dot" aria-hidden="true"></span>
              <span>GLEC v3 · ISO 14083 · SHA-256 Sealed</span>
            </div>
          </div>

          <div class="ct-footer-col">
            <h4>Platform</h4>
            <ul class="ct-footer-col-list">
              <li><button type="button" data-foot-dash class="ct-footer-link">SME Dashboard</button></li>
              <li><button type="button" data-foot-nav="add-shipment" class="ct-footer-link">Receipt Ingestion</button></li>
              <li><button type="button" data-foot-nav="shipments" class="ct-footer-link">Freight Ledger</button></li>
              <li><button type="button" data-foot-nav="simulator" class="ct-footer-link">Mode Simulator</button></li>
              <li><button type="button" data-foot-nav="reports" class="ct-footer-link">Traceable Reports</button></li>
            </ul>
          </div>

          <div class="ct-footer-col">
            <h4>Trust &amp; Standards</h4>
            <ul class="ct-footer-col-list">
              <li><button type="button" data-foot-nav="methodology" class="ct-footer-link">Methodology</button></li>
              <li><button type="button" data-foot-verify class="ct-footer-link">Verify Document</button></li>
              <li><button type="button" data-foot-nav="directory" class="ct-footer-link">Supplier Directory</button></li>
              <li><button type="button" data-foot-privacy class="ct-footer-link">Data Privacy</button></li>
            </ul>
          </div>

          <div class="ct-footer-col">
            <h4>Buyer Verification</h4>
            <p style="font-size:12.5px;line-height:1.5;color:rgba(255,255,255,0.68);margin:0 0 12px;">
              Confirm any supplier PDF report hash against our cryptographic ledger in one click.
            </p>
            <div class="flex flex-wrap gap-2">
              <button type="button" data-foot-verify class="ct-btn" style="background:#10B981;color:#042419;border:none;font-weight:600;">
                ${icon('shieldCheck', 15)}
                <span>Verify Hash</span>
              </button>
              <button type="button" data-foot-nav="register" class="ct-btn" style="background:rgba(255,255,255,0.08);color:#FFFFFF;border:1px solid rgba(255,255,255,0.18);">
                <span>Create Account</span>
              </button>
            </div>
          </div>
        </div>

        <div class="ct-footer-bottom">
          <span>© ${new Date().getFullYear()} CarbonTrack. Traceable SME supply chain carbon reporting.</span>
          <span>
            Not a third-party certification audit ·
            <button type="button" data-foot-nav="methodology" class="ct-footer-link" style="display:inline;font-size:12.5px;text-decoration:underline;">±12% Uncertainty Spec</button>
          </span>
        </div>
      </div>
    </footer>
    <div id="ct-privacy-modal" class="ct-modal-backdrop is-hidden" role="dialog" aria-modal="true" aria-labelledby="footer-privacy-title">
      <div class="ct-modal" style="max-width:440px;">
        <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;border-bottom:1px solid rgba(0,0,0,0.08);">
          <h2 id="footer-privacy-title" style="margin:0;font-size:17px;font-weight:600;color:#0A0A0A;">Data Privacy &amp; Document Provenance</h2>
          <button type="button" data-close-privacy aria-label="Close privacy dialog" class="ct-close-btn">${icon('x', 18)}</button>
        </div>
        <p style="margin:14px 0 0;font-size:13.5px;line-height:1.6;color:#4B5563;">
          CarbonTrack stores your organization's freight ledger inside its isolated workspace and parses uploaded carrier receipts without exposing raw commercial invoices publicly. Public supplier profiles publish only aggregated Scope 3 intensity benchmarks and SHA-256 verification hashes.
        </p>
        <div style="display:flex;justify-content:flex-end;margin-top:18px;">
          <button type="button" data-close-privacy class="ct-btn ct-btn-primary">Close</button>
        </div>
      </div>
    </div>
  `;
}

export function bindSiteFooter(root) {
  if (!root) return;
  const st = getState();
  root.querySelector('[data-foot-home]')?.addEventListener('click', () => {
    navigate(st.isAuthenticated ? 'dashboard' : 'landing');
  });
  root.querySelector('[data-foot-dash]')?.addEventListener('click', () => {
    if (st.isAuthenticated) navigate('dashboard');
    else navigate('register');
  });
  root.querySelectorAll('[data-foot-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.footNav));
  });
  root.querySelectorAll('[data-foot-verify]').forEach((btn) => {
    btn.addEventListener('click', () => openVerification());
  });

  const modal = root.querySelector('#ct-privacy-modal');
  let prevFocus = null;
  const closeModal = () => {
    if (!modal || modal.classList.contains('is-hidden')) return;
    modal.classList.add('is-hidden');
    prevFocus?.focus?.();
  };
  root.querySelector('[data-foot-privacy]')?.addEventListener('click', () => {
    prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal?.classList.remove('is-hidden');
    modal?.querySelector('[data-close-privacy]')?.focus();
  });
  root.querySelectorAll('[data-close-privacy]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && !modal.classList.contains('is-hidden')) {
      closeModal();
    }
  });
}
