# Alpenglow Gingerbread Village

An interactive 3D miniature gingerbread village set atop a turned-walnut pastry platter with an engraved brass nameplate, crafted in TypeScript and Three.js with 100% procedural PBR baking textures, sculpted powdered-sugar terrain, warm UnrealBloom post-processing, animated confectionery architecture, snowfall atmosphere, procedural Web Audio synthesis, and a playable Cocoa Delivery sleigh mini-game.

## Highlights

- **Explore Mode** — Orbit, zoom, and inspect six hand-piped landmarks (**Zuckerhaus Bakery & Clocktower**, **Peppermint Windmill**, **Caramel Steeple Chapel**, **Peppermint Apothecary**, **Nutcracker Toyshop**, and the **Sugar-Glass Pond & Wafer Bridge**). Click any landmark to glide the camera into a close-up, read its Baker's Card, and trigger its signature animation and chime.
- **Decorate Mode** — Open the Pastry Tray and place edible treats directly on the sculpted snowdrifts: fluted-icing **Gumdrops**, **Candy Canes**, **Frosted Pines**, **Marshmallow Snowmen**, and glowing **Candy-Cane Lanterns** with elastic pop-in animation, sparkle bursts, Undo, and Clear.
- **Cocoa Delivery Mini-Game & Friend Challenges** — Take the reins of a red lacquered candy-cane sleigh for a 60-second delivery run across the square, carving fading twin snow tracks behind your runners. Follow the feathered golden porch beacon, scoop up spinning peppermint swirl speed boosts, chain combos for bonus points and extra time, and copy a **Friend Score Challenge** link from your Baker's Receipt.
- **Shareable Village Links & 1-Click Holiday Postcard** — Engrave custom greeting text onto the platter's brushed-brass nameplate, copy a compact URL encoding your mood, snowfall, plaque, and placed decorations, or export a framed `1600×1000` **Holiday Postcard PNG** ready to share.
- **Cozy Zen Desk Mode & Focus Timer** — Hide the HUD for a full-bleed ambient diorama with a slow camera orbit and a whisper-quiet 25-minute focus timer pill.
- **Photographic Lighting & Live Snowfall** — Smoothly transition between **Alpine Dusk**, **Starlit Night**, and **Crisp Morning** with mood-calibrated **UnrealBloom** halation and warm vignette grading, and cycle snowfall between **Calm**, **Flurry**, and **Blizzard**.
- **Zero-Asset Procedural Craft** — All gingerbread crumb, royal icing, wafer cobblestone, peppermint swirl, walnut grain, brushed brass, and melted sugar-glass textures are generated procedurally on HTML5 Canvas, paired with an original Web Audio API soundscape.

## Controls

| Mode / Action | Control |
| --- | --- |
| **Orbit / Pan / Zoom** | Left-drag to orbit, right-drag to pan, scroll wheel to zoom |
| **Inspect Landmark** | Hover to preview name, click building to focus & open Baker's Card (`Esc` or **Overview** to return) |
| **Place Treats** | Switch to **Decorate**, pick a treat from the Pastry Tray, and click open snow |
| **Steer Cocoa Sleigh** | `W A S D` or Arrow Keys, or click & drag directly on the snow |
| **Share / Postcard / Zen** | Use the **Share** popover and **Zen** toggle in the Baker's Dock (`Esc` exits Zen mode or closes popovers) |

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
- `src/scene/postProcessing.ts` — Mood-calibrated `EffectComposer` + `UnrealBloomPass` + warm miniature vignette pipeline
- `src/scene/buildings/` — Six bespoke animated landmarks and sugar-glass pond
- `src/scene/environment/` — Turned walnut platter with live brass nameplate, organic sculpted snow terrain, layered pine flora, Gingerbread Express trolley, 3-mood atmosphere, snowfall, chimney smoke, and Candy Decorator
- `src/game/` — Cocoa Delivery sleigh physics, persistent snow runner tracks, feathered porch beacon, peppermint boosts, and snow-spray particles
- `src/audio/soundEngine.ts` — Procedural Web Audio synthesizer
- `src/scene/cameraDirector.ts` & `src/ui/` — Smooth damped camera transitions, Zen orbit drift, warm-parchment editorial HUD, URL state codec (`shareState.ts`), and framed PNG postcard renderer (`postcardExport.ts`)
- `src/main.ts` — Integration hub, URL hydration, raycasting, post-processed render loop, and QA hooks
