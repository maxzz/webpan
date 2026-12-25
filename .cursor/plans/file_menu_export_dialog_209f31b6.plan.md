---
name: File menu Export dialog
overview: Replace the File menu's "Save as PNG…" and "Save frames as ZIP…" items with a single "Export…" item that opens a dialog for PNG, GIF, and WebP output, with animation, sprite, and selected-frame modes.
todos:
  - id: menu
    content: Replace the two File menu export items with a single Export… item in 1-app-menu.tsx
    status: completed
  - id: dialog
    content: Build the export dialog with a left tab list (PNG, GIF, WebP) and per-format settings on the right; add its open atom
    status: completed
  - id: filmstrip-select
    content: Add frame selection (checkboxes/click) for the selected-frames scope
    status: completed
  - id: encoders
    content: Add GIF and animated WebP encoders (new dependency) and sprite compositor in 3-export-atoms.ts
    status: completed
  - id: save
    content: Wire output through saveBlobWithPicker with correct mime types and extensions
    status: completed
  - id: verify
    content: Test each format/mode on a multi-frame doc; run tsc and lint
    status: completed
isProject: false
---

## Decisions (from the grilling)

- File menu: replace "Save as PNG…" and "Save frames as ZIP…" with one "Export…" item.
- Animated WebP needs a new encoder dependency (WASM), since `canvas.toBlob` only writes static WebP.
- Sprite output: user sets columns/rows, padding, and spacing.
- Selected frames: chosen by checkbox or click in a filmstrip inside the dialog.
- GIF options: loop count, frame delay override, dither/color quality, scale factor, transparent background toggle.
- Animation timing: per-frame durations from the document (no global FPS).

## Changes

- `src/components/1-header/1-app-menu.tsx`: remove the two existing export items and add `Export…` (disabled when `saveDisabled`) that sets an open-dialog atom.
- New dialog under `src/components/4-dialogs/` (e.g. `9-export/`), following the existing `8-3-options` dialog pattern with an `isOpenExportDialogAtom` in a new `9-types-export.ts`.
- Dialog layout: a vertical tab list on the left (like the `8-3-options` dialog), one tab per format: PNG, GIF, WebP. The right pane shows only the settings for the selected format, so the GIF options don't clutter the other formats.
  - Shared at the top of the right pane (or as a small common section): scope (current frame, all frames, selected frames via filmstrip checkboxes) and the output file name preview.
  - PNG tab: scope only (plus scale if wanted later; not in the current decisions).
  - GIF tab: loop count, frame delay override, dither/color quality, scale factor, transparent background toggle. Timing defaults to per-frame durations.
  - WebP tab: mode switch (animation, sprite, or selected frames), each saved as PNG or WebP. Sprite mode shows columns/rows, padding, spacing. Animation mode uses per-frame durations.
  - Each tab keeps its own settings in state so switching tabs does not reset them.
- Reuse the existing options dialog components for the tab list and layout where practical (e.g. `src/components/4-dialogs/8-3-options/`).

## State management

- Use Jotai, not `useState` or React context. The app already keeps its state in Jotai atoms (`3-export-atoms.ts`, `0-documents-atoms.ts`), so the export dialog fits the same pattern and its state can be read from any component.
- Put all export state in atoms:
  - Base atoms: `exportFormatAtom`, `exportScopeAtom`, `exportSelectedFramesAtom`, `exportGifOptionsAtom`, `exportWebpOptionsAtom`, `exportSpriteOptionsAtom`, `isOpenExportDialogAtom`.
  - Derived atoms: `exportFrameIndicesAtom` (resolves scope to frame indices), `exportFileNameAtom`, `exportCanEmitAtom` (disables the Export button when nothing is selected).
- Components write through `useSetAtom` and read through `useAtomValue`. Event handlers call `set` directly.
- Avoid `useCallback` and `useEffect` in the new components. Put side effects (encoding, save) in write-only action atoms, such as `runExportAtom`, and call them from `onClick`. Derive values with atoms, not effects.
- Valtio is not needed. Jotai already covers reactivity and reuse, and adding a second store would split the state model.

## File layout

- Keep the new code in its own folder so it stays separate from the rest of the app. For example:
  - `src/components/4-dialogs/9-export/` for the dialog UI (tabs, PNG/GIF/WebP panels, filmstrip selection).
  - `src/components/4-dialogs/9-export/export-state/` for the atoms (`0-export-atoms.ts`, `1-export-derived-atoms.ts`, `2-export-run-atom.ts`).
  - `src/components/4-dialogs/9-export/encoders/` for the GIF, animated WebP, sprite, and PNG encoders.
- Only `1-app-menu.tsx` changes outside the new folders, plus one import for the dialog mount point.
- `3-export-atoms.ts` keeps the existing `ExportButtons` behavior. The new encoders are called from the new folder, so there is no mixing.
- Export logic lives in the new `9-export/` folder (see File layout), reading the existing atoms from `2-main/editor/1-store/`:
  - Reuse `frameToPngBlob(frame, compositedFramesAtom)` for PNG frames.
  - Add a canvas-based sprite compositor for grid layout.
  - Add a GIF encoder and an animated WebP encoder (new dependency, e.g. a WASM WebP/GIF package).
  - Save through the existing `saveBlobWithPicker` with the matching `mimeType` and `extensions`.
- Keep `ExportButtons` in `src/components/1-header/2-export-buttons.tsx` as is, unless you want it to open the new dialog too.

## Verification

- Export each format and mode from a multi-frame document, then reopen the output to check frame count, timing, and transparency.
- Check the fallback-URL case still shows the existing warning.
- Run `tsc` and lint.