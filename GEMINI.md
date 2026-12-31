# Al-Masjid an-Nabawi Photorealistic Web 3D

## Token & Performance Strict Rules
1. NEVER scan, read, or index `drive_bridge/`, `public/`, `node_modules/`, or `dist/`.
2. NEVER hand-code complex 3D meshes (columns, domes, humans, books, coolers). Load modular `.glb` assets from `public/` using `GLTFLoader` + `DRACOLoader` + `InstancedMesh`, with simple placeholder meshes ONLY if a `.glb` file is missing.
3. Keep every `.js` file under 180 lines with single responsibility.
4. Read ALL object placements, humans, and audio spots from JSON files inside `src/data/`.
5. Edit ONLY the files explicitly requested in the current prompt.

## Project Architecture
- `scripts/bridge.mjs` : Pulls audio/models from `drive_bridge/` (linked to Google Drive `haram3d`), converts & compresses into `public/`
- `src/main.js` : Bootstrap, renderer, loop
- `src/core/cinemaCamera.js` : ACESFilmic lighting, realistic camera, natural head-bob, damping
- `src/core/player.js` : First-person movement, sit/stand toggle, collisions, mobile controls
- `src/core/interaction.js` : Raycast interaction (Quran, Tahfeez circle, Zamzam, Sit)
- `src/world/haramLoader.js` : Loads `public/scene/haram_hall.glb` + humans + JSON props gracefully
- `src/audio/haramAudio.js` : Real Adhan, ConvolverNode reverb, 3D PositionalAudio for dialects & Tahfeez
- `src/ui/hud.js` : Minimal Arabic RTL HUD + Quran modal
- `src/data/sceneConfig.json` : Coordinates for gates, humans, Quran shelves, Zamzam, audio spots
