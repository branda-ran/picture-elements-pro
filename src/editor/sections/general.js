import { GLOW_DEFAULT } from '../../constants.js';
import { fld, grid, when } from '../fields.js';

// General section
export const withGeneral = (Base) => class extends Base {
  _buildGeneral(body) {
    const c = this._config;
    body.append(this._fieldsForm([
      fld.num('scale', { min: 0.2, max: 5, step: 0.05, def: 1 }),
      grid(fld.glow(), when(fld.num('glow_opacity', { min: 0, max: 1, step: 0.05, def: GLOW_DEFAULT, mode: 'slider' }), (n) => n.glow !== false)),
      fld.bool('state_color', true),
      fld.num('idle_return', { min: 0, max: 3600, step: 5, def: 0 }),
      grid(fld.nested('colors', 'on'), fld.nested('colors', 'off')),
      fld.nested('colors', 'unavailable'),
    ], c, () => this._emit(), {
      scale: 'Size of icons and texts (1 = default)', glow: 'Glow', glow_opacity: 'Glow opacity',
      state_color: 'Colour icons by state', idle_return: 'Back to the default mode after (seconds, 0 = never)', colors_on: 'Icon colour: on', colors_off: 'Icon colour: off',
      colors_unavailable: 'Icon colour: unavailable',
    }, {
      scale: '1 keeps the default size, 1.5 is 50% bigger, 0.8 is smaller',
      colors_on: 'Empty = from the theme', colors_off: 'Empty = from the theme',
      colors_unavailable: 'grey, amber, primary, #hex or var(--x)',
    }));
    this._sub(body, 'general:adv', 'mdi:cog-outline', 'Advanced', (b) => {
      b.append(this._fieldsForm([fld.obj('appearance'), fld.text('storage_key')], c, () => this._emit(), {
        appearance: 'Appearance (glass, box, corner, chips)', storage_key: 'Storage key',
      }, {
        appearance: 'Colours, borders, radius… of glass, boxes and mode buttons. See the README.',
        storage_key: 'Where the selected mode is remembered. Change it only if two cards share the same image.',
      }));
    });
  }
};
