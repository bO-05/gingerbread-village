# Alpenglow Gingerbread Village

An interactive 3D miniature gingerbread village set atop a turned-walnut pastry platter, crafted in TypeScript and Three.js with 100% procedural PBR baking textures, animated confectionery architecture, snowfall atmosphere, procedural Web Audio synthesis, and a playable Cocoa Delivery sleigh mini-game.

## Highlights

- **Explore Mode** — Orbit, zoom, and inspect six hand-piped landmarks (**Zuckerhaus Bakery & Clocktower**, **Peppermint Windmill**, **Caramel Steeple Chapel**, **Peppermint Apothecary**, **Nutcracker Toyshop**, and the **Sugar-Glass Pond & Wafer Bridge**). Click any landmark to glide the camera into a close-up, read its Baker's Card, and trigger its signature animation and chime.
- **Decorate Mode** — Open the Pastry Tray and place edible treats directly on the snowdrifts: fluted-icing **Gumdrops**, **Candy Canes**, **Frosted Pines**, **Marshmallow Snowmen**, and glowing **Candy-Cane Lanterns** with elastic pop-in animation, sparkle bursts, Undo, and Clear.
- **Cocoa Delivery Mini-Game** — Take the reins of a red lacquered candy-cane sleigh for a 60-second delivery run across the square. Follow the golden porch beacon, scoop up spinning peppermint swirl speed boosts, chain combos for bonus points and extra time, and collect your Baker's Receipt at the finish.
- **Three Lighting Moods & Live Snowfall** — Smoothly transition between **Alpine Dusk**, **Starlit Night**, and **Crisp Morning** (syncing sky dome, fog, twinkling stars, streetlamps, and sugar-glass window warmth), and cycle snowfall between **Calm**, **Flurry**, and **Blizzard**.
- **Zero-Asset Procedural Craft** — All gingerbread crumb, royal icing, wafer cobblestone, peppermint swirl, walnut grain, and melted sugar-glass textures are generated procedurally on HTML5 Canvas, paired with an original Web Audio API soundscape (celesta, music box, cast-caramel bell, icing pop, snow thud, and warm hearth ambience).

## Controls

| Mode / Action | Control |
| --- | --- |
| **Orbit / Pan / Zoom** | Left-drag to orbit, right-drag to pan, scroll wheel to zoom |
| **Inspect Landmark** | Hover to preview name, click building to focus & open Baker's Card (`Esc` or **Overview** to return) |
| **Place Treats** | Switch to **Decorate**, pick a treat from the Pastry Tray, and click open snow |
| **Steer Cocoa Sleigh** | `W A S D` or Arrow Keys, or click & drag directly on the snow |
| **Mood, Snow & Sound** | Use the Baker's Dock at the bottom of the screen |

## Development

```bash
npm install
npm run dev
```

Build and type-check for production:

```bash
npm run typecheck
npm run build
npm run preview
```

## Architecture

Built modularly with Workstreams:

- `src/scene/materials.ts` & `src/scene/geometryHelpers.ts` — Procedural PBR bakery material library & reusable confectionery geometry builders
- `src/scene/buildings/` — Six bespoke animated landmarks and sugar-glass pond
- `src/scene/environment/` — Walnut platter, sculpted powdered-sugar terrain, Gingerbread Express trolley, 3-mood atmosphere, snowfall, chimney smoke, and Candy Decorator
- `src/game/` — Cocoa Delivery sleigh physics, porch beacon, peppermint boosts, and snow-spray particles
- `src/audio/soundEngine.ts` — Procedural Web Audio synthesizer
- `src/scene/cameraDirector.ts` & `src/ui/` — Smooth damped camera transitions and warm-parchment editorial HUD
- `src/main.ts` — Integration hub, raycasting, animation loop, and QA hooks
