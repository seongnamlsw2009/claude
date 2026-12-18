# Decisions

- **Deliverable:** game — a browser side-scrolling katana action game, 3 stages + boss each, levels / stat points / stat skills; files: index.html, main.js, state.js, ui.js, sfx.js, plans/, engine/.
- **Budget:** 90 min (small game).
- **Frame:** 480×270, the hero 20 px tall (7 % of the short side, the face floor); whole-number scale to the window; a camera that follows the hero over a 1920 px stage.
- **Opening view:** the hero at the left end (start 0.06, 1) on the street, the first burning tower and its fire, the first ledge.
- **Input:** words only (the user's brief): a future city on fire, a forest wrapped in machinery, a desert. The subject: a lone swordsman cuts through hostile robots across three ruined places.
- **Planes:** sky (backdrop) · far (skyline / canopy / dunes, haze-heavy, values 16–90 incl. lit windows) · mid (towers, trunks and gears, hulks and pylons, the fires and beacons) · play (ground, ledges, cars / pipes / rocks). No fore plane: it would hide robots and bolts in play (a deliberate miss of law 5's near plane).
- **Shapes:** see briefs/*.json (tools/briefs.mjs): skyline outline, 5 towers, 5 fires, 26 windows, ground slab, 7 ledges, 2 cars, neon sign; 8 trunks, 4 gears, 6 green nodes; dune outline, 4 hulks, 4 pylons, 4 beacons.
- **Forms:** towers / hulks relief; trunks / pylons round cylinder; gears round sphere; ground relief strata; ledges relief panels.
- **Materials:** panels on towers and ledges; streaks on trunks and sand; clumps on the canopy; courses on the street.
- **Light:** city key from 60° at 35°, orange; forest key from 110° pale green; desert key from 140° warm white. Fire lamps flicker (model 'fire'); a cyan neon lamp; green node lamps; red beacon lamps. Bolts carry spark lights.
- **Motion:** hero (figure kit biped, scarf cloth); robots walk / hover / aim; flames in held steps, rising smoke, embers (city); fireflies and falling metal leaves (forest); blowing sand and heat shimmer (desert).
- **Palette:** plan ramps + hero (skin, coat, legs, red scarf, hair), steel, robot metal / rust, eye and fx colours; the red scarf is the hero's accent.
- **Sound:** tiny Web Audio synth effects (sfx.js): slash, hit, crit, kill, hurt, level up, skill, boss, slam, clear.
- **Anchor:** none
- **Regions to check:** the ground of the first screen (street strata).
- **Out of scope:** hand-drawn sprites, a fore plane, music, more than 3 robot kinds + 1 boss body per stage.
