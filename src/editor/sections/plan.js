import { IMAGE_ENTITY_RE } from '../../constants.js';
import { h, isObj } from '../../utils/common.js';

// Plan preview: markers to select and drag
export const withPlan = (Base) => class extends Base {
  _buildPlan(body) {
    h('div', 'hint', body).textContent = 'Click a marker to select an element, then drag it or click the plan to place it. '
      + 'Positions keep the unit you used (px or %).';
    this._planEl = h('div', 'plan', body);
    this._planImg = h('img', null, this._planEl);
    this._planImg.draggable = false;
    this._planSrcFor = null;
    this._planImg.addEventListener('load', () => this._drawMarkers());
    this._planEl.addEventListener('click', (ev) => {
      if (ev.target.classList.contains('marker')) return;
      // the click that ends a drag lands on the plan once the marker has been redrawn: ignore it
      if (Date.now() < this._ignoreClickUntil) return;
      if (this._sel === null) { this._readout('Select an element first.'); return; }
      this._setAt(Number(this._sel.split('.')[0]), this._planPct(ev));
    });
    this._readoutEl = h('div', 'readout', body);
    this._loadPlanImage();
  }

  async _loadPlanImage() {
    if (!this._planImg) return;
    const day = this._config.image && this._config.image.day;
    if (!day || this._planSrcFor === day) return;
    if (!this._hass && (day.startsWith('media-source://') || IMAGE_ENTITY_RE.test(day))) return;
    this._planSrcFor = day;
    const url = await this._imageUrl(day);
    if (!url) { this._planSrcFor = null; return; }
    if (this._planSrcFor === day && this._planImg) this._planImg.src = url;
  }

  // the address of an image for the previews of the editor; '' while it is not available
  async _imageUrl(src) {
    const hass = this._hass;
    if (!hass && (src.startsWith('media-source://') || IMAGE_ENTITY_RE.test(src))) return '';
    let url = src;
    if (IMAGE_ENTITY_RE.test(src)) {
      const st = hass.states[src];
      url = (st && st.attributes.entity_picture) || '';
    } else if (src.startsWith('media-source://')) {
      try {
        url = (await hass.callWS({ type: 'media_source/resolve_media', media_content_id: src, expires: 604800 })).url;
      } catch (e) { return ''; }
    }
    return hass && typeof hass.hassUrl === 'function' && url.startsWith('/') ? hass.hassUrl(url) : url;
  }

  _readout(text) {
    if (this._readoutEl) this._readoutEl.textContent = text;
  }

  _planPct(ev) {
    const r = this._planEl.getBoundingClientRect();
    const clamp = (v) => Math.min(100, Math.max(0, v));
    return { x: clamp(((ev.clientX - r.left) / (r.width || 1)) * 100), y: clamp(((ev.clientY - r.top) / (r.height || 1)) * 100) };
  }

  _drawMarkers() {
    if (!this._planEl || !this._planEl.isConnected) return;
    this._planEl.querySelectorAll('.marker').forEach((m) => m.remove());
    const img = this._planImg;
    const pct = (v, dim) => {
      if (typeof v === 'string' && v.trim().endsWith('%')) return parseFloat(v);
      const n = parseFloat(v);
      return isNaN(n) || !dim ? null : (n / dim) * 100;
    };
    this._config.elements.forEach((node, i) => {
      if (!isObj(node) || !Array.isArray(node.at)) return;
      const x = pct(node.at[0], img.naturalWidth);
      const y = pct(node.at[1], img.naturalHeight);
      if (x === null || y === null) return;
      const m = h('div', 'marker' + (this._sel && Number(this._sel.split('.')[0]) === i ? ' sel' : ''), this._planEl);
      m.textContent = String(i + 1);
      m.dataset.index = String(i);
      m.title = this._summary(node);
      m.style.left = x + '%';
      m.style.top = y + '%';
      let drag = null;
      m.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        try { m.setPointerCapture(ev.pointerId); } catch (e) { /* the marker still follows the pointer */ }
        // only highlight: opening the list item or scrolling to it would move the page under the finger
        this._select(String(i));
        drag = { moved: false, p: null, x0: ev.clientX, y0: ev.clientY };
      });
      m.addEventListener('pointermove', (ev) => {
        if (!drag) return;
        if (!drag.moved && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 4) return;
        drag.moved = true;
        m.classList.add('drag');
        drag.p = this._planPct(ev);
        m.style.left = drag.p.x + '%';
        m.style.top = drag.p.y + '%';
        this._readout(`${drag.p.x.toFixed(2)}%, ${drag.p.y.toFixed(2)}%`);
      });
      m.addEventListener('pointerup', () => {
        const d = drag;
        drag = null;
        m.classList.remove('drag');
        if (d && d.moved && d.p) {
          this._ignoreClickUntil = Date.now() + 400;
          this._setAt(i, d.p);
        }
      });
      m.addEventListener('pointercancel', () => {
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
    if (list) list.body.querySelectorAll('details.item').forEach((d) => d.classList.toggle('sel', d.dataset.path === key));
    if (this._planEl && this._planEl.isConnected) {
      const top = Number(key.split('.')[0]);
      this._planEl.querySelectorAll('.marker').forEach((m) => m.classList.toggle('sel', Number(m.dataset.index) === top));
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
    const fmt = (v, pctVal, dim) => (typeof v === 'number' && dim ? Math.round((pctVal * dim) / 100) : `${Math.round(pctVal * 100) / 100}%`);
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
