const AMBER = [255, 193, 7]; // lamps without a colour of their own

// the light of a room: how much of it is on (0-1, average of all the lamps) and its colour (weighted by brightness)
export function lightMix(states, ids) {
  let sum = 0;
  const rgb = [0, 0, 0];
  for (const id of ids) {
    const st = states[id];
    if (!st || st.state !== 'on') continue;
    const level = st.attributes.brightness !== undefined && st.attributes.brightness !== null ? st.attributes.brightness / 255 : 1;
    (st.attributes.rgb_color || AMBER).forEach((v, i) => { rgb[i] += v * level; });
    sum += level;
  }
  if (!sum) return null;
  return { level: sum / ids.length, color: `rgb(${rgb.map((v) => Math.round(v / sum)).join(', ')})` };
}
