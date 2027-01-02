import { GLOW_DEFAULT } from '../../constants.js';
import { h, isEmpty, isObj, isScalar } from '../../utils/common.js';
import { parseUnit } from '../../utils/units.js';
import { normState } from '../../utils/states.js';
import { either, ENTITY, flatFields, fld, grid, opts, TEXT, when } from '../fields.js';

// the "when" of a state rule, as the editor can show it (state list, optionally of another entity)
function whenParts(rule) {
  const w = rule.when;
  const list = (v) => [].concat(v).map(normState).join(', ');
  if (w === undefined) return { entity: '', state: '' };
  if (isScalar(w)) return { entity: '', state: normState(w) };
  if (Array.isArray(w) && w.every(isScalar)) return { entity: '', state: list(w) };
  if (isObj(w) && Object.keys(w).every((k) => k === 'entity' || k === 'state')) {
    return { entity: w.entity || '', state: w.state === undefined ? '' : list(w.state) };
  }
  return null; // advanced condition: left as it is
}
function writeWhen(rule, entity, stateText) {
  const list = String(stateText || '').split(',').map((s) => s.trim()).filter(Boolean);
  const val = list.length > 1 ? list : list[0];
  if (!entity) {
    if (val === undefined) delete rule.when; else rule.when = val;
  } else {
    const w = { entity };
    if (val !== undefined) w.state = val;
    rule.when = w;
  }
}

// a path is [root, index, childIndex...] with root 'elements' or 'corners'; keys: "0", "0.1", "c0", "c0.1"
const keyOf = (path) => (path[0] === 'corners' ? 'c' : '') + path.slice(1).join('.');

