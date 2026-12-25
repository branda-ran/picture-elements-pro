import { isEmpty } from './common.js';

// The image of a mode is an overlay on the main image, in the same frame. Options, next to day / night:
// opacity (0-1), blend (mix-blend-mode), scale, stretch_x / stretch_y (multiply the scale), rotation (degrees), x / y (plan pixels or "%" of the plan), fit, filter (css)
export const BLEND_MODES = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn',
  'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'];

const num = (v, def) => (isEmpty(v) || !Number.isFinite(Number(v)) ? def : Number(v));
// the overlay's box is as big as the plan, so a css percentage is already a percentage of the plan
const shift = (v, k) => (typeof v === 'string' && v.trim().endsWith('%') ? `${parseFloat(v) || 0}%` : `${(parseFloat(v) || 0) * k}px`);

// k: size of the plan on screen / real size (1 inside the card, which is scaled as a whole)
export function styleOverlay(img, o, k = 1) {
  const s = img.style;
  s.setProperty('--pep-overlay-opacity', String(Math.min(1, Math.max(0, num(o.opacity, 1)))));
  s.mixBlendMode = o.blend || 'normal';
  s.objectFit = o.fit || 'cover';
  s.filter = o.filter || '';
  const scale = num(o.scale, 1);
  s.transform = `translate(${shift(o.x, k)}, ${shift(o.y, k)}) rotate(${num(o.rotation, 0)}deg) scale(${scale * num(o.stretch_x, 1)}, ${scale * num(o.stretch_y, 1)})`;
}
