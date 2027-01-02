import { DEFAULT_MODES } from '../constants.js';
import { clone, h, isObj } from '../utils/common.js';
import { copyCard, loadHaComponents } from '../utils/ha.js';
import { flatFields, imageFields, toSchema, visibleFields } from './fields.js';
import { EDITOR_CSS } from './styles.js';
import { withUndo } from './undo.js';
import { withSteps } from './steps.js';
import { withImage } from './sections/image.js';
import { withGeneral } from './sections/general.js';
import { withModes } from './sections/modes.js';
import { withElements } from './sections/elements.js';
import { withCorners } from './sections/corners.js';
import { withAreas } from './sections/areas.js';
import { withPlan } from './sections/plan.js';

// Visual editor (ha-form). What it does not know about is kept untouched: use the code editor for it.

const SECTIONS = [
  ['image', 'Image', 'mdi:image-outline', '_buildImage'],
  ['general', 'General', 'mdi:tune-variant', '_buildGeneral'],
  ['modes', 'Modes (buttons under the plan)', 'mdi:gesture-tap-button', '_buildModes'],
  ['elements', 'Elements', 'mdi:map-marker-multiple-outline', '_buildElements'],
  ['areas', 'Areas', 'mdi:vector-polygon', '_buildAreas'],
  ['corners', 'Corners', 'mdi:vector-radius', '_buildCorners'],
  ['plan', 'Plan preview · drag to place', 'mdi:cursor-move', '_buildPlan'],
];

// every part adds its own methods to the editor class
const parts = [withUndo, withSteps, withImage, withGeneral, withModes, withElements, withCorners, withAreas, withPlan];
const EditorBase = parts.reduce((Base, part) => part(Base), HTMLElement);

