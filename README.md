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

<img width="500" height="451" alt="PEP" src="https://github.com/branda-ran/picture-elements-pro/blob/main/images/PEP.GIF" />

<img width="500" alt="PEP Settings" src="https://github.com/branda-ran/picture-elements-pro/blob/main/images/PEP%20Settings.png" />


## Installation

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=branda-ran&repository=picture-elements-pro&category=plugin)

Use the button above, or add the repository by hand:

**Home Assistant 2026.10+** → *Settings → Marketplace (On Home Assistant 2026.10 or older, use HACS instead) → Add from link* → paste `https://github.com/branda-ran/picture-elements-pro`, type *Dashboard* → install → reload the page.

**Manual** → copy `picture-elements-pro.js` to `/config/www/`, then *Settings → Dashboards → Resources → Add*: URL `/local/picture-elements-pro.js`, type *JavaScript module*.

## Quick start

1. Edit a dashboard → *Add card* → **Picture Elements PRO**.
2. In *Image* enter the image (`/local/plan.png` or `media-source://image_upload/…`).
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

## How it works

**Positions.** `at: [x, y]` are pixels of your image, or percentages (`'50%'`). They never drift when the card is resized.

**Sizes.** At `scale: 1` an icon is 5 % of the image width, and they grow or shrink together with the plan.

**Modes.** The buttons under the plan choose what every point shows:

| Mode | The spot shows |
|---|---|
| Lights | the icon of `entity` |
| Temperature | the value of `temp` |
| Energy | the value of `power` |

Use your own modes with `modes:` (it replaces these three), or `modes: false` for no buttons at all (spots then always show their icon).

## Card options

| Option | Default | What it does |
|---|---|---|
| `image.day` | required | image |
| `image.night`, `image.night_when` | | night image, shown when `night_when` (a binary_sensor, input_boolean or `sun.sun`) is on / below the horizon. The modes' night images need `night_when` too |
| `image.fade` | 600 | fade time in ms |
| `image.size` | read from the image | `[width, height]`, only if you want layout before the image loads |
| `scale` | 1 | size of all icons and texts |
| `modes`, `default_mode`, `mode_bar` | 3 modes, none, true | see *Modes*; `mode_bar: false` hides the buttons |
| `colors` | theme | `on`, `off`, `unavailable` icon colours |
| `state_color` | true | `false` = icons keep the neutral colour even when on |
| `glow`, `glow_opacity` | on, 0.5 | see *Look and feel* |
| `appearance` | theme | glass / box / corner / buttons look, see *Look and feel* |
| `corners`, `corners_size`, `corners_symmetric` | | boxes in the plan corners, see *Corners* |
| `storage_key` | automatic | where the selected mode is remembered |

## Spot

The main element: an icon or a value at a point.

| Option | What it does |
|---|---|
| `at` | `[x, y]` position (not needed inside a group) |
| `entity` | the entity whose icon is shown |
| `power`, `temp` | entities shown in the Energy / Temperature mode |
| any other name | entity for a custom mode with `content: <that name>` |
| `icon`, `icon_off` | fixed icon / icon when off (default: the entity icon) |
| `icon_template` | icon from the state, e.g. `mdi:weather-{state}` |
| `name` | text for tooltip and screen readers |
| `scale` | size multiplier |
| `color_on`, `color_off` | icon colours (see *Colours*) |
| `state_color`, `glow`, `glow_opacity` | per-element override of the card options |
| `anim` | `spin`, `shake` or `pulse` while the entity is active |
| `states` | rules for on / off / any state, see *States* |
| `steps`, `color_scale` | colours of the value, see *Colour steps* |
| `always` | visible in every mode |
| `show_in`, `hide_in` | list of mode ids where it is shown / hidden |
| `visible_if` | show only while a condition is true (same syntax as `when`) |
| `tap_action`, `hold_action`, `double_tap_action` | see *Actions* |
| `glass`, `padding`, `aspect_ratio`, `style` | see *Look and feel* |

Unavailable and unknown entities are drawn grey, without glow or animation. An entity that does not exist shows a red question mark and a warning in the browser console.

## States

Change the look of a spot for a state. The first rule that matches wins.

```yaml
- at: ['50%', '40%']
  entity: sensor.computer
  states:
    - when: on                 # one state, or a list: [on, playing]
      icon: mdi:monitor
      color: amber
      glow: always
    - when: off
      icon: mdi:monitor-off
    - when: { entity: switch.desk, state: 'off' }   # a different entity
      icon: mdi:power-plug-off-outline
    - when: unavailable
      hidden: true
```

A rule can set `icon`, `color`, `glow`, `anim`, `hidden`, `tap_action`, `hold_action`. For several conditions at once write `when` as a list: all of them must be true. A condition can be `{entity, state, not, above, below, attribute}`.

## Label

A text or value, with an optional coloured dot.

```yaml
- type: label
  at: ['90%', '10%']
  entity: sensor.outdoor_temp
  color_scale: temp
- type: label
  at: ['90%', '15%']
  entity: sensor.air_quality
  text: Air
  dot: true                        # shows "Air ●" coloured by the value
  steps: [[50, '#4DB8D8'], [100, '#5DC98A'], '#F26B6B']
```

Options: `at`, `entity`, `text`, `prefix`, `suffix`, `dot`, `dot_size`, `name`, `scale`, `steps`, `color_scale`, `box`, `border`, `glass`, `padding`, `aspect_ratio`, `style`, `show_in`, `hide_in`, `visible_if` and the three actions.

