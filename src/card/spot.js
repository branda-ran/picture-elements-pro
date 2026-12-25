import { OFFISH, TOGGLE_DOMAINS, UNAVAILABLE } from '../constants.js';
import { h } from '../utils/common.js';
import { applyStyle, fontCss, hasUserFont } from '../utils/units.js';
import { anyState, collectEntities, condMatch, fmtState } from '../utils/states.js';
import { cssColor, glowCss, resolveSteps, stateColorCss, stepsColor } from '../utils/colors.js';
import { Item } from './item.js';

// --- Spot: a point showing the icon of `entity`, a value of another entity, or another entity's icon
export class Spot extends Item {
  constructor(card, cfg, opts) {
    super(card, cfg, opts);
    this.ruleIds = cfg.states ? [...collectEntities(cfg.states)] : [];
    this.cur = null;
    this.pos = h('div', 'pos');
    this.anim = h('div', 'anim', this.pos);
    const ip = this.iconPx();
    this.pos.style.setProperty('--icon', ip + 'px');
    this.pos.style.setProperty('--box', ip * 1.6667 + 'px');
    this.boxStyle(this.anim);
    applyStyle(this.anim, cfg.style, this.dims());
    this.place(this.pos);
    if (opts.inGroup && opts.pitch) this.pos.style[opts.vertical ? 'height' : 'width'] = opts.pitch + 'px';
    this.interactive();
    this.el = this.pos;
  }

  // -> { key, as } | null. key: 'icon' or a spot field (power, temp, humidity...); as: 'icon' | 'text'
  contentFor(mode) {
    const c = this.cfg;
    if (!this.isVisible(mode)) return null;
    const hasIcon = !!(this.mainId || c.icon);
    if (c.always) return hasIcon ? { key: 'icon', as: 'icon' } : null;
    if (!mode) return null;
    const key = mode.content || 'icon';
    if (key === 'icon') return hasIcon ? { key, as: 'icon' } : null;
    return c[key] ? { key, as: mode.as || 'text' } : null;
  }

  update(mode, force) {
    if (force) this.sig = '';
    const content = this.contentFor(mode);
    if (!content) {
      this.cur = null;
      this.sig = '';
      this.setDeps(this.visIds);
      return this.setVisible(false);
    }
    if (content.as === 'icon') this.renderIcon(content);
    else this.renderValue(content, mode);
  }

  ensureIcon() {
    if (!this.iconBox) this.iconBox = h('div', 'icon', this.anim);
    const defined = !!customElements.get('ha-state-icon');
    if (!this.iconEl || (this.iconEl.localName === 'ha-state-icon') !== defined) {
      if (this.iconEl) this.iconEl.remove();
      this.iconEl = document.createElement(defined ? 'ha-state-icon' : 'ha-icon');
      this.iconBox.appendChild(this.iconEl);
      if (!defined) this.card._watchStateIcon();
    }
    return this.iconBox;
  }

  ensureVal() {
    if (!this.val) {
      this.val = h('span', 'val', this.anim);
      if (!hasUserFont(this.cfg)) this.val.style.fontSize = fontCss(this.fontPx());
    }
    return this.val;
  }

  // icon_template: "wi:{state}"
  templateIcon(state) {
    return this.cfg.icon_template ? this.cfg.icon_template.replace('{state}', state) : undefined;
  }

