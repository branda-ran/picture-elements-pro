import { STEP_PRESETS } from '../constants.js';
import { clone, h } from '../utils/common.js';
import { opts, TEXT } from './fields.js';

// colour scale and custom steps, shared by modes, spots and labels
export const withSteps = (Base) => class extends Base {
  // colour scale + custom steps of an object (a mode, a spot or a label)
  _colorSteps(parent, obj, hint) {
    parent.append(this._form([
      { name: 'color_scale', selector: { select: { mode: 'dropdown', options: opts([
        { value: 'default', label: 'Default for this content' }, { value: 'power', label: 'Power (W)' }, { value: 'temp', label: 'Temperature (°C)' }]) } } },
    ], { color_scale: obj.color_scale || 'default' }, (d) => {
      if (!d.color_scale || d.color_scale === 'default') delete obj.color_scale; else obj.color_scale = d.color_scale;
      this._emit();
    }, { color_scale: 'Colour scale' }, { color_scale: hint }));
    this._stepsEditor(parent, obj);
  }

  // custom steps: [[below, colour], ..., colour above the last one]
  _stepsEditor(parent, obj) {
    const box = h('div', 'steps', parent);
    const s0 = Array.isArray(obj.steps) ? obj.steps : [];
    const st = { rows: s0.filter(Array.isArray).map((r) => [r[0], r[1]]), last: s0.find((x) => !Array.isArray(x)) || '' };
    const write = () => {
      const arr = [...st.rows];
      if (st.last) arr.push(st.last);
      if (!arr.length) delete obj.steps; else obj.steps = arr;
      this._emit();
    };
    const load = (name) => {
      const p = clone(STEP_PRESETS[name]);
      st.rows = p.filter(Array.isArray);
      st.last = p.find((x) => !Array.isArray(x)) || '';
      write();
      draw();
    };
    const draw = () => {
      box.replaceChildren();
      h('div', 'hint', box).textContent = 'Custom steps override the colour scale. A value gets the colour of the first '
        + 'step it is below; list them from low to high.';
      st.rows.forEach((row, i) => {
        const line = h('div', 'steprow', box);
        line.append(
          this._form([{ type: 'grid', name: '', schema: [
            { name: 'below', selector: { number: { mode: 'box' } } }, { name: 'color', selector: TEXT }] }],
          { below: row[0], color: row[1] }, (d) => {
            row[0] = d.below === undefined || d.below === '' ? 0 : Number(d.below);
            row[1] = d.color || '';
            write();
          }, { below: 'Below', color: 'Colour' }),
          this._btn('', 'mdi:delete', () => { st.rows.splice(i, 1); write(); draw(); }, 'tool danger'),
        );
      });
      if (st.rows.length || st.last) {
        box.append(this._form([{ name: 'last', selector: TEXT }], { last: st.last },
          (d) => { st.last = d.last || ''; write(); }, { last: 'Colour above the last step' }));
      }
      const bar = h('div', 'toolbar', box);
      bar.append(
        this._btn('Add step', 'mdi:plus', () => {
          const lastN = st.rows.length ? Number(st.rows[st.rows.length - 1][0]) + 10 : 10;
          st.rows.push([lastN, '']);
          write();
          draw();
        }),
        this._btn('Start from power', 'mdi:flash', () => load('power')),
        this._btn('Start from temperature', 'mdi:thermometer', () => load('temp')),
      );
      if (st.rows.length || st.last) {
        bar.append(this._btn('Remove steps', 'mdi:close', () => { st.rows = []; st.last = ''; write(); draw(); }, 'danger'));
      }
    };
    draw();
  }
};
