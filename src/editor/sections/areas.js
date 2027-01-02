import { h, isEmpty } from '../../utils/common.js';
import { MAX_POINTS, readWhen, writeWhen } from '../../utils/area.js';
import { BLEND_MODES } from '../../utils/overlay.js';
import { either, ENTITY, fld, grid, opts, TEXT, when } from '../fields.js';

const dash = {
  name: 'dash', selector: TEXT,
  get: (n) => [].concat(n.dash || []).join(' '),
  set: (n, v) => {
    const list = String(v || '').split(/[\s,]+/).filter(Boolean).map(Number).filter(Number.isFinite);
    if (list.length) n.dash = list; else delete n.dash;
  },
};
const num = (name, min, max, step) => ({
  name, selector: { number: { min, max, step, mode: 'box' } },
  get: (n) => n[name],
  set: (n, v) => { if (isEmpty(v)) delete n[name]; else n[name] = Number(v); },
});
const flow = {
  name: 'flow',
  selector: { select: { mode: 'dropdown', options: opts(['default', 'off', 'forward', 'reverse']) } },
  get: (n) => (n.flow === undefined ? 'default' : n.flow === 'reverse' ? 'reverse' : n.flow ? 'forward' : 'off'),
  set: (n, v) => { if (!v || v === 'default') delete n.flow; else n.flow = v === 'reverse' ? v : v === 'forward'; },
};
const slider = (name, min, max, step, def) => fld.num(name, { min, max, step, def, mode: 'slider' });
// `area` is the shape the look belongs to (itself, or the owner of a rule)
const lookFields = (area) => {
  const line = area.closed === false;
  const seen = (f, show) => when(f, (n) => !n.hidden && (!show || show(n))); // a hidden area has no look
  const filled = () => area.closed !== false; // a line has no inside
  return [
    grid(seen(fld.select('gradient', ['none', 'radial', 'linear'], 'none'), filled),
      seen(slider('gradient_angle', 0, 180, 5, 0), (n) => !line && (n.gradient || area.gradient) === 'linear')),
    grid(seen(fld.text('fill'), filled), seen(num('fill_opacity', 0, 1, 0.05), filled)),
    grid(seen(fld.text('stroke')), seen(num('stroke_width', 0, 50, 0.5))),
    grid(seen(dash), seen(num('stroke_opacity', 0, 1, 0.05))),
    grid(seen(fld.select('blend', ['default', ...BLEND_MODES], 'default')), seen(flow)),
  ];
};
const LABELS = {
  name: 'Name', area: 'Home Assistant area', entity: 'Custom entity (instead of the area)', temp: 'Temperature sensor (temperature mode)', power: 'Power sensor (energy mode)',
  fill: 'Fill colour', fill_opacity: 'Fill opacity', stroke: 'Border colour', stroke_width: 'Border width', dash: 'Dashes',
  stroke_opacity: 'Border opacity', blend: 'Blend mode', show_in: 'Only in these modes', hide_in: 'Hidden in these modes',
  tap_action: 'On tap', hold_action: 'On long press', double_tap_action: 'On double tap',
  tap_action_path: 'Tap: path', hold_action_path: 'Long press: path', double_tap_action_path: 'Double tap: path',
  lights: 'Custom lights (instead of those of the area)', closed: 'Closed shape (off = open line)', flow: 'Moving dashes',
  corner_radius: 'Corner radius', gradient: 'Fill fading to transparent', gradient_angle: 'Direction of the linear fade (°)',
  background_opacity: 'Background image opacity', entities: 'Entities', match: 'Match', state: 'When the state is', hidden: 'Hide the area',
};
const HELPERS = {
  fill: 'Empty = from the entity or the lights. Or amber, #hex, var(--x), transparent', dash: 'Dash and gap, e.g. 8 6. Empty = solid line',
  state: 'One or more states, separated by commas',
  area: 'The usual choice: its lights give the colour, its temperature sensor is used in the Temperature mode',
  entity: 'Only if the colour, tap and states must follow one entity of your choice', stroke: 'Empty on a line = from the entity',
};

