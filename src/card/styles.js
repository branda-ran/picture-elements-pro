export const STYLES = `
  :host { display: block; }
  ha-card { overflow: hidden; position: relative; }
  .wrap { position: relative; width: 100%; overflow: hidden; }
  .stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: cover; opacity: 0;
        pointer-events: none; user-select: none; -webkit-user-drag: none; transition: opacity var(--pep-fade, 600ms) ease; }
  .bg.on { opacity: 1; }
  .bg.overlay { z-index: 500000; }
  .bg.overlay.on { opacity: var(--pep-overlay-opacity, 1); }
  .still .bg { transition: none; }
  .layer { position: absolute; inset: 0; z-index: 1000000; }

  /* .pos anchors the point and is never transformed; .anim takes the user's transform */
  .pos { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%); display: flex;
         align-items: center; justify-content: center; cursor: pointer; outline: none; user-select: none;
         -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  .pos::before { content: ''; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
                 width: max(100%, calc(var(--pep-hit, 40px) / var(--pep-k, 1)));
                 height: max(100%, calc(var(--pep-hit, 40px) / var(--pep-k, 1))); }
  .kbd .pos:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
  .pos.hidden, .group.hidden, .corner.hidden { display: none; }
  .pos.ghost { visibility: hidden; }
  .anim { display: flex; align-items: center; justify-content: center; transform-origin: center;
          font-weight: 500; line-height: 1; white-space: nowrap; }
  .icon { width: var(--box); height: var(--box); display: flex; align-items: center; justify-content: center;
          --mdc-icon-size: var(--icon); }

  .group { position: absolute; transform: translate(-50%, -50%); display: flex; align-items: center; width: max-content; }
  .group.row { flex-direction: row; }
  .group.col { flex-direction: column; }
  .in-group { position: relative !important; left: auto !important; top: auto !important; transform: none !important; }
  .group.row > .pos { min-width: var(--box); min-height: var(--box); }

  /* glass and boxes come from the theme; screen-px values are divided by the scale to stay constant */
  .glass { box-sizing: border-box;
           background: var(--pep-glass-bg, radial-gradient(circle at 30% 22%, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0) 38%), linear-gradient(145deg, rgba(255,255,255,0.07), rgba(255,255,255,0.05)));
           border: calc(var(--ha-card-border-width, 1px) / var(--pep-k, 1)) solid var(--pep-glass-border, var(--ha-card-border-color, var(--divider-color, rgba(255,255,255,.18))));
           box-shadow: var(--pep-glass-shadow, var(--ha-card-box-shadow, none));
           -webkit-backdrop-filter: blur(calc(var(--pep-blur, 10px) / var(--pep-k, 1))) saturate(1.3);
           backdrop-filter: blur(calc(var(--pep-blur, 10px) / var(--pep-k, 1))) saturate(1.3); }
  .glass-circle { border-radius: 50%; }
  .glass-box { border-radius: calc(var(--pep-glass-radius, var(--ha-card-border-radius, 12px)) / var(--pep-k, 1)); }
  .box, .rounded { box-sizing: border-box; border-radius: calc(var(--pep-box-radius, var(--ha-card-border-radius, 12px)) / var(--pep-k, 1)); }
  .box { background: var(--pep-box-bg, var(--ha-card-background, var(--card-background-color, rgba(30,30,30,.7)))); }

  .corner { position: absolute; z-index: 1; display: flex; align-items: center; justify-content: center;
            width: max-content; box-sizing: border-box;
            background: var(--pep-corner-bg, var(--ha-card-background, var(--card-background-color, rgba(30,30,30,.7))));
            -webkit-backdrop-filter: blur(calc(8px / var(--pep-k, 1))); backdrop-filter: blur(calc(8px / var(--pep-k, 1))); }
  .corner-bottom-left  { left: 0;  bottom: 0; border-top-right-radius: var(--r); }
  .corner-bottom-right { right: 0; bottom: 0; border-top-left-radius: var(--r); }
  .corner-top-left     { left: 0;  top: 0;    border-bottom-right-radius: var(--r); }
  .corner-top-right    { right: 0; top: 0;    border-bottom-left-radius: var(--r); }

  @keyframes pep-spin { to { transform: rotate(360deg); } }
  @keyframes pep-shake { 0%, 100% { transform: rotate(-15deg); } 50% { transform: rotate(15deg); } }
  @keyframes pep-pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.18); opacity: .75; } }
  .fx-spin  { animation: pep-spin 1.5s linear infinite; }
  .fx-shake { animation: pep-shake 2s ease-out infinite; }
  .fx-pulse { animation: pep-pulse 1.6s ease-in-out infinite; }

  /* mode buttons: theme look, every part overridable with appearance.chips or --pep-chip-* */
  .modes { display: flex; flex-wrap: wrap; gap: 10px; padding: 12px 4px 4px; }
  .modes[hidden] { display: none; }
  .chip { display: inline-flex; align-items: center; justify-content: center; gap: 8px; box-sizing: border-box;
          min-height: var(--pep-chip-height, 40px); padding: 0 16px; margin: 0; cursor: pointer; outline-offset: 2px;
          font-family: inherit; font-size: 14px; font-weight: 500; -webkit-tap-highlight-color: transparent;
          border-radius: var(--pep-chip-radius, var(--ha-button-border-radius, 999px));
          border: var(--ha-card-border-width, 1px) solid var(--pep-chip-border, var(--ha-card-border-color, var(--divider-color, transparent)));
          background: var(--pep-chip-bg, var(--ha-card-background, var(--card-background-color, transparent)));
          color: var(--pep-chip-color, var(--primary-text-color));
          box-shadow: var(--pep-chip-shadow, var(--ha-card-box-shadow, none));
          -webkit-backdrop-filter: var(--pep-chip-backdrop, none); backdrop-filter: var(--pep-chip-backdrop, none); }
  .chip.icon-only { padding: 0; width: var(--pep-chip-height, 40px); }
  .chip-icon { --mdc-icon-size: 20px; color: var(--pep-chip-icon, inherit); }
  .chip.active { background: var(--pep-chip-active-bg, var(--pep-chip-bg, var(--ha-card-background, var(--card-background-color, transparent))));
                 color: var(--pep-chip-active-color, var(--primary-text-color));
                 border-color: var(--pep-chip-active-border, var(--primary-color)); }
  .chip.active .chip-icon { color: var(--pep-chip-active-icon, var(--primary-color)); }
`;
