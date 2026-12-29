import { GLOW_DEFAULT, STEP_PRESETS } from '../constants.js';

// HA colour names (red, amber, primary ...) become theme variables
const HA_COLORS = new Set(['primary', 'accent', 'disabled', 'red', 'pink', 'purple', 'deep-purple', 'indigo', 'blue',
  'light-blue', 'cyan', 'teal', 'green', 'light-green', 'lime', 'yellow', 'amber', 'orange', 'deep-orange', 'brown',
  'light-grey', 'grey', 'dark-grey', 'blue-grey', 'black', 'white']);
export function cssColor(c) {
  if (!c || typeof c !== 'string') return c;
  const name = c.trim();
  if (name === 'white' || name === 'black') return `var(--${name}-color, ${name})`;
  return HA_COLORS.has(name) ? `var(--${name}-color)` : c;
}

// the variable chain the HA frontend uses for state colours
export function stateColorCss(dom, deviceClass, state, active, fallback) {
  const a = active ? 'active' : 'inactive';
  const vars = [];
  if (deviceClass) vars.push(`--state-${dom}-${deviceClass}-${state}-color`);
  vars.push(`--state-${dom}-${state}-color`, `--state-${dom}-${a}-color`, `--state-${a}-color`);
  return vars.reduceRight((acc, v) => `var(${v}, ${acc})`, fallback);
}

// colour of a value from a steps list; no steps / non-numeric value = the text colour
export function stepsColor(steps, raw) {
  if (!Array.isArray(steps) || !steps.length) return 'currentColor';
  const val = parseFloat(raw);
  if (isNaN(val)) return 'currentColor';
  for (const s of steps) {
    if (!Array.isArray(s)) return s || 'currentColor';
    if (val < Number(s[0])) return s[1] || 'currentColor';
  }
  return 'currentColor';
}

// the element's own steps, else its colour_scale, else the mode's, else the preset named like the content
export function resolveSteps(cfg, mode, key) {
  if (cfg.steps) return cfg.steps;
  if (cfg.color_scale) return STEP_PRESETS[cfg.color_scale];
  if (mode && mode.steps) return mode.steps;
  if (mode && mode.color_scale) return STEP_PRESETS[mode.color_scale];
  return STEP_PRESETS[key];
}

// translucent glow (--pep-glow). glow: 'on' (default, while active) | 'always' | false | "--css-var" | css filter
const GLOW = `drop-shadow(0 0 calc(var(--icon) * 0.25) color-mix(in srgb, currentColor var(--pep-glow, ${GLOW_DEFAULT * 100}%), transparent))`;
export function glowCss(g, on) {
  if (g === 'always') return GLOW;
  if (g === 'on' || g === true) return on ? GLOW : 'none';
  if (typeof g === 'string' && g !== 'off') return !on ? 'none' : g.startsWith('--') ? `var(${g})` : g;
  return 'none';
}
