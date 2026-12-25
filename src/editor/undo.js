// undo / redo: history of the configuration and its keyboard shortcuts
export const withUndo = (Base) => class extends Base {
  // one history step per batch of edits sent to Home Assistant
  _pushHistory() {
    const snap = JSON.stringify(this._config);
    if (snap === this._hist[this._hi]) return;
    this._hist.splice(this._hi + 1);
    this._hist.push(snap);
    if (this._hist.length > 60) this._hist.shift();
    this._hi = this._hist.length - 1;
    this._updateHistory();
  }

  _updateHistory() {
    if (!this._undoBtn) return;
    this._undoBtn.disabled = !(this._hi > 0 || this._emitTimer);
    this._redoBtn.disabled = this._hi >= this._hist.length - 1 || !!this._emitTimer;
  }

  _step(delta) {
    if (this._emitTimer) this._flush(); // what is still waiting becomes a step first
    const j = this._hi + delta;
    if (j < 0 || j >= this._hist.length) return;
    this._hi = j;
    this._config = JSON.parse(this._hist[j]);
    this._sel = null;
    this._renderAll();
    this._flush(true);
  }

  // Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z (or Ctrl+Y) redoes; text fields and code editors keep their own undo
  _key(ev) {
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.defaultPrevented || !this.isConnected) return;
    const k = ev.key.toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    const editable = (n) => n.nodeType === 1 && (['INPUT', 'TEXTAREA', 'SELECT'].includes(n.tagName) || n.isContentEditable
      || (n.classList && n.classList.contains('cm-editor')) || n.localName === 'ha-code-editor');
    if (ev.composedPath().some(editable)) return;
    ev.preventDefault();
    this._step(k === 'y' || ev.shiftKey ? 1 : -1);
  }
};
