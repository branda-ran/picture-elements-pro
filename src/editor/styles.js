export const EDITOR_CSS = `
  :host { display: block; }
  details { border: 1px solid var(--divider-color); border-radius: 12px; margin: 0 0 10px;
            background: var(--card-background-color, transparent); }
  summary { cursor: pointer; list-style: none; display: flex; align-items: center; gap: 8px;
            padding: 12px 14px; font-weight: 500; }
  summary::-webkit-details-marker { display: none; }
  summary::before { content: '▸'; display: inline-block; transition: transform .15s; }
  details[open] > summary::before { transform: rotate(90deg); }
  summary ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); flex: none; }
  .body { padding: 2px 14px 14px; }
  .hint { color: var(--secondary-text-color); font-size: 12px; margin: 4px 0 10px; }
  .toolbar { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 2px; }
  button.btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px;
               border: 1px solid var(--divider-color); background: transparent; color: var(--primary-text-color);
               font: inherit; font-size: 13px; cursor: pointer; }
  button.btn ha-icon { --mdc-icon-size: 18px; }
  button.btn:hover { background: var(--secondary-background-color); }
  button.btn.danger { color: var(--error-color, #db4437); }
  button.btn.tool { padding: 2px 6px; border-color: transparent; }
  button.btn.tool.on { color: var(--primary-color); background: var(--secondary-background-color); }
  button.btn:disabled { opacity: .35; cursor: default; background: transparent; }
  .history .sep { width: 10px; }
  .history { position: sticky; top: 0; z-index: 5; display: flex; justify-content: flex-end; gap: 4px; padding: 4px 0 8px;
             background: var(--ha-card-background, var(--card-background-color, transparent)); }
  .history button.btn { padding: 6px 10px; border-color: var(--divider-color); }
  .item { margin: 8px 0; }
  .item.sel { border-color: var(--primary-color); }
  .item > summary { padding: 8px 10px; font-weight: 400; min-height: 24px; }
  .item .title { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .item .tools { display: flex; gap: 0; }
  .item .children { margin-top: 8px; padding-left: 10px; border-left: 2px solid var(--divider-color); }
  .sub { margin: 10px 0 0; border-style: dashed; }
  .sub > summary { padding: 8px 12px; font-size: 14px; }
  .steprow { display: flex; align-items: center; gap: 4px; }
  .steprow ha-form { flex: 1; }
  .plan { position: relative; user-select: none; -webkit-user-select: none; }
  .plan img { width: 100%; display: block; border-radius: 8px; }
  .ovprev { position: relative; overflow: hidden; border-radius: 8px; isolation: isolate; margin: 10px 0; }
  .ovprev img { display: block; width: 100%; }
  .ovprev .ov { position: absolute; inset: 0; height: 100%; opacity: var(--pep-overlay-opacity, 1); }
  .marker { position: absolute; width: 24px; height: 24px; margin: -12px 0 0 -12px; border-radius: 50%; box-sizing: border-box;
            background: var(--primary-color); color: #fff; border: 2px solid #fff; font-size: 11px; line-height: 20px;
            text-align: center; cursor: grab; touch-action: none; box-shadow: 0 1px 4px rgba(0,0,0,.5); }
  .marker.sel { background: var(--accent-color, #ff9800); z-index: 2; transform: scale(1.25); }
  .marker.drag { cursor: grabbing; }
  .shapes { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
  .shapes path { fill: var(--primary-color); fill-opacity: .12; stroke: var(--primary-color); stroke-width: 2px;
                 stroke-dasharray: 6 4; vector-effect: non-scaling-stroke; pointer-events: all; cursor: pointer; }
  .shapes path.sel { fill: var(--accent-color, #ff9800); fill-opacity: .25; stroke: var(--accent-color, #ff9800); stroke-dasharray: none; }
  .shapes path.line { fill: none; stroke-width: 5px; stroke-dasharray: none; pointer-events: stroke; }
  .vertex { position: absolute; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; box-sizing: border-box; z-index: 3;
            background: var(--accent-color, #ff9800); border: 2px solid #fff; cursor: grab; touch-action: none; }
  .vertex.mid { width: 14px; height: 14px; margin: -7px 0 0 -7px; opacity: .55; cursor: copy; }
  .guide { border: 1px solid var(--divider-color); border-radius: 10px; padding: 10px 12px; margin: 0 0 10px; font-size: 14px; scroll-margin-top: 56px; min-height: 96px; box-sizing: border-box; }
  .guide.active { border: 2px solid var(--accent-color, #ff9800); }
  .guide .toolbar { margin: 8px 0 0; }
  button.btn.cta, button.btn.cta:hover { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  .plan.drawing, .plan.drawing .shapes path { cursor: crosshair; }
  .plan.drawing .marker { pointer-events: none; opacity: .35; } /* a point can be placed under a marker */
  .readout { font-size: 12px; color: var(--secondary-text-color); margin-top: 6px; min-height: 16px; }
`;