// Areas section
export const withAreas = (Base) => class extends Base {
  _buildAreas(body) {
    (this._config.areas || []).forEach((node, i) => body.append(this._areaItem(node, i)));
    h('div', 'toolbar', body).append(
      this._btn('Add area', 'mdi:plus', () => this._addArea('area')),
      this._btn('Add circle', 'mdi:plus', () => this._addArea('circle')),
      this._btn('Add line', 'mdi:plus', () => this._addArea('line')),
    );
    h('div', 'hint', body).textContent = 'Add an area (a room), a circle or a line (a door, a window), then draw it in the plan preview.';
  }

  _addArea(kind) {
    const list = (this._config.areas = this._config.areas || []);
    // no colour: it comes from the Home Assistant area or from the entity
    const border = { stroke: 'grey', dash: [8, 6] };
    list.push(kind === 'line' ? { points: [], closed: false, stroke_width: 6 } : kind === 'circle' ? { circle: {}, ...border } : { points: [], ...border });
    this._open.add('a' + (list.length - 1));
    this._emit();
    this._refresh('areas');
    this._drawOnPlan(list.length - 1);
  }

  // selects the area, opens the plan preview and brings it into view
  _drawOnPlan(i) {
    const plan = this._sec.plan;
    this._sel = null;
    this._selArea = i;
    if (!plan.d.open) {
      this._open.add('sec:plan');
      plan.d.open = true;
      if (!plan.body.firstChild) plan.rebuild();
    }
    this._selectArea(i);
    (window.requestAnimationFrame || setTimeout)(() => { if (this._guideEl) this._guideEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  }

  _areaSummary(node) {
    const name = node.name || node.entity || this._areaName(node.area) || '…';
    if (node.circle) return `circle · ${name}`;
    return `${node.closed === false ? 'line' : 'area'} · ${name} · ${(node.points || []).length} points`;
  }

  _areaName(id) {
    const a = this._hass && this._hass.areas && this._hass.areas[id];
    return (a && a.name) || id;
  }

  _areaItem(node, i) {
    const key = 'a' + i;
    const api = this._item({
      key, icon: 'mdi:vector-polygon', title: () => this._areaSummary(node), cls: this._selArea === i ? ' sel' : '',
      node, list: this._config.areas, i, copy: true,
      redraw: () => { this._selArea = null; this._refresh('areas'); this._drawMarkers(); },
      onDelete: () => { if (!this._config.areas.length) delete this._config.areas; },
      applied: () => { this._emit(); this._drawMarkers(); },
      build: (body, a) => this._buildAreaForms(body, node, key, a.t),
    });
    api.d.dataset.area = String(i);
    api.s.addEventListener('click', () => this._selectArea(i));
    return api.d;
  }

  _buildAreaForms(body, node, key, title) {
    const wasLine = node.closed === false;
    const changed = () => {
      this._emit();
      title.textContent = this._areaSummary(node);
      this._drawMarkers();
      if ((node.closed === false) !== wasLine) this._refresh('areas'); // a line has other options
    };
    const index = Number(key.slice(1));
    h('div', 'toolbar', body).append(this._btn((node.points || []).length || (node.circle && node.circle.at) ? 'Edit it on the plan' : 'Draw on the plan',
      'mdi:vector-polyline-edit', () => this._drawOnPlan(index), 'cta'));
    body.append(this._fieldsForm([fld.text('name'), either(fld.text('area', { area: {} }), 'entity'), either(fld.entity('entity'), 'area'),
      when(fld.text('lights', { entity: { multiple: true, domain: 'light' } }), (n) => !n.entity || !!n.lights),
      ...(node.circle ? [] : [fld.bool('closed', true), slider('corner_radius', 0, 200, 1, 0)]), ...lookFields(node)], node, changed, LABELS, HELPERS));
    if (node.closed !== false) this._sub(body, `${key}:bg`, 'mdi:image-outline', 'Background image', (b, a) => this._areaImage(b, a, node, changed));
    this._sub(body, `${key}:states`, 'mdi:state-machine', 'States (colour by entity)', (b) => this._areaRules(b, node, key));
    this._sub(body, `${key}:val`, 'mdi:thermometer', 'Colour by value (modes)', (b) => {
      b.append(this._fieldsForm([fld.entity('temp'), fld.entity('power'), ...this._customKeys().map((k) => fld.entity(k))], node, changed, LABELS, HELPERS));
      this._colorSteps(b, node, 'The fill of the area in the mode that shows this value');
    });
    this._sub(body, `${key}:vis`, 'mdi:eye-outline', 'Visibility and actions', (b) => {
      const modes = opts(this._modeIds());
      const acts = ['tap_action', 'hold_action', 'double_tap_action'];
      const fields = [fld.multi('show_in', modes), fld.multi('hide_in', modes)];
      for (const a of acts) {
        fields.push(fld.action(node, a, ['zoom']));
        if (node[a] && node[a].action === 'navigate') fields.push(fld.path(a));
      }
      const before = JSON.stringify(acts.map((a) => node[a] && node[a].action));
      b.append(this._fieldsForm(fields, node, () => {
        this._emit();
        if (JSON.stringify(acts.map((a) => node[a] && node[a].action)) !== before) this._refresh('areas');
      }, LABELS, HELPERS));
    });
  }

  _areaImage(parent, api, node, changed) {
    const box = (n, create) => { if (!n.background && create) n.background = {}; return n.background; };
    const has = !!(node.background && node.background.day);
    this._imageBlock(parent, node, box, ['day', 'night'], () => {
      if (node.background && !node.background.day && !node.background.night) delete node.background;
      changed();
      if (has !== !!(node.background && node.background.day)) api.rebuild();
    }, {
      day_media: 'Image', day_entity: 'or a camera / image entity',
      night_media: 'Image at night (optional)', night_entity: 'or a camera / image entity',
    }, {
      day_media: 'Fills the shape, under the colour and the border.',
      night_media: 'Needs the night entity set in the Image section.',
    });
    if (has) this._adjustForm(parent, node.background, () => {}, () => api.rebuild(), 'Blend with the plan');
  }

  _areaRules(parent, node, key) {
    const box = h('div', 'states', parent);
    const draw = () => {
      box.replaceChildren();
      (node.states || []).forEach((rule, i) => box.append(this._areaRule(node, rule, i, `${key}:r${i}`, draw)));
      h('div', 'toolbar', box).append(this._btn('Add rule', 'mdi:plus', () => {
        (node.states = node.states || []).push({ when: 'on' });
        this._open.add(`${key}:r${node.states.length - 1}`);
        this._emit();
        draw();
      }));
      h('div', 'hint', box).textContent = 'The first rule that matches wins: put "all on" before "any on". '
        + 'Empty fields keep the look of the area. Without entities, the rule checks the custom entity, or the lights of the area (on = at least one).';
    };
    draw();
  }

  _areaRule(node, rule, i, key, redraw) {
    const label = () => {
      const p = readWhen(rule.when);
      const what = !p ? 'advanced condition'
        : `${p.entities.length > 1 ? `${p.match} of ${p.entities.length}` : p.entities[0] || ''} = ${p.state || 'any'}`;
      return `${what}  →  ${rule.hidden ? 'hidden' : rule.fill || rule.stroke || '…'}`;
    };
    const api = this._details(null, key, 'mdi:state-machine', label(), 'item', (body, a) => {
      const done = () => { this._emit(); a.t.textContent = label(); };
      const p = readWhen(rule.when);
      if (p) {
        const form = this._form([
          { name: 'entities', selector: { entity: { multiple: true } } },
          { name: 'match', selector: { select: { mode: 'dropdown', options: [{ value: 'all', label: 'All of them' }, { value: 'any', label: 'At least one' }] } } },
          { name: 'state', selector: TEXT },
        ], p, (d) => { form.data = d; writeWhen(rule, d); done(); }, LABELS, HELPERS);
        body.append(form);
      } else {
        h('div', 'hint', body).textContent = 'This condition is advanced: edit it in the YAML view of the area.';
      }
      body.append(this._fieldsForm([...lookFields(node), when(slider('background_opacity', 0, 1, 0.05, 1), (r) => !r.hidden && !!node.background), fld.bool('hidden')], rule, done, LABELS, HELPERS));
    });
    this._tools(api.s, node.states, i, { redraw, onDelete: () => { if (!node.states.length) delete node.states; } });
    return api.d;
  }
};
