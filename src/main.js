/*!
 * Picture Elements PRO
 * Picture Elements taken to a whole new level.
 * Designed for the Home Assistant floor plan, but usable for any image.
 * Add icons, values, and groups to your image, switch between different modes (lights, temperature, energy, custom...),
 * and easily and intuitively customize the tab to match your theme.
 */

import { CARD_VERSION, EDITOR_TAG, TAG } from './constants.js';
import { PictureElementsPro } from './card/card.js';
import { PictureElementsProEditor } from './editor/editor.js';

if (!customElements.get(EDITOR_TAG)) customElements.define(EDITOR_TAG, PictureElementsProEditor);

if (!customElements.get(TAG)) customElements.define(TAG, PictureElementsPro);
window.customCards = window.customCards || [];
window.customCards.push({
  type: TAG,
  name: 'Picture Elements PRO',
  description: 'A floor plan with icons, values, groups and modes placed on your own image',
  preview: false,
});
console.info(`%c ${TAG.toUpperCase()} %c v${CARD_VERSION} `, 'background:#03a9f4;color:#fff', 'background:#333;color:#fff');
