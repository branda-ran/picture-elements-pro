import {
  APPEARANCE_VARS, DEFAULT_COLORS, DEFAULT_MODES, EDITOR_TAG, ICON_PX, IMAGE_ENTITY_RE, MIN_FONT_PX, MIN_HIT_PX, NIGHT_STATES, NO_MODE, OFFISH, REF_WIDTH, TAG,
} from '../constants.js';
import { h, hash, isObj } from '../utils/common.js';
import { collectEntities, normalizeAliases } from '../utils/states.js';
import { cssColor } from '../utils/colors.js';
import { bindActions, fireAction } from '../utils/actions.js';
import { loadHaComponents } from '../utils/ha.js';
import { Spot } from './spot.js';
import { Label } from './label.js';
import { Corner, Group } from './container.js';
import { Area } from './area.js';
import { areaLights } from '../utils/registry.js';
import { STYLES } from './styles.js';
import { styleOverlay } from '../utils/overlay.js';

const ELEMENT_TYPES = { spot: Spot, label: Label, group: Group };

export class PictureElementsPro extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._items = [];
    this._areas = [];
    this._index = new Map(); // entity -> top-level elements that depend on it
    this._seen = new Map(); // entity -> the state object the elements were last drawn with
    this._warned = new Set();
    this._k = 1;
    this._W = 0;
    this._H = 0;
    this._modeId = null;
    this._hass = null;
    this._ro = null;
    this._dirty = false;
    this._reindex = false;
    this._ready = false;
    this._mediaUrls = new Map(); // media-source id -> url: a new url would download the image again
    this._badges = []; // mode buttons with a counter
    this._lights = [];
    this._zoom = null; // the area the plan is zoomed on
    this._reg = []; // the registries of Home Assistant the lamps of the areas come from
    this._areaCache = new Map();
    ['pointerdown', 'keydown'].forEach((t) => this.shadowRoot.addEventListener(t, () => this._armIdle()));
    this.shadowRoot.addEventListener('keydown', (e) => { if (e.key === 'Escape') this._setZoom(null); });
  }

  static getStubConfig() {
    return { image: { day: '/local/floorplan.png' }, elements: [] };
  }

  static async getConfigElement() {
    await loadHaComponents();
    return document.createElement(EDITOR_TAG);
  }

  setConfig(config) {
    if (!config || !isObj(config.image) || !config.image.day) {
      throw new Error('image.day is required (URL, /local/... or media-source://...)');
    }
    if (config.elements === undefined) config = { ...config, elements: [] };
    if (!Array.isArray(config.elements)) throw new Error('elements must be a list');
    if (config.areas !== undefined && !Array.isArray(config.areas)) throw new Error('areas must be a list');
    // same plan as before (the card is being edited): keep its size, so the preview does not jump
    const again = !!this._cfg;
    const size = config.image.size || (again && this._W && this._cfg.image.day === config.image.day ? [this._W, this._H] : null);
    this._cfg = config;
    this._scale = Number(config.scale) > 0 ? Number(config.scale) : 1;
    this._noModes = config.modes === false;
    this._modes = this._noModes ? [] : Array.isArray(config.modes) && config.modes.length ? config.modes : DEFAULT_MODES;
    this._colors = { ...DEFAULT_COLORS, ...(config.colors || {}) };
    this._lights = [...collectEntities([config.elements, config.corners, config.areas])].filter((id) => id.startsWith('light.'));
    this._zoom = null;
    // the mode is remembered per image, so two cards on a page never share it
    this._storageKey = 'pep:' + (config.storage_key || `${location.pathname}:${hash(String(config.image.day))}`);

    let saved = null;
    try { saved = localStorage.getItem(this._storageKey); } catch (e) { /* storage not available */ }
    const valid = (id) => id && this._modes.some((m) => m.id === id);
    const def = valid(config.default_mode) ? config.default_mode : null;
    if (this._noModes || saved === '') this._modeId = null;
    else this._modeId = saved !== null && valid(saved) ? saved : def;
    this._defaultMode = def;

    this._W = 0;
    this._imagesStarted = false;
    this._renderShell();
    this._stage.classList.toggle('still', again); // no fades while editing
    if (this._hass) {
      this._imagesStarted = true;
      this._loadImages();
    }
    if (Array.isArray(size) && size.length === 2) this._init(Number(size[0]), Number(size[1]));
  }

  _renderShell() {
    const root = this.shadowRoot;
    root.innerHTML = '';
    h('style', null, root).textContent = STYLES;
    this._card = h('ha-card', null, root);
    this._wrap = h('div', 'wrap', this._card);
    this._stage = h('div', 'stage', this._wrap);
    this._layer = h('div', 'layer', this._stage);
    clearTimeout(this._bgTimer);
    this._bgs = new Map(); // background images: main day / night and one pair per mode that has its own image
    this._bgSrc = this._bgSources();
    this._bgCurrent = null; // main image and overlay on screen (or on their way)
    this._ovCurrent = null;
    this._z = 0;
    this._night = false;
    this._unzoom = h('button', 'unzoom', this._wrap);
    this._unzoom.type = 'button';
    this._unzoom.hidden = true;
    this._unzoom.setAttribute('aria-label', 'Show the whole plan');
    h('ha-icon', null, this._unzoom).setAttribute('icon', 'mdi:magnify-minus-outline');
    this._unzoom.addEventListener('click', (e) => { e.stopPropagation(); this._setZoom(null); });
    this._chips = h('div', 'modes', root);
    if (this._cfg.image.fade !== undefined) this.style.setProperty('--pep-fade', this._cfg.image.fade + 'ms');
    this._applyAppearance();
    // the keyboard focus ring shows after Tab only, never after a mouse / touch tap
    root.addEventListener('keydown', (e) => { if (e.key === 'Tab') this._card.classList.add('kbd'); });
    root.addEventListener('pointerdown', () => this._card.classList.remove('kbd'));
    this._renderChips();
    this._wrap.style.minHeight = '120px';
  }

  _applyAppearance() {
    (this._appVars || []).forEach((v) => this.style.removeProperty(v));
    this._appVars = [];
    const set = (name, value) => { this.style.setProperty(name, value); this._appVars.push(name); };
    const ap = this._cfg.appearance || {};
    for (const [group, map] of Object.entries(APPEARANCE_VARS)) {
      for (const [key, cssVar] of Object.entries(map)) {
        const v = ap[group] && ap[group][key];
        if (v !== undefined && v !== null) set(cssVar, key.endsWith('icon_color') ? cssColor(String(v)) : String(v));
      }
    }
    if (this._cfg.glow_opacity !== undefined) set('--pep-glow', Math.round(this._cfg.glow_opacity * 100) + '%');
  }

  // a button can hold an icon, a text or both; the bar disappears when there is nothing to show
  _renderChips() {
    this._chips.innerHTML = '';
    this._badges = [];
    const show = this._cfg.mode_bar !== false && !this._noModes && this._modes.length > 0;
    this._chips.hidden = !show;
    if (!show) return;
    for (const m of this._modes) {
      const active = m.id === this._modeId;
      const label = m.name === undefined ? (m.icon ? '' : m.id) : m.name || '';
      const b = h('button', 'chip' + (active ? ' active' : '') + (label ? '' : ' icon-only'), this._chips);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(active));
      b.setAttribute('aria-label', label || m.id);
      if (m.icon) {
        h('ha-icon', 'chip-icon', b).setAttribute('icon', m.icon);
        if (m.icon_color) b.style.setProperty('--pep-chip-icon', cssColor(m.icon_color));
        if (m.icon_color_active) b.style.setProperty('--pep-chip-active-icon', cssColor(m.icon_color_active));
      }
      if (label) h('span', 'chip-label', b).textContent = label;
      if (m.badge) this._badges.push({ mode: m, button: b, el: h('span', 'badge', b), name: label || m.id });
      b.addEventListener('click', () => this._setMode(m.id === this._modeId ? null : m.id));
    }
    this._updateBadges();
  }

  _areaLights(areaId) {
    if (!this._areaCache.has(areaId)) this._areaCache.set(areaId, areaLights(this._hass, areaId));
    return this._areaCache.get(areaId);
  }

  // badge: true counts the lights of the card that are on, a list counts those entities
  _updateBadges() {
    if (!this._hass) return;
    for (const { mode, button, el, name } of this._badges) {
      if (!Array.isArray(mode.badge) && !this._counted) this._counted = [...new Set([...this._lights, ...this._areas.flatMap((a) => a.lamps)])];
      const ids = Array.isArray(mode.badge) ? mode.badge : this._counted;
      const n = ids.filter((id) => this._hass.states[id] && !OFFISH.includes(this._hass.states[id].state)).length;
      if (el.textContent === String(n)) continue;
      el.textContent = String(n);
      el.hidden = !n;
      button.setAttribute('aria-label', n ? `${name} (${n})` : name);
    }
  }

  _setMode(id) {
    this._modeId = id;
    try { localStorage.setItem(this._storageKey, id || ''); } catch (e) { /* storage not available */ }
    // the buttons are kept, so the keyboard focus stays where it is
    this._chips.querySelectorAll('.chip').forEach((b, i) => {
      const active = this._modes[i].id === id;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    this._updateAll(true);
    this._applyBg();
  }

  _modeObj() {
    return this._noModes ? NO_MODE : this._modes.find((m) => m.id === this._modeId) || null;
  }

  _warnOnce(msg) {
    if (this._warned.has(msg)) return;
    this._warned.add(msg);
    console.warn(`${TAG}: ${msg}`);
  }

  // ---- construction (needs the image size) ------------------------------------------
  _init(W, H) {
    if (!(W > 0 && H > 0)) return;
    this._W = W;
    this._H = H;
    this._unit = W / REF_WIDTH; // plan pixels -> image pixels
    const iconPx = ICON_PX * this._unit * this._scale;
    this._stage.style.width = W + 'px';
    this._stage.style.height = H + 'px';
    this._stage.style.setProperty('--icon', iconPx + 'px');
    this._stage.style.setProperty('--box', iconPx * 1.6667 + 'px');
    this._stage.style.setProperty('--pep-min', MIN_FONT_PX + 'px');
    this._stage.style.setProperty('--pep-hit', MIN_HIT_PX + 'px');

    this._layer.innerHTML = '';
    this._zoom = null;
    this._items = this._cfg.elements.map((el, i) => this._build(el, {}, `elements[${i}]`));
    (this._cfg.corners || []).forEach((c, i) => {
      try { this._items.push(new Corner(this, c)); } catch (e) { throw new Error(`corners[${i}]: ${e.message}`); }
    });
    this._items.forEach((it) => this._layer.appendChild(it.el));
    // areas live outside the layer (see area.js), between the images and the elements
    this._counted = null;
    this._areas.forEach((a) => { a.el.remove(); if (a.bgBox) a.bgBox.remove(); });
    this._areas = (this._cfg.areas || []).map((a, i) => {
      try { return new Area(this, a); } catch (e) { throw new Error(`areas[${i}]: ${e.message}`); }
    });
    this._areas.forEach((a) => {
      if (a.bgBox) this._stage.insertBefore(a.bgBox, this._layer); // under the fill and the border
      this._stage.insertBefore(a.el, this._layer);
    });
    this._items.push(...this._areas);
    this._index = new Map();
    this._seen = new Map();
    this._ready = false;
    this._observe();
    this._onResize();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this._dirty = true; this._updateAll(false); });
    if (this._hass) {
      this._updateNight();
      this._updateAll(true);
    }
  }

  _build(cfg, opts, where) {
    const Ctor = ELEMENT_TYPES[cfg.type || 'spot'];
    if (!Ctor) throw new Error(`${where}: unknown type "${cfg.type}" (${Object.keys(ELEMENT_TYPES).join(' | ')})`);
    try {
      return new Ctor(this, normalizeAliases(cfg), opts);
    } catch (e) {
      throw new Error(`${where}: ${e.message}`);
    }
  }

  // ---- responsive scale -------------------------------------------------------------
  _observe() {
    if (this._ro) this._ro.disconnect();
    if (typeof ResizeObserver === 'undefined') return;
    let pending = false;
    this._ro = new ResizeObserver(() => {
      if (pending) return;
      pending = true;
      (window.requestAnimationFrame || setTimeout)(() => { pending = false; this._onResize(); });
    });
    this._ro.observe(this._wrap);
  }

  _onResize() {
    if (!this._W) return;
    this._k = (this._wrap.clientWidth || this._W) / this._W;
    this._applyTransform();
    this._wrap.style.minHeight = '';
    this._wrap.style.height = this._H * this._k + 'px';
    this._dirty = true; // corner boxes are measured again
    if (this._hass) this._updateAll(false);
  }

  // ---- zoom on an area --------------------------------------------------------------
  _setZoom(area) {
    if (area === this._zoom) return;
    this._zoom = area;
    const stage = this._stage;
    stage.classList.add('zooming');
    clearTimeout(this._zoomTimer);
    this._zoomTimer = setTimeout(() => stage.classList.remove('zooming'), 400);
    this._applyTransform();
  }

  _applyTransform() {
    const { _W: W, _H: H, _k: k } = this;
    let s = k;
    let x = 0;
    let y = 0;
    if (this._zoom) {
      const xs = this._zoom.points.map((p) => p[0]);
      const ys = this._zoom.points.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      // the area with a margin around it, never more than 4 times bigger
      s = k * Math.min(4, Math.max(1, Math.min(W / ((x1 - x0) * 1.15 || 1), H / ((y1 - y0) * 1.15 || 1))));
      const clamp = (v, min) => Math.min(0, Math.max(min, v)); // never show anything outside the plan
      x = clamp((k * W) / 2 - (s * (x0 + x1)) / 2, k * W - s * W);
      y = clamp((k * H) / 2 - (s * (y0 + y1)) / 2, k * H - s * H);
    }
    this._stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    this._stage.style.setProperty('--pep-k', String(s));
    this._stage.classList.toggle('zoomed', !!this._zoom);
    this._unzoom.hidden = !this._zoom;
  }

  // ---- back to the default mode after a while without touches -----------------------
  _armIdle() {
    clearTimeout(this._idleTimer);
    const seconds = Number(this._cfg && this._cfg.idle_return);
    if (!(seconds > 0)) return;
    this._idleTimer = setTimeout(() => {
      if (this._W) this._setZoom(null);
      if (!this._noModes && this._modeId !== this._defaultMode) this._setMode(this._defaultMode);
    }, seconds * 1000);
  }

  connectedCallback() {
    if (this._W) { this._observe(); this._onResize(); }
    this._armIdle();
  }

  disconnectedCallback() {
    clearTimeout(this._idleTimer);
    if (this._ro) this._ro.disconnect();
  }

  // ---- state updates ----------------------------------------------------------------
  set hass(hass) {
    this._hass = hass;
    // a lamp moved to another area changes no state: redraw everything when a registry changes
    const moved = [hass.entities, hass.devices, hass.areas].some((r, i) => r !== this._reg[i]);
    if (moved) { this._reg = [hass.entities, hass.devices, hass.areas]; this._areaCache.clear(); this._counted = null; }
    if (!this._cfg) return;
    if (!this._imagesStarted) {
      this._imagesStarted = true;
      this._loadImages();
    }
    this._updateNight();
    this._refreshEntityBgs();
    this._updateAll(moved);
    this._areas.forEach((a) => a.refreshBackground()); // day / night, camera pictures
    this._updateBadges();
  }

  // Home Assistant sends every state change of the house: only the elements that depend on a changed entity are redrawn
  _updateAll(force) {
    if (!this._hass || !this._W) return;
    const mode = this._modeObj();
    const run = (it) => {
      try {
        it.update(mode, force);
      } catch (e) {
        if (!it._failed) { it._failed = true; console.error(`${TAG}:`, e); }
      }
    };
    const first = !this._ready;
    if (force || first) {
      this._ready = true;
      this._dirty = true;
      this._items.forEach(run);
    } else {
      const hit = new Set();
      for (const [id, items] of this._index) {
        const st = this._hass.states[id];
        if (this._seen.get(id) === st) continue;
        this._seen.set(id, st);
        items.forEach((it) => hit.add(it));
      }
      hit.forEach(run);
    }
    if (this._reindex || force || first) this._buildIndex();
    if (this._dirty) {
      this._dirty = false;
      this._syncCorners();
    }
  }

  _buildIndex() {
    this._reindex = false;
    this._index = new Map();
    this._seen = new Map();
    for (const it of this._items) {
      for (const id of it.deps) {
        if (!this._index.has(id)) {
          this._index.set(id, new Set());
          this._seen.set(id, this._hass.states[id]);
        }
        this._index.get(id).add(it);
      }
    }
  }

  // `ha-state-icon` is loaded lazily by some HA versions: redraw the icons once it exists
  _watchStateIcon() {
    if (this._wsi) return;
    this._wsi = true;
    customElements.whenDefined('ha-state-icon').then(() => this._updateAll(true));
  }

  // corners_symmetric: corner boxes without an explicit size take the size of the largest one
  _syncCorners() {
    if (!this._cfg.corners_symmetric) return;
    const boxes = this._items.filter((i) => i instanceof Corner && !i.fixed && i.visible).map((i) => i.pos);
    boxes.forEach((b) => { b.style.width = ''; b.style.height = ''; });
    if (boxes.length < 2) return;
    const w = Math.max(...boxes.map((b) => b.offsetWidth));
    const hh = Math.max(...boxes.map((b) => b.offsetHeight));
    boxes.forEach((b) => { b.style.width = w + 'px'; b.style.height = hh + 'px'; });
  }

  _updateNight() {
    const img = this._cfg.image;
    if (!img.night_when || !this._hass) return;
    const st = this._hass.states[img.night_when];
    const night = !!st && NIGHT_STATES.includes(st.state);
    if (night === this._night) return;
    this._night = night;
    this._applyBg();
  }

  // ---- images -----------------------------------------------------------------------
  // the picture of a camera / image entity (HA renews its access token now and then: see _refreshEntityBgs)
  _entityUrl(id) {
    const st = this._hass.states[id];
    const pic = st && st.attributes.entity_picture;
    if (!pic) return '';
    const url = id.startsWith('image.') ? `${pic}${pic.includes('?') ? '&' : '?'}pep=${encodeURIComponent(st.state)}` : pic;
    return typeof this._hass.hassUrl === 'function' ? this._hass.hassUrl(url) : url;
  }

  async _resolveUrl(src) {
    const hass = this._hass;
    if (IMAGE_ENTITY_RE.test(src)) return this._entityUrl(src);
    try {
      if (src.startsWith('media-source://')) {
        if (!this._mediaUrls.has(src)) {
          this._mediaUrls.set(src, (await hass.callWS({ type: 'media_source/resolve_media', media_content_id: src, expires: 604800 })).url);
        }
        src = this._mediaUrls.get(src);
      }
    } catch (e) {
      console.warn(`${TAG}: could not resolve ${src}`, e);
    }
    return typeof hass.hassUrl === 'function' && src.startsWith('/') ? hass.hassUrl(src) : src;
  }

  // ---- backgrounds: the main image (day / night) gives the plan its shape and is always shown;
  // a mode can add its own image (day / night) as an overlay in the same frame
  _bgSources() {
    const src = new Map([['main:day', this._cfg.image.day]]);
    if (this._cfg.image.night) src.set('main:night', this._cfg.image.night);
    for (const m of this._modes) {
      if (!m.image || !m.image.day) continue;
      src.set(`m:${m.id}:day`, m.image.day);
      if (m.image.night) src.set(`m:${m.id}:night`, m.image.night);
    }
    return src;
  }

  _mainKey() {
    return this._night && this._cfg.image.night ? 'main:night' : 'main:day';
  }

  _overlayKey() {
    const m = this._modeObj();
    if (!m || !m.image || !m.image.day) return null;
    return this._night && m.image.night ? `m:${m.id}:night` : `m:${m.id}:day`;
  }

  _layerFor(key) {
    let L = this._bgs.get(key);
    if (!L) {
      const img = h('img');
      img.className = 'bg';
      img.alt = '';
      const mode = this._modes.find((m) => key === `m:${m.id}:day` || key === `m:${m.id}:night`);
      if (mode) { img.classList.add('overlay'); styleOverlay(img, mode.image); }
      img.draggable = false;
      img.dataset.bg = key;
      this._stage.insertBefore(img, this._layer);
      const src = this._bgSrc.get(key);
      L = { img, ready: null, url: '', entity: IMAGE_ENTITY_RE.test(src) ? src : null };
      this._bgs.set(key, L);
    }
    return L;
  }

  // an image is requested the first time it is needed (a mode's image when the mode is first selected)
  _ensureBg(key) {
    const L = this._layerFor(key);
    if (!L.ready) {
      L.img.onerror = () => this._warnOnce(`cannot load the image of ${key}`);
      L.ready = this._resolveUrl(this._bgSrc.get(key)).then(async (url) => {
        L.url = url;
        if (url) L.img.src = url;
        try { await L.img.decode(); } catch (e) { /* it is shown anyway */ }
        return L;
      });
    }
    return L.ready;
  }

  _applyBg() {
    if (!this._hass || !this._bgSrc) return undefined;
    return Promise.all([this._applyMain(), this._applyOverlay()]);
  }

  // the new main image fades in over the old one, which is removed afterwards: no dip in between
  async _applyMain() {
    const key = this._mainKey();
    if (key === this._bgCurrent) return;
    this._bgCurrent = key;
    const bgs = this._bgs;
    const L = await this._ensureBg(key);
    if (bgs !== this._bgs || key !== this._bgCurrent) return;
    L.img.style.zIndex = String(++this._z);
    L.img.classList.add('on');
    const fade = this._cfg.image.fade !== undefined ? this._cfg.image.fade : 600;
    clearTimeout(this._bgTimer);
    this._bgTimer = setTimeout(() => {
      for (const [k, l] of bgs) if (k.startsWith('main:') && k !== this._bgCurrent) l.img.classList.remove('on');
    }, fade + 50);
  }

  // overlays cross-fade: two of them are never fully visible together
  async _applyOverlay() {
    const key = this._overlayKey();
    if (key === this._ovCurrent) return;
    this._ovCurrent = key;
    const bgs = this._bgs;
    if (key) await this._ensureBg(key);
    if (bgs !== this._bgs || key !== this._ovCurrent) return;
    for (const [k, l] of bgs) if (k.startsWith('m:')) l.img.classList.toggle('on', k === key);
  }

  // cameras / image entities: follow the new picture (and token) when the entity changes
  _refreshEntityBgs() {
    for (const L of this._bgs.values()) {
      if (!L.entity || !L.ready) continue;
      const url = this._entityUrl(L.entity);
      if (url && url !== L.url) {
        L.url = url;
        L.img.src = url;
      }
    }
  }

  async _loadImages() {
    const cfg = this._cfg.image;
    const L = this._layerFor('main:day');
    // the plan takes the shape of the main image (and follows it if a camera's picture changes size)
    L.img.onload = () => {
      if (this._bgs.get('main:day') !== L) return; // the configuration has changed in the meantime
      const w = L.img.naturalWidth;
      const hh = L.img.naturalHeight;
      if (!(w > 0) || (w === this._W && hh === this._H)) return;
      try { this._init(w, hh); } catch (e) { this._fail(e); }
    };
    L.img.onerror = () => (L.entity ? this._warnOnce(`cannot load the image of ${cfg.day}`) : this._fail(new Error(`cannot load the image: ${cfg.day}`)));
    L.ready = this._resolveUrl(cfg.day).then((url) => {
      L.url = url;
      if (url) L.img.src = url;
      return L;
    });
    await L.ready;
    if (cfg.night) this._ensureBg('main:night'); // ready for dusk
    const stage = this._stage;
    await this._applyBg();
    setTimeout(() => stage.classList.remove('still'), 100);
  }

  _fail(e) {
    console.error(`${TAG}:`, e);
    const box = h('div', null, this._wrap);
    box.style.cssText = 'position:relative;padding:12px;color:#ff8a80;font:13px monospace';
    box.textContent = `${TAG}: ${e.message}`;
  }

  // ---- actions ----------------------------------------------------------------------
  _bind(el, getAct) {
    bindActions(el, getAct, (a) => this._runAction(a));
  }

  _runAction(a) {
    // zoom is done by the card itself, everything else by Home Assistant
    if (a.action === 'zoom') { if (a.area) this._setZoom(this._zoom === a.area ? null : a.area); return; }
    fireAction(this, a);
  }

  getCardSize() {
    return this._W ? Math.ceil((this._H * this._k) / 50) + 2 : 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 'auto' };
  }
}
