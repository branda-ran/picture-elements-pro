[![Release](https://img.shields.io/github/v/release/branda-ran/picture-elements-pro.svg)](https://github.com/branda-ran/picture-elements-pro/releases/latest)
[![Marketplace Custom](https://img.shields.io/badge/Marketplace-Custom-orange.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![License](https://img.shields.io/github/license/branda-ran/picture-elements-pro.svg)](LICENSE)

# Picture Elements PRO

Picture Elements taken to a whole new level. Designed for the Home Assistant floor plan, but usable for any image. Add icons, values, and groups to your image, switch between different modes (lights, temperature, energy, custom...), and easily and intuitively customize the tab to match your theme.

- Place everything visually: drag icons on the plan, no coordinates to type.
- One point can show a light, its power and a temperature, depending on the mode.
- Icons change with the state of the entity (on, off, unavailable, or any rule you add), and can be styled or animated.
- Day and night image, glass boxes, groups, corners.
- Works on phones, tablets and wall panels: the whole plan scales together.

<img width="500" height="451" alt="PEP" src="https://raw.githubusercontent.com/branda-ran/picture-elements-pro/refs/heads/main/images/PEP.GIF" />

<img width="500" alt="PEP Settings" src="https://raw.githubusercontent.com/branda-ran/picture-elements-pro/refs/heads/main/images/PEP_Settings.png" />


## Features

- **Visual editor**: add elements and drag them on the plan preview. No coordinates to type.
- **Modes**: one point can show a light, its power and a temperature. The buttons under the plan choose what every point shows, and you can create your own modes.
- **State rules**: icon, colour, animation or visibility follow the state of any entity (on, off, unavailable, or a rule you write).
- **Responsive**: the whole plan scales as one, so positions never drift on a phone, a tablet or a wall panel.
- **Groups and corners**: blocks of icons that move from a single anchor point, and boxes attached to the card corners.
- **Looks**: glass and solid boxes, a soft translucent glow and animations, all following your theme. Every element can also be styled individually with plain CSS.
- **Images**: separate day and night images, plus an optional dedicated image for any mode.

## How it differs from the built-in picture-elements

- Positions are pixels or percentages of **your image** and scale with it, with no `transform` that moves things around.
- A single element covers every mode, instead of one copy per view.
- State changes (icon, colour, animation, visibility) are declared on the element, with no `conditional` blocks.
- It uses its own configuration format, so existing picture-elements YAML has to be rewritten.

## Installation

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=branda-ran&repository=picture-elements-pro&category=plugin)


**Home Assistant 2026.10+**

1. *Settings → Marketplace (On Home Assistant 2026.10 or older, use HACS instead) → Add from link* → paste `https://github.com/branda-ran/picture-elements-pro`, type *Dashboard*
2. Install **Picture Elements PRO** and reload the browser page.

**Manual**

1. Copy `dist/picture-elements-pro.js` to `/config/www/`.
2. *Settings → Dashboards → ⋮ → Resources → Add*: URL `/local/picture-elements-pro.js`, type *JavaScript module*.
3. After an update, add `?v=2` (then `?v=3`…) to the URL, or clear the cache.

## Quick start

1. Edit a dashboard → *Add card* → **Picture Elements PRO**.
2. In *Plan image* enter the image (`/local/plan.png` or `media-source://image_upload/…`).
3. In *Elements* press **Spot** and pick the entity (and the power / temperature sensors if you like).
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

Everything you can configure (card, spots, labels, groups, corners, modes, states, colours, appearance, actions) is in the **[configuration reference](https://github.com/branda-ran/picture-elements-pro/blob/main/docs/configuration.md)**.


## Support

Found a problem or have an idea? Open an [issue](../../issues) and include the card version, your Home Assistant version, your device and browser/app (for example "iPhone 15, Companion app" or "Windows, Chrome") and the card configuration.


## License

[MIT](LICENSE)
