import { ENTITY_RE, UNAVAILABLE } from '../constants.js';
import { isObj, isScalar } from './common.js';

export const anyState = (hass) => { for (const k in hass.states) return !!k; return false; };

export function collectEntities(obj, out = new Set()) {
  if (typeof obj === 'string') {
    if (ENTITY_RE.test(obj)) out.add(obj);
  } else if (Array.isArray(obj)) {
    obj.forEach((o) => collectEntities(o, out));
  } else if (isObj(obj)) {
    Object.values(obj).forEach((o) => collectEntities(o, out));
  }
  return out;
}

// older spellings that still work: light -> entity, color -> color_on, label -> name
export function normalizeAliases(cfg) {
  const o = { ...cfg };
  for (const [from, to] of [['light', 'entity'], ['color', 'color_on'], ['label', 'name']]) {
    if (o[from] === undefined) continue;
    if (o[to] === undefined) o[to] = o[from];
    delete o[from];
  }
  return o;
}

// YAML 1.1 turns an unquoted on / off into true / false
export const normState = (v) => (v === true ? 'on' : v === false ? 'off' : String(v));

// "on" | ["a","b"] (any of the states) | {entity?, state?, not?, above?, below?, attribute?} | [{..}, {..}] (all) | {any: [..]} (at least one)
export function condMatch(cond, hass, mainId) {
  if (cond === undefined || cond === null) return true;
  const mainState = () => (mainId && hass.states[mainId] ? String(hass.states[mainId].state) : undefined);
  if (isScalar(cond)) return mainState() === normState(cond);
  if (Array.isArray(cond)) {
    if (!cond.length) return true;
    if (cond.every(isScalar)) return cond.map(normState).includes(mainState());
    return cond.every((c) => condMatch(c, hass, mainId));
  }
  if (cond.any !== undefined) return [].concat(cond.any).some((c) => condMatch(c, hass, mainId));
  const st = hass.states[cond.entity || mainId];
  if (!st) return false;
  const v = cond.attribute ? st.attributes[cond.attribute] : st.state;
  if (cond.state !== undefined && ![].concat(cond.state).map(normState).includes(String(v))) return false;
  if (cond.not !== undefined && [].concat(cond.not).map(normState).includes(String(v))) return false;
  const n = parseFloat(v);
  if (cond.above !== undefined && !(n > cond.above)) return false;
  if (cond.below !== undefined && !(n < cond.below)) return false;
  return true;
}

export function fmtState(hass, st) {
  if (!st || UNAVAILABLE.includes(st.state)) return '–';
  if (typeof hass.formatEntityState === 'function') {
    try { return hass.formatEntityState(st); } catch (e) { /* fall through */ }
  }
  const u = st.attributes && st.attributes.unit_of_measurement;
  return u ? `${st.state} ${u}` : st.state;
}

export function visibleIn(cfg, mode) {
  if (cfg.show_in && (!mode || !cfg.show_in.includes(mode.id))) return false;
  return !(cfg.hide_in && mode && cfg.hide_in.includes(mode.id));
}
