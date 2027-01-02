import { toPx } from './units.js';

const n = (v) => Math.round(v * 100) / 100;

// path of a polygon (or open line) in pixels; radius rounds the corners, never past the middle of a side
export function shapePath(points, radius, closed) {
  const len = points.length;
  if (!len) return '';
  const parts = [];
  points.forEach((p, i) => {
    const end = !closed && (i === 0 || i === len - 1);
    if (!(radius > 0) || end || len < 3) { parts.push(`${i ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`); return; }
    const toward = (q) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = d ? Math.min(radius, d / 2) / d : 0;
      return `${n(p[0] + (q[0] - p[0]) * k)} ${n(p[1] + (q[1] - p[1]) * k)}`;
    };
    parts.push(`${i ? 'L' : 'M'}${toward(points[(i + len - 1) % len])}Q${n(p[0])} ${n(p[1])} ${toward(points[(i + 1) % len])}`);
  });
  return parts.join('') + (closed ? 'Z' : '');
}

export const circlePath = ({ cx, cy, r }) => `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;

// circle: { at: [x, y], radius } -> pixels; radius in pixels or "%" of the width. null while incomplete
export function circleOf(circle, W, H) {
  const at = circle && circle.at;
  if (!Array.isArray(at) || at.length !== 2) return null;
  return { cx: toPx(at[0], W), cy: toPx(at[1], H), r: Math.max(0, toPx(circle.radius, W)) };
}
