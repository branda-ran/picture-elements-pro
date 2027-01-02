import { IMAGE_ENTITY_RE, OFFISH, TOGGLE_DOMAINS, UNAVAILABLE } from '../constants.js';
import { toPoints } from '../utils/area.js';
import { cssColor, resolveSteps, stateColorCss, stepsColor } from '../utils/colors.js';
import { collectEntities, condMatch } from '../utils/states.js';
import { BLEND_MODES, styleOverlay } from '../utils/overlay.js';
import { lightMix } from '../utils/light.js';
import { areaSensor } from '../utils/registry.js';
import { circleOf, circlePath, shapePath } from '../utils/shape.js';
import { h } from '../utils/common.js';
import { Item } from './item.js';

const SVG = 'http://www.w3.org/2000/svg';
const STYLE_KEYS = ['fill', 'fill_opacity', 'stroke', 'stroke_width', 'stroke_opacity', 'dash', 'blend', 'flow', 'gradient', 'gradient_angle', 'background_opacity'];
let gradients = 0; // ids of the gradients
const FLOW_SPEED = 30; // plan units per second

// --- Area: a polygon or a circle (or, with closed: false, a line) on the plan. Its look follows the state rules, its lights,
// or a value (temp, power...) in the mode that shows it
export class Area extends Item {
  constructor(card, cfg) {
    super(card, cfg, {});
    if (cfg.points !== undefined && !Array.isArray(cfg.points)) throw new Error('"points" must be a list of [x, y]');
    const { _W: W, _H: H } = card;
    this.ruleIds = cfg.states ? [...collectEntities(cfg.states)] : [];
    const circle = cfg.circle ? circleOf(cfg.circle, W, H) : null;
    this.closed = !!cfg.circle || cfg.closed !== false;
    // for a circle the points are the corners of its box: that is what the zoom needs
    if (cfg.circle) this.points = circle ? [[circle.cx - circle.r, circle.cy - circle.r], [circle.cx + circle.r, circle.cy + circle.r]] : [];
    else this.points = toPoints(cfg.points, W, H);
    // a shape still being drawn is just not shown
    this.drawable = cfg.circle ? !!circle && circle.r > 0 : this.points.length >= (this.closed ? 3 : 2);
    const radius = (Number(cfg.corner_radius) || 0) * card._unit;
    const path = circle ? circlePath(circle) : shapePath(this.points, radius, this.closed);

    // one <svg> per area, directly in the stage: that way mix-blend-mode blends it with the images below
    this.pos = document.createElementNS(SVG, 'svg');
    this.pos.setAttribute('class', 'area');
    this.pos.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const draw = (cls) => {
      const el = document.createElementNS(SVG, 'path');
      el.setAttribute('d', path);
      el.setAttribute('class', cls);
      return this.pos.appendChild(el);
    };
    this.shape = draw(this.closed ? 'shape' : 'shape line');
    this.el = this.pos;
    if (cfg.background && cfg.background.day && this.closed && this.drawable) this.makeBackground(radius, circle);

    // only areas that do something take the clicks: the others let them through
    if (this.mainId || cfg.area || cfg.lights || cfg.tap_action || cfg.hold_action || cfg.double_tap_action) {
      // a line is too thin to be touched: it gets a wider, invisible twin
      const hit = this.closed ? this.shape : draw('');
      hit.classList.add(this.closed ? 'hit' : 'hit-line');
      hit.setAttribute('role', 'button');
      hit.setAttribute('tabindex', '0');
      hit.setAttribute('aria-label', cfg.name || this.mainId || cfg.area || 'area');
      card._bind(hit, (kind) => this.action(kind));
    }
  }

  // an image inside the shape, adjusted like the overlay of a mode. Its frame is the box around the shape
  makeBackground(radius, circle) {
    const xs = this.points.map((p) => p[0]);
    const ys = this.points.map((p) => p[1]);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    const box = h('div', 'area-bg');
    box.style.cssText = `left:${x}px;top:${y}px;width:${Math.max(...xs) - x}px;height:${Math.max(...ys) - y}px`;
    const local = circle ? circlePath({ cx: circle.cx - x, cy: circle.cy - y, r: circle.r })
      : shapePath(this.points.map((p) => [p[0] - x, p[1] - y]), radius, true);
    box.style.clipPath = `path('${local}')`;
    this.img = h('img', null, box);
    this.img.alt = '';
    this.img.draggable = false;
    this.img.onerror = () => this.card._warnOnce(`cannot load the background of an area: ${this.cfg.name || this.imgSrc}`);
    styleOverlay(this.img, this.cfg.background);
    this.img.style.mixBlendMode = '';
    box.style.mixBlendMode = this.cfg.background.blend || 'normal'; // the clipped box is what blends with the plan
    this.bgBox = box;
  }

