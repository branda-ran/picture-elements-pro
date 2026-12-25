import { STEP_PRESETS, UNAVAILABLE } from '../constants.js';
import { h } from '../utils/common.js';
import { applyStyle, fontCss, hasUserFont } from '../utils/units.js';
import { fmtState } from '../utils/states.js';
import { stepsColor } from '../utils/colors.js';
import { Item } from './item.js';

// --- Label: a text or value, with optional colour steps and a coloured dot
export class Label extends Item {
  constructor(card, cfg, opts) {
    super(card, cfg, opts);
    this.pos = h('div', 'pos');
    this.anim = h('div', 'anim', this.pos);
    this.val = h('span', 'val', this.anim);
    const fs = this.fontPx();
    if (!hasUserFont(cfg)) this.val.style.fontSize = fontCss(fs);
    if (cfg.border) this.anim.style.border = `${Math.max(1, card._W * 0.002)}px solid currentColor`;
    if (cfg.box) this.anim.classList.add('box');
    else if (cfg.border) this.anim.classList.add('rounded');
    this.boxStyle(this.anim, `${fs * 0.6}px ${fs * 1.1}px`);
    applyStyle(this.anim, cfg.style, this.dims());
    this.place(this.pos);
    if (opts.inGroup && opts.pitch) this.pos.style[opts.vertical ? 'height' : 'width'] = opts.pitch + 'px';
    this.interactive();
    this.el = this.pos;
  }

  update(mode, force) {
    if (force) this.sig = '';
    const c = this.cfg;
    const vis = this.isVisible(mode);
    this.setDeps(vis && c.entity ? [...this.visIds, c.entity] : this.visIds);
    this.setVisible(vis);
    if (!vis) { this.sig = ''; return; }

    const hass = this.card._hass;
    const st = c.entity ? hass.states[c.entity] : null;
    if (c.entity && !st) this.warnMissing(c.entity);
    const steps = c.steps || STEP_PRESETS[c.color_scale];
    const color = st && UNAVAILABLE.includes(st.state) ? this.unavailableColor() : stepsColor(steps, st && st.state);
    const text = c.dot ? c.text || '' : (c.prefix || '') + (c.text && !st ? c.text : st ? fmtState(hass, st) : '') + (c.suffix || '');
    const name = c.name || (st && st.attributes.friendly_name) || c.text || c.entity;
    const sig = `${text}|${color}|${name}`;
    if (sig === this.sig) return;
    this.sig = sig;
    this.card._dirty = true;

    if (c.dot) {
      this.val.textContent = text + ' ';
      const dot = h('span', null, this.val);
      dot.textContent = '●';
      dot.style.cssText = `color:${color};font-size:${c.dot_size || '2em'};vertical-align:-0.1em`;
    } else {
      this.val.textContent = text;
      this.val.style.color = color;
    }
    if (c.border && !(c.style && c.style['border-color'])) this.anim.style.borderColor = color;
    this.setAria(name);
  }

  action(kind) {
    const c = this.cfg;
    if (c[kind + '_action']) return { entity: c.entity, ...c[kind + '_action'] };
    return kind === 'tap' && c.entity ? { action: 'more-info', entity: c.entity } : null;
  }
}
