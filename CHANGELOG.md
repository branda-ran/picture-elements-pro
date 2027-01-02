# Changelog

## [1.3.0]

Areas, lines and circles that light up with your rooms.

### Added
- `areas`: polygons with rounded corners (`corner_radius`), circles (`circle`) and open lines (`closed: false`) with moving dashes (`flow`).
- Fill, border, opacity, CSS blend mode, radial or linear fade (`gradient`) and a background image (`background`).
- A Home Assistant area (`area`) or a custom entity as the reference: colour, tap and long press follow it. `lights` takes a list of lamps.
- State rules from one or more entities; conditions accept at least one of a list with `any:` (also in spots and `visible_if`).
- In a mode that shows a value (temperature, energy…), an area is filled with the colour of the value.
- `action: zoom` on an area.
- A counter on the mode buttons (`badge`, enabled on the default Lights mode).
- `idle_return`: back to the default mode after some seconds without touches.
- Visual editor: areas are drawn on the plan preview, which also has the buttons to add spots, labels, groups, areas, circles and lines.
- [Examples](docs/examples.md).

### Changed
- The editor opens with every section closed except the plan preview.
- Options are shown only when they make sense; a chosen image can be removed.
- The distributed file is minified.

### Fixed
- Undo and redo keep the scroll position and the selection.
- The keyboard focus stays on a mode button after pressing it.

## [1.2.0]

A different background for each mode, cameras as images, and a more complete editor.

### Added
- A mode can have its own background image (`image: {day, night}` in the mode), for example another plan for a security or climate view. It fades over the old image, is loaded the first time the mode is used and fills the same frame as the main image, so every element stays in place. The editor has a "Background image" section in every mode.
- The image of a mode is now an overlay on the main image, with opacity, blend mode, scale, rotation, position, fit and CSS filters, and a live preview in the editor.
- Images can be picked from the Home Assistant media browser in the editor, and can also be a camera or an image entity (the plan, the night image or a mode's image). The picture is followed when the entity changes, and the plan follows its size.
- At the top of the editor, : edit the whole card as YAML, copy the card in the HA editor and undo and redo buttons. Each batch of edits is one step (up to 60); edits still waiting to be sent are included, and a change made in the code editor of the dialog is a step too.

### Changed
- The main image always stays visible and sets the size and proportions of the plan. Transparent areas of a mode's image now show it.
- Day / night is now detected whenever `image.night_when` is set, so modes can have a night image even if the main image has none.
- Actions are run by Home Assistant itself (`hass-action`), so `confirmation` uses Home Assistant's own dialog instead of the browser's.

### Internal
- The source code is now split into modules (`src/`) and bundled into a single file, `dist/picture-elements-pro.js`.

## [1.1.0]

A faster visual editor, YAML editing per element and more control over corners.

### Added
- YAML per element: every spot, label, group, corner and mode has a `</>` button (shown when hovering its row) to edit just that part in YAML, including the children of groups. Valid changes apply immediately; invalid YAML is ignored.
- Editor section for corners: add them (a free position is suggested) and set position, layout, sizes, radius, padding, style, visibility and the elements inside. It also holds the “same size for all” option.
- `name` field for corners, as for groups. It is shown in the editor list and used as the screen-reader name.

### Changed
- The “Plan Image” section of the editor is now called “Image”, with the “Day image” and “Night image” fields.
- Groups and corners no longer show tap, hold and double tap actions, which had no effect on them.

### Performance
- The editor builds sections, elements and sub-sections (Style, States, Visibility, Advanced) only when you open them, and empties them when you close them. Row buttons appear on hover.
- Forms receive `hass` once, when created, instead of being reassigned and redrawn on every state change in the home.
- Edits are sent to Home Assistant in batches after 200 ms, because each one rebuilds the preview card. Pending edits are sent when the editor closes.

## [1.0.0]

First public release.

### Added

**Plan**
- A floor plan card that draws on your own image. The whole plan scales together, so icons, texts and positions never drift on phones, tablets or wall panels.
- Positions in image pixels or percentages; sizes with a single `scale` multiplier (card, group or element).
- Day and night image with a fade, switched by any entity (`binary_sensor`, `input_boolean`, `sun.sun`).
- Images from `/local`, URLs or the Home Assistant media library (`media-source://`).

**Elements**
- `spot`: the icon of an entity, a value of another entity, or the icon of another entity, depending on the mode.
- `label`: a text or value, with an optional coloured dot (air quality, for example).
- `group`: elements laid out together with a fixed `pitch` or `gap`, in a row or a column; hides itself when nothing inside is visible.
- `corners`: boxes attached to a corner of the plan, optionally of equal size.

**Modes**
- Lights, Temperature and Energy modes out of the box, with mode buttons under the plan.
- Custom modes: icon, text or both on the button; any content name; show an entity as a value or as an icon; `modes: false` for no modes at all.
- The selected mode is remembered per image.

**States and colours**
- State rules (`states`) to change icon, colour, glow, animation or visibility for on, off, unavailable or any other state, also based on another entity.
- Unavailable and unknown entities are drawn grey.
- Colour steps for values, with ready-made `power` and `temp` scales; steps can be set on an element or on a mode.
- Home Assistant colour names (`red`, `amber`, `primary`…), the theme's state colours, and the colour of RGB lights.
- Translucent glow (`glow`, `glow_opacity`) and the `spin`, `shake` and `pulse` animations.
- `icon_template` to take the icon from the state (for example `mdi:weather-{state}`).

**Look and feel**
- Everything follows the Home Assistant theme; glass, boxes, corners and mode buttons can be changed from `appearance` or with `--pep-*` CSS variables.
- Glass and box backgrounds, borders, padding, aspect ratio and free CSS (`style`) on any element. Animating or transforming an icon never moves its position.

**Actions**
- `tap_action`, `hold_action` and `double_tap_action` with `more-info`, `toggle` (aware of locks, covers, buttons, scenes), `navigate`, `url`, `call-service` / `perform-action` and `confirmation`.

**Visual editor**
- Edit everything from the dashboard: image, general options, modes, elements.
- Place elements by dragging markers on a preview of the plan.
- Style, states, visibility, actions and colour steps for every element and mode.

**Accessibility and performance**
- Keyboard use (Tab, Enter, Space), screen-reader names, touch targets of at least 40 px, no focus border after a tap.
- Updates are targeted: only the elements that depend on a changed entity or on the mode are redrawn, and nothing is touched when the drawing would not change.

### Repository
- GitHub Action that validates the repository with HACS and checks the JavaScript on every push and pull request.
- GitHub Action that publishes a release (with the card file attached and the notes taken from this changelog) when a `vX.Y.Z` tag is pushed.
