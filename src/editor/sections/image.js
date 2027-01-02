import { ENTITY, fld, when } from '../fields.js';

// Image section
export const withImage = (Base) => class extends Base {
  _buildImage(body) {
    const box = (n) => n.image;
    if (!this._config.image) this._config.image = {};
    const nightWhen = when({ ...fld.nested('image', 'night_when'), selector: ENTITY }, (c) => {
      const nights = [c.image, ...(Array.isArray(c.modes) ? c.modes.map((m) => m.image) : []), ...(c.areas || []).map((x) => x.background)];
      return !!c.image.night_when || nights.some((i) => i && i.night);
    });
    this._imageBlock(body, this._config, box, ['day', 'night'], () => { this._emit(); this._loadPlanImage(); }, {
      day_media: 'Day image', day_entity: 'or a camera / image entity',
      night_media: 'Night image (optional)', night_entity: 'or a camera / image entity',
      image_night_when: 'Show the night image when this entity is on',
    }, {
      day_media: 'Pick a file from the media browser or type a URL, /local/file.png, media-source://…',
      day_entity: 'The picture of a camera or image entity is used as the plan',
      image_night_when: 'A binary_sensor, input_boolean or sun.sun (below_horizon)',
    }, [nightWhen]);
  }
};
