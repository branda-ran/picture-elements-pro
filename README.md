[![Release](https://img.shields.io/github/v/release/branda-ran/picture-elements-pro.svg)](https://github.com/branda-ran/picture-elements-pro/releases/latest)
[![Marketplace Custom](https://img.shields.io/badge/Marketplace-Custom-orange.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![License](https://img.shields.io/github/license/branda-ran/picture-elements-pro.svg)](LICENSE)
# Picture Elements PRO

Picture Elements taken to a whole new level. Designed for the Home Assistant floor plan, but usable for any image. Add icons, values, and groups to your image, switch between different modes (lights, temperature, energy, custom...), and easily and intuitively customize the card to match your theme.

<img width="500" alt="Picture Elements PRO" src="https://raw.githubusercontent.com/branda-ran/picture-elements-pro/main/images/PEP.GIF" />

<img width="500" alt="Picture Elements PRO settings" src="https://raw.githubusercontent.com/branda-ran/picture-elements-pro/main/images/PEP_Settings.png" />

## Features

* **Visual editor**: add elements and drag them into place on a preview of your plan, with no coordinates to type. Includes undo / redo, copy, and YAML editing for the whole card or a single element.
* **Modes**: one point can show a light, its power and a temperature. The buttons under the plan choose what every point shows, and you can create your own modes.
* **Areas**: draw rooms as polygons and colour them from the state of one or more entities, or from a value such as the temperature.
* **State rules**: icon, colour, animation and visibility can follow the state of any entity (on, off, unavailable, or a condition you write).
* **Actions**: tap, hold and double tap on every icon and value, with the standard Home Assistant actions.
* **Images and overlays**: separate day and night images, and cameras or image entities (for example a robot vacuum map) as the background. Each mode can add its own overlay, such as a heat map, with adjustable opacity, blending, size, stretch, rotation, position and CSS filters.
* **Groups and corners**: blocks of icons that move as one, and boxes attached to the corners of the plan.
* **Responsive**: the whole plan scales as one, so everything stays in place on a phone, a tablet or a wall panel. Small texts stay readable and icons stay easy to tap.
* **Looks**: glass and solid boxes, a soft glow and animations, all following your theme. Every element can also be styled with plain CSS.

* **Examples**: see [docs/examples.md](docs/examples.md).

## How it differs from the built-in picture-elements

* Icons and texts scale with the image, instead of keeping a fixed size while the plan shrinks around them.
* Positions are pixels or percentages of your image, and always mark the centre of the element.
* A single element covers every mode, instead of one copy per view.
* State changes (icon, colour, animation, visibility) are declared on the element, with no `conditional` blocks.
* It uses its own configuration format: existing picture-elements YAML has to be rewritten.

## Installation

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=branda-ran&repository=picture-elements-pro&category=plugin)

Use the button above, or add the repository by hand:

Home Assistant 2026.10+ → Settings → Marketplace (On Home Assistant 2026.10 or older, use HACS instead) → Add from link → paste https://github.com/branda-ran/picture-elements-pro, type Dashboard → install → reload the page.

Manual → copy picture-elements-pro.js to /config/www/, then Settings → Dashboards → Resources → Add: URL /local/picture-elements-pro.js, type JavaScript module.

## Quick start

1. Edit a dashboard → *Add card* → **Picture Elements PRO**.
2. In *Image* enter the image (`/local/plan.png` or `media-source://image_upload/…`). Pick the file with the media browser, or choose a camera / image entity.
3. In *Elements* press **Spot**, choose the entity (and the power / temperature sensors if you like).
4. In *Plan preview* drag the numbered marker where you want it.

The same thing in YAML:

```yaml
type: custom:picture-elements-pro
image:
  day: /local/plan.png
elements:
  - at: ['66.6%', '72.8%']        # percent of the image, or pixels: [1337, 1112]
    entity: light.table
    power: sensor.table_power     # shown in the Energy mode
    temp: sensor.table_temp       # shown in the Temperature mode
```

## Documentation

- **[Configuration reference](https://github.com/branda-ran/picture-elements-pro/blob/main/docs/configuration.md)**: every option of the card, spots, labels, groups, corners, modes, states, colours, images, appearance and actions.
- **[Changelog](https://github.com/branda-ran/picture-elements-pro/blob/main/CHANGELOG.md)**: what changed in each version.

## Support

Found a problem or have an idea? Open an [issue](https://github.com/branda-ran/picture-elements-pro/issues) and include the card version, your Home Assistant version, your device and browser/app (for example "iPhone 15, Companion app" or "Windows, Chrome") and the card configuration.

## Credits

Developed with the help of [Claude](https://www.anthropic.com/claude) by Anthropic.

## License

[MIT](LICENSE)
