// the lamps of a Home Assistant area: assigned to it directly or through their device
export function areaLights(hass, areaId) {
  const ids = Object.values(hass.entities || {})
    .filter((e) => e.entity_id.startsWith('light.') && !e.hidden && !e.entity_category && hass.states[e.entity_id]
      && (e.area_id || ((hass.devices || {})[e.device_id] || {}).area_id) === areaId)
    .map((e) => e.entity_id);
  // a light group repeats its lamps: count it only when there is nothing else
  const single = ids.filter((id) => !Array.isArray(hass.states[id].attributes.entity_id));
  return single.length ? single : ids;
}

// the sensors chosen in the settings of the area
const AREA_SENSORS = { temp: 'temperature_entity_id', humidity: 'humidity_entity_id' };
export const areaSensor = (hass, areaId, key) => (((hass.areas || {})[areaId] || {})[AREA_SENSORS[key]]) || null;
