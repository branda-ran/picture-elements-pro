// tap / hold / double tap of an element; getAct(kind) gives the action, run(action) executes it
export function bindActions(el, getAct, run) {
  let holdTimer = null;
  let tapTimer = null;
  let held = false;
  const stop = () => clearTimeout(holdTimer);
  el.addEventListener('pointerdown', () => {
    held = false;
    const a = getAct('hold');
    if (a) holdTimer = setTimeout(() => { held = true; run(a); }, 500);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => el.addEventListener(t, stop));
  el.addEventListener('contextmenu', (ev) => ev.preventDefault()); // a long press must not open the browser menu
  el.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (ev.detail > 0) el.blur(); // no focus border left after a mouse / touch tap
    if (held) { held = false; return; }
    const tap = getAct('tap');
    if (!getAct('double_tap')) { if (tap) run(tap); return; }
    if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; run(getAct('double_tap')); return; }
    tapTimer = setTimeout(() => { tapTimer = null; if (tap) run(tap); }, 250);
  });
  el.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault();
    const a = getAct('tap');
    if (a) run(a);
  });
}

// Home Assistant runs the action itself (more-info, toggle, navigate, perform-action...) and shows its own confirmation dialog
export function fireAction(el, a) {
  if (!a || !a.action || a.action === 'none') return;
  const ev = new Event('hass-action', { bubbles: true, composed: true });
  ev.detail = { config: { entity: a.entity, tap_action: a }, action: 'tap' };
  el.dispatchEvent(ev);
}