  // loaded when first shown; follows day / night and the picture of a camera or image entity
  refreshBackground() {
    if (!this.bgBox || !this.visible) return;
    const bg = this.cfg.background;
    const src = this.card._night && bg.night ? bg.night : bg.day;
    if (IMAGE_ENTITY_RE.test(src)) {
      const url = this.card._entityUrl(src);
      if (url && url !== this.imgUrl) { this.imgUrl = url; this.img.src = url; }
      this.imgSrc = src;
    } else if (src !== this.imgSrc) {
      this.imgSrc = src;
      this.card._resolveUrl(src).then((url) => { if (this.imgSrc === src) this.img.src = url; });
    }
  }

  setVisible(v) {
    super.setVisible(v);
    if (this.bgBox) this.bgBox.classList.toggle('hidden', !v);
  }

  // the colour fading to transparent: from the centre (radial) or from a middle line to both sides (linear)
  gradient(type, angle, color) {
    const kind = `${type}:${angle}`;
    if (this.gradKind !== kind) {
      if (this.defs) this.defs.remove();
      this.gradKind = kind;
      this.gradId = this.gradId || `pep-g${++gradients}`;
      this.defs = document.createElementNS(SVG, 'defs');
      const g = document.createElementNS(SVG, type === 'radial' ? 'radialGradient' : 'linearGradient');
      g.id = this.gradId;
      if (type === 'linear') g.setAttribute('gradientTransform', `rotate(${angle} .5 .5)`);
      for (const [offset, opacity] of type === 'radial' ? [[0, 1], [1, 0]] : [[0, 0], [0.5, 1], [1, 0]]) {
        const stop = document.createElementNS(SVG, 'stop');
        stop.setAttribute('offset', offset);
        stop.setAttribute('stop-opacity', opacity);
        g.appendChild(stop);
      }
      this.defs.appendChild(g);
      this.pos.prepend(this.defs);
    }
    this.defs.querySelectorAll('stop').forEach((s) => { s.style.stopColor = color; });
    return `url(#${this.gradId})`;
  }

  // the lamps of the area: the custom list, else (without a custom entity) those of the Home Assistant area
  get lamps() {
    if (this.cfg.lights) return [].concat(this.cfg.lights);
    return !this.mainId && this.cfg.area && this.card._hass ? this.card._areaLights(this.cfg.area) : [];
  }

