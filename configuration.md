# Configuration reference

Everything you can set in **Picture Elements PRO**. For installation and a quick start, go back to the [README](https://github.com/branda-ran/picture-elements-pro#readme).

- [How it works](#how-it-works)
- [Images](#images)
- [Card options](#card-options)
- [Spot](#spot)
- [States](#states)
- [Areas](#areas)
- [Label](#label)
- [Group](#group)
- [Corners](#corners)
- [Modes in detail](#modes-in-detail)
- [Colour steps](#colour-steps)
- [Actions](#actions)
- [Look and feel](#look-and-feel)
- [Visual editor](#visual-editor)
- [Troubleshooting](#troubleshooting)

## How it works

**Positions.** `at: [x, y]` are pixels of your image, or percentages (`'50%'`). They never drift when the card is resized.

**Sizes.** At `scale: 1` an icon is 5 % and a text 1.9 % of the image width (50 px and 19 px on a plan 1000 px wide), and they grow or shrink together with the plan. `scale: 1.5` is 50 % bigger, `0.8` is smaller. Set `scale` on the card, on a group or on a single element: the values multiply. Text never gets smaller than 8 px on screen and every tappable point keeps a touch area of at least 40 px.

**Modes.** The buttons under the plan choose what every point shows:

| Mode | The spot shows |
|---|---|
| Lights | the icon of `entity` |
| Temperature | the value of `temp` |
| Energy | the value of `power` |

Use your own modes with `modes:` (it replaces these three), or `modes: false` for no buttons at all (spots then always show their icon).

## Images

`image.day`, `image.night` and the image of a mode can be:

- a file: `/local/plan.png`, `media-source://image_upload/…` or a URL. In the editor you can pick it from the Home Assistant media browser;
- the entity id of a **camera** or an **image** entity, for example the map of a robot vacuum. The plan follows the picture when it changes, also if its size changes.

**Day and night.** Set `image.night_when` (a binary_sensor, input_boolean or `sun.sun`) and the card fades to `image.night` when it is on / below the horizon. Day and night are detected whenever `night_when` is set, so a mode can have its own night image even if the main image has none.

**Image of a mode.** A mode can have its own background, see [Modes in detail](#modes-in-detail).

## Card options

| Option | Default | What it does |
|---|---|---|
| `image.day` | required | the image: a file (`/local/plan.png`, `media-source://…`, a URL) or a `camera.` / `image.` entity |
| `image.night`, `image.night_when` | | night image, shown when `night_when` (a binary_sensor, input_boolean or `sun.sun`) is on / below the horizon. The modes' night images need `night_when` too |
| `image.fade` | 600 | fade time in ms |
| `image.size` | read from the image | `[width, height]`, only if you want the layout before the image loads |
| `scale` | 1 | size of all icons and texts |
| `modes`, `default_mode`, `mode_bar` | 3 modes, none, true | see [Modes in detail](#modes-in-detail); `mode_bar: false` hides the buttons |
| `colors` | theme | `on`, `off`, `unavailable` icon colours |
| `idle_return` | 0 (never) | seconds without touches after which the card goes back to `default_mode` and leaves the zoom |
| `badge` (in a mode) | Lights only | `true` = counter of the card's lights that are on, or a list of entities to count |
| `state_color` | true | `false` = icons keep the neutral colour even when on |
| `glow`, `glow_opacity` | on, 0.5 | see [Glow](#glow) |
| `appearance` | theme | glass / box / corner / buttons look, see [Appearance](#appearance) |
| `corners`, `corners_size`, `corners_symmetric` | | boxes in the plan corners, see [Corners](#corners) |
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
| `color_on`, `color_off` | icon colours (see [Colours](#colours)) |
| `state_color`, `glow`, `glow_opacity` | per-element override of the card options |
| `anim` | `spin`, `shake` or `pulse` while the entity is active |
| `states` | rules for on / off / any state, see [States](#states) |
| `steps`, `color_scale` | colours of the value, see [Colour steps](#colour-steps) |
| `always` | visible in every mode |
| `show_in`, `hide_in` | list of mode ids where it is shown / hidden |
| `visible_if` | show only while a condition is true (same syntax as `when`) |
| `tap_action`, `hold_action`, `double_tap_action` | see [Actions](#actions) |
| `glass`, `padding`, `aspect_ratio`, `style` | see [Look and feel](#look-and-feel) |

Unavailable and unknown entities are drawn grey, without glow or animation. An entity that does not exist shows a red question mark and a warning in the browser console.

## States

Change the look of a spot for a state. The first rule that matches wins.

```yaml
- at: ['50%', '40%']
  entity: sensor.imac
  states:
    - when: Acceso                 # one state, or a list: [on, playing]
      icon: mdi:monitor
      color: amber
      glow: always
    - when: Spento
      icon: mdi:monitor-off
    - when: { entity: switch.video, state: 'off' }   # a different entity
      icon: mdi:power-plug-off-outline
    - when: unavailable
      hidden: true
```

A rule can set `icon`, `color`, `glow`, `anim`, `hidden`, `tap_action`, `hold_action`. For several conditions at once write `when` as a list: all of them must be true. A condition can be `{entity, state, not, above, below, attribute}`.

## Areas

Polygons drawn above the images and below the elements.

```yaml
areas:
  - name: Living room
    points: [['10%', '12%'], ['45%', '12%'], ['45%', '38%'], ['30%', '50%'], ['10%', '50%']]
    entity: light.sofa          # optional: tap toggles it, long press opens it
    temp: sensor.living_temp    # optional: fill colour in the Temperature mode
    stroke: grey
    dash: [8, 6]
    states:
      - when:                   # both on
          - { entity: light.sofa, state: 'on' }
          - { entity: light.table, state: 'on' }
        fill: amber
        fill_opacity: 0.45
        blend: screen
      - when:                   # at least one on
          any:
            - { entity: light.sofa, state: 'on' }
            - { entity: light.table, state: 'on' }
        fill: amber
        fill_opacity: 0.2
```

| Option | Default | What it does |
|---|---|---|
| `area` | | id of a Home Assistant area (the usual reference): its lights give the colour and are toggled by a tap, its temperature and humidity sensors feed the modes |
| `entity` | | custom main entity, instead of the area: colour, tap, long press and states follow it |
| `points` | required | `[x, y]` corners, in image pixels or `%`. At least 3 (the editor draws up to 10) |
| `circle` | | `{at: [x, y], radius: '10%'}` instead of `points`. The radius is in pixels or `%` of the width |
| `corner_radius` | 0 | rounded corners, in plan units |
| `gradient`, `gradient_angle` | none, 0 | the fill fades to transparent: `radial` from the centre, `linear` from a middle line to both sides (90 = top and bottom) |
| `background` | | image inside the shape: `day`, `night` and the same adjustments as the image of a mode (`opacity`, `blend`, `fit`, `scale`, `rotation`, `x`, `y`, `filter`). A rule can set `background_opacity` |
| `fill`, `fill_opacity` | from the entity or lights | fill colour and opacity |
| `stroke`, `stroke_width`, `stroke_opacity` | none, 2, 1 | border. The width is in plan units: 2 is 2 px on a plan 1000 px wide |
| `dash` | solid | dash and gap, e.g. `[8, 6]` |
| `blend` | normal | CSS `mix-blend-mode` |
| `states` | | rules: `when` plus any of the options above, or `hidden: true`. The first match wins |
| `lights` | | list of lamps: the fill takes their colour, stronger the brighter they are. A matching rule wins over it. Tap turns them all on or off (unless `entity` or `tap_action` is set) |
| `closed` | true | `false` = an open line (2 points or more), coloured on the border: doors, windows, cables |
| `flow` | off | `true` or `reverse`: the dashes move. Also in `states` |
| `tap_action: {action: zoom}` | | zooms the plan on the area (also for `hold_action` and `double_tap_action`); tap again, the button or Esc to go back |
| `temp`, `power`, custom | | in the mode with that content, the fill follows the value (`steps`, `color_scale`). State rules are not applied there |
| `show_in`, `hide_in`, `visible_if` | | as for spots. Areas are also shown when no mode is selected |
| `entity`, `tap_action`, `hold_action`, `double_tap_action` | | an area without any of these lets clicks through |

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
    - entity: switch.audio
    - entity: media_player.tv
    - entity: light.led_tv
```

Options: `name`, `at`, `layout` (`row` or `column`), `pitch` or `gap`, `scale`, `box`, `glass`, `padding`, `aspect_ratio`, `style`, `reserve_space` (keep the place of hidden children, default true), `hide_if_empty` (hide the group when no child is visible, default true), `show_in`, `hide_in`, `children`.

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

Options: `name` (shown in the editor and read by screen readers), `position`, `layout` (`column` default, or `row`), `gap`, `width`, `height`, `radius`, `padding`, `aspect_ratio`, `scale`, `style`, `hide_if_empty`, `children`. `corners_size: {width, height}` gives the same size to every corner and `corners_symmetric: true` makes them equal after measuring.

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

Actions are run by Home Assistant itself, so `confirmation` shows its own confirmation dialog.

By default a tap toggles lights, switches and fans and opens *more info* for everything else; a long press opens *more info*.

## Look and feel

Everything comes from your theme (`--ha-card-*`, `--primary-color`, `--state-*-color`…). Change it only where you want.

### Colours

Colours accept Home Assistant colour names (`red`, `amber`, `primary`, `grey`…), any CSS colour or `var(--your-variable)`.

### Glow

Active icons glow softly. `glow: false` turns it off, `glow: always` keeps it on even when the entity is off, `glow_opacity: 0.3` makes it more transparent. A theme filter works too: `glow: --my-filter-variable`.

### Glass and boxes

`glass: box` or `glass: circle` puts the element on a glass background, `box: true` on a solid one, `border: true` draws a border in the colour of the value. `padding` and `aspect_ratio` shape it. `style` accepts any CSS, e.g. `style: {font-weight: 700}`; it never moves the point. Inside `style`, `2%w` means 2 % of the image width and `3%h` 3 % of its height.

### Appearance

Change the look for the whole card, with plain CSS values or your own variables:

```yaml
appearance:
  glass: { background: var(--my-glass), border: ..., radius: 16px, shadow: ..., blur: 12px }
  box: { background: ..., radius: ... }
  corner: { background: ... }
  chips: { background: ..., border: ..., radius: ..., color: ..., icon_color: ...,
           active_background: ..., active_border: ..., active_color: ..., active_icon_color: ... }
```

### CSS variables

These can also be set by a theme or by card-mod.

| Variable | What it changes |
|---|---|
| `--pep-glass-bg`, `--pep-glass-border`, `--pep-glass-radius`, `--pep-glass-shadow`, `--pep-blur` | glass boxes and circles |
| `--pep-box-bg`, `--pep-box-radius` | solid boxes |
| `--pep-corner-bg` | corner boxes |
| `--pep-icon-off`, `--pep-icon-unavailable` | default icon colours |
| `--pep-glow` | glow opacity (a percentage, set by `glow_opacity`) |
| `--pep-fade` | day / night fade time (set by `image.fade`) |
| `--pep-chip-bg`, `-border`, `-radius`, `-color`, `-icon`, `-shadow`, `-backdrop`, `-height` | mode buttons |
| `--pep-chip-active-bg`, `-border`, `-color`, `-icon` | selected mode button |

## Visual editor

Everything can be done in the visual editor, which has these sections: *Image*, *General*, *Modes*, *Elements*, *Areas*, *Corners* and *Plan preview*. Only the preview is open at start: it has the buttons to add spots, labels, groups, areas, circles and lines, and **Settings** opens the options of the selected one. Add an element with **Spot**, **Label** or **Group**, fill in its entities, then drag its numbered marker on the preview (or click the plan to place the selected element). Positions keep the unit you already used, pixels or percent.

At the top of the editor:

- **Edit the whole card as YAML** and **copy the card** as YAML text.
- **Undo** and **redo**: `Ctrl+Z`, `Ctrl+Shift+Z` or `Ctrl+Y` (`Cmd` on a Mac). Inside a text field the field keeps its own undo. Each batch of edits is one step, up to 60.

Every spot, label, group, corner and mode has a `</>` button on its row (shown when you hover it) to edit just that part as YAML: valid changes apply immediately, invalid YAML is ignored. Options the editor does not show (for example custom conditions in a rule) stay untouched.

## Troubleshooting

- **The card does not appear, or an old version loads**: open the browser console (F12) and look for the line `PICTURE-ELEMENTS-PRO v…`: it shows the version that is actually loaded. If it is not the one you installed, reload the page with the cache cleared. For manual installs, also change the number in the resource URL (`/local/picture-elements-pro.js?v=2`, then `?v=3`…) so the browser downloads the file again.
- **An icon is a red question mark**: the entity id is wrong. The browser console says which one.
- **Nothing shows in a mode**: spots only appear if they have what that mode needs (`power` for Energy, `temp` for Temperature…). Add `always: true` to show an element in every mode.
- **Icons look too small or too big**: use `scale` on the card, a group or an element.
- **Off icons have the wrong colour**: set `colors.off`, for example `colors: {off: white}`.
