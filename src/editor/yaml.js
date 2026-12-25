import { isObj } from '../utils/common.js';

// the card as YAML text (for "copy")
const YAML_PLAIN = /^[A-Za-z_](?:[A-Za-z0-9_./-]|:(?=[A-Za-z0-9_]))*$/;
const YAML_WORDS = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n']);
const yamlScalar = (v) => {
  if (v === null || v === undefined) return 'null';
  if (typeof v !== 'string') return String(v);
  return YAML_PLAIN.test(v) && !YAML_WORDS.has(v.toLowerCase()) ? v : JSON.stringify(v);
};
const filled = (v) => (Array.isArray(v) ? v.length > 0 : isObj(v) && Object.keys(v).length > 0);
export function toYaml(value, indent = 0) {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return value.map((item) => (filled(item)
      ? `${pad}- ${toYaml(item, indent + 2).slice(indent + 2)}`
      : `${pad}- ${toYaml(item)}`)).join('\n');
  }
  if (isObj(value)) {
    const keys = Object.keys(value);
    if (!keys.length) return '{}';
    return keys.map((k) => (filled(value[k])
      ? `${pad}${yamlScalar(k)}:\n${toYaml(value[k], indent + 2)}`
      : `${pad}${yamlScalar(k)}: ${toYaml(value[k])}`)).join('\n');
  }
  return yamlScalar(value);
}
