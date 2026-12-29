// the HA form fields (entity / icon pickers...) are lazy-loaded: load them through a core editor
export async function loadHaComponents() {
  if (customElements.get('ha-entity-picker') && customElements.get('ha-icon-picker')) return;
  try {
    const helpers = await window.loadCardHelpers();
    const c = await helpers.createCardElement({ type: 'entities', entities: [] });
    await c.constructor.getConfigElement();
  } catch (e) { /* the form still works with the components that are already loaded */ }
}

// Puts a card in the dashboard clipboard of Home Assistant (the one behind Copy / Paste in the card menu).
// HA keeps that value in memory too, so it is written through one of its own elements: writing to
// sessionStorage alone would be ignored once something has been copied. Returns false if it did not work.
const CLIPBOARD_KEY = 'dashboardCardClipboard';
export function copyCard(config) {
  const text = JSON.stringify(config);
  for (const tag of ['hui-card-edit-mode', 'hui-card-options', 'hui-card-picker']) {
    if (!customElements.get(tag)) continue;
    try {
      const el = document.createElement(tag); // never attached to the page
      el.__initialized = true; // HA ignores values set before the first render
      el._clipboard = config;
      if (sessionStorage.getItem(CLIPBOARD_KEY) === text) return true;
    } catch (e) { /* try the next one */ }
  }
  try {
    sessionStorage.setItem(CLIPBOARD_KEY, text);
    return true;
  } catch (e) {
    return false;
  }
}