export class PictureElementsProEditor extends EditorBase {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null;
    this._hass = null;
    this._sec = {}; // top-level sections: { d, body, rebuild }
    this._elForms = {};
    this._sel = null;
    this._selArea = null;
    this._yaml = new Set(); // items shown as YAML
    this._open = new Set(['sec:plan']); // everything else starts closed
    this._urls = new Map(); // image source -> address, so a redraw does not resolve it again
    this._ignoreClickUntil = 0;
    this._emitDelay = 200; // changes are sent to Home Assistant in one go (it redraws the preview each time)
    this._emitTimer = 0;
    this._timers = {};
    this._hist = []; // snapshots of the configuration, for undo / redo
    this._hi = -1;
    this._cardYaml = false;
    this._onKey = (ev) => this._key(ev);
    loadHaComponents();
  }

  // ----------------------------------------------------------------- HA editor API
  setConfig(config) {
    if (this._emitTimer) return; // our own changes have not been sent yet
    const next = clone(config || {});
    if (this._config && JSON.stringify(next) === JSON.stringify(this._config)) return; // HA echoing our config
    this._config = next;
    this._pushHistory();
    this._renderAll();
  }

  // forms get `hass` when they are created; Home Assistant sends a new one at every state change of the house
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this.shadowRoot.querySelectorAll('ha-form').forEach((f) => { f.hass = hass; });
    if (this._planImg && !this._planImg.src) this._loadPlanImage();
  }

  connectedCallback() {
    document.addEventListener('keydown', this._onKey);
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this._onKey);
    if (this._emitTimer) this._flush();
  }

  _emit() {
    if (!this._emitDelay) return this._flush();
    if (this._undoBtn) { this._undoBtn.disabled = false; this._redoBtn.disabled = true; }
    clearTimeout(this._emitTimer);
    this._emitTimer = setTimeout(() => this._flush(), this._emitDelay);
  }

  _flush(keepHistory) {
    clearTimeout(this._emitTimer);
    this._emitTimer = 0;
    if (!keepHistory) this._pushHistory();
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: clone(this._config) }, bubbles: true, composed: true }));
  }

  _later(key, fn) {
    if (!this._emitDelay) return fn();
    clearTimeout(this._timers[key]);
    this._timers[key] = setTimeout(fn, this._emitDelay + 100);
  }

  // ----------------------------------------------------------------- building blocks
  _form(schema, data, onChange, labels = {}, helpers = {}) {
    const f = document.createElement('ha-form');
    f.hass = this._hass;
    f.schema = schema;
    f.data = data;
    f.computeLabel = (s) => labels[s.name] || s.name;
    f.computeHelper = (s) => helpers[s.name] || '';
    f.addEventListener('value-changed', (ev) => { ev.stopPropagation(); onChange(ev.detail.value); });
    return f;
  }

  // a form driven by field descriptors: reads from / writes to `node`. A field with `show(node)` is there
  // only while it makes sense
  _fieldsForm(fields, node, onChanged, labels, helpers) {
    const flat = flatFields(fields);
    const read = () => Object.fromEntries(flat.map((f) => [f.name, f.get(node)]));
    let shown = visibleFields(fields, node);
    const names = () => flatFields(shown).map((f) => f.name).join();
    const form = this._form(toSchema(shown), read(), (d) => {
      const on = new Set(flatFields(shown).map((f) => f.name));
      flat.filter((f) => f.sync || on.has(f.name)).forEach((f) => f.set(node, d[f.name], d));
      onChanged(d);
      const before = names();
      shown = visibleFields(fields, node);
      const changed = names() !== before;
      if (changed) form.schema = toSchema(shown);
      if (changed || flat.some((f) => f.sync)) form.data = read();
    }, labels, helpers);
    return form;
  }

  // the two fields of an image, and a button to take a chosen image away
  _imageBlock(parent, node, box, keys, onChanged, labels, helpers, extra = []) {
    const bar = h('div', 'toolbar');
    const draw = () => {
      bar.replaceChildren();
      for (const key of keys) {
        const o = box(node);
        if (!o || !o[key]) continue;
        const what = keys.length > 1 && key === 'night' ? 'night image' : 'image';
        bar.append(this._btn(`Remove ${what}`, 'mdi:image-remove', () => {
          delete box(node)[key];
          onChanged();
          form.data = Object.fromEntries(flatFields(fields).map((f) => [f.name, f.get(node)]));
          form.schema = toSchema(visibleFields(fields, node));
          draw();
        }, 'danger'));
      }
    };
    const fields = [...keys.flatMap((k) => imageFields(k, box)), ...extra];
    const form = this._fieldsForm(fields, node, () => { onChanged(); draw(); }, labels, helpers);
    parent.append(form, bar);
    draw();
  }

  _btn(label, icon, onClick, cls = '') {
    const b = h('button', 'btn ' + cls);
    b.type = 'button';
    if (icon) h('ha-icon', null, b).setAttribute('icon', icon);
    if (label) h('span', null, b).textContent = label;
    b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); onClick(ev); });
    return b;
  }

  // Collapsible block with an icon. Its content is built when it is opened and dropped when it is closed,
  // so only what is on screen exists. `build(body, api)` fills it; api.rebuild() draws it again.
  _details(parent, key, icon, title, cls, build) {
    const d = h('details', cls, parent);
    const s = h('summary', null, d);
    if (icon) h('ha-icon', null, s).setAttribute('icon', icon);
    const t = h('span', 'title', s);
    t.textContent = title;
    const body = h('div', 'body', d);
    const api = { d, s, t, body };
    api.rebuild = () => { body.replaceChildren(); if (build) build(body, api); };
    d.open = this._open.has(key);
    if (d.open && build) build(body, api);
    d.addEventListener('toggle', (ev) => {
      if (ev.target !== d) return;
      if (d.open) {
        this._open.add(key);
        if (build && !body.firstChild) build(body, api);
      } else {
        this._open.delete(key);
        body.replaceChildren();
      }
    });
    return api;
  }

  _sub(parent, key, icon, title, build) {
    return this._details(parent, key, icon, title, 'sub', build);
  }

  // move up / down, duplicate, delete (and "edit as YAML") for the items of a list.
  // lazy: the buttons are created when the row is touched, so long lists stay light
  _tools(summary, list, i, o) {
    const tools = h('span', 'tools', summary);
    const fill = () => {
      if (tools.firstChild) return;
      const move = (delta) => {
        const j = i + delta;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        this._emit();
        o.redraw();
      };
      if (o.yaml) {
        const yb = this._btn('', 'mdi:code-braces', () => o.yaml(yb), 'tool' + (o.yamlOn() ? ' on' : ''));
        yb.title = 'Edit as YAML';
        tools.append(yb);
      }
      tools.append(this._btn('', 'mdi:arrow-up', () => move(-1), 'tool'), this._btn('', 'mdi:arrow-down', () => move(1), 'tool'));
      if (o.copy) {
        tools.append(this._btn('', 'mdi:content-copy', () => { list.splice(i + 1, 0, clone(list[i])); this._emit(); o.redraw(); }, 'tool'));
      }
      tools.append(this._btn('', 'mdi:delete', () => {
        list.splice(i, 1);
        if (o.onDelete) o.onDelete();
        this._emit();
        o.redraw();
      }, 'tool danger'));
    };
    if (o.lazy) {
      ['pointerenter', 'focusin', 'click'].forEach((t) => summary.addEventListener(t, fill, { once: true }));
    } else {
      fill();
    }
  }

  // an item of a list (element, corner, mode): lazy body, tools and a YAML view of just that item
  _item({ key, icon, title, cls, node, list, i, copy, redraw, onDelete, build, applied }) {
    const fill = (b, a) => {
      const box = h('div', null, b);
      if (this._yaml.has(key)) this._yamlView(box, node, () => { a.t.textContent = title(); applied(); });
      else build(box, a);
    };
    const api = this._details(null, key, icon, title(), 'item' + (cls || ''), fill);
    this._tools(api.s, list, i, {
      copy, redraw, onDelete, lazy: !!copy,
      yaml: (btn) => {
        if (this._yaml.has(key)) this._yaml.delete(key); else this._yaml.add(key);
        btn.classList.toggle('on', this._yaml.has(key));
        if (api.d.open) api.rebuild();
      },
      yamlOn: () => this._yaml.has(key),
    });
    return api;
  }

  _yamlView(container, node, applied) {
    h('div', 'hint', container).textContent = 'Edit this item as YAML. Changes apply as soon as the YAML is valid.';
    container.append(this._form([{ name: 'yaml', selector: { object: {} } }], { yaml: clone(node) }, (d) => {
      if (!isObj(d.yaml)) return;
      Object.keys(node).forEach((k) => delete node[k]);
      Object.assign(node, clone(d.yaml));
      applied();
    }, { yaml: ' ' }));
  }

  _refresh(key) {
    const s = this._sec[key];
    if (s && s.d.open) s.rebuild();
  }

  _modeIds() {
    const m = this._config.modes;
    if (m === false) return [];
    return (Array.isArray(m) && m.length ? m : DEFAULT_MODES).map((x) => x.id);
  }

  _modeKind() {
    const m = this._config.modes;
    return m === false ? 'none' : Array.isArray(m) && m.length ? 'custom' : 'default';
  }

  // spot fields that custom modes use (e.g. humidity), besides icon / power / temp
  _customKeys() {
    const m = this._config.modes;
    if (!Array.isArray(m)) return [];
    return [...new Set(m.map((x) => x.content).filter((k) => k && !['icon', 'power', 'temp'].includes(k)))];
  }

  // ----------------------------------------------------------------- layout
  _renderAll() {
    const root = this.shadowRoot;
    this._config.elements = this._config.elements || [];
    this._sec = {};
    this._elForms = {};
    this._planEl = this._planImg = this._guideEl = null;
    if (!this._bar) this._buildBar(root);
    while (this._bar.nextSibling) this._bar.nextSibling.remove();
    this._yamlBtn.classList.toggle('on', this._cardYaml);
    this._updateHistory();
    if (this._cardYaml) return this._buildCardYaml(root);
    for (const [key, title, icon, builder] of SECTIONS) {
      this._sec[key] = this._details(root, 'sec:' + key, icon, title, undefined, (body) => this[builder](body));
    }
  }

  _buildBar(root) {
    h('style', null, root).textContent = EDITOR_CSS;
    const bar = (this._bar = h('div', 'history', root));
    this._yamlBtn = this._btn('', 'mdi:code-braces', () => { this._cardYaml = !this._cardYaml; this._renderAll(); });
    this._copyBtn = this._btn('', 'mdi:content-copy', () => this._copy());
    this._undoBtn = this._btn('', 'mdi:undo', () => this._step(-1));
    this._redoBtn = this._btn('', 'mdi:redo', () => this._step(1));
    for (const [b, label] of [[this._yamlBtn, 'Edit the whole card as YAML'], [this._copyBtn, 'Copy the card'], [this._undoBtn, 'Undo'], [this._redoBtn, 'Redo']]) {
      b.title = label;
      b.setAttribute('aria-label', label);
    }
    bar.append(this._yamlBtn, this._copyBtn, h('span', 'sep'), this._undoBtn, this._redoBtn);
  }

  // the whole card as YAML, in place of the sections
  _buildCardYaml(root) {
    const box = h('div', 'body', root);
    h('div', 'hint', box).textContent = 'The whole card as YAML. Changes apply as soon as the YAML is valid.';
    box.append(this._form([{ name: 'yaml', selector: { object: {} } }], { yaml: clone(this._config) }, (d) => {
      if (!isObj(d.yaml)) return;
      const type = this._config.type;
      Object.keys(this._config).forEach((k) => delete this._config[k]);
      Object.assign(this._config, clone(d.yaml));
      if (!this._config.type && type) this._config.type = type;
      this._emit();
    }, { yaml: ' ' }));
  }

  // like "Copy" in the card menu of Home Assistant: the card can then be pasted in any dashboard
  _copy() {
    const ok = copyCard(clone(this._config));
    const ic = this._copyBtn && this._copyBtn.querySelector('ha-icon');
    if (!ic) return;
    ic.setAttribute('icon', ok ? 'mdi:check' : 'mdi:alert-circle-outline');
    setTimeout(() => ic.setAttribute('icon', 'mdi:content-copy'), 1500);
  }
}
