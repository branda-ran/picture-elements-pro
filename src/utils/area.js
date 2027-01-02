import { isObj, isScalar } from './common.js';
import { toPx } from './units.js';
import { normState } from './states.js';

export const MAX_POINTS = 10; // limit of the visual editor; YAML can have more

export const toPoints = (points, W, H) => (points || [])
  .filter((p) => Array.isArray(p) && p.length === 2)
  .map((p) => [toPx(p[0], W), toPx(p[1], H)]);

// the "when" of an area rule as the editor shows it: {entities, match: 'all' | 'any', state}; null = advanced
export function readWhen(when) {
  const text = (v) => [].concat(v).map(normState).join(', ');
  const one = (c) => isObj(c) && typeof c.entity === 'string' && Object.keys(c).every((k) => k === 'entity' || k === 'state');
  const many = (list, match) => {
    if (!list.length || !list.every(one)) return null;
    const states = new Set(list.map((c) => (c.state === undefined ? '' : text(c.state))));
    return states.size === 1 ? { entities: list.map((c) => c.entity), match, state: [...states][0] } : null;
  };
  if (when === undefined) return { entities: [], match: 'all', state: '' };
  if (isScalar(when) || (Array.isArray(when) && when.every(isScalar))) return { entities: [], match: 'all', state: text(when) };
  if (Array.isArray(when)) return many(when, 'all');
  if (isObj(when) && Array.isArray(when.any) && Object.keys(when).length === 1) return many(when.any, 'any');
  return one(when) ? many([when], 'all') : null;
}

export function writeWhen(rule, { entities, match, state }) {
  const list = String(state || '').split(',').map((s) => s.trim()).filter(Boolean);
  const val = list.length > 1 ? list : list[0];
  const conds = (entities || []).map((entity) => (val === undefined ? { entity } : { entity, state: val }));
  if (!conds.length) {
    if (val === undefined) delete rule.when; else rule.when = val;
  } else if (conds.length === 1) rule.when = conds[0];
  else rule.when = match === 'any' ? { any: conds } : conds;
}
