# Art App (React + Vite)

Interactive generative art studio with layers, palettes, animation, audio response, MIDI control, and iPad/Pencil editing.

## Beginner Installation Guide (Step by Step)

### 1. Install Node.js (the tool we need)

1. Open your web browser and go to [https://nodejs.org/](https://nodejs.org/).
2. Click the big green button labeled **LTS**. This version is the stable one we want.
3. When the download finishes, open the installer and keep clicking **Next/Continue** until it finishes.
4. After the installer closes, restart your computer if it asks you to.
5. Open a terminal window (on Windows, open **Command Prompt** or **PowerShell**; on macOS, open the **Terminal** app).
6. Type `node -v` and press **Enter**. If you see something like `v20.11.0`, Node is installed. If you get an error, repeat the steps above.

### 2. Download this project from GitHub

1. Visit [https://github.com/gavspav/art-app](https://github.com/gavspav/art-app) in your browser.
2. Click the big green **Code** button near the top right of the file list.
3. Choose **Download ZIP** and wait for the file to finish downloading.

### 3. Unzip the project folder

1. Find the ZIP file you just downloaded (usually in your **Downloads** folder).
2. Double-click the ZIP file. Your computer will create a new folder named `art-app-main` (or similar) with the project files inside.
3. Move that new folder somewhere easy to find, like your **Desktop**.

### 4. Open the project folder in a terminal

1. Open a terminal window (Command Prompt/PowerShell on Windows, Terminal on macOS).
2. Type `cd ` (the letters c and d, followed by a space).
3. Drag the project folder from your Desktop into the terminal window. The full path to the folder will appear after `cd`.
4. Press **Enter**. You are now “inside” the project folder. You can type `ls` (macOS) or `dir` (Windows) and press **Enter** to see the files.

### 5. Install the project packages (do this once)

1. In the terminal, make sure you are still inside the project folder.
2. Type `npm install` and press **Enter**.
3. Wait while the computer downloads everything it needs. This can take a few minutes the first time.

### 6. Start the app

1. In the same terminal window, type `npm run dev` and press **Enter**.
2. When the command finishes starting, the terminal will show a line like `Local:   http://localhost:5173/`.
3. Leave the terminal open. The app needs it to stay running.

### 7. Open the app in your browser

1. Open your web browser (Chrome, Firefox, Safari, etc.).
2. Type the address from the terminal (`http://localhost:5173/`) into the address bar and press **Enter**.
3. You should now see the art app. Experiment and enjoy!

### 8. Stop the app when you are done

1. Go back to the terminal window where `npm run dev` is running.
2. Press **Ctrl + C** on Windows/Linux or **Control + C** on macOS. This stops the server.
3. When you want to use the app again later, repeat steps 4, 6, and 7 (you do not need to run `npm install` again unless you deleted the folder).

## Quick Start

```bash
npm install
npm run dev
# open the printed http://localhost:5173 URL
```

## Scripts

- `npm run dev` – start dev server
- `npm run build` – production build
- `npm run preview` – preview the production build
- `npm run lint` – run ESLint
- `npm run test` – run Vitest in watch mode (JSDOM)
- `npm run test:run` – run tests once (CI style)
- `npm run test:ui` – open Vitest UI

## Architecture Overview

- `src/App.jsx` orchestrates document state, animation, import/export, and the workspace.
- `src/context/` provides global state (`AppStateContext.jsx`) and parameter config (`ParameterContext.jsx`).
- `src/components/` contains UI split by responsibility (global controls, canvas, controls sidebar, etc.).
- `src/hooks/` contains extracted logic: keyboard shortcuts, randomization suite, MIDI handlers, etc.
- `src/utils/` consolidates color, palette, math, and random helpers.

### Key Components & Hooks

- `components/workspaces/FreeWorkspace.jsx` – canvas-first shell with the tool rail, top bar, and command search.
- `components/workspaces/StudioInspector.jsx` – contextual Global, Layers, Shape, Colour, Motion, Audio, and Settings panels.
- `components/Canvas.jsx` – canvas drawing, rotation, toroidal wrapping for drift, z-scaling.
- `components/Controls.jsx` – per-layer controls (Shape/Colors/Animation), including rotate with dice/settings.
- `hooks/useRandomization.js` – Randomize All (modern/classic), per-layer, palette gating via Include flags.
- `commands/studioCommands.js` – the shared command registry used by keyboard shortcuts and command search.
- `hooks/useDocumentHistory.js` – 50-step undo/redo across artwork, parameters, and mappings.
- `hooks/useAnimation.js` – animation loop, respects `zIgnore`.

## Seeded Randomness Policy

- The app uses a seeded RNG (`createSeededRandom(seed)`) for deterministic flows (e.g., Randomize All), driven by `globalSeed` from app state.
- User-triggered “quick random” actions may use true entropy (`Math.random`) for exploration (e.g., rotate dice, single-layer quick changes).
- Palettes are spread and color counts sampled according to Include flags and min/max settings. Rotation in Randomize All writes to `layer.rotation` following the current global Target mode.

## Persistence

- Projects, autosaves, parameters, mappings, and audio-file metadata in this branch use the isolated `artapp-flow-v1` browser-storage namespace. Existing `artapp-studio-v1` storage is left untouched. Export a project to JSON from the original studio to open it here.
- Versioned project files preserve:
  - Layer stack, palettes, toggles (`randomizePalette`, `randomizeNumColors`, Include flags).
  - Global controls (Freeze, Classic Mode, Z-Ignore, speed, blend mode, background, etc.).
  - MIDI mappings and selected input.

## Keyboard Shortcuts

- **Space** – Toggle Freeze (`setIsFrozen`)
- **F** – Toggle fullscreen (`useFullscreen`)
- **R** – Randomize all layers (`handleRandomizeAll()`)
- **G** – Switch parameter target (Global ⇄ Individual)
- **N** – Toggle Node Edit mode
- **Z** – Toggle Z-Ignore (stop Z-axis motion)
- **O** – Show or hide layer outlines
- **Cmd/Ctrl + S** – Save a project file
- **Cmd/Ctrl + O** – Open a project file
- **Cmd/Ctrl + Z** – Undo
- **Cmd/Ctrl + Shift + Z** – Redo
- **Cmd/Ctrl + K** – Search all commands
- **1…7** – Open Global, Layers, Shape, Colour, Motion, Audio, or Settings
- **H** – Hide or show the inspector
- **V** – Select tool
- **E** – Export an image
- **[** / **]** – Select the previous or next layer
- **Shift + 1…9** – Jump to a specific layer (Layer 1..9)
- **K** – Open/close the keyboard shortcuts overlay
- **Esc** – Close the keyboard shortcuts overlay (when open)
- **Delete / Backspace** – Delete the active layer while in Node Edit mode (if more than one layer remains)

## Node Edit Drawing

- Enter Node Edit mode with **N**.
- Use the mouse wheel, trackpad pinch, or the on-canvas zoom buttons to zoom the node-edit viewport without changing layer geometry.
- Hold **Space** and drag, or middle-drag, to pan the node-edit viewport while zoomed in.
- On an **empty** layer, click and drag to start drawing.
- Click **Line**, then click the canvas to start drawing a new open line on a new layer.
- Enter a side count, click **Poly**, then click the canvas to place a polygon draft. Move the cursor away from the centre to scale it; hold **Ctrl** while moving to rotate it; press **Enter** to commit or **Esc** to cancel.
- Click **Copy** to duplicate the active layer into a new layer.
- Click **+N** then a segment to insert a node, or **-N** then a node to remove it. You can also **Alt/Option-click** a segment or node for the same add/remove behavior.
- On a closed shape, **Shift-click** to show the exact same contour as a stroked editable line. The line keeps the shape's existing nodes, curviness, and deformation settings, so switching back with **Enter** does not move the outline.
- Release after two points to keep an open line, or keep clicking to add more points to the current draft.
- **Double-click** or press **Enter** to close the current draft or active open outline into a filled shape (requires at least 3 points).
- Press **Esc** while drafting to cancel the draft and restore the previous geometry.
- Hold **Shift** while drawing or dragging an endpoint to snap movement to 45 degree increments.
- Hold **Alt** while extending a corner in a draft to turn the hard corner into a curved fillet.
- Hold **Ctrl** and drag the center handle to rotate the active shape or path in place. Hold **Cmd** and drag the center handle to resize it.
- Turn on **Caps Lock** or click the on-canvas **bend toggle** (orange outline when active), then drag up or down to bend nearby nodes.
- While bending, hold **Shift** to scale the affected selection instead of pushing nodes vertically.
- Shift-drag one open-path endpoint onto another compatible open endpoint to join them.
- Shift-drag an open-path endpoint onto the opposite endpoint of the same path to close it.

## Flow interaction

- Select **Flow** (the waves icon) in the tool rail. Choose **Push** or **Pull** in its inspector and drag the artwork with a mouse, finger, or Apple Pencil. Two fingers can interact independently.
- Use the Flow inspector to change strength, reach, elasticity, damping, joining and ambient movement. Shapes keep travelling after a gesture; elasticity controls how much they recover their shape around their current position. Mouse hover and Pencil pressure are optional. **Reset motion** returns the interactive particles to their source positions.
- Open a saved Art Studio JSON project using **Open project** to load the entire scene. To keep the current arrangement while borrowing colours, opacity and blend mode, use **Apply preset style** in the Flow inspector. The Global/Individual target controls which layers receive the style; background and global blend mode are also applied.
- Flow approximates closed shape layers as soft forms. Neighbouring layers with the same material can join; layers with different materials retain their order. Images, open paths, imported complex subpaths, and layers beyond the first 24 supported shapes remain ordinary layers. The inspector reports those layers.
- Flow settings and the visible particle snapshot are included in saved projects and autosaves. Undo/redo restores the snapshot and pauses playback. Image export and recording use the same canvas as the display.

## MIDI

- Web MIDI support with learn/clear per parameter.
- Mappings persist in localStorage and are included in configuration export/import.

## Testing

- Vitest + JSDOM + Testing Library.
- Unit tests live in `src/test/` and `src/utils/__tests__/`.
- Run: `npm run test` or `npm run test:run`.

## Contributing

- Follow the structure: components in `src/components/`, hooks in `src/hooks/`, utilities in `src/utils/`.
- Keep imports at the top of files.
- Prefer pure functions in utils; keep hooks stateless and parameterized.
