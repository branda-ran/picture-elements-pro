(() => {
  // package.json
  var version = "1.2.0";

  // src/constants.js
  var TAG = "picture-elements-pro";
  var EDITOR_TAG = `${TAG}-editor`;
  var CARD_VERSION = version;
  var REF_WIDTH = 1e3;
  var ICON_PX = 50;
  var FONT_PX = 19;
  var MIN_FONT_PX = 8;
  var MIN_HIT_PX = 40;
  var DEFAULT_MODES = [
    { id: "lights", name: "Lights", icon: "mdi:lightbulb-group", content: "icon" },
    { id: "temperature", name: "Temperature", icon: "mdi:thermometer", content: "temp" },
    { id: "energy", name: "Energy", icon: "mdi:flash", content: "power" }
  ];
  var STEP_PRESETS = {
    power: [[2, "#9e9e9e"], [25, "#81c784"], [75, "#ffca28"], [200, "#ff7043"], [500, "#e53935"], "#b71c1c"],
    temp: [
      [5, "blue"],
      [10, "dodgerblue"],
      [15, "lightskyblue"],
      [18, "bisque"],
      [21, "goldenrod"],
      [24, "orange"],
      [28, "#e97451"],
      [30, "orangered"],
      "#b01111"
    ]
  };
  var DEFAULT_COLORS = {
    on: null,
    off: "var(--pep-icon-off, var(--state-icon-color, var(--primary-text-color, white)))",
    unavailable: "var(--pep-icon-unavailable, var(--state-unavailable-color, var(--disabled-color, #9e9e9e)))"
  };
  var OFFISH = ["off", "unavailable", "unknown", "idle", "standby", "closed", "locked", "docked", "not_home"];
  var UNAVAILABLE = ["unavailable", "unknown"];
  var TOGGLE_DOMAINS = /* @__PURE__ */ new Set(["light", "switch", "fan", "input_boolean", "group", "humidifier", "siren"]);
  var NIGHT_STATES = ["on", "below_horizon", "night"];
  var ENTITY_RE = /^[a-z0-9_]+\.[a-z0-9_]+$/;
  var IMAGE_ENTITY_RE = /^(camera|image)\.[a-z0-9_]+$/;
  var NO_MODE = { id: "_", content: "icon" };
  var GLOW_DEFAULT = 0.5;
  var APPEARANCE_VARS = {
    glass: { background: "--pep-glass-bg", border: "--pep-glass-border", radius: "--pep-glass-radius", shadow: "--pep-glass-shadow", blur: "--pep-blur" },
    box: { background: "--pep-box-bg", radius: "--pep-box-radius" },
    corner: { background: "--pep-corner-bg" },
    chips: {
      background: "--pep-chip-bg",
      border: "--pep-chip-border",
      radius: "--pep-chip-radius",
      color: "--pep-chip-color",
      icon_color: "--pep-chip-icon",
      shadow: "--pep-chip-shadow",
      backdrop: "--pep-chip-backdrop",
      height: "--pep-chip-height",
      active_background: "--pep-chip-active-bg",
      active_border: "--pep-chip-active-border",
      active_color: "--pep-chip-active-color",
      active_icon_color: "--pep-chip-active-icon"
    }
  };

  // src/utils/common.js
  var isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  var isScalar = (v) => ["string", "number", "boolean"].includes(typeof v);
  var h = (tag, cls, parent) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  };
  var hash = (s) => {
    let x = 5381;
    for (let i = 0; i < s.length; i++) x = (x << 5) + x + s.charCodeAt(i) | 0;
    return (x >>> 0).toString(36);
  };
  var clone = (o) => JSON.parse(JSON.stringify(o));
  var isEmpty = (v) => v === void 0 || v === null || v === "" || Array.isArray(v) && !v.length;

  // src/utils/states.js
  var anyState = (hass) => {
    for (const k in hass.states) return !!k;
    return false;
  };
  function collectEntities(obj, out = /* @__PURE__ */ new Set()) {
    if (typeof obj === "string") {
      if (ENTITY_RE.test(obj)) out.add(obj);
    } else if (Array.isArray(obj)) {
      obj.forEach((o) => collectEntities(o, out));
    } else if (isObj(obj)) {
      Object.values(obj).forEach((o) => collectEntities(o, out));
    }
    return out;
  }
  function normalizeAliases(cfg) {
    const o = { ...cfg };
    for (const [from, to] of [["light", "entity"], ["color", "color_on"], ["label", "name"]]) {
      if (o[from] === void 0) continue;
      if (o[to] === void 0) o[to] = o[from];
      delete o[from];
    }
    return o;
  }
  var normState = (v) => v === true ? "on" : v === false ? "off" : String(v);
  function condMatch(cond, hass, mainId) {
    if (cond === void 0 || cond === null) return true;
    const mainState = () => mainId && hass.states[mainId] ? String(hass.states[mainId].state) : void 0;
    if (isScalar(cond)) return mainState() === normState(cond);
    if (Array.isArray(cond)) {
      if (!cond.length) return true;
      if (cond.every(isScalar)) return cond.map(normState).includes(mainState());
      return cond.every((c) => condMatch(c, hass, mainId));
    }
    const st = hass.states[cond.entity || mainId];
    if (!st) return false;
    const v = cond.attribute ? st.attributes[cond.attribute] : st.state;
    if (cond.state !== void 0 && ![].concat(cond.state).map(normState).includes(String(v))) return false;
    if (cond.not !== void 0 && [].concat(cond.not).map(normState).includes(String(v))) return false;
    const n = parseFloat(v);
    if (cond.above !== void 0 && !(n > cond.above)) return false;
    if (cond.below !== void 0 && !(n < cond.below)) return false;
    return true;
  }
  function fmtState(hass, st) {
    if (!st || UNAVAILABLE.includes(st.state)) return "–";
    if (typeof hass.formatEntityState === "function") {
      try {
        return hass.formatEntityState(st);
      } catch (e) {
      }
    }
    const u = st.attributes && st.attributes.unit_of_measurement;
    return u ? `${st.state} ${u}` : st.state;
  }
  function visibleIn(cfg, mode) {
    if (cfg.show_in && (!mode || !cfg.show_in.includes(mode.id))) return false;
    return !(cfg.hide_in && mode && cfg.hide_in.includes(mode.id));
  }

  // src/utils/colors.js
  var HA_COLORS = /* @__PURE__ */ new Set([
    "primary",
    "accent",
    "disabled",
    "red",
    "pink",
    "purple",
    "deep-purple",
    "indigo",
    "blue",
    "light-blue",
    "cyan",
    "teal",
    "green",
    "light-green",
    "lime",
    "yellow",
    "amber",
    "orange",
    "deep-orange",
    "brown",
    "light-grey",
    "grey",
    "dark-grey",
    "blue-grey",
    "black",
    "white"
  ]);
  function cssColor(c) {
    if (!c || typeof c !== "string") return c;
    const name = c.trim();
    if (name === "white" || name === "black") return `var(--${name}-color, ${name})`;
    return HA_COLORS.has(name) ? `var(--${name}-color)` : c;
  }
  function stateColorCss(dom, deviceClass, state, active, fallback) {
    const a = active ? "active" : "inactive";
    const vars = [];
    if (deviceClass) vars.push(`--state-${dom}-${deviceClass}-${state}-color`);
    vars.push(`--state-${dom}-${state}-color`, `--state-${dom}-${a}-color`, `--state-${a}-color`);
    return vars.reduceRight((acc, v) => `var(${v}, ${acc})`, fallback);
  }
  function stepsColor(steps, raw) {
    if (!Array.isArray(steps) || !steps.length) return "currentColor";
    const val = parseFloat(raw);
    if (isNaN(val)) return "currentColor";
    for (const s of steps) {
      if (!Array.isArray(s)) return s || "currentColor";
      if (val < Number(s[0])) return s[1] || "currentColor";
    }
    return "currentColor";
  }
  function resolveSteps(cfg, mode, key) {
    if (cfg.steps) return cfg.steps;
    if (cfg.color_scale) return STEP_PRESETS[cfg.color_scale];
    if (mode && mode.steps) return mode.steps;
    if (mode && mode.color_scale) return STEP_PRESETS[mode.color_scale];
    return STEP_PRESETS[key];
  }
  var GLOW = `drop-shadow(0 0 calc(var(--icon) * 0.25) color-mix(in srgb, currentColor var(--pep-glow, ${GLOW_DEFAULT * 100}%), transparent))`;
  function glowCss(g, on) {
    if (g === "always") return GLOW;
    if (g === "on" || g === true) return on ? GLOW : "none";
    if (typeof g === "string" && g !== "off") return !on ? "none" : g.startsWith("--") ? `var(${g})` : g;
    return "none";
  }

  // src/utils/actions.js
  function bindActions(el, getAct, run) {
    let holdTimer = null;
    let tapTimer = null;
    let held = false;
    const stop = () => clearTimeout(holdTimer);
    el.addEventListener("pointerdown", () => {
      held = false;
      const a = getAct("hold");
      if (a) holdTimer = setTimeout(() => {
        held = true;
        run(a);
      }, 500);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((t) => el.addEventListener(t, stop));
    el.addEventListener("contextmenu", (ev) => ev.preventDefault());
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (ev.detail > 0) el.blur();
      if (held) {
        held = false;
        return;
      }
      const tap = getAct("tap");
      if (!getAct("double_tap")) {
        if (tap) run(tap);
        return;
      }
      if (tapTimer) {
        clearTimeout(tapTimer);
        tapTimer = null;
        run(getAct("double_tap"));
        return;
      }
      tapTimer = setTimeout(() => {
        tapTimer = null;
        if (tap) run(tap);
      }, 250);
    });
    el.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      const a = getAct("tap");
      if (a) run(a);
    });
  }
  function fireAction(el, a) {
    if (!a || !a.action || a.action === "none") return;
    const ev = new Event("hass-action", { bubbles: true, composed: true });
    ev.detail = { config: { entity: a.entity, tap_action: a }, action: "tap" };
    el.dispatchEvent(ev);
  }

  // src/utils/ha.js
  async function loadHaComponents() {
    if (customElements.get("ha-entity-picker") && customElements.get("ha-icon-picker")) return;
    try {
      const helpers = await window.loadCardHelpers();
      const c = await helpers.createCardElement({ type: "entities", entities: [] });
      await c.constructor.getConfigElement();
    } catch (e) {
    }
  }
  var CLIPBOARD_KEY = "dashboardCardClipboard";
  function copyCard(config) {
    const text = JSON.stringify(config);
    for (const tag of ["hui-card-edit-mode", "hui-card-options", "hui-card-picker"]) {
      if (!customElements.get(tag)) continue;
      try {
        const el = document.createElement(tag);
        el.__initialized = true;
        el._clipboard = config;
        if (sessionStorage.getItem(CLIPBOARD_KEY) === text) return true;
      } catch (e) {
      }
    }
    try {
      sessionStorage.setItem(CLIPBOARD_KEY, text);
      return true;
    } catch (e) {
      return false;
    }
  }

  // src/utils/units.js
  var toPx = (v, dim) => {
    if (v === void 0 || v === null || v === "") return 0;
    if (typeof v === "string" && v.trim().endsWith("%")) return dim * parseFloat(v) / 100;
    return parseFloat(v) || 0;
  };
  var parsePadding = (v, W) => {
    if (v === void 0 || v === null || v === "") return null;
    return (Array.isArray(v) ? v : String(v).trim().split(/\s+/)).map((p) => toPx(p, W) + "px").join(" ");
  };
  function applyStyle(el, style, dims) {
    if (!isObj(style)) return;
    for (const [k, v] of Object.entries(style)) {
      const prop = k.startsWith("--") ? k : k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
      el.style.setProperty(prop, String(v).replace(/(-?\d*\.?\d+)%([wh])\b/g, (m, n, ax) => `${dims[ax] * parseFloat(n) / 100}px`));
    }
  }
  var fontCss = (size) => `max(${size}px, calc(var(--pep-min, 0px) / var(--pep-k, 1)))`;
  var hasUserFont = (c) => !!(c.style && (c.style["font-size"] !== void 0 || c.style.fontSize !== void 0));
  var parseUnit = (v) => {
    const s = String(v === void 0 || v === null ? "" : v).trim();
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s;
  };

  // src/card/item.js
  var Item = class {
    constructor(card, cfg, opts2) {
      this.card = card;
      this.cfg = cfg;
      this.opts = opts2 || {};
      this.mainId = cfg.entity || null;
      this.visIds = cfg.visible_if ? [...collectEntities(cfg.visible_if)] : [];
      this.deps = this.visIds;
      this.depKey = this.visIds.join("|");
      this.visible = false;
      this.vclass = "";
      this.sig = "";
      const base = this.opts.scale !== void 0 ? this.opts.scale : card._scale;
      this.s = base * (Number(cfg.scale) > 0 ? Number(cfg.scale) : 1);
    }
    iconPx() {
      return ICON_PX * this.card._unit * this.s;
    }
    fontPx() {
      return FONT_PX * this.card._unit * this.s;
    }
    dims() {
      return { w: this.card._W, h: this.card._H };
    }
    place(el) {
      if (this.opts.inGroup) return;
      const at = this.cfg.at;
      if (!Array.isArray(at) || at.length !== 2) throw new Error(`${this.cfg.type || "spot"}: "at: [x, y]" is required outside a group`);
      el.style.left = toPx(at[0], this.card._W) + "px";
      el.style.top = toPx(at[1], this.card._H) + "px";
    }
    // glass look, padding and aspect ratio; defaultPad is used for glass / bordered / boxed elements
    boxStyle(el, defaultPad) {
      const c = this.cfg;
      if (c.glass) el.classList.add("glass", c.glass === "circle" ? "glass-circle" : "glass-box");
      const pad = parsePadding(c.padding, this.card._W);
      if (pad) el.style.padding = pad;
      else if (defaultPad && (c.glass && c.glass !== "circle" || c.border || c.box)) el.style.padding = defaultPad;
      if (c.aspect_ratio) el.style.aspectRatio = String(c.aspect_ratio).replace(":", "/");
    }
    interactive() {
      this.pos.setAttribute("role", "button");
      this.pos.tabIndex = 0;
      this.card._bind(this.pos, (kind) => this.action(kind));
    }
    setAria(text) {
      if (!text || this.pos.getAttribute("aria-label") === text) return;
      this.pos.setAttribute("aria-label", text);
      this.pos.title = text;
    }
    setVisible(v) {
      this.visible = v;
      const cls = v ? "" : this.opts.reserve ? "ghost" : "hidden";
      if (cls === this.vclass) return;
      if (this.vclass) this.pos.classList.remove(this.vclass);
      if (cls) this.pos.classList.add(cls);
      this.vclass = cls;
    }
    isShown() {
      return this.visible;
    }
    isVisible(mode) {
      return visibleIn(this.cfg, mode) && (!this.cfg.visible_if || condMatch(this.cfg.visible_if, this.card._hass, this.mainId));
    }
    setDeps(ids) {
      const key = ids.join("|");
      if (key === this.depKey) return;
      this.depKey = key;
      this.deps = ids;
      this.card._reindex = true;
    }
    unavailableColor() {
      return cssColor(this.card._colors.unavailable);
    }
    warnMissing(id) {
      if (id && anyState(this.card._hass)) this.card._warnOnce(`entity not found: ${id}`);
    }
  };

  // src/card/spot.js
  var Spot = class extends Item {
    constructor(card, cfg, opts2) {
      super(card, cfg, opts2);
      this.ruleIds = cfg.states ? [...collectEntities(cfg.states)] : [];
      this.cur = null;
      this.pos = h("div", "pos");
      this.anim = h("div", "anim", this.pos);
      const ip = this.iconPx();
      this.pos.style.setProperty("--icon", ip + "px");
      this.pos.style.setProperty("--box", ip * 1.6667 + "px");
      this.boxStyle(this.anim);
      applyStyle(this.anim, cfg.style, this.dims());
      this.place(this.pos);
      if (opts2.inGroup && opts2.pitch) this.pos.style[opts2.vertical ? "height" : "width"] = opts2.pitch + "px";
      this.interactive();
      this.el = this.pos;
    }
    // -> { key, as } | null. key: 'icon' or a spot field (power, temp, humidity...); as: 'icon' | 'text'
    contentFor(mode) {
      const c = this.cfg;
      if (!this.isVisible(mode)) return null;
      const hasIcon = !!(this.mainId || c.icon);
      if (c.always) return hasIcon ? { key: "icon", as: "icon" } : null;
      if (!mode) return null;
      const key = mode.content || "icon";
      if (key === "icon") return hasIcon ? { key, as: "icon" } : null;
      return c[key] ? { key, as: mode.as || "text" } : null;
    }
    update(mode, force) {
      if (force) this.sig = "";
      const content = this.contentFor(mode);
      if (!content) {
        this.cur = null;
        this.sig = "";
        this.setDeps(this.visIds);
        return this.setVisible(false);
      }
      if (content.as === "icon") this.renderIcon(content);
      else this.renderValue(content, mode);
    }
    ensureIcon() {
      if (!this.iconBox) this.iconBox = h("div", "icon", this.anim);
      const defined = !!customElements.get("ha-state-icon");
      if (!this.iconEl || this.iconEl.localName === "ha-state-icon" !== defined) {
        if (this.iconEl) this.iconEl.remove();
        this.iconEl = document.createElement(defined ? "ha-state-icon" : "ha-icon");
        this.iconBox.appendChild(this.iconEl);
        if (!defined) this.card._watchStateIcon();
      }
      return this.iconBox;
    }
    ensureVal() {
      if (!this.val) {
        this.val = h("span", "val", this.anim);
        if (!hasUserFont(this.cfg)) this.val.style.fontSize = fontCss(this.fontPx());
      }
      return this.val;
    }
    // icon_template: "wi:{state}"
    templateIcon(state) {
      return this.cfg.icon_template ? this.cfg.icon_template.replace("{state}", state) : void 0;
    }
    renderIcon(content) {
      const { _hass: hass } = this.card;
      const c = this.cfg;
      const id = content.key === "icon" ? this.mainId : c[content.key];
      const st = id ? hass.states[id] : null;
      const missing = !!id && !st && anyState(hass);
      if (missing) this.warnMissing(id);
      let rule = null;
      for (const r of c.states || []) {
        if (condMatch(r.when, hass, id)) {
          rule = r;
          break;
        }
      }
      this.cur = { key: content.key, as: "icon", id, rule };
      this.setDeps([...this.visIds, ...this.ruleIds, ...id ? [id] : []]);
      if (rule && rule.hidden) {
        this.sig = "";
        return this.setVisible(false);
      }
      this.setVisible(true);
      const unavailable = !!st && UNAVAILABLE.includes(st.state);
      const on = !!st && !unavailable && !OFFISH.includes(st.state);
      const colors = this.card._colors;
      const stateColor = c.state_color !== void 0 ? c.state_color !== false : this.card._cfg.state_color !== false;
      const onColor = cssColor(c.color_on) || cssColor(colors.on) || stateColorCss(id ? id.split(".")[0] : "", st && st.attributes.device_class, st && st.state, true, "#ffc107");
      const offColor = cssColor(c.color_off) || cssColor(colors.off);
      const rgb = on && stateColor && !c.color_on && st.attributes.rgb_color;
      let color;
      if (missing) color = "var(--error-color, #db4437)";
      else if (rule && rule.color) color = cssColor(rule.color);
      else if (unavailable) color = this.unavailableColor();
      else if (!st) color = cssColor(c.color_on) || offColor;
      else if (on && (stateColor || c.color_on)) color = rgb ? `rgb(${rgb.join(",")})` : onColor;
      else color = offColor;
      let glow = rule && "glow" in rule ? rule.glow : c.glow !== void 0 ? c.glow : this.card._cfg.glow;
      if (glow === void 0) glow = "on";
      const filter = unavailable ? "none" : glowCss(glow, on);
      const glowPct = c.glow_opacity !== void 0 ? Math.round(c.glow_opacity * 100) + "%" : "";
      let icon = rule && rule.icon;
      if (!icon && st) icon = this.templateIcon(st.state);
      if (!icon) icon = (on ? c.icon : c.icon_off || c.icon) || void 0;
      if (missing) icon = "mdi:help-circle-outline";
      const anim = unavailable ? "" : rule && "anim" in rule ? rule.anim || "" : on ? c.anim || "" : "";
      const name = c.name || (missing ? `Entity not found: ${id}` : st && st.attributes.friendly_name) || id || c.icon;
      const sig = `i|${icon}|${color}|${filter}|${glowPct}|${anim}|${name}|${st ? st.state : ""}|${st ? st.attributes.icon : ""}`;
      if (sig === this.sig) return;
      this.sig = sig;
      this.card._dirty = true;
      const box = this.ensureIcon();
      if (this.val) this.val.style.display = "none";
      box.className = "icon" + (anim ? " fx-" + anim : "");
      box.style.display = "";
      box.style.color = color;
      box.style.filter = filter;
      if (glowPct) box.style.setProperty("--pep-glow", glowPct);
      else box.style.removeProperty("--pep-glow");
      if (this.iconEl.localName === "ha-state-icon") {
        this.iconEl.hass = hass;
        this.iconEl.stateObj = st || void 0;
        this.iconEl.icon = icon;
      } else {
        this.iconEl.setAttribute("icon", icon || st && st.attributes.icon || "mdi:help-circle-outline");
      }
      this.setAria(name);
    }
    renderValue(content, mode) {
      const { _hass: hass } = this.card;
      const c = this.cfg;
      const id = c[content.key];
      const st = hass.states[id];
      if (!st) this.warnMissing(id);
      this.cur = { key: content.key, as: "text", id, rule: null };
      this.setDeps([...this.visIds, id]);
      this.setVisible(true);
      const text = fmtState(hass, st);
      const color = st && UNAVAILABLE.includes(st.state) ? this.unavailableColor() : stepsColor(resolveSteps(c, mode, content.key), st && st.state);
      const name = c.name || st && st.attributes.friendly_name || id;
      const sig = `v|${text}|${color}|${name}`;
      if (sig === this.sig) return;
      this.sig = sig;
      this.card._dirty = true;
      const val = this.ensureVal();
      if (this.iconBox) this.iconBox.style.display = "none";
      val.style.display = "";
      val.textContent = text;
      val.style.color = color;
      this.setAria(name);
    }
    action(kind) {
      const cur = this.cur;
      if (!cur) return null;
      if (cur.as === "text") return kind === "tap" && cur.id ? { action: "more-info", entity: cur.id } : null;
      const a = cur.rule && cur.rule[kind + "_action"] || this.cfg[kind + "_action"];
      if (a) return { entity: cur.id, ...a };
      if (!cur.id) return null;
      if (kind === "hold") return { action: "more-info", entity: cur.id };
      if (kind !== "tap") return null;
      return { action: TOGGLE_DOMAINS.has(cur.id.split(".")[0]) ? "toggle" : "more-info", entity: cur.id };
    }
  };

  // src/card/label.js
  var Label = class extends Item {
    constructor(card, cfg, opts2) {
      super(card, cfg, opts2);
      this.pos = h("div", "pos");
      this.anim = h("div", "anim", this.pos);
      this.val = h("span", "val", this.anim);
      const fs = this.fontPx();
      if (!hasUserFont(cfg)) this.val.style.fontSize = fontCss(fs);
      if (cfg.border) this.anim.style.border = `${Math.max(1, card._W * 2e-3)}px solid currentColor`;
      if (cfg.box) this.anim.classList.add("box");
      else if (cfg.border) this.anim.classList.add("rounded");
      this.boxStyle(this.anim, `${fs * 0.6}px ${fs * 1.1}px`);
      applyStyle(this.anim, cfg.style, this.dims());
      this.place(this.pos);
      if (opts2.inGroup && opts2.pitch) this.pos.style[opts2.vertical ? "height" : "width"] = opts2.pitch + "px";
      this.interactive();
      this.el = this.pos;
    }
    update(mode, force) {
      if (force) this.sig = "";
      const c = this.cfg;
      const vis = this.isVisible(mode);
      this.setDeps(vis && c.entity ? [...this.visIds, c.entity] : this.visIds);
      this.setVisible(vis);
      if (!vis) {
        this.sig = "";
        return;
      }
      const hass = this.card._hass;
      const st = c.entity ? hass.states[c.entity] : null;
      if (c.entity && !st) this.warnMissing(c.entity);
      const steps = c.steps || STEP_PRESETS[c.color_scale];
      const color = st && UNAVAILABLE.includes(st.state) ? this.unavailableColor() : stepsColor(steps, st && st.state);
      const text = c.dot ? c.text || "" : (c.prefix || "") + (c.text && !st ? c.text : st ? fmtState(hass, st) : "") + (c.suffix || "");
      const name = c.name || st && st.attributes.friendly_name || c.text || c.entity;
      const sig = `${text}|${color}|${name}`;
      if (sig === this.sig) return;
      this.sig = sig;
      this.card._dirty = true;
      if (c.dot) {
        this.val.textContent = text + " ";
        const dot = h("span", null, this.val);
        dot.textContent = "●";
        dot.style.cssText = `color:${color};font-size:${c.dot_size || "2em"};vertical-align:-0.1em`;
      } else {
        this.val.textContent = text;
        this.val.style.color = color;
      }
      if (c.border && !(c.style && c.style["border-color"])) this.anim.style.borderColor = color;
      this.setAria(name);
    }
    action(kind) {
      const c = this.cfg;
      if (c[kind + "_action"]) return { entity: c.entity, ...c[kind + "_action"] };
      return kind === "tap" && c.entity ? { action: "more-info", entity: c.entity } : null;
    }
  };

  // src/card/container.js
  function buildChildren(card, owner, cfg, opts2, where) {
    return (cfg.children || []).map((child, i) => {
      const it = card._build(child, { inGroup: true, scale: owner.s, ...opts2 }, `${where}.children[${i}]`);
      it.el.classList.add("in-group");
      owner.pos.appendChild(it.el);
      return it;
    });
  }
  function updateContainer(owner, mode, force) {
    let show = owner.isVisible(mode);
    let deps = owner.visIds;
    if (show) {
      owner.children.forEach((c) => c.update(mode, force));
      if (owner.cfg.hide_if_empty !== false && !owner.children.some((c) => c.isShown())) show = false;
      deps = [.../* @__PURE__ */ new Set([...owner.visIds, ...owner.children.flatMap((c) => c.deps)])];
    }
    owner.setDeps(deps);
    if (show !== owner.visible) owner.card._dirty = true;
    owner.visible = show;
    owner.pos.classList.toggle("hidden", !show);
  }
  var Group = class extends Item {
    constructor(card, cfg, opts2) {
      super(card, cfg, opts2);
      const vertical = cfg.layout === "column";
      const { _W: W, _H: H } = card;
      this.pos = h("div", "group " + (vertical ? "col" : "row") + (opts2.inGroup ? " in-group" : ""));
      if (cfg.name) {
        this.pos.setAttribute("role", "group");
        this.pos.setAttribute("aria-label", cfg.name);
      }
      this.place(this.pos);
      this.pos.style.gap = toPx(cfg.gap, vertical ? H : W) + "px";
      if (cfg.box) this.pos.classList.add("box");
      this.boxStyle(this.pos, `${W * 0.012}px ${W * 0.02}px`);
      applyStyle(this.pos, cfg.style, this.dims());
      const pitch = cfg.pitch !== void 0 ? toPx(cfg.pitch, vertical ? H : W) : null;
      this.children = buildChildren(card, this, cfg, { vertical, pitch, reserve: cfg.reserve_space !== false }, "group");
      this.el = this.pos;
    }
    update(mode, force) {
      updateContainer(this, mode, force);
    }
  };
  var Corner = class extends Item {
    constructor(card, cfg) {
      super(card, cfg, {});
      const { _W: W, _H: H } = card;
      const where = cfg.position || "bottom-left";
      if (!["top-left", "top-right", "bottom-left", "bottom-right"].includes(where)) {
        throw new Error(`corners: position "${where}" is not valid (top-left | top-right | bottom-left | bottom-right)`);
      }
      const row = cfg.layout === "row";
      this.pos = h("div", "corner corner-" + where);
      if (cfg.name) {
        this.pos.setAttribute("role", "group");
        this.pos.setAttribute("aria-label", cfg.name);
      }
      this.pos.style.flexDirection = row ? "row" : "column";
      this.pos.style.gap = toPx(cfg.gap, row ? W : H) + "px";
      this.pos.style.padding = parsePadding(cfg.padding, W) || `${W * 0.01}px ${W * 0.018}px`;
      if (cfg.aspect_ratio) this.pos.style.aspectRatio = String(cfg.aspect_ratio).replace(":", "/");
      const shared = card._cfg.corners_size || {};
      const cw = cfg.width !== void 0 ? cfg.width : shared.width;
      const ch = cfg.height !== void 0 ? cfg.height : shared.height;
      this.fixed = cw !== void 0 || ch !== void 0;
      if (cw !== void 0) this.pos.style.width = toPx(cw, W) + "px";
      if (ch !== void 0) this.pos.style.height = toPx(ch, H) + "px";
      this.pos.style.setProperty("--r", (toPx(cfg.radius, W) || W * 0.02) + "px");
      this.children = buildChildren(card, this, cfg, { vertical: !row, pitch: null, reserve: false }, "corners[]");
      applyStyle(this.pos, cfg.style, this.dims());
      this.el = this.pos;
    }
    update(mode, force) {
      updateContainer(this, mode, force);
    }
  };

  // src/card/styles.js
  var STYLES = `
  :host { display: block; }
  ha-card { overflow: hidden; position: relative; }
  .wrap { position: relative; width: 100%; overflow: hidden; }
  .stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: cover; opacity: 0;
        pointer-events: none; user-select: none; -webkit-user-drag: none; transition: opacity var(--pep-fade, 600ms) ease; }
  .bg.on { opacity: 1; }
  .bg.overlay { z-index: 500000; }
  .bg.overlay.on { opacity: var(--pep-overlay-opacity, 1); }
  .still .bg { transition: none; }
  .layer { position: absolute; inset: 0; z-index: 1000000; }

  /* .pos anchors the point and is never transformed; .anim takes the user's transform */
  .pos { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%); display: flex;
         align-items: center; justify-content: center; cursor: pointer; outline: none; user-select: none;
         -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .pos::before { content: ''; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
                 width: max(100%, calc(var(--pep-hit, 40px) / var(--pep-k, 1)));
                 height: max(100%, calc(var(--pep-hit, 40px) / var(--pep-k, 1))); }
  .kbd .pos:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
  .pos.hidden, .group.hidden, .corner.hidden { display: none; }
  .pos.ghost { visibility: hidden; }
  .anim { display: flex; align-items: center; justify-content: center; transform-origin: center;
          font-weight: 500; line-height: 1; white-space: nowrap; }
  .icon { width: var(--box); height: var(--box); display: flex; align-items: center; justify-content: center;
          --mdc-icon-size: var(--icon); }

  .group { position: absolute; transform: translate(-50%, -50%); display: flex; align-items: center; width: max-content; }
  .group.row { flex-direction: row; }
  .group.col { flex-direction: column; }
  .in-group { position: relative !important; left: auto !important; top: auto !important; transform: none !important; }
  .group.row > .pos { min-width: var(--box); min-height: var(--box); }

  /* glass and boxes come from the theme; screen-px values are divided by the scale to stay constant */
  .glass { box-sizing: border-box;
           background: var(--pep-glass-bg, radial-gradient(circle at 30% 22%, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0) 38%), linear-gradient(145deg, rgba(255,255,255,0.07), rgba(255,255,255,0.05)));
           border: calc(var(--ha-card-border-width, 1px) / var(--pep-k, 1)) solid var(--pep-glass-border, var(--ha-card-border-color, var(--divider-color, rgba(255,255,255,.18))));
           box-shadow: var(--pep-glass-shadow, var(--ha-card-box-shadow, none));
           -webkit-backdrop-filter: blur(calc(var(--pep-blur, 10px) / var(--pep-k, 1))) saturate(1.3);
           backdrop-filter: blur(calc(var(--pep-blur, 10px) / var(--pep-k, 1))) saturate(1.3); }
  .glass-circle { border-radius: 50%; }
  .glass-box { border-radius: calc(var(--pep-glass-radius, var(--ha-card-border-radius, 12px)) / var(--pep-k, 1)); }
  .box, .rounded { box-sizing: border-box; border-radius: calc(var(--pep-box-radius, var(--ha-card-border-radius, 12px)) / var(--pep-k, 1)); }
  .box { background: var(--pep-box-bg, var(--ha-card-background, var(--card-background-color, rgba(30,30,30,.7)))); }

  .corner { position: absolute; z-index: 1; display: flex; align-items: center; justify-content: center;
            width: max-content; box-sizing: border-box;
            background: var(--pep-corner-bg, var(--ha-card-background, var(--card-background-color, rgba(30,30,30,.7))));
            -webkit-backdrop-filter: blur(calc(8px / var(--pep-k, 1))); backdrop-filter: blur(calc(8px / var(--pep-k, 1))); }
  .corner-bottom-left  { left: 0;  bottom: 0; border-top-right-radius: var(--r); }
  .corner-bottom-right { right: 0; bottom: 0; border-top-left-radius: var(--r); }
  .corner-top-left     { left: 0;  top: 0;    border-bottom-right-radius: var(--r); }
  .corner-top-right    { right: 0; top: 0;    border-bottom-left-radius: var(--r); }

  @keyframes pep-spin { to { transform: rotate(360deg); } }
  @keyframes pep-shake { 0%, 100% { transform: rotate(-15deg); } 50% { transform: rotate(15deg); } }
  @keyframes pep-pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.18); opacity: .75; } }
  .fx-spin  { animation: pep-spin 1.5s linear infinite; }
  .fx-shake { animation: pep-shake 2s ease-out infinite; }
  .fx-pulse { animation: pep-pulse 1.6s ease-in-out infinite; }

  /* mode buttons: theme look, every part overridable with appearance.chips or --pep-chip-* */
  .modes { display: flex; flex-wrap: wrap; gap: 10px; padding: 12px 4px 4px; }
  .modes[hidden] { display: none; }
  .chip { display: inline-flex; align-items: center; justify-content: center; gap: 8px; box-sizing: border-box;
          min-height: var(--pep-chip-height, 40px); padding: 0 16px; margin: 0; cursor: pointer; outline-offset: 2px;
          font-family: inherit; font-size: 14px; font-weight: 500; -webkit-tap-highlight-color: transparent;
          border-radius: var(--pep-chip-radius, var(--ha-button-border-radius, 999px));
          border: var(--ha-card-border-width, 1px) solid var(--pep-chip-border, var(--ha-card-border-color, var(--divider-color, transparent)));
          background: var(--pep-chip-bg, var(--ha-card-background, var(--card-background-color, transparent)));
          color: var(--pep-chip-color, var(--primary-text-color));
          box-shadow: var(--pep-chip-shadow, var(--ha-card-box-shadow, none));
          -webkit-backdrop-filter: var(--pep-chip-backdrop, none); backdrop-filter: var(--pep-chip-backdrop, none); }
  .chip.icon-only { padding: 0; width: var(--pep-chip-height, 40px); }
  .chip-icon { --mdc-icon-size: 20px; color: var(--pep-chip-icon, inherit); }
  .chip.active { background: var(--pep-chip-active-bg, var(--pep-chip-bg, var(--ha-card-background, var(--card-background-color, transparent))));
                 color: var(--pep-chip-active-color, var(--primary-text-color));
                 border-color: var(--pep-chip-active-border, var(--primary-color)); }
  .chip.active .chip-icon { color: var(--pep-chip-active-icon, var(--primary-color)); }
`;

  // src/utils/overlay.js
  var BLEND_MODES = [
    "normal",
    "multiply",
    "screen",
    "overlay",
    "darken",
    "lighten",
    "color-dodge",
    "color-burn",
    "hard-light",
    "soft-light",
    "difference",
    "exclusion",
    "hue",
    "saturation",
    "color",
    "luminosity"
  ];
  var num = (v, def) => isEmpty(v) || !Number.isFinite(Number(v)) ? def : Number(v);
  var shift = (v, k) => typeof v === "string" && v.trim().endsWith("%") ? `${parseFloat(v) || 0}%` : `${(parseFloat(v) || 0) * k}px`;
  function styleOverlay(img, o, k = 1) {
    const s = img.style;
    s.setProperty("--pep-overlay-opacity", String(Math.min(1, Math.max(0, num(o.opacity, 1)))));
    s.mixBlendMode = o.blend || "normal";
    s.objectFit = o.fit || "cover";
    s.filter = o.filter || "";
    const scale = num(o.scale, 1);
    s.transform = `translate(${shift(o.x, k)}, ${shift(o.y, k)}) rotate(${num(o.rotation, 0)}deg) scale(${scale * num(o.stretch_x, 1)}, ${scale * num(o.stretch_y, 1)})`;
  }

  // src/card/card.js
  var ELEMENT_TYPES = { spot: Spot, label: Label, group: Group };
  var PictureElementsPro = class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this._items = [];
      this._index = /* @__PURE__ */ new Map();
      this._seen = /* @__PURE__ */ new Map();
      this._warned = /* @__PURE__ */ new Set();
      this._k = 1;
      this._W = 0;
      this._H = 0;
      this._modeId = null;
      this._hass = null;
      this._ro = null;
      this._dirty = false;
      this._reindex = false;
      this._ready = false;
      this._mediaUrls = /* @__PURE__ */ new Map();
    }
    static getStubConfig() {
      return { image: { day: "/local/floorplan.png" }, elements: [] };
    }
    static async getConfigElement() {
      await loadHaComponents();
      return document.createElement(EDITOR_TAG);
    }
    setConfig(config) {
      if (!config || !isObj(config.image) || !config.image.day) {
        throw new Error("image.day is required (URL, /local/... or media-source://...)");
      }
      if (config.elements === void 0) config = { ...config, elements: [] };
      if (!Array.isArray(config.elements)) throw new Error("elements must be a list");
      const again = !!this._cfg;
      const size = config.image.size || (again && this._W && this._cfg.image.day === config.image.day ? [this._W, this._H] : null);
      this._cfg = config;
      this._scale = Number(config.scale) > 0 ? Number(config.scale) : 1;
      this._noModes = config.modes === false;
      this._modes = this._noModes ? [] : Array.isArray(config.modes) && config.modes.length ? config.modes : DEFAULT_MODES;
      this._colors = { ...DEFAULT_COLORS, ...config.colors || {} };
      this._storageKey = "pep:" + (config.storage_key || `${location.pathname}:${hash(String(config.image.day))}`);
      let saved = null;
      try {
        saved = localStorage.getItem(this._storageKey);
      } catch (e) {
      }
      const valid = (id) => id && this._modes.some((m) => m.id === id);
      const def = valid(config.default_mode) ? config.default_mode : null;
      if (this._noModes || saved === "") this._modeId = null;
      else this._modeId = saved !== null && valid(saved) ? saved : def;
      this._W = 0;
      this._imagesStarted = false;
      this._renderShell();
      this._stage.classList.toggle("still", again);
      if (this._hass) {
        this._imagesStarted = true;
        this._loadImages();
      }
      if (Array.isArray(size) && size.length === 2) this._init(Number(size[0]), Number(size[1]));
    }
    _renderShell() {
      const root = this.shadowRoot;
      root.innerHTML = "";
      h("style", null, root).textContent = STYLES;
      this._card = h("ha-card", null, root);
      this._wrap = h("div", "wrap", this._card);
      this._stage = h("div", "stage", this._wrap);
      this._layer = h("div", "layer", this._stage);
      clearTimeout(this._bgTimer);
      this._bgs = /* @__PURE__ */ new Map();
      this._bgSrc = this._bgSources();
      this._bgCurrent = null;
      this._ovCurrent = null;
      this._z = 0;
      this._night = false;
      this._chips = h("div", "modes", root);
      if (this._cfg.image.fade !== void 0) this.style.setProperty("--pep-fade", this._cfg.image.fade + "ms");
      this._applyAppearance();
      root.addEventListener("keydown", (e) => {
        if (e.key === "Tab") this._card.classList.add("kbd");
      });
      root.addEventListener("pointerdown", () => this._card.classList.remove("kbd"));
      this._renderChips();
      this._wrap.style.minHeight = "120px";
    }
    _applyAppearance() {
      (this._appVars || []).forEach((v) => this.style.removeProperty(v));
      this._appVars = [];
      const set = (name, value) => {
        this.style.setProperty(name, value);
        this._appVars.push(name);
      };
      const ap = this._cfg.appearance || {};
      for (const [group, map] of Object.entries(APPEARANCE_VARS)) {
        for (const [key, cssVar] of Object.entries(map)) {
          const v = ap[group] && ap[group][key];
          if (v !== void 0 && v !== null) set(cssVar, key.endsWith("icon_color") ? cssColor(String(v)) : String(v));
        }
      }
      if (this._cfg.glow_opacity !== void 0) set("--pep-glow", Math.round(this._cfg.glow_opacity * 100) + "%");
    }
    // a button can hold an icon, a text or both; the bar disappears when there is nothing to show
    _renderChips() {
      this._chips.innerHTML = "";
      const show = this._cfg.mode_bar !== false && !this._noModes && this._modes.length > 0;
      this._chips.hidden = !show;
      if (!show) return;
      for (const m of this._modes) {
        const active = m.id === this._modeId;
        const label = m.name === void 0 ? m.icon ? "" : m.id : m.name || "";
        const b = h("button", "chip" + (active ? " active" : "") + (label ? "" : " icon-only"), this._chips);
        b.type = "button";
        b.setAttribute("aria-pressed", String(active));
        b.setAttribute("aria-label", label || m.id);
        if (m.icon) {
          h("ha-icon", "chip-icon", b).setAttribute("icon", m.icon);
          if (m.icon_color) b.style.setProperty("--pep-chip-icon", cssColor(m.icon_color));
          if (m.icon_color_active) b.style.setProperty("--pep-chip-active-icon", cssColor(m.icon_color_active));
        }
        if (label) h("span", "chip-label", b).textContent = label;
        b.addEventListener("click", () => this._setMode(m.id === this._modeId ? null : m.id));
      }
    }
    _setMode(id) {
      this._modeId = id;
      try {
        localStorage.setItem(this._storageKey, id || "");
      } catch (e) {
      }
      this._renderChips();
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
      this._unit = W / REF_WIDTH;
      const iconPx = ICON_PX * this._unit * this._scale;
      this._stage.style.width = W + "px";
      this._stage.style.height = H + "px";
      this._stage.style.setProperty("--icon", iconPx + "px");
      this._stage.style.setProperty("--box", iconPx * 1.6667 + "px");
      this._stage.style.setProperty("--pep-min", MIN_FONT_PX + "px");
      this._stage.style.setProperty("--pep-hit", MIN_HIT_PX + "px");
      this._layer.innerHTML = "";
      this._items = this._cfg.elements.map((el, i) => this._build(el, {}, `elements[${i}]`));
      (this._cfg.corners || []).forEach((c, i) => {
        try {
          this._items.push(new Corner(this, c));
        } catch (e) {
          throw new Error(`corners[${i}]: ${e.message}`);
        }
      });
      this._items.forEach((it) => this._layer.appendChild(it.el));
      this._index = /* @__PURE__ */ new Map();
      this._seen = /* @__PURE__ */ new Map();
      this._ready = false;
      this._observe();
      this._onResize();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
        this._dirty = true;
        this._updateAll(false);
      });
      if (this._hass) {
        this._updateNight();
        this._updateAll(true);
      }
    }
    _build(cfg, opts2, where) {
      const Ctor = ELEMENT_TYPES[cfg.type || "spot"];
      if (!Ctor) throw new Error(`${where}: unknown type "${cfg.type}" (${Object.keys(ELEMENT_TYPES).join(" | ")})`);
      try {
        return new Ctor(this, normalizeAliases(cfg), opts2);
      } catch (e) {
        throw new Error(`${where}: ${e.message}`);
      }
    }
    // ---- responsive scale -------------------------------------------------------------
    _observe() {
      if (this._ro) this._ro.disconnect();
      if (typeof ResizeObserver === "undefined") return;
      let pending = false;
      this._ro = new ResizeObserver(() => {
        if (pending) return;
        pending = true;
        (window.requestAnimationFrame || setTimeout)(() => {
          pending = false;
          this._onResize();
        });
      });
      this._ro.observe(this._wrap);
    }
    _onResize() {
      if (!this._W) return;
      this._k = (this._wrap.clientWidth || this._W) / this._W;
      this._stage.style.transform = `scale(${this._k})`;
      this._stage.style.setProperty("--pep-k", String(this._k));
      this._wrap.style.minHeight = "";
      this._wrap.style.height = this._H * this._k + "px";
      this._dirty = true;
      if (this._hass) this._updateAll(false);
    }
    connectedCallback() {
      if (this._W) {
        this._observe();
        this._onResize();
      }
    }
    disconnectedCallback() {
      if (this._ro) this._ro.disconnect();
    }
    // ---- state updates ----------------------------------------------------------------
    set hass(hass) {
      this._hass = hass;
      if (!this._cfg) return;
      if (!this._imagesStarted) {
        this._imagesStarted = true;
        this._loadImages();
      }
      this._updateNight();
      this._refreshEntityBgs();
      this._updateAll(false);
    }
    // Home Assistant sends every state change of the house: only the elements that depend on a changed entity are redrawn
    _updateAll(force) {
      if (!this._hass || !this._W) return;
      const mode = this._modeObj();
      const run = (it) => {
        try {
          it.update(mode, force);
        } catch (e) {
          if (!it._failed) {
            it._failed = true;
            console.error(`${TAG}:`, e);
          }
        }
      };
      const first = !this._ready;
      if (force || first) {
        this._ready = true;
        this._dirty = true;
        this._items.forEach(run);
      } else {
        const hit = /* @__PURE__ */ new Set();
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
      this._index = /* @__PURE__ */ new Map();
      this._seen = /* @__PURE__ */ new Map();
      for (const it of this._items) {
        for (const id of it.deps) {
          if (!this._index.has(id)) {
            this._index.set(id, /* @__PURE__ */ new Set());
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
      customElements.whenDefined("ha-state-icon").then(() => this._updateAll(true));
    }
    // corners_symmetric: corner boxes without an explicit size take the size of the largest one
    _syncCorners() {
      if (!this._cfg.corners_symmetric) return;
      const boxes = this._items.filter((i) => i instanceof Corner && !i.fixed && i.visible).map((i) => i.pos);
      boxes.forEach((b) => {
        b.style.width = "";
        b.style.height = "";
      });
      if (boxes.length < 2) return;
      const w = Math.max(...boxes.map((b) => b.offsetWidth));
      const hh = Math.max(...boxes.map((b) => b.offsetHeight));
      boxes.forEach((b) => {
        b.style.width = w + "px";
        b.style.height = hh + "px";
      });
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
      if (!pic) return "";
      const url = id.startsWith("image.") ? `${pic}${pic.includes("?") ? "&" : "?"}pep=${encodeURIComponent(st.state)}` : pic;
      return typeof this._hass.hassUrl === "function" ? this._hass.hassUrl(url) : url;
    }
    async _resolveUrl(src) {
      const hass = this._hass;
      if (IMAGE_ENTITY_RE.test(src)) return this._entityUrl(src);
      try {
        if (src.startsWith("media-source://")) {
          if (!this._mediaUrls.has(src)) {
            this._mediaUrls.set(src, (await hass.callWS({ type: "media_source/resolve_media", media_content_id: src, expires: 604800 })).url);
          }
          src = this._mediaUrls.get(src);
        }
      } catch (e) {
        console.warn(`${TAG}: could not resolve ${src}`, e);
      }
      return typeof hass.hassUrl === "function" && src.startsWith("/") ? hass.hassUrl(src) : src;
    }
    // ---- backgrounds: the main image (day / night) gives the plan its shape and is always shown;
    // a mode can add its own image (day / night) as an overlay in the same frame
    _bgSources() {
      const src = /* @__PURE__ */ new Map([["main:day", this._cfg.image.day]]);
      if (this._cfg.image.night) src.set("main:night", this._cfg.image.night);
      for (const m of this._modes) {
        if (!m.image || !m.image.day) continue;
        src.set(`m:${m.id}:day`, m.image.day);
        if (m.image.night) src.set(`m:${m.id}:night`, m.image.night);
      }
      return src;
    }
    _mainKey() {
      return this._night && this._cfg.image.night ? "main:night" : "main:day";
    }
    _overlayKey() {
      const m = this._modeObj();
      if (!m || !m.image || !m.image.day) return null;
      return this._night && m.image.night ? `m:${m.id}:night` : `m:${m.id}:day`;
    }
    _layerFor(key) {
      let L = this._bgs.get(key);
      if (!L) {
        const img = h("img");
        img.className = "bg";
        img.alt = "";
        const mode = this._modes.find((m) => key === `m:${m.id}:day` || key === `m:${m.id}:night`);
        if (mode) {
          img.classList.add("overlay");
          styleOverlay(img, mode.image);
        }
        img.draggable = false;
        img.dataset.bg = key;
        this._stage.insertBefore(img, this._layer);
        const src = this._bgSrc.get(key);
        L = { img, ready: null, url: "", entity: IMAGE_ENTITY_RE.test(src) ? src : null };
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
          try {
            await L.img.decode();
          } catch (e) {
          }
          return L;
        });
      }
      return L.ready;
    }
    _applyBg() {
      if (!this._hass || !this._bgSrc) return void 0;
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
      L.img.classList.add("on");
      const fade = this._cfg.image.fade !== void 0 ? this._cfg.image.fade : 600;
      clearTimeout(this._bgTimer);
      this._bgTimer = setTimeout(() => {
        for (const [k, l] of bgs) if (k.startsWith("main:") && k !== this._bgCurrent) l.img.classList.remove("on");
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
      for (const [k, l] of bgs) if (k.startsWith("m:")) l.img.classList.toggle("on", k === key);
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
      const L = this._layerFor("main:day");
      L.img.onload = () => {
        if (this._bgs.get("main:day") !== L) return;
        const w = L.img.naturalWidth;
        const hh = L.img.naturalHeight;
        if (!(w > 0) || w === this._W && hh === this._H) return;
        try {
          this._init(w, hh);
        } catch (e) {
          this._fail(e);
        }
      };
      L.img.onerror = () => L.entity ? this._warnOnce(`cannot load the image of ${cfg.day}`) : this._fail(new Error(`cannot load the image: ${cfg.day}`));
      L.ready = this._resolveUrl(cfg.day).then((url) => {
        L.url = url;
        if (url) L.img.src = url;
        return L;
      });
      await L.ready;
      if (cfg.night) this._ensureBg("main:night");
      const stage = this._stage;
      await this._applyBg();
      setTimeout(() => stage.classList.remove("still"), 100);
    }
    _fail(e) {
      console.error(`${TAG}:`, e);
      const box = h("div", null, this._wrap);
      box.style.cssText = "position:relative;padding:12px;color:#ff8a80;font:13px monospace";
      box.textContent = `${TAG}: ${e.message}`;
    }
    // ---- actions ----------------------------------------------------------------------
    _bind(el, getAct) {
      bindActions(el, getAct, (a) => this._runAction(a));
    }
    _runAction(a) {
      fireAction(this, a);
    }
    getCardSize() {
      return this._W ? Math.ceil(this._H * this._k / 50) + 2 : 6;
    }
    getGridOptions() {
      return { columns: 12, min_columns: 6, rows: "auto" };
    }
  };

  // src/editor/fields.js
  function setKey(obj, key, value) {
    if (isEmpty(value)) delete obj[key];
    else obj[key] = value;
  }
  var opts = (list) => list.map((v) => isObj(v) ? v : { value: v, label: v });
  var TEXT = { text: {} };
  var ENTITY = { entity: {} };
  var grid = (...fields) => ({ _grid: fields });
  var flatFields = (fields) => fields.flatMap((f) => f._grid || [f]);
  var toSchema = (fields) => fields.map((f) => f._grid ? { type: "grid", name: "", schema: f._grid.map((g) => ({ name: g.name, selector: g.selector })) } : { name: f.name, selector: f.selector });
  var fld = {
    text: (name, selector = TEXT) => ({ name, selector, get: (n) => n[name], set: (n, v) => setKey(n, name, v) }),
    unit: (name) => ({ name, selector: TEXT, get: (n) => n[name], set: (n, v) => setKey(n, name, parseUnit(v)) }),
    entity: (name) => fld.text(name, ENTITY),
    icon: (name) => fld.text(name, { icon: {} }),
    obj: (name) => ({
      name,
      selector: { object: {} },
      get: (n) => n[name],
      set: (n, v) => {
        if (!isObj(v) || !Object.keys(v).length) delete n[name];
        else n[name] = v;
      }
    }),
    num: (name, o = {}) => ({
      name,
      selector: { number: { min: o.min, max: o.max, step: o.step || 0.05, mode: o.mode || "box" } },
      get: (n) => n[name] !== void 0 ? n[name] : o.def,
      set: (n, v) => {
        if (v === void 0 || v === null || v === "" || Number(v) === o.def) delete n[name];
        else n[name] = Number(v);
      }
    }),
    select: (name, options, def) => ({
      name,
      selector: { select: { mode: "dropdown", options: opts(options) } },
      get: (n) => n[name] === void 0 ? def : String(n[name]),
      set: (n, v) => {
        if (v === def || v === void 0) delete n[name];
        else n[name] = v;
      }
    }),
    bool: (name, def = false) => ({
      name,
      selector: { boolean: {} },
      get: (n) => n[name] === void 0 ? def : !!n[name],
      set: (n, v) => {
        if (!!v === def) delete n[name];
        else n[name] = !!v;
      }
    }),
    multi: (name, options) => ({
      name,
      selector: { select: { multiple: true, mode: "dropdown", options } },
      get: (n) => n[name] || [],
      set: (n, v) => setKey(n, name, v)
    }),
    // glow: default | on (while active) | always | off
    glow: () => ({
      name: "glow",
      selector: { select: { mode: "dropdown", options: opts([
        { value: "default", label: "Default (while active)" },
        { value: "always", label: "Always" },
        { value: "off", label: "Off" }
      ]) } },
      get: (n) => n.glow === void 0 ? "default" : n.glow === false ? "off" : n.glow === true ? "on" : String(n.glow),
      set: (n, v) => {
        if (v === "default") delete n.glow;
        else if (v === "off") n.glow = false;
        else n.glow = v;
      }
    }),
    // state_color on an element: default (follow the card) | on | off
    stateColor: () => ({
      name: "state_color",
      selector: { select: { mode: "dropdown", options: opts([
        { value: "default", label: "Default" },
        { value: "on", label: "Colour by state" },
        { value: "off", label: "Neutral colour" }
      ]) } },
      get: (n) => n.state_color === void 0 ? "default" : n.state_color === false ? "off" : "on",
      set: (n, v) => {
        if (v === "default") delete n.state_color;
        else n.state_color = v === "on";
      }
    }),
    nested: (parent, name, parse) => ({
      name: `${parent}_${name}`,
      selector: TEXT,
      get: (n) => (n[parent] || {})[name],
      set: (n, v) => {
        const p = n[parent] || {};
        setKey(p, name, parse ? parse(v) : v);
        if (Object.keys(p).length) n[parent] = p;
        else delete n[parent];
      }
    }),
    // tap / hold / double tap: default | none | more-info | toggle | navigate (+ whatever was set in YAML)
    action: (node, key) => {
      const cur = node[key] && node[key].action;
      const list = ["default", "none", "more-info", "toggle", "navigate"];
      const options = opts(list);
      if (cur && !list.includes(cur)) options.push({ value: "__keep", label: `${cur} (set in YAML)` });
      return {
        name: key,
        selector: { select: { mode: "dropdown", options } },
        get: (n) => {
          const a = n[key] && n[key].action;
          return !a ? "default" : list.includes(a) ? a : "__keep";
        },
        set: (n, v) => {
          if (v === "__keep" || v === void 0) return;
          if (v === "default") {
            delete n[key];
            return;
          }
          const ta = { ...n[key] || {}, action: v };
          if (v !== "navigate") delete ta.navigation_path;
          n[key] = ta;
        }
      };
    },
    path: (key) => ({
      name: `${key}_path`,
      selector: TEXT,
      get: (n) => n[key] && n[key].navigation_path,
      set: (n, v) => {
        if (n[key] && n[key].action === "navigate") setKey(n[key], "navigation_path", v);
      }
    })
  };
  function imageFields(key, box) {
    const cur = (n) => {
      const o = box(n);
      return o ? o[key] : void 0;
    };
    return [
      {
        name: `${key}_media`,
        sync: true,
        selector: { media: { accept: ["image/*"] } },
        get: (n) => {
          const v = cur(n);
          return v && !IMAGE_ENTITY_RE.test(v) ? { media_content_id: v, media_content_type: "" } : void 0;
        },
        set: (n, v, d) => {
          const o = box(n, true);
          const prev = o[key];
          const ent = d[`${key}_entity`];
          const media = v && v.media_content_id;
          let next = prev;
          if (ent && ent !== prev) next = ent;
          else if (media && media !== prev) next = media;
          else if (!ent && !media) next = void 0;
          setKey(o, key, next);
        }
      },
      {
        name: `${key}_entity`,
        sync: true,
        selector: { entity: { domain: ["camera", "image"] } },
        get: (n) => {
          const v = cur(n);
          return v && IMAGE_ENTITY_RE.test(v) ? v : void 0;
        },
        set: () => {
        }
      }
    ];
  }

  // src/editor/styles.js
  var EDITOR_CSS = `
  :host { display: block; }
  details { border: 1px solid var(--divider-color); border-radius: 12px; margin: 0 0 10px;
            background: var(--card-background-color, transparent); }
  summary { cursor: pointer; list-style: none; display: flex; align-items: center; gap: 8px;
            padding: 12px 14px; font-weight: 500; }
  summary::-webkit-details-marker { display: none; }
  summary::before { content: '▸'; display: inline-block; transition: transform .15s; }
  details[open] > summary::before { transform: rotate(90deg); }
  summary ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); flex: none; }
  .body { padding: 2px 14px 14px; }
  .hint { color: var(--secondary-text-color); font-size: 12px; margin: 4px 0 10px; }
  .toolbar { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 2px; }
  button.btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px;
               border: 1px solid var(--divider-color); background: transparent; color: var(--primary-text-color);
               font: inherit; font-size: 13px; cursor: pointer; }
  button.btn ha-icon { --mdc-icon-size: 18px; }
  button.btn:hover { background: var(--secondary-background-color); }
  button.btn.danger { color: var(--error-color, #db4437); }
  button.btn.tool { padding: 2px 6px; border-color: transparent; }
  button.btn.tool.on { color: var(--primary-color); background: var(--secondary-background-color); }
  button.btn:disabled { opacity: .35; cursor: default; background: transparent; }
  .history .sep { width: 10px; }
  .history { position: sticky; top: 0; z-index: 5; display: flex; justify-content: flex-end; gap: 4px; padding: 4px 0 8px;
             background: var(--ha-card-background, var(--card-background-color, transparent)); }
  .history button.btn { padding: 6px 10px; border-color: var(--divider-color); }
  .item { margin: 8px 0; }
  .item.sel { border-color: var(--primary-color); }
  .item > summary { padding: 8px 10px; font-weight: 400; min-height: 24px; }
  .item .title { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .item .tools { display: flex; gap: 0; }
  .item .children { margin-top: 8px; padding-left: 10px; border-left: 2px solid var(--divider-color); }
  .sub { margin: 10px 0 0; border-style: dashed; }
  .sub > summary { padding: 8px 12px; font-size: 14px; }
  .steprow { display: flex; align-items: center; gap: 4px; }
  .steprow ha-form { flex: 1; }
  .plan { position: relative; user-select: none; -webkit-user-select: none; }
  .plan img { width: 100%; display: block; border-radius: 8px; }
  .ovprev { position: relative; overflow: hidden; border-radius: 8px; isolation: isolate; margin: 10px 0; }
  .ovprev img { display: block; width: 100%; }
  .ovprev .ov { position: absolute; inset: 0; height: 100%; opacity: var(--pep-overlay-opacity, 1); }
  .marker { position: absolute; width: 24px; height: 24px; margin: -12px 0 0 -12px; border-radius: 50%; box-sizing: border-box;
            background: var(--primary-color); color: #fff; border: 2px solid #fff; font-size: 11px; line-height: 20px;
            text-align: center; cursor: grab; touch-action: none; box-shadow: 0 1px 4px rgba(0,0,0,.5); }
  .marker.sel { background: var(--accent-color, #ff9800); z-index: 2; transform: scale(1.25); }
  .marker.drag { cursor: grabbing; }
  .readout { font-size: 12px; color: var(--secondary-text-color); margin-top: 6px; min-height: 16px; }
`;

  // src/editor/undo.js
  var withUndo = (Base) => class extends Base {
    // one history step per batch of edits sent to Home Assistant
    _pushHistory() {
      const snap = JSON.stringify(this._config);
      if (snap === this._hist[this._hi]) return;
      this._hist.splice(this._hi + 1);
      this._hist.push(snap);
      if (this._hist.length > 60) this._hist.shift();
      this._hi = this._hist.length - 1;
      this._updateHistory();
    }
    _updateHistory() {
      if (!this._undoBtn) return;
      this._undoBtn.disabled = !(this._hi > 0 || this._emitTimer);
      this._redoBtn.disabled = this._hi >= this._hist.length - 1 || !!this._emitTimer;
    }
    _step(delta) {
      if (this._emitTimer) this._flush();
      const j = this._hi + delta;
      if (j < 0 || j >= this._hist.length) return;
      this._hi = j;
      this._config = JSON.parse(this._hist[j]);
      this._sel = null;
      this._renderAll();
      this._flush(true);
    }
    // Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z (or Ctrl+Y) redoes; text fields and code editors keep their own undo
    _key(ev) {
      if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.defaultPrevented || !this.isConnected) return;
      const k = ev.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      const editable = (n) => n.nodeType === 1 && (["INPUT", "TEXTAREA", "SELECT"].includes(n.tagName) || n.isContentEditable || n.classList && n.classList.contains("cm-editor") || n.localName === "ha-code-editor");
      if (ev.composedPath().some(editable)) return;
      ev.preventDefault();
      this._step(k === "y" || ev.shiftKey ? 1 : -1);
    }
  };

  // src/editor/steps.js
  var withSteps = (Base) => class extends Base {
    // colour scale + custom steps of an object (a mode, a spot or a label)
    _colorSteps(parent, obj, hint) {
      parent.append(this._form([
        { name: "color_scale", selector: { select: { mode: "dropdown", options: opts([
          { value: "default", label: "Default for this content" },
          { value: "power", label: "Power (W)" },
          { value: "temp", label: "Temperature (°C)" }
        ]) } } }
      ], { color_scale: obj.color_scale || "default" }, (d) => {
        if (!d.color_scale || d.color_scale === "default") delete obj.color_scale;
        else obj.color_scale = d.color_scale;
        this._emit();
      }, { color_scale: "Colour scale" }, { color_scale: hint }));
      this._stepsEditor(parent, obj);
    }
    // custom steps: [[below, colour], ..., colour above the last one]
    _stepsEditor(parent, obj) {
      const box = h("div", "steps", parent);
      const s0 = Array.isArray(obj.steps) ? obj.steps : [];
      const st = { rows: s0.filter(Array.isArray).map((r) => [r[0], r[1]]), last: s0.find((x) => !Array.isArray(x)) || "" };
      const write = () => {
        const arr = [...st.rows];
        if (st.last) arr.push(st.last);
        if (!arr.length) delete obj.steps;
        else obj.steps = arr;
        this._emit();
      };
      const load = (name) => {
        const p = clone(STEP_PRESETS[name]);
        st.rows = p.filter(Array.isArray);
        st.last = p.find((x) => !Array.isArray(x)) || "";
        write();
        draw();
      };
      const draw = () => {
        box.replaceChildren();
        h("div", "hint", box).textContent = "Custom steps override the colour scale. A value gets the colour of the first step it is below; list them from low to high.";
        st.rows.forEach((row, i) => {
          const line = h("div", "steprow", box);
          line.append(
            this._form(
              [{ type: "grid", name: "", schema: [
                { name: "below", selector: { number: { mode: "box" } } },
                { name: "color", selector: TEXT }
              ] }],
              { below: row[0], color: row[1] },
              (d) => {
                row[0] = d.below === void 0 || d.below === "" ? 0 : Number(d.below);
                row[1] = d.color || "";
                write();
              },
              { below: "Below", color: "Colour" }
            ),
            this._btn("", "mdi:delete", () => {
              st.rows.splice(i, 1);
              write();
              draw();
            }, "tool danger")
          );
        });
        if (st.rows.length || st.last) {
          box.append(this._form(
            [{ name: "last", selector: TEXT }],
            { last: st.last },
            (d) => {
              st.last = d.last || "";
              write();
            },
            { last: "Colour above the last step" }
          ));
        }
        const bar = h("div", "toolbar", box);
        bar.append(
          this._btn("Add step", "mdi:plus", () => {
            const lastN = st.rows.length ? Number(st.rows[st.rows.length - 1][0]) + 10 : 10;
            st.rows.push([lastN, ""]);
            write();
            draw();
          }),
          this._btn("Start from power", "mdi:flash", () => load("power")),
          this._btn("Start from temperature", "mdi:thermometer", () => load("temp"))
        );
        if (st.rows.length || st.last) {
          bar.append(this._btn("Remove steps", "mdi:close", () => {
            st.rows = [];
            st.last = "";
            write();
            draw();
          }, "danger"));
        }
      };
      draw();
    }
  };

  // src/editor/sections/image.js
  var withImage = (Base) => class extends Base {
    _buildImage(body) {
      const box = (n) => n.image;
      if (!this._config.image) this._config.image = {};
      body.append(this._fieldsForm([
        ...imageFields("day", box),
        ...imageFields("night", box),
        { ...fld.nested("image", "night_when"), selector: ENTITY }
      ], this._config, () => {
        this._emit();
        this._loadPlanImage();
      }, {
        day_media: "Day image",
        day_entity: "or a camera / image entity",
        night_media: "Night image (optional)",
        night_entity: "or a camera / image entity",
        image_night_when: "Show the night image when this entity is on"
      }, {
        day_media: "Pick a file from the media browser or type a URL, /local/file.png, media-source://…",
        day_entity: "The picture of a camera or image entity is used as the plan",
        image_night_when: "A binary_sensor, input_boolean or sun.sun (below_horizon)"
      }));
    }
  };

  // src/editor/sections/general.js
  var withGeneral = (Base) => class extends Base {
    _buildGeneral(body) {
      const c = this._config;
      body.append(this._fieldsForm([
        fld.num("scale", { min: 0.2, max: 5, step: 0.05, def: 1 }),
        grid(fld.glow(), fld.num("glow_opacity", { min: 0, max: 1, step: 0.05, def: GLOW_DEFAULT, mode: "slider" })),
        fld.bool("state_color", true),
        grid(fld.nested("colors", "on"), fld.nested("colors", "off")),
        fld.nested("colors", "unavailable")
      ], c, () => this._emit(), {
        scale: "Size of icons and texts (1 = default)",
        glow: "Glow",
        glow_opacity: "Glow opacity",
        state_color: "Colour icons by state",
        colors_on: "Icon colour: on",
        colors_off: "Icon colour: off",
        colors_unavailable: "Icon colour: unavailable"
      }, {
        scale: "1 keeps the default size, 1.5 is 50% bigger, 0.8 is smaller",
        colors_on: "Empty = from the theme",
        colors_off: "Empty = from the theme",
        colors_unavailable: "grey, amber, primary, #hex or var(--x)"
      }));
      this._sub(body, "general:adv", "mdi:cog-outline", "Advanced", (b) => {
        b.append(this._fieldsForm([fld.obj("appearance"), fld.text("storage_key")], c, () => this._emit(), {
          appearance: "Appearance (glass, box, corner, chips)",
          storage_key: "Storage key"
        }, {
          appearance: "Colours, borders, radius… of glass, boxes and mode buttons. See the README.",
          storage_key: "Where the selected mode is remembered. Change it only if two cards share the same image."
        }));
      });
    }
  };

  // src/editor/sections/modes.js
  var withModes = (Base) => class extends Base {
    _buildModes(body) {
      const c = this._config;
      body.append(this._form([
        { name: "kind", selector: { select: { mode: "dropdown", options: opts([
          { value: "default", label: "Default: Lights · Temperature · Energy" },
          { value: "custom", label: "Custom modes" },
          { value: "none", label: "No modes (spots always show their icon)" }
        ]) } } }
      ], { kind: this._modeKind() }, (d) => {
        if (d.kind === this._modeKind()) return;
        if (this._modeKind() === "custom") this._lastModes = c.modes;
        if (d.kind === "default") delete c.modes;
        else if (d.kind === "none") c.modes = false;
        else c.modes = this._lastModes || clone(DEFAULT_MODES);
        this._emit();
        this._refresh("modes");
        this._refresh("elements");
      }, { kind: "Modes" }));
      if (this._modeKind() === "custom") {
        c.modes.forEach((m, i) => body.append(this._modeItem(m, i)));
        h("div", "toolbar", body).append(this._btn("Add mode", "mdi:plus", () => {
          c.modes.push({ id: `mode${c.modes.length + 1}`, name: "New mode", content: "icon" });
          this._emit();
          this._refresh("modes");
          this._refresh("elements");
        }));
        h("div", "hint", body).textContent = 'A button can have an icon, a name or both. "Spots show" is icon, power, temp or any field name you use in your spots (e.g. humidity).';
      }
      this._dmBox = h("div", null, body);
      this._renderDefaultMode();
    }
    _renderDefaultMode() {
      if (!this._dmBox || !this._dmBox.isConnected) return;
      this._dmBox.replaceChildren();
      const c = this._config;
      if (this._modeKind() === "none") return;
      this._dmBox.append(this._form([
        { name: "default_mode", selector: { select: { mode: "dropdown", options: opts([{ value: "none", label: "None" }, ...this._modeIds()]) } } },
        { name: "mode_bar", selector: { boolean: {} } }
      ], { default_mode: c.default_mode || "none", mode_bar: c.mode_bar !== false }, (d) => {
        if (d.default_mode === "none") delete c.default_mode;
        else c.default_mode = d.default_mode;
        if (d.mode_bar === false) c.mode_bar = false;
        else delete c.mode_bar;
        this._emit();
      }, { default_mode: "Mode selected at start", mode_bar: "Show the mode buttons" }));
    }
    // the mode ids feed the "only in these modes" lists and the default-mode list
    _modesChanged() {
      this._later("modes", () => {
        this._renderDefaultMode();
        this._refresh("elements");
      });
    }
    _modeItem(m, i) {
      const c = this._config;
      const label = () => `${m.name || ""} (${m.id || "?"})`.trim();
      return this._item({
        key: "m" + i,
        icon: m.icon || "mdi:gesture-tap-button",
        title: label,
        node: m,
        list: c.modes,
        i,
        redraw: () => {
          this._refresh("modes");
          this._refresh("elements");
        },
        onDelete: () => {
          if (!c.modes.length) delete c.modes;
        },
        applied: () => {
          this._emit();
          this._modesChanged();
        },
        build: (body, api) => {
          body.append(this._fieldsForm([
            grid(fld.text("id"), fld.text("name")),
            fld.icon("icon"),
            grid(fld.text("icon_color"), fld.text("icon_color_active")),
            grid(fld.text("content"), fld.select("as", ["auto", "icon", "text"], "auto"))
          ], m, () => {
            this._emit();
            api.t.textContent = label();
            this._modesChanged();
          }, {
            id: "Id",
            name: "Button text",
            icon: "Button icon",
            icon_color: "Icon colour",
            icon_color_active: "Icon colour when active",
            content: "Spots show",
            as: "Shown as"
          }, {
            icon_color: "grey, amber, primary, #hex or var(--x)",
            content: "icon, power, temp or a field name"
          }));
          this._sub(body, `m${i}:img`, "mdi:layers-outline", "Overlay image", (b, a) => this._overlayEditor(b, a, m));
          this._sub(body, `m${i}:adv`, "mdi:cog-outline", "Advanced", (b) => this._colorSteps(b, m, "The colour of the values shown by this mode"));
        }
      }).d;
    }
    // the image of a mode: files, live preview and adjustments
    _overlayEditor(parent, api, m) {
      const box = (n, create) => {
        if (!n.image && create) n.image = {};
        return n.image;
      };
      const has = !!(m.image && m.image.day);
      let refresh = () => {
      };
      parent.append(this._fieldsForm([...imageFields("day", box), ...imageFields("night", box)], m, () => {
        if (m.image && !m.image.day && !m.image.night) delete m.image;
        this._emit();
        if (has !== !!(m.image && m.image.day)) api.rebuild();
        else refresh();
      }, {
        day_media: "Image (day)",
        day_entity: "or a camera / image entity",
        night_media: "Image (night, optional)",
        night_entity: "or a camera / image entity"
      }, {
        day_media: "Placed over the main image while this mode is selected. The main image keeps giving the plan its shape.",
        night_media: "Needs the night entity set in the Image section. It uses the same adjustments."
      }));
      if (!has) return;
      const view = h("div", "ovprev", parent);
      const base = h("img", null, view);
      const over = h("img", "ov", view);
      base.alt = over.alt = "";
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
      base.addEventListener("load", () => refresh());
      refresh();
      const slider = (name, min, max, step, def) => fld.num(name, { min, max, step, def, mode: "slider" });
      const pos = (name) => typeof m.image[name] === "number" ? fld.unit(name) : {
        ...slider(name, -100, 100, 0.5, 0),
        get: (n) => parseFloat(n[name]) || 0,
        set: (n, v) => setKey(n, name, Number(v) ? `${Number(v)}%` : void 0)
      };
      const label = (v) => v[0].toUpperCase() + v.slice(1).replace("-", " ");
      parent.append(this._fieldsForm([
        slider("opacity", 0, 1, 0.01, 1),
        grid(
          fld.select("blend", BLEND_MODES.map((v) => ({ value: v, label: label(v) })), "normal"),
          fld.select("fit", [
            { value: "cover", label: "Fill the plan (crop)" },
            { value: "contain", label: "Whole image" },
            { value: "fill", label: "Stretch" }
          ], "cover")
        ),
        slider("scale", 0.1, 3, 0.01, 1),
        grid(slider("stretch_x", 0.1, 3, 0.01, 1), slider("stretch_y", 0.1, 3, 0.01, 1)),
        slider("rotation", -180, 180, 1, 0),
        grid(pos("x"), pos("y")),
        fld.text("filter")
      ], m.image, () => {
        this._emit();
        refresh();
      }, {
        opacity: "Opacity",
        blend: "Blend with the main image",
        fit: "Fit",
        scale: "Scale",
        stretch_x: "Horizontal stretch",
        stretch_y: "Vertical stretch",
        rotation: "Rotation (°)",
        x: `Horizontal position${typeof m.image.x === "number" ? " (px or %)" : " (%)"}`,
        y: `Vertical position${typeof m.image.y === "number" ? " (px or %)" : " (%)"}`,
        filter: "CSS filter"
      }, {
        fit: "Only matters when its shape differs from the main image",
        filter: "e.g. brightness(1.2) saturate(0.5) blur(2px)"
      }));
      h("div", "toolbar", parent).append(this._btn("Reset adjustments", "mdi:restore", () => {
        ["opacity", "blend", "fit", "scale", "stretch_x", "stretch_y", "rotation", "x", "y", "filter"].forEach((k) => delete m.image[k]);
        this._emit();
        api.rebuild();
      }));
    }
  };

  // src/editor/sections/elements.js
  function whenParts(rule) {
    const w = rule.when;
    const list = (v) => [].concat(v).map(normState).join(", ");
    if (w === void 0) return { entity: "", state: "" };
    if (isScalar(w)) return { entity: "", state: normState(w) };
    if (Array.isArray(w) && w.every(isScalar)) return { entity: "", state: list(w) };
    if (isObj(w) && Object.keys(w).every((k) => k === "entity" || k === "state")) {
      return { entity: w.entity || "", state: w.state === void 0 ? "" : list(w.state) };
    }
    return null;
  }
  function writeWhen(rule, entity, stateText) {
    const list = String(stateText || "").split(",").map((s) => s.trim()).filter(Boolean);
    const val = list.length > 1 ? list : list[0];
    if (!entity) {
      if (val === void 0) delete rule.when;
      else rule.when = val;
    } else {
      const w = { entity };
      if (val !== void 0) w.state = val;
      rule.when = w;
    }
  }
  var keyOf = (path) => (path[0] === "corners" ? "c" : "") + path.slice(1).join(".");
  var withElements = (Base) => class extends Base {
    _node(path) {
      let node = this._config[path[0]][path[1]];
      for (let k = 2; k < path.length; k++) node = node.children[path[k]];
      return node;
    }
    _list(path) {
      return path.length === 2 ? this._config[path[0]] : this._node(path.slice(0, -1)).children;
    }
    _buildElements(body) {
      this._elementList(body, this._config.elements, ["elements"], null);
      h("div", "hint", body).textContent = "Click a plan marker below to select an element, drag it (or click the plan) to place it.";
    }
    _elementList(container, list, base, owner) {
      list.forEach((node, i) => container.append(this._elementItem(node, [...base, i])));
      const sectionKey = base[0];
      const add = (node) => {
        if (owner) owner.children = owner.children || [];
        list.push(node);
        const k = keyOf([...base, list.length - 1]);
        this._sel = sectionKey === "elements" ? k : null;
        this._open.add(k);
        this._emit();
        this._refresh(sectionKey);
        this._drawMarkers();
      };
      const at = base.length === 1 ? { at: ["50%", "50%"] } : {};
      h("div", "toolbar", container).append(
        this._btn("Spot", "mdi:plus", () => add({ ...at })),
        this._btn("Label", "mdi:plus", () => add({ type: "label", ...at })),
        this._btn("Group", "mdi:plus", () => add({ type: "group", ...at, children: [] }))
      );
    }
    _summary(node, isCorner) {
      const n = (node.children || []).length;
      if (isCorner) return `corner · ${node.name || node.position || "bottom-left"}${node.name ? " (" + (node.position || "bottom-left") + ")" : ""} · ${n} items`;
      const type = node.type || "spot";
      const what = node.name || node.entity || node.light || node.text || node.icon || (type === "group" ? `${n} items` : "…");
      const at = Array.isArray(node.at) ? `  ${node.at[0]}, ${node.at[1]}` : "";
      return `${type} · ${what}${at}`;
    }
    _elementItem(node, path) {
      const key = keyOf(path);
      const isCorner = path[0] === "corners" && path.length === 2;
      const type = node.type || "spot";
      const api = this._item({
        key,
        icon: isCorner ? "mdi:vector-radius" : type === "label" ? "mdi:format-text" : type === "group" ? "mdi:group" : "mdi:map-marker",
        title: () => this._summary(node, isCorner),
        cls: this._sel === key ? " sel" : "",
        node,
        list: this._list(path),
        i: path[path.length - 1],
        copy: true,
        redraw: () => {
          this._sel = null;
          this._refresh(path[0]);
          this._drawMarkers();
        },
        onDelete: () => {
          if (isCorner && !this._config.corners.length) delete this._config.corners;
        },
        applied: () => {
          this._emit();
          this._drawMarkers();
        },
        build: (body, a) => this._buildElementForms(body, node, path, a.t)
      });
      api.d.dataset.path = key;
      if (path[0] === "elements") api.s.addEventListener("click", () => this._select(key));
      return api.d;
    }
    _buildElementForms(body, node, path, title) {
      const key = keyOf(path);
      const isCorner = path[0] === "corners" && path.length === 2;
      const top = path[0] === "elements" && path.length === 2;
      const type = isCorner ? "corner" : node.type || "spot";
      const modeOpts = opts(this._modeIds());
      const changed = (rerender) => () => {
        this._emit();
        title.textContent = this._summary(node, isCorner);
        if (rerender) this._refresh(path[0]);
        this._drawMarkers();
      };
      const labels = {
        type: "Type",
        name: type === "group" || isCorner ? "Name" : "Name (tooltip)",
        x: "X (px or %)",
        y: "Y (px or %)",
        entity: "Entity",
        power: "Power sensor (energy mode)",
        temp: "Temperature sensor (temperature mode)",
        icon: "Icon",
        text: "Fixed text",
        prefix: "Prefix",
        suffix: "Suffix",
        layout: "Layout",
        pitch: "Pitch between centres",
        gap: "Gap",
        position: "Corner",
        width: "Width",
        height: "Height",
        radius: "Rounded corner (radius)",
        scale: "Size (1 = default)",
        glow: "Glow",
        glow_opacity: "Glow opacity",
        color_on: "Colour when on",
        color_off: "Colour when off",
        anim: "Animation",
        state_color: "Colour by state",
        glass: "Glass",
        box: "Box",
        border: "Border",
        padding: "Padding",
        aspect_ratio: "Aspect ratio",
        style: "Extra CSS (style)",
        show_in: "Only in these modes",
        hide_in: "Hidden in these modes",
        always: "Always visible (any mode)",
        tap_action: "On tap",
        hold_action: "On long press",
        double_tap_action: "On double tap",
        tap_action_path: "Tap: path",
        hold_action_path: "Long press: path",
        double_tap_action_path: "Double tap: path",
        icon_off: "Icon when off",
        icon_template: "Icon from the state",
        reserve_space: "Keep the space of hidden items",
        hide_if_empty: "Hide when nothing inside is visible"
      };
      for (const k of this._customKeys()) labels[k] = `${k} (entity of the "${k}" mode)`;
      const helpers = {
        pitch: "Centre-to-centre distance of the children",
        entity: "Shown in the Lights mode",
        name: "Shown in the editor list" + (type === "group" || isCorner ? "" : " and as tooltip"),
        color_on: "grey, amber, primary, #hex or var(--x)",
        icon_template: "e.g. mdi:weather-{state}",
        style: "CSS applied to the element, e.g. font-weight: 700. It never moves the point."
      };
      const main = [];
      if (!isCorner) main.push(fld.select("type", ["spot", "label", "group"], "spot"));
      if (top) {
        main.push(grid(
          {
            name: "x",
            selector: TEXT,
            get: (n) => Array.isArray(n.at) ? n.at[0] : "",
            set: (n, v, d) => {
              if (isEmpty(d.x) && isEmpty(d.y)) delete n.at;
              else n.at = [parseUnit(d.x), parseUnit(d.y)];
            }
          },
          { name: "y", selector: TEXT, get: (n) => Array.isArray(n.at) ? n.at[1] : "", set: () => {
          } }
        ));
      }
      if (type === "spot") {
        main.push(fld.entity("entity"), fld.entity("power"), fld.entity("temp"));
        for (const k of this._customKeys()) main.push(fld.entity(k));
        main.push(fld.icon("icon"), fld.text("name"));
      } else if (type === "label") {
        main.push(fld.entity("entity"), fld.text("text"), grid(fld.text("prefix"), fld.text("suffix")), fld.text("name"));
      } else if (type === "group") {
        main.push(fld.text("name"), fld.select("layout", ["row", "column"], "row"), grid(fld.unit("pitch"), fld.unit("gap")));
      } else {
        main.push(
          grid(fld.select("position", ["bottom-left", "bottom-right", "top-left", "top-right"], "bottom-left"), fld.text("name")),
          grid(fld.select("layout", ["column", "row"], "column"), fld.unit("gap")),
          grid(fld.unit("width"), fld.unit("height")),
          fld.unit("radius")
        );
      }
      const mf = this._fieldsForm(main, node, (d) => changed(!isCorner && d.type !== void 0 && d.type !== type)(), labels, helpers);
      this._elForms[key] = mf;
      body.append(mf);
      this._sub(body, `${key}:style`, "mdi:palette-outline", "Style", (b) => {
        const f = [fld.num("scale", { min: 0.2, max: 5, step: 0.05, def: 1 })];
        if (type === "spot") {
          f.push(
            grid(fld.glow(), fld.num("glow_opacity", { min: 0, max: 1, step: 0.05, def: GLOW_DEFAULT, mode: "slider" })),
            grid(fld.text("color_on"), fld.text("color_off")),
            grid(fld.select("anim", ["none", "spin", "shake", "pulse"], "none"), fld.stateColor())
          );
        }
        if (!isCorner) f.push(grid(fld.select("glass", ["none", "box", "circle"], "none"), fld.text("aspect_ratio")));
        else f.push(fld.text("aspect_ratio"));
        if (type === "label" || type === "group") f.push(grid(fld.bool("box"), fld.bool("border")));
        f.push(fld.text("padding"), fld.obj("style"));
        b.append(this._fieldsForm(f, node, changed(false), labels, helpers));
      });
      if (type === "spot") {
        this._sub(body, `${key}:states`, "mdi:state-machine", "States (on, off, …)", (b) => this._statesEditor(b, node, key));
      }
      this._sub(body, `${key}:vis`, "mdi:eye-outline", type === "spot" || type === "label" ? "Visibility and actions" : "Visibility", (b) => {
        const vis = [fld.multi("show_in", modeOpts), fld.multi("hide_in", modeOpts)];
        if (type === "spot") vis.push(fld.bool("always"));
        const acts = type === "spot" || type === "label" ? ["tap_action", "hold_action", "double_tap_action"] : [];
        for (const a of acts) {
          vis.push(fld.action(node, a));
          if (node[a] && node[a].action === "navigate") vis.push(fld.path(a));
        }
        const before = JSON.stringify(acts.map((a) => node[a] && node[a].action));
        b.append(this._fieldsForm(vis, node, () => {
          this._emit();
          if (JSON.stringify(acts.map((a) => node[a] && node[a].action)) !== before) this._refresh(path[0]);
        }, labels, helpers));
      });
      this._sub(body, `${key}:adv`, "mdi:cog-outline", "Advanced", (b) => {
        if (type === "spot") b.append(this._fieldsForm([fld.icon("icon_off"), fld.text("icon_template")], node, changed(false), labels, helpers));
        if (type === "group") b.append(this._fieldsForm([fld.bool("reserve_space", true), fld.bool("hide_if_empty", true)], node, changed(false), labels, helpers));
        if (isCorner) b.append(this._fieldsForm([fld.bool("hide_if_empty", true)], node, changed(false), labels, helpers));
        if (type === "spot" || type === "label") this._colorSteps(b, node, "The colour of the value this element shows");
        h("div", "hint", b).textContent = "More options (visible_if, custom conditions…) are available in the YAML view of this item.";
      });
      if (type === "group" || isCorner) {
        this._elementList(h("div", "children", body), node.children = node.children || [], path, node);
      }
    }
    // ---- state rules of a spot: "when the state is …  show this icon / colour / animation"
    _statesEditor(parent, node, key) {
      const box = h("div", "states", parent);
      const draw = () => {
        box.replaceChildren();
        (node.states || []).forEach((rule, i) => box.append(this._ruleItem(node, rule, i, `${key}:r${i}`, draw)));
        const add = (when) => {
          (node.states = node.states || []).push(when === void 0 ? {} : { when });
          this._open.add(`${key}:r${node.states.length - 1}`);
          this._emit();
          draw();
        };
        h("div", "toolbar", box).append(
          this._btn("On", "mdi:plus", () => add("on")),
          this._btn("Off", "mdi:plus", () => add("off")),
          this._btn("Unavailable", "mdi:plus", () => add("unavailable")),
          this._btn("Other", "mdi:plus", () => add())
        );
        h("div", "hint", box).textContent = 'The first rule that matches wins. Empty fields keep the default look. To test another entity, pick it in "Check another entity".';
      };
      draw();
    }
    _ruleItem(node, rule, i, key, redraw) {
      const label = () => {
        const p = whenParts(rule);
        const when = p ? `${p.entity ? p.entity + " = " : ""}${p.state || "any state"}` : "advanced condition";
        const eff = [rule.icon, rule.color, rule.anim, rule.hidden ? "hidden" : ""].filter(Boolean).join(" · ");
        return `${when}${eff ? "  →  " + eff : ""}`;
      };
      const api = this._details(null, key, "mdi:state-machine", label(), "item", (body, a) => {
        const parts2 = whenParts(rule);
        const fields = [];
        if (parts2) {
          fields.push(
            { name: "entity", selector: ENTITY, get: () => parts2.entity || void 0, set: () => {
            } },
            { name: "state", selector: TEXT, get: () => parts2.state, set: (r, v, data) => writeWhen(r, data.entity, v) }
          );
        } else {
          h("div", "hint", body).textContent = "This condition is advanced: edit it in the YAML view of the element. Its look can be changed here.";
        }
        fields.push(
          grid(fld.icon("icon"), fld.text("color")),
          grid(fld.select("anim", ["default", "none", "spin", "shake", "pulse"], "default"), fld.glow()),
          fld.bool("hidden")
        );
        const animField = flatFields(fields).find((f) => f.name === "anim");
        animField.get = (r) => r.anim === void 0 ? "default" : r.anim === null ? "none" : String(r.anim);
        animField.set = (r, v) => {
          if (v === "default" || v === void 0) delete r.anim;
          else r.anim = v === "none" ? null : v;
        };
        body.append(this._fieldsForm(fields, rule, () => {
          this._emit();
          a.t.textContent = label();
        }, {
          entity: "Check another entity (optional)",
          state: "When the state is",
          icon: "Icon",
          color: "Colour",
          anim: "Animation",
          glow: "Glow",
          hidden: "Hide the element"
        }, {
          state: "One or more states, separated by commas: on, off, unavailable…",
          color: "grey, amber, primary, #hex or var(--x)"
        }));
      });
      this._tools(api.s, node.states, i, { redraw, onDelete: () => {
        if (!node.states.length) delete node.states;
      } });
      return api.d;
    }
  };

  // src/editor/sections/corners.js
  var withCorners = (Base) => class extends Base {
    _buildCorners(body) {
      const c = this._config;
      body.append(this._fieldsForm([
        fld.bool("corners_symmetric"),
        grid(fld.nested("corners_size", "width", parseUnit), fld.nested("corners_size", "height", parseUnit))
      ], c, () => this._emit(), {
        corners_symmetric: "Same size for all corners",
        corners_size_width: "Width of every corner",
        corners_size_height: "Height of every corner"
      }, {
        corners_size_width: "Optional: px or %",
        corners_size_height: "Optional: px or %"
      }));
      (c.corners || []).forEach((node, i) => body.append(this._elementItem(node, ["corners", i])));
      h("div", "toolbar", body).append(this._btn("Add corner", "mdi:plus", () => {
        const used = (c.corners || []).map((x) => x.position || "bottom-left");
        const free = ["bottom-left", "bottom-right", "top-left", "top-right"].find((p) => !used.includes(p)) || "bottom-left";
        (c.corners = c.corners || []).push({ position: free, children: [] });
        this._open.add("c" + (c.corners.length - 1));
        this._emit();
        this._refresh("corners");
      }));
      h("div", "hint", body).textContent = "Boxes attached to a corner of the plan, for example indoor and outdoor temperature. Add spots, labels or groups inside each one.";
    }
  };

  // src/editor/sections/plan.js
  var withPlan = (Base) => class extends Base {
    _buildPlan(body) {
      h("div", "hint", body).textContent = "Click a marker to select an element, then drag it or click the plan to place it. Positions keep the unit you used (px or %).";
      this._planEl = h("div", "plan", body);
      this._planImg = h("img", null, this._planEl);
      this._planImg.draggable = false;
      this._planSrcFor = null;
      this._planImg.addEventListener("load", () => this._drawMarkers());
      this._planEl.addEventListener("click", (ev) => {
        if (ev.target.classList.contains("marker")) return;
        if (Date.now() < this._ignoreClickUntil) return;
        if (this._sel === null) {
          this._readout("Select an element first.");
          return;
        }
        this._setAt(Number(this._sel.split(".")[0]), this._planPct(ev));
      });
      this._readoutEl = h("div", "readout", body);
      this._loadPlanImage();
    }
    async _loadPlanImage() {
      if (!this._planImg) return;
      const day = this._config.image && this._config.image.day;
      if (!day || this._planSrcFor === day) return;
      if (!this._hass && (day.startsWith("media-source://") || IMAGE_ENTITY_RE.test(day))) return;
      this._planSrcFor = day;
      const url = await this._imageUrl(day);
      if (!url) {
        this._planSrcFor = null;
        return;
      }
      if (this._planSrcFor === day && this._planImg) this._planImg.src = url;
    }
    // the address of an image for the previews of the editor; '' while it is not available
    async _imageUrl(src) {
      const hass = this._hass;
      if (!hass && (src.startsWith("media-source://") || IMAGE_ENTITY_RE.test(src))) return "";
      let url = src;
      if (IMAGE_ENTITY_RE.test(src)) {
        const st = hass.states[src];
        url = st && st.attributes.entity_picture || "";
      } else if (src.startsWith("media-source://")) {
        try {
          url = (await hass.callWS({ type: "media_source/resolve_media", media_content_id: src, expires: 604800 })).url;
        } catch (e) {
          return "";
        }
      }
      return hass && typeof hass.hassUrl === "function" && url.startsWith("/") ? hass.hassUrl(url) : url;
    }
    _readout(text) {
      if (this._readoutEl) this._readoutEl.textContent = text;
    }
    _planPct(ev) {
      const r = this._planEl.getBoundingClientRect();
      const clamp = (v) => Math.min(100, Math.max(0, v));
      return { x: clamp((ev.clientX - r.left) / (r.width || 1) * 100), y: clamp((ev.clientY - r.top) / (r.height || 1) * 100) };
    }
    _drawMarkers() {
      if (!this._planEl || !this._planEl.isConnected) return;
      this._planEl.querySelectorAll(".marker").forEach((m) => m.remove());
      const img = this._planImg;
      const pct = (v, dim) => {
        if (typeof v === "string" && v.trim().endsWith("%")) return parseFloat(v);
        const n = parseFloat(v);
        return isNaN(n) || !dim ? null : n / dim * 100;
      };
      this._config.elements.forEach((node, i) => {
        if (!isObj(node) || !Array.isArray(node.at)) return;
        const x = pct(node.at[0], img.naturalWidth);
        const y = pct(node.at[1], img.naturalHeight);
        if (x === null || y === null) return;
        const m = h("div", "marker" + (this._sel && Number(this._sel.split(".")[0]) === i ? " sel" : ""), this._planEl);
        m.textContent = String(i + 1);
        m.dataset.index = String(i);
        m.title = this._summary(node);
        m.style.left = x + "%";
        m.style.top = y + "%";
        let drag = null;
        m.addEventListener("pointerdown", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          try {
            m.setPointerCapture(ev.pointerId);
          } catch (e) {
          }
          this._select(String(i));
          drag = { moved: false, p: null, x0: ev.clientX, y0: ev.clientY };
        });
        m.addEventListener("pointermove", (ev) => {
          if (!drag) return;
          if (!drag.moved && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 4) return;
          drag.moved = true;
          m.classList.add("drag");
          drag.p = this._planPct(ev);
          m.style.left = drag.p.x + "%";
          m.style.top = drag.p.y + "%";
          this._readout(`${drag.p.x.toFixed(2)}%, ${drag.p.y.toFixed(2)}%`);
        });
        m.addEventListener("pointerup", () => {
          const d = drag;
          drag = null;
          m.classList.remove("drag");
          if (d && d.moved && d.p) {
            this._ignoreClickUntil = Date.now() + 400;
            this._setAt(i, d.p);
          }
        });
        m.addEventListener("pointercancel", () => {
          const wasDragging = !!drag;
          drag = null;
          if (wasDragging) this._drawMarkers();
        });
      });
    }
    // highlight only: never opens a list item and never scrolls
    _select(key) {
      this._sel = key;
      const list = this._sec.elements;
      if (list) list.body.querySelectorAll("details.item").forEach((d) => d.classList.toggle("sel", d.dataset.path === key));
      if (this._planEl && this._planEl.isConnected) {
        const top = Number(key.split(".")[0]);
        this._planEl.querySelectorAll(".marker").forEach((m) => m.classList.toggle("sel", Number(m.dataset.index) === top));
        const node = this._config.elements[top];
        if (node) this._readout(`Selected: ${this._summary(node)}`);
      }
    }
    // writes the position keeping the unit the element already used (px numbers or "%" strings)
    _setAt(index, p) {
      const node = this._config.elements[index];
      if (!node) return;
      const img = this._planImg;
      const orig = Array.isArray(node.at) ? node.at : [];
      const fmt = (v, pctVal, dim) => typeof v === "number" && dim ? Math.round(pctVal * dim / 100) : `${Math.round(pctVal * 100) / 100}%`;
      node.at = [fmt(orig[0], p.x, img.naturalWidth), fmt(orig[1], p.y, img.naturalHeight)];
      this._emit();
      const f = this._elForms[String(index)];
      if (f && f.isConnected) f.data = { ...f.data, x: node.at[0], y: node.at[1] };
      const list = this._sec.elements;
      const title = list && list.body.querySelector(`details.item[data-path="${index}"] > summary .title`);
      if (title) title.textContent = this._summary(node);
      this._drawMarkers();
      this._readout(`${node.at[0]}, ${node.at[1]}`);
    }
  };

  // src/editor/editor.js
  var SECTIONS = [
    ["image", "Image", "mdi:image-outline", "_buildImage"],
    ["general", "General", "mdi:tune-variant", "_buildGeneral"],
    ["modes", "Modes (buttons under the plan)", "mdi:gesture-tap-button", "_buildModes"],
    ["elements", "Elements", "mdi:map-marker-multiple-outline", "_buildElements"],
    ["corners", "Corners", "mdi:vector-radius", "_buildCorners"],
    ["plan", "Plan preview · drag to place", "mdi:cursor-move", "_buildPlan"]
  ];
  var parts = [withUndo, withSteps, withImage, withGeneral, withModes, withElements, withCorners, withPlan];
  var EditorBase = parts.reduce((Base, part) => part(Base), HTMLElement);
  var PictureElementsProEditor = class extends EditorBase {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this._config = null;
      this._hass = null;
      this._sec = {};
      this._elForms = {};
      this._sel = null;
      this._yaml = /* @__PURE__ */ new Set();
      this._open = /* @__PURE__ */ new Set(["sec:image", "sec:elements", "sec:plan"]);
      this._ignoreClickUntil = 0;
      this._emitDelay = 200;
      this._emitTimer = 0;
      this._timers = {};
      this._hist = [];
      this._hi = -1;
      this._cardYaml = false;
      this._onKey = (ev) => this._key(ev);
      loadHaComponents();
    }
    // ----------------------------------------------------------------- HA editor API
    setConfig(config) {
      if (this._emitTimer) return;
      const next = clone(config || {});
      if (this._config && JSON.stringify(next) === JSON.stringify(this._config)) return;
      this._config = next;
      this._pushHistory();
      this._renderAll();
    }
    // forms get `hass` when they are created; Home Assistant sends a new one at every state change of the house
    set hass(hass) {
      const first = !this._hass;
      this._hass = hass;
      if (first) this.shadowRoot.querySelectorAll("ha-form").forEach((f) => {
        f.hass = hass;
      });
      if (this._planImg && !this._planImg.src) this._loadPlanImage();
    }
    connectedCallback() {
      document.addEventListener("keydown", this._onKey);
    }
    disconnectedCallback() {
      document.removeEventListener("keydown", this._onKey);
      if (this._emitTimer) this._flush();
    }
    _emit() {
      if (!this._emitDelay) return this._flush();
      if (this._undoBtn) {
        this._undoBtn.disabled = false;
        this._redoBtn.disabled = true;
      }
      clearTimeout(this._emitTimer);
      this._emitTimer = setTimeout(() => this._flush(), this._emitDelay);
    }
    _flush(keepHistory) {
      clearTimeout(this._emitTimer);
      this._emitTimer = 0;
      if (!keepHistory) this._pushHistory();
      this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: clone(this._config) }, bubbles: true, composed: true }));
    }
    _later(key, fn) {
      if (!this._emitDelay) return fn();
      clearTimeout(this._timers[key]);
      this._timers[key] = setTimeout(fn, this._emitDelay + 100);
    }
    // ----------------------------------------------------------------- building blocks
    _form(schema, data, onChange, labels = {}, helpers = {}) {
      const f = document.createElement("ha-form");
      f.hass = this._hass;
      f.schema = schema;
      f.data = data;
      f.computeLabel = (s) => labels[s.name] || s.name;
      f.computeHelper = (s) => helpers[s.name] || "";
      f.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        onChange(ev.detail.value);
      });
      return f;
    }
    // a form driven by field descriptors: reads from / writes to `node`
    _fieldsForm(fields, node, onChanged, labels, helpers) {
      const flat = flatFields(fields);
      const read = () => Object.fromEntries(flat.map((f) => [f.name, f.get(node)]));
      const form = this._form(toSchema(fields), read(), (d) => {
        flat.forEach((f) => f.set(node, d[f.name], d));
        onChanged(d);
        if (flat.some((f) => f.sync)) form.data = read();
      }, labels, helpers);
      return form;
    }
    _btn(label, icon, onClick, cls = "") {
      const b = h("button", "btn " + cls);
      b.type = "button";
      if (icon) h("ha-icon", null, b).setAttribute("icon", icon);
      if (label) h("span", null, b).textContent = label;
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        onClick(ev);
      });
      return b;
    }
    // Collapsible block with an icon. Its content is built when it is opened and dropped when it is closed,
    // so only what is on screen exists. `build(body, api)` fills it; api.rebuild() draws it again.
    _details(parent, key, icon, title, cls, build) {
      const d = h("details", cls, parent);
      const s = h("summary", null, d);
      if (icon) h("ha-icon", null, s).setAttribute("icon", icon);
      const t = h("span", "title", s);
      t.textContent = title;
      const body = h("div", "body", d);
      const api = { d, s, t, body };
      api.rebuild = () => {
        body.replaceChildren();
        if (build) build(body, api);
      };
      d.open = this._open.has(key);
      if (d.open && build) build(body, api);
      d.addEventListener("toggle", (ev) => {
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
      return this._details(parent, key, icon, title, "sub", build);
    }
    // move up / down, duplicate, delete (and "edit as YAML") for the items of a list.
    // lazy: the buttons are created when the row is touched, so long lists stay light
    _tools(summary, list, i, o) {
      const tools = h("span", "tools", summary);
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
          const yb = this._btn("", "mdi:code-braces", () => o.yaml(yb), "tool" + (o.yamlOn() ? " on" : ""));
          yb.title = "Edit as YAML";
          tools.append(yb);
        }
        tools.append(this._btn("", "mdi:arrow-up", () => move(-1), "tool"), this._btn("", "mdi:arrow-down", () => move(1), "tool"));
        if (o.copy) {
          tools.append(this._btn("", "mdi:content-copy", () => {
            list.splice(i + 1, 0, clone(list[i]));
            this._emit();
            o.redraw();
          }, "tool"));
        }
        tools.append(this._btn("", "mdi:delete", () => {
          list.splice(i, 1);
          if (o.onDelete) o.onDelete();
          this._emit();
          o.redraw();
        }, "tool danger"));
      };
      if (o.lazy) {
        ["pointerenter", "focusin", "click"].forEach((t) => summary.addEventListener(t, fill, { once: true }));
      } else {
        fill();
      }
    }
    // an item of a list (element, corner, mode): lazy body, tools and a YAML view of just that item
    _item({ key, icon, title, cls, node, list, i, copy, redraw, onDelete, build, applied }) {
      const fill = (b, a) => {
        const box = h("div", null, b);
        if (this._yaml.has(key)) this._yamlView(box, node, () => {
          a.t.textContent = title();
          applied();
        });
        else build(box, a);
      };
      const api = this._details(null, key, icon, title(), "item" + (cls || ""), fill);
      this._tools(api.s, list, i, {
        copy,
        redraw,
        onDelete,
        lazy: !!copy,
        yaml: (btn) => {
          if (this._yaml.has(key)) this._yaml.delete(key);
          else this._yaml.add(key);
          btn.classList.toggle("on", this._yaml.has(key));
          if (api.d.open) api.rebuild();
        },
        yamlOn: () => this._yaml.has(key)
      });
      return api;
    }
    _yamlView(container, node, applied) {
      h("div", "hint", container).textContent = "Edit this item as YAML. Changes apply as soon as the YAML is valid.";
      container.append(this._form([{ name: "yaml", selector: { object: {} } }], { yaml: clone(node) }, (d) => {
        if (!isObj(d.yaml)) return;
        Object.keys(node).forEach((k) => delete node[k]);
        Object.assign(node, clone(d.yaml));
        applied();
      }, { yaml: " " }));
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
      return m === false ? "none" : Array.isArray(m) && m.length ? "custom" : "default";
    }
    // spot fields that custom modes use (e.g. humidity), besides icon / power / temp
    _customKeys() {
      const m = this._config.modes;
      if (!Array.isArray(m)) return [];
      return [...new Set(m.map((x) => x.content).filter((k) => k && !["icon", "power", "temp"].includes(k)))];
    }
    // ----------------------------------------------------------------- layout
    _renderAll() {
      const root = this.shadowRoot;
      root.innerHTML = "";
      h("style", null, root).textContent = EDITOR_CSS;
      this._config.elements = this._config.elements || [];
      this._sec = {};
      this._elForms = {};
      this._planEl = this._planImg = null;
      const bar = h("div", "history", root);
      this._yamlBtn = this._btn("", "mdi:code-braces", () => {
        this._cardYaml = !this._cardYaml;
        this._renderAll();
      }, this._cardYaml ? "on" : "");
      this._copyBtn = this._btn("", "mdi:content-copy", () => this._copy());
      this._undoBtn = this._btn("", "mdi:undo", () => this._step(-1));
      this._redoBtn = this._btn("", "mdi:redo", () => this._step(1));
      for (const [b, label] of [[this._yamlBtn, "Edit the whole card as YAML"], [this._copyBtn, "Copy the card"], [this._undoBtn, "Undo"], [this._redoBtn, "Redo"]]) {
        b.title = label;
        b.setAttribute("aria-label", label);
      }
      bar.append(this._yamlBtn, this._copyBtn, h("span", "sep"), this._undoBtn, this._redoBtn);
      this._updateHistory();
      if (this._cardYaml) return this._buildCardYaml(root);
      for (const [key, title, icon, builder] of SECTIONS) {
        this._sec[key] = this._details(root, "sec:" + key, icon, title, void 0, (body) => this[builder](body));
      }
    }
    // the whole card as YAML, in place of the sections
    _buildCardYaml(root) {
      const box = h("div", "body", root);
      h("div", "hint", box).textContent = "The whole card as YAML. Changes apply as soon as the YAML is valid.";
      box.append(this._form([{ name: "yaml", selector: { object: {} } }], { yaml: clone(this._config) }, (d) => {
        if (!isObj(d.yaml)) return;
        const type = this._config.type;
        Object.keys(this._config).forEach((k) => delete this._config[k]);
        Object.assign(this._config, clone(d.yaml));
        if (!this._config.type && type) this._config.type = type;
        this._emit();
      }, { yaml: " " }));
    }
    // like "Copy" in the card menu of Home Assistant: the card can then be pasted in any dashboard
    _copy() {
      const ok = copyCard(clone(this._config));
      const ic = this._copyBtn && this._copyBtn.querySelector("ha-icon");
      if (!ic) return;
      ic.setAttribute("icon", ok ? "mdi:check" : "mdi:alert-circle-outline");
      setTimeout(() => ic.setAttribute("icon", "mdi:content-copy"), 1500);
    }
  };

  // src/main.js
  /*!
   * Picture Elements PRO
   * Picture Elements taken to a whole new level.
   * Designed for the Home Assistant floor plan, but usable for any image.
   * Add icons, values, and groups to your image, switch between different modes (lights, temperature, energy, custom...),
   * and easily and intuitively customize the tab to match your theme.
   */
  if (!customElements.get(EDITOR_TAG)) customElements.define(EDITOR_TAG, PictureElementsProEditor);
  if (!customElements.get(TAG)) customElements.define(TAG, PictureElementsPro);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: TAG,
    name: "Picture Elements PRO",
    description: "A floor plan with icons, values, groups and modes placed on your own image",
    preview: false
  });
  console.info(`%c ${TAG.toUpperCase()} %c v${CARD_VERSION} `, "background:#03a9f4;color:#fff", "background:#333;color:#fff");
})();
