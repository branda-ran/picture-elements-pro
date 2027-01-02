import { h } from '../../utils/common.js';
import { parseUnit } from '../../utils/units.js';
import { fld, grid, when } from '../fields.js';

// Corners section
export const withCorners = (Base) => class extends Base {
  _buildCorners(body) {
    const c = this._config;
    body.append(this._fieldsForm([
      fld.bool('corners_symmetric'),
      grid(...['width', 'height'].map((k) => when(fld.nested('corners_size', k, parseUnit), (n) => !n.corners_symmetric || !!(n.corners_size || {})[k]))),
    ], c, () => this._emit(), {
      corners_symmetric: 'Same size for all corners', corners_size_width: 'Width of every corner', corners_size_height: 'Height of every corner',
    }, {
      corners_size_width: 'Optional: px or %', corners_size_height: 'Optional: px or %',
    }));
    (c.corners || []).forEach((node, i) => body.append(this._elementItem(node, ['corners', i])));
    h('div', 'toolbar', body).append(this._btn('Add corner', 'mdi:plus', () => {
      const used = (c.corners || []).map((x) => x.position || 'bottom-left');
      const free = ['bottom-left', 'bottom-right', 'top-left', 'top-right'].find((p) => !used.includes(p)) || 'bottom-left';
      (c.corners = c.corners || []).push({ position: free, children: [] });
      this._open.add('c' + (c.corners.length - 1));
      this._emit();
      this._refresh('corners');
    }));
    h('div', 'hint', body).textContent = 'Boxes attached to a corner of the plan, for example indoor and outdoor temperature. '
      + 'Add spots, labels or groups inside each one.';
  }
};
