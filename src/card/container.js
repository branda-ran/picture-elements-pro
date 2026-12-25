import { h } from '../utils/common.js';
import { applyStyle, parsePadding, toPx } from '../utils/units.js';
import { Item } from './item.js';

// builds the children of a group / corner
function buildChildren(card, owner, cfg, opts, where) {
  return (cfg.children || []).map((child, i) => {
    const it = card._build(child, { inGroup: true, scale: owner.s, ...opts }, `${where}.children[${i}]`);
    it.el.classList.add('in-group');
    owner.pos.appendChild(it.el);
    return it;
  });
}

// updates the children and hides the container when none of them is visible
function updateContainer(owner, mode, force) {
  let show = owner.isVisible(mode);
  let deps = owner.visIds;
  if (show) {
    owner.children.forEach((c) => c.update(mode, force));
    if (owner.cfg.hide_if_empty !== false && !owner.children.some((c) => c.isShown())) show = false;
    deps = [...new Set([...owner.visIds, ...owner.children.flatMap((c) => c.deps)])];
  }
  owner.setDeps(deps);
  if (show !== owner.visible) owner.card._dirty = true;
  owner.visible = show;
  owner.pos.classList.toggle('hidden', !show);
}

// --- Group: elements laid out together, `pitch` (centre to centre) or `gap` apart
export class Group extends Item {
  constructor(card, cfg, opts) {
    super(card, cfg, opts);
    const vertical = cfg.layout === 'column';
    const { _W: W, _H: H } = card;
    this.pos = h('div', 'group ' + (vertical ? 'col' : 'row') + (opts.inGroup ? ' in-group' : ''));
    if (cfg.name) { this.pos.setAttribute('role', 'group'); this.pos.setAttribute('aria-label', cfg.name); }
    this.place(this.pos);
    this.pos.style.gap = toPx(cfg.gap, vertical ? H : W) + 'px';
    if (cfg.box) this.pos.classList.add('box');
    this.boxStyle(this.pos, `${W * 0.012}px ${W * 0.02}px`);
    applyStyle(this.pos, cfg.style, this.dims());
    const pitch = cfg.pitch !== undefined ? toPx(cfg.pitch, vertical ? H : W) : null;
    this.children = buildChildren(card, this, cfg, { vertical, pitch, reserve: cfg.reserve_space !== false }, 'group');
    this.el = this.pos;
  }

  update(mode, force) { updateContainer(this, mode, force); }
}

// --- Corner: a box attached to a corner of the plan
export class Corner extends Item {
  constructor(card, cfg) {
    super(card, cfg, {});
    const { _W: W, _H: H } = card;
    const where = cfg.position || 'bottom-left';
    if (!['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(where)) {
      throw new Error(`corners: position "${where}" is not valid (top-left | top-right | bottom-left | bottom-right)`);
    }
    const row = cfg.layout === 'row';
    this.pos = h('div', 'corner corner-' + where);
    if (cfg.name) { this.pos.setAttribute('role', 'group'); this.pos.setAttribute('aria-label', cfg.name); }
    this.pos.style.flexDirection = row ? 'row' : 'column';
    this.pos.style.gap = toPx(cfg.gap, row ? W : H) + 'px';
    this.pos.style.padding = parsePadding(cfg.padding, W) || `${W * 0.01}px ${W * 0.018}px`;
    if (cfg.aspect_ratio) this.pos.style.aspectRatio = String(cfg.aspect_ratio).replace(':', '/');
    const shared = card._cfg.corners_size || {};
    const cw = cfg.width !== undefined ? cfg.width : shared.width;
    const ch = cfg.height !== undefined ? cfg.height : shared.height;
    this.fixed = cw !== undefined || ch !== undefined;
    if (cw !== undefined) this.pos.style.width = toPx(cw, W) + 'px';
    if (ch !== undefined) this.pos.style.height = toPx(ch, H) + 'px';
    this.pos.style.setProperty('--r', (toPx(cfg.radius, W) || W * 0.02) + 'px');
    this.children = buildChildren(card, this, cfg, { vertical: !row, pitch: null, reserve: false }, 'corners[]');
    applyStyle(this.pos, cfg.style, this.dims());
    this.el = this.pos;
  }

  update(mode, force) { updateContainer(this, mode, force); }
}