  renderIcon(content) {
    const { _hass: hass } = this.card;
    const c = this.cfg;
    const id = content.key === 'icon' ? this.mainId : c[content.key];
    const st = id ? hass.states[id] : null;
    const missing = !!id && !st && anyState(hass);
    if (missing) this.warnMissing(id);

    let rule = null;
    for (const r of c.states || []) {
      if (condMatch(r.when, hass, id)) { rule = r; break; }
    }
    this.cur = { key: content.key, as: 'icon', id, rule };
    this.setDeps([...this.visIds, ...this.ruleIds, ...(id ? [id] : [])]);
    if (rule && rule.hidden) {
      this.sig = '';
      return this.setVisible(false);
    }
    this.setVisible(true);

    const unavailable = !!st && UNAVAILABLE.includes(st.state);
    const on = !!st && !unavailable && !OFFISH.includes(st.state);
    const colors = this.card._colors;
    const stateColor = c.state_color !== undefined ? c.state_color !== false : this.card._cfg.state_color !== false;
    const onColor = cssColor(c.color_on) || cssColor(colors.on)
      || stateColorCss(id ? id.split('.')[0] : '', st && st.attributes.device_class, st && st.state, true, '#ffc107');
    const offColor = cssColor(c.color_off) || cssColor(colors.off);
    const rgb = on && stateColor && !c.color_on && st.attributes.rgb_color;

    let color;
    if (missing) color = 'var(--error-color, #db4437)';
    else if (rule && rule.color) color = cssColor(rule.color);
    else if (unavailable) color = this.unavailableColor();
    else if (!st) color = cssColor(c.color_on) || offColor;
    else if (on && (stateColor || c.color_on)) color = rgb ? `rgb(${rgb.join(',')})` : onColor;
    else color = offColor;

    let glow = rule && 'glow' in rule ? rule.glow : c.glow !== undefined ? c.glow : this.card._cfg.glow;
    if (glow === undefined) glow = 'on';
    const filter = unavailable ? 'none' : glowCss(glow, on);
    const glowPct = c.glow_opacity !== undefined ? Math.round(c.glow_opacity * 100) + '%' : '';

    let icon = rule && rule.icon;
    if (!icon && st) icon = this.templateIcon(st.state);
    if (!icon) icon = (on ? c.icon : c.icon_off || c.icon) || undefined;
    if (missing) icon = 'mdi:help-circle-outline';
    const anim = unavailable ? '' : rule && 'anim' in rule ? rule.anim || '' : on ? c.anim || '' : '';
    const name = c.name || (missing ? `Entity not found: ${id}` : st && st.attributes.friendly_name) || id || c.icon;

    // nothing visible changed (e.g. only the brightness): leave the DOM alone
    const sig = `i|${icon}|${color}|${filter}|${glowPct}|${anim}|${name}|${st ? st.state : ''}|${st ? st.attributes.icon : ''}`;
    if (sig === this.sig) return;
    this.sig = sig;
    this.card._dirty = true;

    const box = this.ensureIcon();
    if (this.val) this.val.style.display = 'none';
    box.className = 'icon' + (anim ? ' fx-' + anim : '');
    box.style.display = '';
    box.style.color = color;
    box.style.filter = filter;
    if (glowPct) box.style.setProperty('--pep-glow', glowPct); else box.style.removeProperty('--pep-glow');
    if (this.iconEl.localName === 'ha-state-icon') {
      this.iconEl.hass = hass;
      this.iconEl.stateObj = st || undefined;
      this.iconEl.icon = icon;
    } else {
      this.iconEl.setAttribute('icon', icon || (st && st.attributes.icon) || 'mdi:help-circle-outline');
    }
    this.setAria(name);
  }

  renderValue(content, mode) {
    const { _hass: hass } = this.card;
    const c = this.cfg;
    const id = c[content.key];
    const st = hass.states[id];
    if (!st) this.warnMissing(id);
    this.cur = { key: content.key, as: 'text', id, rule: null };
    this.setDeps([...this.visIds, id]);
    this.setVisible(true);

    const text = fmtState(hass, st);
    const color = st && UNAVAILABLE.includes(st.state) ? this.unavailableColor() : stepsColor(resolveSteps(c, mode, content.key), st && st.state);
    const name = c.name || (st && st.attributes.friendly_name) || id;
    const sig = `v|${text}|${color}|${name}`;
    if (sig === this.sig) return;
    this.sig = sig;
    this.card._dirty = true;

    const val = this.ensureVal();
    if (this.iconBox) this.iconBox.style.display = 'none';
    val.style.display = '';
    val.textContent = text;
    val.style.color = color;
    this.setAria(name);
  }

  action(kind) {
    const cur = this.cur;
    if (!cur) return null;
    if (cur.as === 'text') return kind === 'tap' && cur.id ? { action: 'more-info', entity: cur.id } : null;
    const a = (cur.rule && cur.rule[kind + '_action']) || this.cfg[kind + '_action'];
    if (a) return { entity: cur.id, ...a };
    if (!cur.id) return null;
    if (kind === 'hold') return { action: 'more-info', entity: cur.id };
    if (kind !== 'tap') return null;
    return { action: TOGGLE_DOMAINS.has(cur.id.split('.')[0]) ? 'toggle' : 'more-info', entity: cur.id };
  }
}
