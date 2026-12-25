import { isObj } from './common.js';

// number = plan pixels (pixels of the image), "12%" = percentage of the given dimension
export const toPx = (v, dim) => {
  if (v === undefined || v === null || v === '') return 0;
  if (typeof v === 'string' && v.trim().endsWith('%')) return (dim * parseFloat(v)) / 100;
  return parseFloat(v) || 0;
};

// "8" | "4% 2%" | [t, r, b, l] -> css, in plan pixels
export const parsePadding = (v, W) => {
  if (v === undefined || v === null || v === '') return null;
  return (Array.isArray(v) ? v : String(v).trim().split(/\s+/)).map((p) => toPx(p, W) + 'px').join(' ');
};

// style values accept "2%w" / "3%h" (percentage of the image width / height)
export function applyStyle(el, style, dims) {
  if (!isObj(style)) return;
  for (const [k, v] of Object.entries(style)) {
    const prop = k.startsWith('--') ? k : k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
    el.style.setProperty(prop, String(v).replace(/(-?\d*\.?\d+)%([wh])\b/g, (m, n, ax) => `${(dims[ax] * parseFloat(n)) / 100}px`));
  }
}

// text never smaller than MIN_FONT_PX on screen; `style: {font-size}` wins over the computed size
export const fontCss = (size) => `max(${size}px, calc(var(--pep-min, 0px) / var(--pep-k, 1)))`;
export const hasUserFont = (c) => !!(c.style && (c.style['font-size'] !== undefined || c.style.fontSize !== undefined));

// "12%" stays text, "40" becomes the number 40 (pixels of the image)
export const parseUnit = (v) => {
  const s = String(v === undefined || v === null ? '' : v).trim();
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s;
};
