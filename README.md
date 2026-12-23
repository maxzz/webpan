# WebP animations

A frame-by-frame viewer for animated GIFs, WebP images, and Pixi sprite sheets.

Open files or a folder through the file dialog or by drag-and-drop, then play, pause, step, or scrub through the animation frame by frame in the preview. File access uses the File System Access API (via `browser-fs-access`) so original names are kept, exports can be saved under those names with your consent, and granted file or folder access is remembered after a restart. A filmstrip shows every frame and jumps the player to the clicked one, and frames can be exported as PNGs (current frame) or as a ZIP of all frames.

Sprite sheets are supported in two forms:

- **PixiJS/TexturePacker JSON** dropped together with its image — frames are grouped by animation prefix, kept as a single natural-sorted sequence, or left in JSON order (A/B/C, configurable in Options).
- **A bare image** (GIF, WebP, PNG, JPG, AVIF, BMP) — the grid is auto-detected and confirmed before slicing, with manual Columns × Rows as an override.

Built with React, Vite, Tailwind CSS, shadcn/ui, Jotai, Valtio, and Motion.

## Development

```sh
pnpm install
pnpm dev      # start the dev server
pnpm build    # type-check and build for production
```