## Group

Places several elements together, with the same distance between them.

```yaml
- type: group
  at: ['32%', '95%']
  pitch: 83                        # centre-to-centre distance (px or %)
  children:
    - entity: switch.speaker
    - entity: media_player.tv
    - entity: light.led_tv
```

Options: `at`, `layout` (`row` or `column`), `pitch` or `gap`, `scale`, `box`, `glass`, `padding`, `aspect_ratio`, `style`, `reserve_space` (keep the place of hidden children, default true), `hide_if_empty` (hide the group when no child is visible, default true), `show_in`, `hide_in`, `children`.

## Corners

Boxes attached to a corner of the plan, for example indoor and outdoor temperature.

```yaml
corners:
  - position: bottom-left          # top-left, top-right, bottom-left, bottom-right
    children:
      - type: label
        entity: sensor.outdoor_temp
        color_scale: temp
```

Options: `position`, `layout` (`column` default, or `row`), `gap`, `width`, `height`, `radius`, `padding`, `aspect_ratio`, `scale`, `style`, `hide_if_empty`, `children`. `corners_size: {width, height}` gives the same size to every corner and `corners_symmetric: true` makes them equal after measuring.

## Modes in detail

```yaml
modes:
  - id: lights
    name: Lights                   # text on the button (leave out for an icon-only button)
    icon: mdi:lightbulb-group      # icon on the button (leave out for a text-only button)
    icon_color: grey               # button icon colour
    icon_color_active: amber       # button icon colour when selected
    content: icon                  # what spots show: icon, power, temp, or a name you invent
  - id: humidity
    name: Humidity
    content: humidity              # every spot with `humidity: sensor.x` shows that value
  - id: video
    icon: mdi:cctv
    content: security
    as: icon                       # show spot.security as an icon instead of a value
    image:                         # optional: another background while this mode is selected
      day: /local/plan-security.png
      night: /local/plan-security-night.png
```

A mode can also have `steps` or `color_scale` to colour the values it shows.

**Background image of a mode.** While the mode is selected its `image.day` replaces the main image (`image.night` at night; without it the day image is used). It fades over the old one and is loaded the first time the mode is used. It fills the same frame as the main image, so use an image with the same proportions: a different shape is cropped and every element stays where it is. Telling day from night needs `image.night_when` on the card.

## Colour steps

Colours of a value, from low to high: a value gets the colour of the first step it is **below**; the last item is the colour for everything above.

```yaml
steps:
  - [20, '#4DB8D8']   # below 20
  - [60, '#5DC98A']   # below 60
  - '#F26B6B'         # 60 and above
```

`color_scale: power` and `color_scale: temp` are two ready-made scales. When nothing is set, the Energy mode uses `power` and the Temperature mode uses `temp`. Steps on an element win over the mode, which wins over the ready-made scale.

## Actions

`tap_action`, `hold_action` and `double_tap_action` work as in any Home Assistant card: `none`, `more-info`, `toggle`, `navigate` (`navigation_path`), `url`, `call-service` / `perform-action` (`service` or `perform_action`, `data`, `target`), with optional `confirmation`.

By default a tap toggles lights, switches and fans and opens *more info* for everything else; a long press opens *more info*.

## Look and feel

Everything comes from your theme (`--ha-card-*`, `--primary-color`, `--state-*-color`…). Change it only where you want.

**Colours** accept Home Assistant colour names (`red`, `amber`, `primary`, `grey`…), any CSS colour or `var(--your-variable)`.

**Glow.** Active icons glow softly. `glow: false` turns it off, `glow: always` keeps it on even when the entity is off, `glow_opacity: 0.2` makes it more transparent (default 0.5). A theme filter works too: `glow: --my-filter-variable`.

**Glass and boxes.** `glass: box` or `glass: circle` puts the element on a glass background, `box: true` on a solid one (labels and groups), `border: true` draws a border in the colour of the value. `padding` and `aspect_ratio` shape it. `style` accepts any CSS, e.g. `style: {font-weight: 700}`; it never moves the point. Inside `style`, `2%w` means 2 % of the image width.

**Appearance.** Change the look for the whole card, with plain CSS values or your own variables:

```yaml
appearance:
  glass: { background: var(--my-glass), border: ..., radius: 16px, shadow: ..., blur: 12px }
  box: { background: ..., radius: ... }
  corner: { background: ... }
  chips: { background: ..., border: ..., radius: ..., color: ..., icon_color: ...,
           active_background: ..., active_border: ..., active_color: ..., active_icon_color: ... }
```

These are CSS variables (`--pep-glass-bg`, `--pep-chip-bg`, `--pep-icon-off`…) that card-mod or a theme can also set.

## Troubleshooting

- **An icon is a red question mark**: the entity id is wrong.
- **Nothing shows in a mode**: spots only appear if they have what that mode needs (`power` for Energy, `temp` for Temperature…). Add `always: true` to show an element in every mode.
- **Icons look too small or too big**: use `scale` on the card, a group or an element.
- **Off icons have the wrong colour**: set `colors.off`, for example `colors: {off: white}`.

## Support

Found a problem or have an idea? Open an [issue](../../issues) and include the card version, your Home Assistant version, your device and browser/app (for example "iPhone 15, Companion app" or "Windows, Chrome") and the card configuration.

## Credits

Developed with the help of [Claude](https://www.anthropic.com/claude) by Anthropic.

## License

[MIT](LICENSE)
