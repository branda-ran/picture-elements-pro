import { FONT_PX, ICON_PX } from '../constants.js';
import { parsePadding, toPx } from '../utils/units.js';
import { anyState, collectEntities, condMatch, visibleIn } from '../utils/states.js';
import { cssColor } from '../utils/colors.js';

// Elements. Every element knows the entities it depends on (`deps`): the card only
// updates an element when one of those changes, or when the mode changes.
// ---------------------------------------------------------------------------
export class Item {
  constructor(card, cfg, opts) {
    this.card = card;
    this.cfg = cfg;
    this.opts = opts || {};
    this.mainId = cfg.entity || null;
    this.visIds = cfg.visible_if ? [...collectEntities(cfg.visible_if)] : [];
    this.deps = this.visIds;
    this.depKey = this.visIds.join('|');
    this.visible = false;
    this.vclass = '';
    this.sig = '';
    // size multiplier: card scale x group scale x own scale
    const base = this.opts.scale !== undefined ? this.opts.scale : card._scale;
    this.s = base * (Number(cfg.scale) > 0 ? Number(cfg.scale) : 1);
  }

  iconPx() { return ICON_PX * this.card._unit * this.s; }

  fontPx() { return FONT_PX * this.card._unit * this.s; }

  dims() { return { w: this.card._W, h: this.card._H }; }

  place(el) {
    if (this.opts.inGroup) return;
    const at = this.cfg.at;
    if (!Array.isArray(at) || at.length !== 2) throw new Error(`${this.cfg.type || 'spot'}: "at: [x, y]" is required outside a group`);
    el.style.left = toPx(at[0], this.card._W) + 'px';
    el.style.top = toPx(at[1], this.card._H) + 'px';
  }

  // glass look, padding and aspect ratio; defaultPad is used for glass / bordered / boxed elements
  boxStyle(el, defaultPad) {
    const c = this.cfg;
    if (c.glass) el.classList.add('glass', c.glass === 'circle' ? 'glass-circle' : 'glass-box');
    const pad = parsePadding(c.padding, this.card._W);
    if (pad) el.style.padding = pad;
    else if (defaultPad && ((c.glass && c.glass !== 'circle') || c.border || c.box)) el.style.padding = defaultPad;
    if (c.aspect_ratio) el.style.aspectRatio = String(c.aspect_ratio).replace(':', '/');
  }

  interactive() {
    this.pos.setAttribute('role', 'button');
    this.pos.tabIndex = 0;
    this.card._bind(this.pos, (kind) => this.action(kind));
  }

  setAria(text) {
    if (!text || this.pos.getAttribute('aria-label') === text) return;
    this.pos.setAttribute('aria-label', text);
    this.pos.title = text;
  }

  setVisible(v) {
    this.visible = v;
    const cls = v ? '' : this.opts.reserve ? 'ghost' : 'hidden';
    if (cls === this.vclass) return;
    if (this.vclass) this.pos.classList.remove(this.vclass);
    if (cls) this.pos.classList.add(cls);
    this.vclass = cls;
  }

  isShown() { return this.visible; }

  isVisible(mode) {
    return visibleIn(this.cfg, mode) && (!this.cfg.visible_if || condMatch(this.cfg.visible_if, this.card._hass, this.mainId));
  }

  setDeps(ids) {
    const key = ids.join('|');
    if (key === this.depKey) return;
    this.depKey = key;
    this.deps = ids;
    this.card._reindex = true;
  }

  unavailableColor() { return cssColor(this.card._colors.unavailable); }

  warnMissing(id) {
    if (id && anyState(this.card._hass)) this.card._warnOnce(`entity not found: ${id}`);
  }
}
