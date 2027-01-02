import { IMAGE_ENTITY_RE } from '../../constants.js';
import { h, isObj } from '../../utils/common.js';
import { MAX_POINTS } from '../../utils/area.js';
import { circleOf, circlePath, shapePath } from '../../utils/shape.js';

// Plan preview: markers to select and drag
export const withPlan = (Base) => class extends Base {
  _buildPlan(body) {
    h('div', 'hint', body).textContent = 'Click a marker to select an element, then drag it or click the plan to place it. '
      + 'Positions keep the unit you used (px or %).';
    this._guideEl = h('div', 'guide', body);
    this._planEl = h('div', 'plan', body);
    this._planImg = h('img', null, this._planEl);
    this._planImg.draggable = false;
    this._planSrcFor = null;
    this._planImg.addEventListener('load', () => this._drawMarkers());
    this._planEl.addEventListener('click', (ev) => {
      if (ev.target.matches('.marker, .vertex')) return;
      // the click that ends a drag lands on the plan once the marker has been redrawn: ignore it
      if (Date.now() < this._ignoreClickUntil) return;
      if (this._selArea !== null) { this._addPoint(this._planPct(ev)); return; }
      if (this._sel === null) { this._readout('Select or add an element first.'); return; }
      this._setAt(Number(this._sel.split('.')[0]), this._planPct(ev));
    });
    this._readoutEl = h('div', 'readout', body);
    this._loadPlanImage();
    this._guide();
  }

  async _loadPlanImage() {
    if (!this._planImg) return;
    const day = this._config.image && this._config.image.day;
    if (!day) { // the image has been removed
      this._planSrcFor = null;
      this._planImg.removeAttribute('src');
      if (this._planEl) this._planEl.querySelectorAll('.marker, .vertex, .shapes').forEach((m) => m.remove());
      return;
    }
    if (this._planSrcFor === day) return;
    if (!this._hass && (day.startsWith('media-source://') || IMAGE_ENTITY_RE.test(day))) return;
    this._planSrcFor = day;
    const url = await this._imageUrl(day);
    if (!url) { this._planSrcFor = null; return; }
    if (this._planSrcFor === day && this._planImg) this._planImg.src = url;
  }

  // the address of an image for the previews of the editor; '' while it is not available
  async _imageUrl(src) {
    const hass = this._hass;
    if (this._urls.has(src)) return this._urls.get(src);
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
    const full = hass && typeof hass.hassUrl === 'function' && url.startsWith('/') ? hass.hassUrl(url) : url;
    if (src.startsWith('media-source://')) this._urls.set(src, full); // entity pictures change, files do not
    return full;
  }

  _readout(text) {
    if (this._readoutEl) this._readoutEl.textContent = text;
  }

  _planPct(ev) {
    const r = this._planEl.getBoundingClientRect();
    const clamp = (v) => Math.min(100, Math.max(0, v));
    return { x: clamp(((ev.clientX - r.left) / (r.width || 1)) * 100), y: clamp(((ev.clientY - r.top) / (r.height || 1)) * 100) };
  }

  // opens the list item of what is selected on the plan
  _openSettings(section, key, selector) {
    const sec = this._sec[section];
    this._open.add('sec:' + section);
    this._open.add(key);
    sec.d.open = true;
    sec.rebuild();
    const item = sec.body.querySelector(selector);
    if (item) requestAnimationFrame(() => item.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  // says what to do next, above the plan, with the buttons to add things
  _guide() {
    const box = this._guideEl;
    if (!box || !box.isConnected) return;
    box.replaceChildren();
    const node = this._selArea === null ? null : this._config.areas && this._config.areas[this._selArea];
    const top = this._sel === null ? null : Number(this._sel.split('.')[0]);
    const element = !node && top !== null ? this._config.elements[top] : null;
    this._planEl.classList.toggle('drawing', !!node);
    const text = h('div', 'guide-text', box);
    const bar = h('div', 'toolbar', box);
    box.classList.toggle('active', !!node || !!element);
    if (element) {
      text.textContent = `Element ${top + 1}: drag its marker, or click on the plan to place it.`;
      bar.append(this._btn('Settings', 'mdi:cog-outline', () => this._openSettings('elements', String(top), `details[data-path="${top}"]`)),
        this._btn('Done', 'mdi:check', () => { this._sel = null; this._select(null); }, 'cta'));
      return;
    }
    if (!node) {
      text.textContent = 'Click a marker or a shape to select it, or add something new:';
      bar.append(this._btn('Spot', 'mdi:map-marker-plus', () => this._addElement('spot')),
        this._btn('Label', 'mdi:format-text', () => this._addElement('label')),
        this._btn('Group', 'mdi:group', () => this._addElement('group')),
        this._btn('Area', 'mdi:vector-polygon', () => this._addArea('area')),
        this._btn('Circle', 'mdi:vector-circle', () => this._addArea('circle')),
        this._btn('Line', 'mdi:vector-line', () => this._addArea('line')));
      return;
    }
    const index = this._selArea;
    bar.append(this._btn('Settings', 'mdi:cog-outline', () => this._openSettings('areas', 'a' + index, `details[data-area="${index}"]`)));
    const done = (ready) => bar.append(this._btn('Done', 'mdi:check', () => { this._selArea = null; this._highlightAreas(); this._drawMarkers(); }, ready ? 'cta' : ''));
    if (node.circle) {
      const c = node.circle;
      text.textContent = !c.at ? '👆 Click on the plan where the centre of the circle goes.'
        : !c.radius ? '👆 Now click where the edge of the circle should be.'
          : 'Drag the centre to move the circle, drag the dot on the edge (or click) to resize it.';
      done(!!c.radius);
      return;
    }
    const closed = node.closed !== false;
    const min = closed ? 3 : 2;
    const n = (node.points || []).length;
    const what = closed ? 'area' : 'line';
    if (n < min) {
      text.textContent = `👆 Click on the plan to place point ${n + 1} of the ${what} (at least ${min}).`
        + (closed && !n ? ' Go around the room, corner by corner.' : '');
    } else {
      text.textContent = `${n} points. Click to add another · drag a point to move it · drag a small dot to insert one · double click a point to remove it.`;
    }
    if (n) bar.append(this._btn('Remove last point', 'mdi:undo-variant', () => { node.points.pop(); this._areaChanged(); }));
    done(n >= min);
  }

  _drawMarkers() {
    if (!this._planEl || !this._planEl.isConnected) return;
    this._guide();
    this._planEl.querySelectorAll('.marker, .vertex, .shapes').forEach((m) => m.remove());
    const img = this._planImg;
    const pct = (v, dim) => {
      if (typeof v === 'string' && v.trim().endsWith('%')) return parseFloat(v);
      const n = parseFloat(v);
      return isNaN(n) || !dim ? null : (n / dim) * 100;
    };
    this._drawAreas(pct);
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
        this._guide(); // only now: redrawn while pressing, it could move the plan under the finger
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
    if (this._selArea !== null) { this._selArea = null; this._highlightAreas(); this._drawMarkersSoon(); }
    const list = this._sec.elements;
    if (list) list.body.querySelectorAll('details.item').forEach((d) => d.classList.toggle('sel', d.dataset.path === key));
    if (this._planEl && this._planEl.isConnected) {
      const top = key === null ? -1 : Number(key.split('.')[0]);
      this._planEl.querySelectorAll('.marker').forEach((m) => m.classList.toggle('sel', Number(m.dataset.index) === top));
      const node = this._config.elements[top];
      this._readout(node ? `Selected: ${this._summary(node)}` : '');
      if (key === null) this._guide();
    }
  }

  // ---- areas --------------------------------------------------------------------
  _highlightAreas() {
    const list = this._sec.areas;
    if (list) list.body.querySelectorAll('details.item[data-area]').forEach((d) => d.classList.toggle('sel', Number(d.dataset.area) === this._selArea));
  }

  // not while a marker is being pressed: redrawing would drop the element under the finger
  _drawMarkersSoon() {
    if (this._planEl) this._planEl.querySelectorAll('.vertex').forEach((v) => v.remove());
    if (this._planEl) this._planEl.querySelectorAll('.shapes > *').forEach((v) => v.classList.remove('sel'));
    this._guide();
  }

  _selectArea(i) {
    this._sel = null;
    this._selArea = i;
    const list = this._sec.elements;
    if (list) list.body.querySelectorAll('details.item').forEach((d) => d.classList.remove('sel'));
    this._highlightAreas();
    this._drawMarkers();
    const node = this._config.areas && this._config.areas[i];
    if (node) this._readout(`Selected: ${this._areaSummary(node)}`);
  }

  // a point in % or in image pixels, like the ones the area already has
  _fmtPoint(p, like) {
    const img = this._planImg;
    const fmt = (v, pctVal, dim) => (typeof v === 'number' && dim ? Math.round((pctVal * dim) / 100) : `${Math.round(pctVal * 100) / 100}%`);
    return [fmt(like && like[0], p.x, img.naturalWidth), fmt(like && like[1], p.y, img.naturalHeight)];
  }

  _areaChanged() {
    const i = this._selArea;
    const node = this._config.areas[i];
    this._emit();
    const list = this._sec.areas;
    const title = list && list.body.querySelector(`details.item[data-area="${i}"] > summary .title`);
    if (title) title.textContent = this._areaSummary(node);
    this._drawMarkers();
    if (node.points && !node.circle) this._readout(`${node.points.length} of ${MAX_POINTS} corners`);
  }

  _addPoint(p) {
    const node = this._config.areas && this._config.areas[this._selArea];
    if (!node) return;
    if (node.circle) { this._circleClick(node, p); return; }
    const pts = (node.points = node.points || []);
    if (pts.length >= MAX_POINTS) { this._readout(`An area has at most ${MAX_POINTS} corners.`); return; }
    pts.push(this._fmtPoint(p, pts[pts.length - 1]));
    this._areaChanged();
  }

  // first click: the centre; then the edge
  _circleClick(node, p) {
    const c = node.circle;
    if (!c.at) c.at = this._fmtPoint(p);
    else c.radius = this._fmtRadius(node, p);
    this._areaChanged();
  }

  // distance of a point of the preview from the centre, in the unit the radius already has (% of the width or px)
  _fmtRadius(node, p) {
    const { naturalWidth: W, naturalHeight: H } = this._planImg;
    const { cx, cy } = circleOf(node.circle, W, H);
    const r = Math.hypot((p.x * W) / 100 - cx, (p.y * H) / 100 - cy);
    return typeof node.circle.radius === 'number' ? Math.round(r) : `${Math.round((r / W) * 10000) / 100}%`;
  }

  _drawAreas(pct) {
    const img = this._planImg;
    const { naturalWidth: W, naturalHeight: H } = img;
    if (!W) return;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'shapes');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    this._planEl.appendChild(svg);
    const xy = (p) => ({ x: pct(p[0], W), y: pct(p[1], H) });
    const px = (p) => [(p.x * W) / 100, (p.y * H) / 100];
    (this._config.areas || []).forEach((node, i) => {
      if (!isObj(node)) return;
      const circle = node.circle ? circleOf(node.circle, W, H) : null;
      if (node.circle ? !circle : !Array.isArray(node.points)) return;
      const pts = circle ? [] : node.points.filter(Array.isArray).map(xy);
      if (pts.some((p) => p.x === null || p.y === null)) return;
      const closed = !!circle || node.closed !== false;
      const shape = document.createElementNS(NS, 'path');
      const radius = (Number(node.corner_radius) || 0) * (W / 1000);
      const write = () => shape.setAttribute('d', circle ? circlePath(circle) : shapePath(pts.map(px), radius, closed));
      write();
      svg.appendChild(shape);
      const sel = this._selArea === i;
      shape.setAttribute('class', `${closed ? '' : 'line'}${sel ? ' sel' : ''}`);
      // while drawing, a click inside a shape still adds a point to the selected one
      shape.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (Date.now() < this._ignoreClickUntil) return;
        if (sel) this._addPoint(this._planPct(ev));
        // with an element selected the click places it, even inside a room
        else if (this._sel !== null) this._setAt(Number(this._sel.split('.')[0]), this._planPct(ev));
        else this._selectArea(i);
      });
      if (!sel) return;
      if (circle) { this._circleHandles(node, circle, write); return; }
      pts.forEach((p, k) => this._vertex(node, pts, k, p, write, false));
      if (pts.length >= (closed ? 3 : 2) && pts.length < MAX_POINTS) {
        pts.forEach((p, k) => {
          if (!closed && k === pts.length - 1) return; // a line has no closing side
          const q = pts[(k + 1) % pts.length];
          this._vertex(node, pts, k, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, write, true);
        });
      }
    });
  }

  // the centre moves the circle, the dot on its edge resizes it
  _circleHandles(node, circle, write) {
    const { naturalWidth: W, naturalHeight: H } = this._planImg;
    const handle = (edge) => {
      const v = h('div', 'vertex' + (edge ? ' rim' : ''), this._planEl);
      const place = () => {
        const x = edge ? (circle.cx + circle.r > W ? circle.cx - circle.r : circle.cx + circle.r) : circle.cx;
        v.style.left = (x / W) * 100 + '%';
        v.style.top = (circle.cy / H) * 100 + '%';
      };
      place();
      let last = null;
      v.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        try { v.setPointerCapture(ev.pointerId); } catch (e) { /* it still follows the pointer */ }
        last = { p: null };
      });
      v.addEventListener('pointermove', (ev) => {
        if (!last) return;
        last.p = this._planPct(ev);
        const x = (last.p.x * W) / 100;
        const y = (last.p.y * H) / 100;
        if (edge) circle.r = Math.hypot(x - circle.cx, y - circle.cy);
        else { circle.cx = x; circle.cy = y; }
        write();
        place();
      });
      const end = () => {
        const d = last;
        last = null;
        if (!d || !d.p) return;
        this._ignoreClickUntil = Date.now() + 400;
        if (edge) node.circle.radius = this._fmtRadius(node, d.p);
        else node.circle.at = this._fmtPoint(d.p, node.circle.at);
        this._areaChanged();
      };
      v.addEventListener('pointerup', end);
      v.addEventListener('pointercancel', end);
    };
    handle(false);
    if (circle.r > 0) handle(true);
  }

  // a corner of the selected area; mid = the dot between two corners, dragging it inserts a new one
  _vertex(node, pts, k, p, write, mid) {
    const v = h('div', 'vertex' + (mid ? ' mid' : ''), this._planEl);
    v.style.left = p.x + '%';
    v.style.top = p.y + '%';
    let drag = null;
    v.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      try { v.setPointerCapture(ev.pointerId); } catch (e) { /* it still follows the pointer */ }
      drag = { moved: false, p: null, x0: ev.clientX, y0: ev.clientY };
    });
    v.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 4) return;
      if (!drag.moved && mid) pts.splice(k + 1, 0, { ...p });
      drag.moved = true;
      drag.p = this._planPct(ev);
      pts[mid ? k + 1 : k] = drag.p;
      write();
      v.style.left = drag.p.x + '%';
      v.style.top = drag.p.y + '%';
    });
    v.addEventListener('pointerup', () => {
      const d = drag;
      drag = null;
      if (!d) return;
      this._ignoreClickUntil = Date.now() + 400;
      if (d.moved) {
        if (mid) node.points.splice(k + 1, 0, this._fmtPoint(d.p, node.points[k]));
        else node.points[k] = this._fmtPoint(d.p, node.points[k]);
        this._areaChanged();
      } else if (!mid) {
        // double click / tap, detected here: touch screens do not always send dblclick
        const last = this._lastTap;
        this._lastTap = { k, t: Date.now() };
        if (last && last.k === k && Date.now() - last.t < 400) {
          this._lastTap = null;
          node.points.splice(k, 1);
          this._areaChanged();
        }
      }
    });
    v.addEventListener('pointercancel', () => { if (drag) { drag = null; this._drawMarkers(); } });
  }

  // writes the position keeping the unit the element already used (px numbers or "%" strings)
  _setAt(index, p) {
    const node = this._config.elements[index];
    if (!node) return;
    node.at = this._fmtPoint(p, Array.isArray(node.at) ? node.at : undefined);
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