// Elements section (its item forms are used by the corners too)
export const withElements = (Base) => class extends Base {
  _node(path) {
    let node = this._config[path[0]][path[1]];
    for (let k = 2; k < path.length; k++) node = node.children[path[k]];
    return node;
  }

  _list(path) {
    return path.length === 2 ? this._config[path[0]] : this._node(path.slice(0, -1)).children;
  }

  _buildElements(body) {
    this._elementList(body, this._config.elements, ['elements'], null);
    h('div', 'hint', body).textContent = 'Click a plan marker below to select an element, drag it (or click the plan) to place it.';
  }

  _elementList(container, list, base, owner) {
    list.forEach((node, i) => container.append(this._elementItem(node, [...base, i])));
    h('div', 'toolbar', container).append(
      this._btn('Spot', 'mdi:plus', () => this._addElement('spot', list, base)),
      this._btn('Label', 'mdi:plus', () => this._addElement('label', list, base)),
      this._btn('Group', 'mdi:plus', () => this._addElement('group', list, base)),
    );
  }

  _addElement(type, list = this._config.elements, base = ['elements']) {
    const node = {
      ...(type === 'spot' ? {} : { type }),
      ...(base.length === 1 ? { at: ['50%', '50%'] } : {}),
      ...(type === 'group' ? { children: [] } : {}),
    };
    list.push(node);
    const k = keyOf([...base, list.length - 1]);
    const sectionKey = base[0];
    this._selArea = null;
    this._sel = sectionKey === 'elements' ? k : null;
    this._open.add(k);
    this._emit();
    this._refresh(sectionKey);
    this._drawMarkers();
  }

  _summary(node, isCorner) {
    const n = (node.children || []).length;
    if (isCorner) return `corner · ${node.name || node.position || 'bottom-left'}${node.name ? ' (' + (node.position || 'bottom-left') + ')' : ''} · ${n} items`;
    const type = node.type || 'spot';
    const what = node.name || node.entity || node.light || node.text || node.icon || (type === 'group' ? `${n} items` : '…');
    const at = Array.isArray(node.at) ? `  ${node.at[0]}, ${node.at[1]}` : '';
    return `${type} · ${what}${at}`;
  }

  _elementItem(node, path) {
    const key = keyOf(path);
    const isCorner = path[0] === 'corners' && path.length === 2;
    const type = node.type || 'spot';
    const api = this._item({
      key,
      icon: isCorner ? 'mdi:vector-radius' : type === 'label' ? 'mdi:format-text' : type === 'group' ? 'mdi:group' : 'mdi:map-marker',
      title: () => this._summary(node, isCorner),
      cls: this._sel === key ? ' sel' : '',
      node, list: this._list(path), i: path[path.length - 1], copy: true,
      redraw: () => { this._sel = null; this._refresh(path[0]); this._drawMarkers(); },
      onDelete: () => { if (isCorner && !this._config.corners.length) delete this._config.corners; },
      applied: () => { this._emit(); this._drawMarkers(); },
      build: (body, a) => this._buildElementForms(body, node, path, a.t),
    });
    api.d.dataset.path = key;
    if (path[0] === 'elements') api.s.addEventListener('click', () => this._select(key));
    return api.d;
  }

  _buildElementForms(body, node, path, title) {
    const key = keyOf(path);
    const isCorner = path[0] === 'corners' && path.length === 2;
    const top = path[0] === 'elements' && path.length === 2;
    const type = isCorner ? 'corner' : node.type || 'spot';
    const modeOpts = opts(this._modeIds());
    const changed = (rerender) => () => {
      this._emit();
      title.textContent = this._summary(node, isCorner);
      if (rerender) this._refresh(path[0]);
      this._drawMarkers();
    };
    const labels = {
      type: 'Type', name: type === 'group' || isCorner ? 'Name' : 'Name (tooltip)', x: 'X (px or %)', y: 'Y (px or %)', entity: 'Entity',
      power: 'Power sensor (energy mode)', temp: 'Temperature sensor (temperature mode)', icon: 'Icon', text: 'Fixed text',
      prefix: 'Prefix', suffix: 'Suffix', layout: 'Layout', pitch: 'Pitch between centres', gap: 'Gap',
      position: 'Corner', width: 'Width', height: 'Height', radius: 'Rounded corner (radius)',
      scale: 'Size (1 = default)', glow: 'Glow', glow_opacity: 'Glow opacity', color_on: 'Colour when on', color_off: 'Colour when off',
      anim: 'Animation', state_color: 'Colour by state', glass: 'Glass', box: 'Box', border: 'Border', padding: 'Padding',
      aspect_ratio: 'Aspect ratio', style: 'Extra CSS (style)', show_in: 'Only in these modes', hide_in: 'Hidden in these modes',
      always: 'Always visible (any mode)', tap_action: 'On tap', hold_action: 'On long press', double_tap_action: 'On double tap',
      tap_action_path: 'Tap: path', hold_action_path: 'Long press: path', double_tap_action_path: 'Double tap: path',
      icon_off: 'Icon when off', icon_template: 'Icon from the state', reserve_space: 'Keep the space of hidden items',
      hide_if_empty: 'Hide when nothing inside is visible',
    };
    for (const k of this._customKeys()) labels[k] = `${k} (entity of the "${k}" mode)`;
    const helpers = {
      pitch: 'Centre-to-centre distance of the children', entity: 'Shown in the Lights mode',
      name: 'Shown in the editor list' + (type === 'group' || isCorner ? '' : ' and as tooltip'),
      color_on: 'grey, amber, primary, #hex or var(--x)', icon_template: 'e.g. mdi:weather-{state}',
      style: 'CSS applied to the element, e.g. font-weight: 700. It never moves the point.',
    };

    // ---- main: position and content
    const main = [];
    if (!isCorner) main.push(fld.select('type', ['spot', 'label', 'group'], 'spot'));
    if (top) {
      main.push(grid(
        { name: 'x', selector: TEXT, get: (n) => (Array.isArray(n.at) ? n.at[0] : ''),
          set: (n, v, d) => { if (isEmpty(d.x) && isEmpty(d.y)) delete n.at; else n.at = [parseUnit(d.x), parseUnit(d.y)]; } },
        { name: 'y', selector: TEXT, get: (n) => (Array.isArray(n.at) ? n.at[1] : ''), set: () => {} },
      ));
    }
    if (type === 'spot') {
      main.push(fld.entity('entity'), fld.entity('power'), fld.entity('temp'));
      for (const k of this._customKeys()) main.push(fld.entity(k));
      main.push(fld.icon('icon'), fld.text('name'));
    } else if (type === 'label') {
      main.push(fld.entity('entity'), fld.text('text'), grid(fld.text('prefix'), fld.text('suffix')), fld.text('name'));
    } else if (type === 'group') {
      main.push(fld.text('name'), fld.select('layout', ['row', 'column'], 'row'), grid(either(fld.unit('pitch'), 'gap'), either(fld.unit('gap'), 'pitch')));
    } else {
      main.push(
        grid(fld.select('position', ['bottom-left', 'bottom-right', 'top-left', 'top-right'], 'bottom-left'), fld.text('name')),
        grid(fld.select('layout', ['column', 'row'], 'column'), fld.unit('gap')),
        grid(fld.unit('width'), fld.unit('height')), fld.unit('radius'),
      );
    }
    const mf = this._fieldsForm(main, node, (d) => changed(!isCorner && d.type !== undefined && d.type !== type)(), labels, helpers);
    this._elForms[key] = mf;
    body.append(mf);

    // ---- style
    this._sub(body, `${key}:style`, 'mdi:palette-outline', 'Style', (b) => {
      const f = [fld.num('scale', { min: 0.2, max: 5, step: 0.05, def: 1 })];
      if (type === 'spot') {
        f.push(
          grid(fld.glow(), when(fld.num('glow_opacity', { min: 0, max: 1, step: 0.05, def: GLOW_DEFAULT, mode: 'slider' }), (n) => n.glow !== false)),
          grid(fld.text('color_on'), fld.text('color_off')),
          grid(fld.select('anim', ['none', 'spin', 'shake', 'pulse'], 'none'), fld.stateColor()),
        );
      }
      // shape and padding matter only on a visible box (corners always are one)
      const boxed = (key) => (n) => isCorner || !!(n[key] || n.box || n.border || (n.glass && n.glass !== 'none'));
      if (!isCorner) f.push(fld.select('glass', ['none', 'box', 'circle'], 'none'));
      if (type === 'label' || type === 'group') f.push(grid(fld.bool('box'), fld.bool('border')));
      f.push(grid(when(fld.text('aspect_ratio'), boxed('aspect_ratio')), when(fld.text('padding'), boxed('padding'))), fld.obj('style'));
      b.append(this._fieldsForm(f, node, changed(false), labels, helpers));
    });

    // ---- states (spots)
    if (type === 'spot') {
      this._sub(body, `${key}:states`, 'mdi:state-machine', 'States (on, off, …)', (b) => this._statesEditor(b, node, key));
    }

    // ---- visibility and actions
    this._sub(body, `${key}:vis`, 'mdi:eye-outline', type === 'spot' || type === 'label' ? 'Visibility and actions' : 'Visibility', (b) => {
      const vis = [fld.multi('show_in', modeOpts), fld.multi('hide_in', modeOpts)];
      if (type === 'spot') vis.push(fld.bool('always'));
      const acts = type === 'spot' || type === 'label' ? ['tap_action', 'hold_action', 'double_tap_action'] : [];
      for (const a of acts) {
        vis.push(fld.action(node, a));
        if (node[a] && node[a].action === 'navigate') vis.push(fld.path(a));
      }
      const before = JSON.stringify(acts.map((a) => node[a] && node[a].action));
      b.append(this._fieldsForm(vis, node, () => {
        this._emit();
        if (JSON.stringify(acts.map((a) => node[a] && node[a].action)) !== before) this._refresh(path[0]);
      }, labels, helpers));
    });

    // ---- advanced
    this._sub(body, `${key}:adv`, 'mdi:cog-outline', 'Advanced', (b) => {
      if (type === 'spot') b.append(this._fieldsForm([fld.icon('icon_off'), fld.text('icon_template')], node, changed(false), labels, helpers));
      if (type === 'group') b.append(this._fieldsForm([fld.bool('reserve_space', true), fld.bool('hide_if_empty', true)], node, changed(false), labels, helpers));
      if (isCorner) b.append(this._fieldsForm([fld.bool('hide_if_empty', true)], node, changed(false), labels, helpers));
      if (type === 'spot' || type === 'label') this._colorSteps(b, node, 'The colour of the value this element shows');
      h('div', 'hint', b).textContent = 'More options (visible_if, custom conditions…) are available in the YAML view of this item.';
    });

    if (type === 'group' || isCorner) {
      this._elementList(h('div', 'children', body), (node.children = node.children || []), path, node);
    }
  }

  // ---- state rules of a spot: "when the state is …  show this icon / colour / animation"
  _statesEditor(parent, node, key) {
    const box = h('div', 'states', parent);
    const draw = () => {
      box.replaceChildren();
      (node.states || []).forEach((rule, i) => box.append(this._ruleItem(node, rule, i, `${key}:r${i}`, draw)));
      const add = (when) => {
        (node.states = node.states || []).push(when === undefined ? {} : { when });
        this._open.add(`${key}:r${node.states.length - 1}`);
        this._emit();
        draw();
      };
      h('div', 'toolbar', box).append(
        this._btn('On', 'mdi:plus', () => add('on')),
        this._btn('Off', 'mdi:plus', () => add('off')),
        this._btn('Unavailable', 'mdi:plus', () => add('unavailable')),
        this._btn('Other', 'mdi:plus', () => add()),
      );
      h('div', 'hint', box).textContent = 'The first rule that matches wins. Empty fields keep the default look. '
        + 'To test another entity, pick it in "Check another entity".';
    };
    draw();
  }

  _ruleItem(node, rule, i, key, redraw) {
    const label = () => {
      const p = whenParts(rule);
      const when = p ? `${p.entity ? p.entity + ' = ' : ''}${p.state || 'any state'}` : 'advanced condition';
      const eff = [rule.icon, rule.color, rule.anim, rule.hidden ? 'hidden' : ''].filter(Boolean).join(' · ');
      return `${when}${eff ? '  →  ' + eff : ''}`;
    };
    const api = this._details(null, key, 'mdi:state-machine', label(), 'item', (body, a) => {
      const parts = whenParts(rule);
      const fields = [];
      if (parts) {
        fields.push(
          { name: 'entity', selector: ENTITY, get: () => parts.entity || undefined, set: () => {} },
          { name: 'state', selector: TEXT, get: () => parts.state, set: (r, v, data) => writeWhen(r, data.entity, v) },
        );
      } else {
        h('div', 'hint', body).textContent = 'This condition is advanced: edit it in the YAML view of the element. Its look can be changed here.';
      }
      const seen = (f) => when(f, (r) => !r.hidden); // a hidden element has no look
      fields.push(
        grid(seen(fld.icon('icon')), seen(fld.text('color'))),
        grid(seen(fld.select('anim', ['default', 'none', 'spin', 'shake', 'pulse'], 'default')), seen(fld.glow())),
        fld.bool('hidden'),
      );
      // "none" stays an explicit value in a rule (it stops an animation the entity would otherwise get)
      const animField = flatFields(fields).find((f) => f.name === 'anim');
      animField.get = (r) => (r.anim === undefined ? 'default' : r.anim === null ? 'none' : String(r.anim));
      animField.set = (r, v) => { if (v === 'default' || v === undefined) delete r.anim; else r.anim = v === 'none' ? null : v; };
      body.append(this._fieldsForm(fields, rule, () => { this._emit(); a.t.textContent = label(); }, {
        entity: 'Check another entity (optional)', state: 'When the state is', icon: 'Icon', color: 'Colour',
        anim: 'Animation', glow: 'Glow', hidden: 'Hide the element',
      }, {
        state: 'One or more states, separated by commas: on, off, unavailable…',
        color: 'grey, amber, primary, #hex or var(--x)',
      }));
    });
    this._tools(api.s, node.states, i, { redraw, onDelete: () => { if (!node.states.length) delete node.states; } });
    return api.d;
  }
};
