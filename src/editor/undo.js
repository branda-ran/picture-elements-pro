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
    // the selection stays, so undoing a point does not stop the drawing
    if (this._sel !== null && !(this._config.elements || [])[Number(this._sel.split('.')[0])]) this._sel = null;
    if (this._selArea !== null && !(this._config.areas || [])[this._selArea]) this._selArea = null;
    const restore = this._holdScroll();
    this._renderAll();
    this._flush(true);
    restore();
  }

  // every box around the editor that scrolls (the dialog of Home Assistant, the page), through shadow roots
  _scrollers() {
    const list = [];
    for (let n = this; n; n = n.assignedSlot || n.parentNode || n.host) {
      if (n.nodeType === 1 && n.scrollTop > 0) list.push([n, n.scrollTop]);
    }
    return list;
  }

  // while the editor is drawn again its height is kept, and the scroll position is put back
  _holdScroll() {
    const saved = this._scrollers();
    this.style.display = 'block';
    this.style.minHeight = this.offsetHeight + 'px';
    const put = () => saved.forEach(([n, top]) => { n.scrollTop = top; });
    return () => {
      put();
      requestAnimationFrame(put);
      clearTimeout(this._holdTimer);
      // by now forms and plan image have taken their place
      this._holdTimer = setTimeout(() => { this.style.minHeight = ''; put(); }, 400);
    };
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
