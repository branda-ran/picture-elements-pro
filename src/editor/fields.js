import { IMAGE_ENTITY_RE } from '../constants.js';
import { isEmpty, isObj } from '../utils/common.js';
import { parseUnit } from '../utils/units.js';

export function setKey(obj, key, value) {
  if (isEmpty(value)) delete obj[key];
  else obj[key] = value;
}

export const opts = (list) => list.map((v) => (isObj(v) ? v : { value: v, label: v }));
export const TEXT = { text: {} };
export const ENTITY = { entity: {} };

// ---- small field kit: a field knows its form selector and how to read / write the config node
export const grid = (...fields) => ({ _grid: fields });
export const flatFields = (fields) => fields.flatMap((f) => f._grid || [f]);
export const visibleFields = (fields, node) => fields
  .map((f) => (f._grid ? { _grid: f._grid.filter((g) => !g.show || g.show(node)) } : f))
  .filter((f) => (f._grid ? f._grid.length : !f.show || f.show(node)));
export const when = (field, show) => ({ ...field, show });
// two options that replace each other: the other one is offered only while this one is empty
export const either = (field, other) => when(field, (n) => n[field.name] !== undefined || n[other] === undefined);
export const toSchema = (fields) => fields.map((f) => (f._grid
  ? { type: 'grid', name: '', schema: f._grid.map((g) => ({ name: g.name, selector: g.selector })) }
  : { name: f.name, selector: f.selector }));

export const fld = {
  text: (name, selector = TEXT) => ({ name, selector, get: (n) => n[name], set: (n, v) => setKey(n, name, v) }),
  unit: (name) => ({ name, selector: TEXT, get: (n) => n[name], set: (n, v) => setKey(n, name, parseUnit(v)) }),
  entity: (name) => fld.text(name, ENTITY),
  icon: (name) => fld.text(name, { icon: {} }),
  obj: (name) => ({
    name, selector: { object: {} }, get: (n) => n[name],
    set: (n, v) => { if (!isObj(v) || !Object.keys(v).length) delete n[name]; else n[name] = v; },
  }),
  num: (name, o = {}) => ({
    name,
    selector: { number: { min: o.min, max: o.max, step: o.step || 0.05, mode: o.mode || 'box' } },
    get: (n) => (n[name] !== undefined ? n[name] : o.def),
    set: (n, v) => { if (v === undefined || v === null || v === '' || Number(v) === o.def) delete n[name]; else n[name] = Number(v); },
  }),
  select: (name, options, def) => ({
    name,
    selector: { select: { mode: 'dropdown', options: opts(options) } },
    get: (n) => (n[name] === undefined ? def : String(n[name])),
    set: (n, v) => { if (v === def || v === undefined) delete n[name]; else n[name] = v; },
  }),
  bool: (name, def = false) => ({
    name, selector: { boolean: {} },
    get: (n) => (n[name] === undefined ? def : !!n[name]),
    set: (n, v) => { if (!!v === def) delete n[name]; else n[name] = !!v; },
  }),
  multi: (name, options) => ({
    name, selector: { select: { multiple: true, mode: 'dropdown', options } },
    get: (n) => n[name] || [], set: (n, v) => setKey(n, name, v),
  }),
  // glow: default | on (while active) | always | off
  glow: () => ({
    name: 'glow',
    selector: { select: { mode: 'dropdown', options: opts([
      { value: 'default', label: 'Default (while active)' }, { value: 'always', label: 'Always' }, { value: 'off', label: 'Off' }]) } },
    get: (n) => (n.glow === undefined ? 'default' : n.glow === false ? 'off' : n.glow === true ? 'on' : String(n.glow)),
    set: (n, v) => { if (v === 'default') delete n.glow; else if (v === 'off') n.glow = false; else n.glow = v; },
  }),
  // state_color on an element: default (follow the card) | on | off
  stateColor: () => ({
    name: 'state_color',
    selector: { select: { mode: 'dropdown', options: opts([
      { value: 'default', label: 'Default' }, { value: 'on', label: 'Colour by state' }, { value: 'off', label: 'Neutral colour' }]) } },
    get: (n) => (n.state_color === undefined ? 'default' : n.state_color === false ? 'off' : 'on'),
    set: (n, v) => { if (v === 'default') delete n.state_color; else n.state_color = v === 'on'; },
  }),
  nested: (parent, name, parse) => ({
    name: `${parent}_${name}`, selector: TEXT,
    get: (n) => (n[parent] || {})[name],
    set: (n, v) => {
      const p = n[parent] || {};
      setKey(p, name, parse ? parse(v) : v);
      if (Object.keys(p).length) n[parent] = p; else delete n[parent];
    },
  }),
  // tap / hold / double tap: default | none | more-info | toggle | navigate (+ whatever was set in YAML)
  action: (node, key, extra = []) => {
    const cur = node[key] && node[key].action;
    const list = ['default', 'none', 'more-info', 'toggle', 'navigate', ...extra];
    const options = opts(list);
    if (cur && !list.includes(cur)) options.push({ value: '__keep', label: `${cur} (set in YAML)` });
    return {
      name: key, selector: { select: { mode: 'dropdown', options } },
      get: (n) => { const a = n[key] && n[key].action; return !a ? 'default' : list.includes(a) ? a : '__keep'; },
      set: (n, v) => {
        if (v === '__keep' || v === undefined) return;
        if (v === 'default') { delete n[key]; return; }
        const ta = { ...(n[key] || {}), action: v };
        if (v !== 'navigate') delete ta.navigation_path;
        n[key] = ta;
      },
    };
  },
  path: (key) => ({
    name: `${key}_path`, selector: TEXT,
    get: (n) => n[key] && n[key].navigation_path,
    set: (n, v) => { if (n[key] && n[key].action === 'navigate') setKey(n[key], 'navigation_path', v); },
  }),
};

// an image is a file (media browser or URL) or a camera / image entity: two fields, one value
// box(node, create) returns the object that holds `key`
export function imageFields(key, box) {
  const cur = (n) => { const o = box(n); return o ? o[key] : undefined; };
  const nightOk = (n) => { const o = box(n); return key !== 'night' || !!(o && (o.day || o.night)); };
  return [
    {
      name: `${key}_media`, sync: true,
      // a file or an entity: once one is chosen the other field goes away. The night image waits for the day one
      show: (n) => nightOk(n) && !IMAGE_ENTITY_RE.test(cur(n) || ''),
      selector: { media: { accept: ['image/*'] } },
      get: (n) => { const v = cur(n); return v && !IMAGE_ENTITY_RE.test(v) ? { media_content_id: v, media_content_type: '' } : undefined; },
      set: (n, v, d) => {
        const o = box(n, true);
        const prev = o[key];
        const ent = d[`${key}_entity`];
        const media = v && v.media_content_id;
        let next = prev;
        if (ent && ent !== prev) next = ent;
        else if (media && media !== prev) next = media;
        else if (!ent && !media) next = undefined;
        setKey(o, key, next);
      },
    },
    {
      name: `${key}_entity`, sync: true,
      show: (n) => nightOk(n) && (!cur(n) || IMAGE_ENTITY_RE.test(cur(n))),
      selector: { entity: { domain: ['camera', 'image'] } },
      get: (n) => { const v = cur(n); return v && IMAGE_ENTITY_RE.test(v) ? v : undefined; },
      set: () => {},
    },
  ];
}
