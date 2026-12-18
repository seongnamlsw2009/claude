# Decisions

- **Deliverable:** game — a browser side-scrolling katana action game, 3 stages + boss each, levels / stat points / stat skills; files: index.html, main.js, state.js, ui.js, sfx.js, plans/, engine/.
- **Budget:** 90 min (small game).
- **Frame:** 480×270, the hero 20 px tall (7 % of the short side, the face floor); whole-number scale to the window; a camera that follows the hero over a 1920 px stage.
- **Opening view:** the hero at the left end (start 0.06, 1) on the street, the first burning tower and its fire, the first ledge.
- **Input:** the user's brief plus two reference images (round 2): a burning cyberpunk city (crimson smoke sky, central spire with a ring highway, dark towers with violet-white neon strips and violet holo billboards with a triangle emblem, elevated highways, fire at the base, flying ships, dark rubble in front) and a black-coated samurai with a violet-white katana slash against black robots with red eyes, ring-rotor drones and a big mech with a red round eye. The forest and desert stages were removed at the user's request: three districts of the one burning city (outer ruins, ring highway, central spire).
- **Planes:** sky (crimson backdrop) · back (smoke clouds, distant skyline) · far (spire outline with violet strips, far skyline with windows, neon strips and violet billboards) · mid (6–8 dark towers with billboards, neon strips and fires; the elevated highway on pillars) · play (ground, ledges, cars, holo sign, broken guard rail) · fore (dark rubble silhouettes at the bottom edge only).
- **Shapes:** see briefs/*.json (tools/briefs.mjs `district()`): per district 115–123 shapes. Per frame on top (main.js `atmosphere`): horizon fire glow, the spire's ring with traffic, 3 ships, per-tower smoke plumes and flame tongues, highway car lights, triangle emblems with glitch, embers.
- **Forms:** towers ridged relief; ground relief strata; ledges relief panels; billboards flat emissive.
- **Materials:** panels on towers and ledges; courses on the street.
- **Light:** key from behind (azimuth 250°, elevation 30°), orange #ff8a4a; fire lamps flicker (model 'fire') at each tower base; violet neon lamps (steady) on towers and the holo sign. Bolts and the katana carry violet spark lights.
- **Motion:** hero (figure kit biped, scarf cloth, violet-white blade trail); black robots walk / hover on ring rotors / aim, red eyes; flames in held steps, rising smoke, embers, ships and highway traffic, billboard glitch.
- **Palette:** plan ramps + hero (skin, steel-blue coat, legs, red scarf, hair), violet-white steel, black robot metal, red eyes, violet/orange fx; violet is the city's neon accent, red the robots'.
- **Sound:** tiny Web Audio synth effects (sfx.js): slash, hit, crit, kill, hurt, level up, skill, terminal blip, boss, slam, clear.
- **UI:** Korean DOM overlay. The stats screen is a CRT terminal (KTN-OS) on a bezel: scanlines, violet glow, a stat menu with 10-segment gauges, a detail pane (skill module and next-point preview), a command bar and a log line. Keyboard ↑↓/Enter/1–5, touch tap-select + button. Touch buttons sized clamp(84px, 21vmin, 128px).
- **Anchor:** none
- **Regions to check:** the ground of the first screen (street strata).
- **Out of scope:** hand-drawn sprites, music, more than 3 robot kinds + 1 boss body per stage.
