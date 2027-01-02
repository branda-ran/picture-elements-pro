import { DEFAULT_MODES } from '../../constants.js';
import { clone, h } from '../../utils/common.js';
import { fld, grid, opts, setKey, when } from '../fields.js';
import { BLEND_MODES, styleOverlay } from '../../utils/overlay.js';

// Modes section
export const withModes = (Base) => class extends Base {
  _buildModes(body) {
    const c = this._config;
    body.append(this._form([
      { name: 'kind', selector: { select: { mode: 'dropdown', options: opts([
        { value: 'default', label: 'Default: Lights · Temperature · Energy' },
        { value: 'custom', label: 'Custom modes' },
        { value: 'none', label: 'No modes (spots always show their icon)' }]) } } },
    ], { kind: this._modeKind() }, (d) => {
      if (d.kind === this._modeKind()) return;
      if (this._modeKind() === 'custom') this._lastModes = c.modes;
      if (d.kind === 'default') delete c.modes;
      else if (d.kind === 'none') c.modes = false;
      else c.modes = this._lastModes || clone(DEFAULT_MODES);
      this._emit();
      this._refresh('modes');
      this._refresh('elements');
    }, { kind: 'Modes' }));

    if (this._modeKind() === 'custom') {
      c.modes.forEach((m, i) => body.append(this._modeItem(m, i)));
      h('div', 'toolbar', body).append(this._btn('Add mode', 'mdi:plus', () => {
        c.modes.push({ id: `mode${c.modes.length + 1}`, name: 'New mode', content: 'icon' });
        this._emit();
        this._refresh('modes');
        this._refresh('elements');
      }));
      h('div', 'hint', body).textContent = 'A button can have an icon, a name or both. "Spots show" is icon, power, temp '
        + 'or any field name you use in your spots (e.g. humidity).';
    }
    this._dmBox = h('div', null, body);
    this._renderDefaultMode();
  }

  _renderDefaultMode() {
    if (!this._dmBox || !this._dmBox.isConnected) return;
    this._dmBox.replaceChildren();
    const c = this._config;
    if (this._modeKind() === 'none') return;
    this._dmBox.append(this._form([
      { name: 'default_mode', selector: { select: { mode: 'dropdown', options: opts([{ value: 'none', label: 'None' }, ...this._modeIds()]) } } },
      { name: 'mode_bar', selector: { boolean: {} } },
    ], { default_mode: c.default_mode || 'none', mode_bar: c.mode_bar !== false }, (d) => {
      if (d.default_mode === 'none') delete c.default_mode; else c.default_mode = d.default_mode;
      if (d.mode_bar === false) c.mode_bar = false; else delete c.mode_bar;
      this._emit();
    }, { default_mode: 'Mode selected at start', mode_bar: 'Show the mode buttons' }));
  }

  // the mode ids feed the "only in these modes" lists and the default-mode list
  _modesChanged() {
    this._later('modes', () => {
      this._renderDefaultMode();
      this._refresh('elements');
    });
  }

  _modeItem(m, i) {
    const c = this._config;
    const label = () => `${m.name || ''} (${m.id || '?'})`.trim();
    return this._item({
      key: 'm' + i, icon: m.icon || 'mdi:gesture-tap-button', title: label, node: m, list: c.modes, i,
      redraw: () => { this._refresh('modes'); this._refresh('elements'); },
      onDelete: () => { if (!c.modes.length) delete c.modes; },
      applied: () => { this._emit(); this._modesChanged(); },
      build: (body, api) => {
        body.append(this._fieldsForm([
          grid(fld.text('id'), fld.text('name')),
          fld.icon('icon'),
          grid(when(fld.text('icon_color'), (n) => !!(n.icon || n.icon_color)), when(fld.text('icon_color_active'), (n) => !!(n.icon || n.icon_color_active))),
          grid(fld.text('content'), when(fld.select('as', ['auto', 'icon', 'text'], 'auto'), (n) => !!n.as || (!!n.content && n.content !== 'icon'))),
          // a list of entities (YAML) is kept as it is while the switch stays on
          { name: 'badge', selector: { boolean: {} }, get: (n) => !!n.badge,
            set: (n, v) => { if (!v) delete n.badge; else if (!Array.isArray(n.badge)) n.badge = true; } },
        ], m, () => { this._emit(); api.t.textContent = label(); this._modesChanged(); }, {
          id: 'Id', name: 'Button text', icon: 'Button icon', icon_color: 'Icon colour', icon_color_active: 'Icon colour when active',
          content: 'Spots show', as: 'Shown as', badge: 'Counter of the lights on',
        }, {
          icon_color: 'grey, amber, primary, #hex or var(--x)', content: 'icon, power, temp or a field name',
        }));
        this._sub(body, `m${i}:img`, 'mdi:layers-outline', 'Overlay image', (b, a) => this._overlayEditor(b, a, m));
        this._sub(body, `m${i}:adv`, 'mdi:cog-outline', 'Advanced', (b) => this._colorSteps(b, m, 'The colour of the values shown by this mode'));
      },
    }).d;
  }

  // the image of a mode: files, live preview and adjustments
  _overlayEditor(parent, api, m) {
    const box = (n, create) => { if (!n.image && create) n.image = {}; return n.image; };
    const has = !!(m.image && m.image.day);
    let refresh = () => {};
    this._imageBlock(parent, m, box, ['day', 'night'], () => {
      if (m.image && !m.image.day && !m.image.night) delete m.image;
      this._emit();
      if (has !== !!(m.image && m.image.day)) api.rebuild(); else refresh();
    }, {
      day_media: 'Image (day)', day_entity: 'or a camera / image entity',
      night_media: 'Image (night, optional)', night_entity: 'or a camera / image entity',
    }, {
      day_media: 'Placed over the main image while this mode is selected. The main image keeps giving the plan its shape.',
      night_media: 'Needs the night entity set in the Image section. It uses the same adjustments.',
    });
    if (!has) return;

    const view = h('div', 'ovprev', parent);
    const base = h('img', null, view);
    const over = h('img', 'ov', view);
    base.alt = over.alt = '';
    const load = async (img, src) => {
      if (!src || img.dataset.src === src) return;
      img.dataset.src = src;
      const url = await this._imageUrl(src);
      if (url && img.dataset.src === src) img.src = url;
    };
    refresh = () => {
      load(base, this._config.image && this._config.image.day);
      load(over, m.image.day);
      styleOverlay(over, m.image, base.naturalWidth ? view.clientWidth / base.naturalWidth : 1);
    };
    base.addEventListener('load', () => refresh());
    refresh();

    this._adjustForm(parent, m.image, refresh, () => api.rebuild(), 'Blend with the main image');
  }

  // opacity, blending, size, position, filter of an image laid over another
  _adjustForm(parent, image, refresh, rebuild, blendLabel) {
    const slider = (name, min, max, step, def) => fld.num(name, { min, max, step, def, mode: 'slider' });
    // a position written in pixels (a number, in YAML) keeps its unit
    const pos = (name) => (typeof image[name] === 'number' ? fld.unit(name) : {
      ...slider(name, -100, 100, 0.5, 0),
      get: (n) => parseFloat(n[name]) || 0,
      set: (n, v) => setKey(n, name, Number(v) ? `${Number(v)}%` : undefined),
    });
    const label = (v) => v[0].toUpperCase() + v.slice(1).replace('-', ' ');
    parent.append(this._fieldsForm([
      slider('opacity', 0, 1, 0.01, 1),
      grid(
        fld.select('blend', BLEND_MODES.map((v) => ({ value: v, label: label(v) })), 'normal'),
        fld.select('fit', [{ value: 'cover', label: 'Fill the plan (crop)' }, { value: 'contain', label: 'Whole image' },
          { value: 'fill', label: 'Stretch' }], 'cover'),
      ),
      slider('scale', 0.1, 3, 0.01, 1),
      grid(slider('stretch_x', 0.1, 3, 0.01, 1), slider('stretch_y', 0.1, 3, 0.01, 1)),
      slider('rotation', -180, 180, 1, 0),
      grid(pos('x'), pos('y')),
      fld.text('filter'),
    ], image, () => { this._emit(); refresh(); }, {
      opacity: 'Opacity', blend: blendLabel, fit: 'Fit', scale: 'Scale', stretch_x: 'Horizontal stretch', stretch_y: 'Vertical stretch', rotation: 'Rotation (°)',
      x: `Horizontal position${typeof image.x === 'number' ? ' (px or %)' : ' (%)'}`,
      y: `Vertical position${typeof image.y === 'number' ? ' (px or %)' : ' (%)'}`, filter: 'CSS filter',
    }, {
      fit: 'Only matters when its shape differs from the frame',
      filter: 'e.g. brightness(1.2) saturate(0.5) blur(2px)',
    }));
    h('div', 'toolbar', parent).append(this._btn('Reset adjustments', 'mdi:restore', () => {
      ['opacity', 'blend', 'fit', 'scale', 'stretch_x', 'stretch_y', 'rotation', 'x', 'y', 'filter'].forEach((k) => delete image[k]);
      this._emit();
      rebuild();
    }));
  }
};