  update(mode, force) {
    if (force) this.sig = '';
    const c = this.cfg;
    const hass = this.card._hass;
    const vis = this.drawable && this.isVisible(mode);
    // in a mode that shows a value this area has (temp, power...), the fill follows that value.
    // Temperature and humidity come from the Home Assistant area when no sensor is set
    const key = mode && mode.content && mode.content !== 'icon' && mode.as !== 'icon' ? mode.content : null;
    const valueId = key ? c[key] || areaSensor(hass, c.area, key) : null;
    const lamps = this.lamps;
    this.setDeps(!vis ? this.visIds : [...this.visIds, ...(valueId ? [valueId] : [...this.ruleIds, ...lamps, ...(this.mainId ? [this.mainId] : [])])]);
    if (!vis) { this.sig = ''; this.setVisible(false); return; }

    let rule = null;
    // without a custom entity the rules look at the lamps: "on" = at least one, "off" = none
    const ref = this.mainId || lamps.find((id) => hass.states[id] && hass.states[id].state === 'on') || lamps[0];
    if (!valueId) rule = (c.states || []).find((r) => condMatch(r.when, hass, ref)) || null;
    if (rule && rule.hidden) { this.sig = ''; this.setVisible(false); return; }
    this.setVisible(true);

    const look = {};
    for (const k of STYLE_KEYS) look[k] = rule && rule[k] !== undefined ? rule[k] : c[k];
    // lines show their colour on the stroke, areas on the fill
    const paint = this.closed ? 'fill' : 'stroke';
    // the colour comes from the custom lights, or, when none is written, from the main entity or the lamps of the area
    const custom = !rule && !!c.lights;
    if (!valueId && (custom || look[paint] === undefined)) {
      const own = custom || !this.mainId ? lamps : this.mainId.startsWith('light.') ? [this.mainId] : null;
      if (own) {
        const mix = lightMix(hass.states, own);
        if (mix) {
          look[paint] = mix.color;
          const max = c[`${paint}_opacity`] !== undefined ? c[`${paint}_opacity`] : this.closed ? 0.5 : 1;
          look[`${paint}_opacity`] = Math.round(max * (0.25 + 0.75 * mix.level) * 1000) / 1000;
        }
      } else {
        const color = this.entityColor(hass.states[this.mainId]);
        if (color) look[paint] = color;
      }
    }
    if (valueId) {
      const st = hass.states[valueId];
      if (!st) this.warnMissing(valueId);
      const color = st && !UNAVAILABLE.includes(st.state) ? stepsColor(resolveSteps(c, mode, key), st.state) : null;
      if (color && color !== 'currentColor') look[paint] = color;
      else if (this.closed) look.fill = 'transparent';
    }

    const sig = JSON.stringify(look);
    if (sig === this.sig) { this.refreshBackground(); return; }
    this.sig = sig;

    const u = this.card._unit; // widths and dashes are plan units, like the icons
    const s = this.shape.style;
    const color = cssColor(look.fill);
    const graded = this.closed && (look.gradient === 'radial' || look.gradient === 'linear') && color && color !== 'transparent';
    s.fill = !this.closed ? 'none' : graded ? this.gradient(look.gradient, Number(look.gradient_angle) || 0, color) : color || 'transparent';
    if (this.bgBox) {
      const o = look.background_opacity !== undefined ? look.background_opacity : c.background.opacity;
      this.img.style.opacity = o !== undefined ? String(o) : '1';
    }
    s.fillOpacity = look.fill_opacity !== undefined ? String(look.fill_opacity) : '0.4';
    s.stroke = cssColor(look.stroke) || (this.closed ? 'none' : 'var(--grey-color, grey)');
    s.strokeOpacity = look.stroke_opacity !== undefined ? String(look.stroke_opacity) : '1';
    s.strokeWidth = (look.stroke_width !== undefined ? Number(look.stroke_width) : 2) * u + 'px';
    let dash = [].concat(look.dash || []).join(' ').split(/[\s,]+/).filter(Boolean).map(Number);
    if (!dash.every(Number.isFinite)) dash = [];
    if (look.flow && !dash.length) dash = [8, 6]; // something has to be seen moving
    s.strokeDasharray = dash.length ? dash.map((d) => d * u + 'px').join(' ') : 'none';
    // an odd list of dashes repeats after two rounds
    const period = dash.reduce((a, b) => a + b, 0) * (dash.length % 2 ? 2 : 1);
    this.shape.classList.toggle('flow', !!look.flow && period > 0);
    this.shape.classList.toggle('reverse', look.flow === 'reverse');
    s.setProperty('--pep-dash', period * u + 'px');
    s.setProperty('--pep-flow-time', period / FLOW_SPEED + 's');
    this.pos.style.mixBlendMode = BLEND_MODES.includes(look.blend) ? look.blend : 'normal';
    this.refreshBackground();
  }

  // the same colour Home Assistant gives to the state; nothing while the entity is off
  entityColor(st) {
    if (!st) { this.warnMissing(this.mainId); return null; }
    if (UNAVAILABLE.includes(st.state) || OFFISH.includes(st.state)) return null;
    const domain = this.mainId.split('.')[0];
    const cls = st.attributes.device_class;
    if (domain === 'sensor') {
      const color = stepsColor(resolveSteps(this.cfg, null, cls === 'temperature' ? 'temp' : cls === 'power' ? 'power' : ''), st.state);
      return color === 'currentColor' ? null : color;
    }
    return stateColorCss(domain, cls, st.state, true, '#ffc107');
  }

  action(kind) {
    const a = this.cfg[kind + '_action'];
    if (a) return a.action === 'zoom' ? { action: 'zoom', area: this } : { entity: this.mainId, ...a };
    const lamps = this.lamps;
    const id = this.mainId || lamps[0];
    if (!id) return null;
    if (kind === 'hold') return { action: 'more-info', entity: id };
    if (kind !== 'tap') return null;
    if (!this.mainId) { // the lamps of a room go on and off together
      const on = lightMix(this.card._hass.states, lamps);
      return { action: 'perform-action', perform_action: `homeassistant.turn_${on ? 'off' : 'on'}`, target: { entity_id: lamps } };
    }
    return { action: TOGGLE_DOMAINS.has(id.split('.')[0]) ? 'toggle' : 'more-info', entity: id };
  }
}
