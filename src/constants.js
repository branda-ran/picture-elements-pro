import { version } from '../package.json';

export const TAG = 'picture-elements-pro';
export const EDITOR_TAG = `${TAG}-editor`;
export const CARD_VERSION = version; // the version lives in package.json only

// Sizes are plan pixels: at scale 1 an icon is 5% and a text 1.9% of the plan width
// (50 px / 19 px on a plan shown 1000 px wide) and they follow the plan when it is resized.
export const REF_WIDTH = 1000;
export const ICON_PX = 50;
export const FONT_PX = 19;
export const MIN_FONT_PX = 8; // on-screen floors
export const MIN_HIT_PX = 40;

export const DEFAULT_MODES = [
  { id: 'lights', name: 'Lights', icon: 'mdi:lightbulb-group', content: 'icon', badge: true },
  { id: 'temperature', name: 'Temperature', icon: 'mdi:thermometer', content: 'temp' },
  { id: 'energy', name: 'Energy', icon: 'mdi:flash', content: 'power' },
];

// colour steps: [[below, colour], ..., colour for everything above]
export const STEP_PRESETS = {
  power: [[2, '#9e9e9e'], [25, '#81c784'], [75, '#ffca28'], [200, '#ff7043'], [500, '#e53935'], '#b71c1c'],
  temp: [
    [5, 'blue'], [10, 'dodgerblue'], [15, 'lightskyblue'], [18, 'bisque'], [21, 'goldenrod'],
    [24, 'orange'], [28, '#e97451'], [30, 'orangered'], '#b01111',
  ],
};

export const DEFAULT_COLORS = {
  on: null,
  off: 'var(--pep-icon-off, var(--state-icon-color, var(--primary-text-color, white)))',
  unavailable: 'var(--pep-icon-unavailable, var(--state-unavailable-color, var(--disabled-color, #9e9e9e)))',
};
export const OFFISH = ['off', 'unavailable', 'unknown', 'idle', 'standby', 'closed', 'locked', 'docked', 'not_home'];
export const UNAVAILABLE = ['unavailable', 'unknown'];
export const TOGGLE_DOMAINS = new Set(['light', 'switch', 'fan', 'input_boolean', 'group', 'humidifier', 'siren']);
export const NIGHT_STATES = ['on', 'below_horizon', 'night'];
export const ENTITY_RE = /^[a-z0-9_]+\.[a-z0-9_]+$/;
export const IMAGE_ENTITY_RE = /^(camera|image)\.[a-z0-9_]+$/; // an image can come from a camera or an image entity
export const NO_MODE = { id: '_', content: 'icon' };
export const GLOW_DEFAULT = 0.5;

// card-level `appearance:` -> CSS custom properties on the host
export const APPEARANCE_VARS = {
  glass: { background: '--pep-glass-bg', border: '--pep-glass-border', radius: '--pep-glass-radius', shadow: '--pep-glass-shadow', blur: '--pep-blur' },
  box: { background: '--pep-box-bg', radius: '--pep-box-radius' },
  corner: { background: '--pep-corner-bg' },
  chips: {
    background: '--pep-chip-bg', border: '--pep-chip-border', radius: '--pep-chip-radius', color: '--pep-chip-color',
    icon_color: '--pep-chip-icon', shadow: '--pep-chip-shadow', backdrop: '--pep-chip-backdrop', height: '--pep-chip-height',
    active_background: '--pep-chip-active-bg', active_border: '--pep-chip-active-border',
    active_color: '--pep-chip-active-color', active_icon_color: '--pep-chip-active-icon',
  },
};
