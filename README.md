# Muara Skies — Dawn Patrol

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Buruhcrypto777/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Buruhcrypto777/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme)

A small flight game about a cream-and-teal monoplane, an estuary at first light, and
four sorties that each ask a different question of the pilot. Everything is drawn and
sounded from code: the archipelago is an analytic height field rendered as projected
polygons on a 2D canvas, the aircraft is layered vector shapes, and the engine, wind,
chimes and dawn pad are synthesised live with WebAudio. No libraries, no assets, no
network — open `game/index.html` through any static server and fly.

## The sorties

1. **First Light Rings** — take off north, thread five glowing rings over the bay, land home.
2. **Parcel for the Lighthouse** — carry the mail east and drop it in the marked zone;
   the parcel keeps your momentum, so speed and altitude are your aim.
3. **Village Low Pass** — two passes down the main lane below 260 ft to wake the village,
   then a precision landing judged on sink rate and centreline.
4. **Crosswind, Thin Fuel** — a stiff crosswind, half a tank, and the volcano rings.
   Every throttle second is a decision.

Each sortie scores rings (dead-centre pays more), drops, passes and landing quality,
and awards up to three stars for hull, time against par, and fuel brought home.
Best scores persist in `localStorage`.

## Flying her

| Control | Action |
| --- | --- |
| `W` / `X` | throttle up / down |
| `A` / `D` or `←` / `→` | bank and turn (rudder-steers on the ground) |
| `↓` / `↑` | pull up / push down, stick-style |
| `Space` | drop the parcel; brake on the ground |
| `C` | chase view / cockpit view |
| `P` | pause · `R` restart sortie · `M` mute · `H` help |
| Mouse drag / touch drag | steer (touch holds cruise throttle for you) |

The flight model is arcade-honest: bank makes the turn, steep banks sink, slow and
steep stalls with a warning horn, ground effect cushions the flare, and fuel burn
follows the throttle. Landings are judged — a gentle arrival on the centreline reads
very differently from a heavy one in a field, and the estuary is always waiting.

The HUD is a lit instrument set: compass tape with digital heading, airspeed and
altimeter dials with vertical-speed readout, artificial horizon, throttle/fuel/hull
bars, a minimap with the runway, village, lighthouse and current objective, and a
gold guidance arrow with distance to the next mark.

## Running it

```sh
node serve.ts          # then open http://localhost:8080
node main.ts           # pack game/ + screenshots/ + dossier.json into /output
MAKEFUN_OUTPUT_DIR=/tmp/flight-out node main.ts   # …or a local folder instead
```

Screenshot poses are deterministic scenes of the real game: `?shot=cover`,
`?shot=cockpit`, `?shot=landing`, `?shot=title` (see `shots.json`).

## Source layout

- `game/src/main.js` — game states, sortie flow, title/debrief screens, screenshot poses
- `game/src/flight-model.js` — throttle, lift, stall, banked turns, fuel, hull, touchdown judgement
- `game/src/terrain.js` — the estuary height field, runway, village, lighthouse, boats, trees
- `game/src/sky-render.js` — dawn sky, sun, clouds, target rings, drop zone
- `game/src/aircraft-render.js` — the monoplane in chase view and the lit cockpit
- `game/src/hud-instruments.js` — compass, dials, horizon, bars, minimap, guidance
- `game/src/missions.js` — the four sorties and objective/score tracking
- `game/src/input-controls.js` — keyboard, mouse-steer and touch, normalised to one stick
- `game/src/particles.js` — exhaust, ring sparkles, touchdown dust, spray, bird flocks
- `game/src/audio-synth.js` — engine, wind, chimes, thuds and the dawn pad, all synthesised
- `game/src/camera.js` — chase camera and perspective projection
