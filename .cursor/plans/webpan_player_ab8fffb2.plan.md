---
name: WebPan Player
overview: Add the application's main part as a self-contained editor under src/components/2-main/editor/ (GIF / animated WebP / Pixi sprite sheet viewer with frame stepping, filmstrip, PNG/ZIP export, editor tabs persisted in IndexedDB), wired in with only a few mount-point edits outside the editor folder.
todos:
  - id: model-pure-logic
    content: "Feature model: types, Pixi JSON parser, A/B/C grouping, classifier/pairer, grid auto-detect + unit tests"
    status: completed
  - id: decode-layer
    content: "Decode layer: ImageDecoder animated frames with <img> fallback, sprite slicing (rotated/trimmed), thumbnails"
    status: completed
  - id: store-atoms
    content: "Jotai store: documents/tabs atoms, playback rAF ticker atom, open/export write atoms"
    status: completed
  - id: dnd-copy
    content: Copy ui-drop-it-doc.tsx into feature 2-dnd/ with local atom type; implement doSetFilesFromDropAtom
    status: completed
  - id: open-dialog-flow
    content: "Open-confirm dialog: new-tab vs replace, sequence-vs-tabs, grid confirm, per-file A/B/C"
    status: completed
  - id: player-ui
    content: "Player UI: tabs bar, preview canvas, transport, filmstrip, empty state with file picker"
    status: completed
  - id: indexeddb-persistence
    content: IndexedDB persistence + restore-on-load for tabs/documents
    status: completed
  - id: export-frames
    content: "Export: current-frame PNG and all-frames ZIP (jszip + manifest)"
    status: completed
  - id: mount-and-settings
    content: Mount in 0-app.tsx / 0-main-all.tsx; persisted playerDefaults in 1-ui-settings.ts + Options dialog select
    status: completed
  - id: verify
    content: "Verify: tsc/build, vitest, manual Chrome matrix + Firefox fallback smoke test"
    status: completed
isProject: false
---

# WebPan Animation Player — Implementation Plan

## Grill decisions locked in

- **Scope:** viewer + export. Play/pause, frame step, scrub slider, loop, speed, frame info, all-frames filmstrip/grid (click = jump), export current frame as PNG and all frames as a ZIP.
- **Decoders:** Chrome `ImageDecoder` native (zero decoder deps); elsewhere graceful `<img>` playback fallback with stepping/export disabled and a `notice` (see [src/ui/local-ui/7-toaster/7-toaster.tsx](src/ui/local-ui/7-toaster/7-toaster.tsx)).
- **Inputs:** GIF, animated WebP, still image + PixiJS/TexturePacker JSON, bare sprite sheet (auto-detect grid, confirm in dialog, manual Columns×Rows override), or a set of same-size stills as a frame sequence.
- **Pixi grouping modes (per-file, in the open dialog):** `A` group by filename prefix (strip trailing frame number), natural-sort inside group, sequence switcher in player; a single prefix degenerates to `B`. `B` one natural-sorted sequence. `C` JSON insertion order as-is. Default = persisted global-option value (initially `A`), overridable per file.
- **Multi-file opens:** internal editor tabs. A dialog decides new tab(s) vs replace current (+ sequence-vs-tabs interpretation for same-size stills). Tabs are persisted in **IndexedDB** (original Blobs + document descriptors) and restored on reload.
- **State:** Jotai write/derived atoms for transient player/document state (tree precedent in [src/components/5-welcome/a-ui-app-page.ts](src/components/5-welcome/a-ui-app-page.ts)); Valtio in [src/store/1-ui-settings.ts](src/store/1-ui-settings.ts) keeps only persisted defaults. Components avoid `useCallback`/`useEffect` except the copied DnD hook and canvas-paint refs.

## Location: the application's main part lives in `src/components/2-main/`

The application-specific main UI is **not** a top-level feature folder. It lives inside [src/components/2-main/0-main-all.tsx](src/components/2-main/0-main-all.tsx), in a new **`editor/` subfolder** that houses the core of the application's user interface — the player, its model/store/decode layers, DnD, and dialogs, all self-contained under `editor/` so nothing mixes with the template code elsewhere.

## New feature folder: `src/components/2-main/editor/`

```text
editor/
  0-model/
    0-types.ts            PlayerDocument, Frame, Sequence, GroupingMode ('A'|'B'|'C'), PixiSheetJson types
    1-pixi-json.ts        parse/validate TexturePacker-Pixi JSON (frames/meta), rotated+trimmed rects
    2-grouping.ts          A/B/C sequence building, natural sort (Intl.Collator numeric), prefix extraction
    3-grid-detect.ts       pure auto-detect of uniform NxM grid (alpha gutter/projection scoring)
    4-classify.ts          file classification & pairing (meta.image match, frame-key match, sole json+still)
  1-store/
    0-documents-atoms.ts   documentsAtom, activeDocumentIdAtom, derived activeDocument/sequences/frames atoms
    1-player-atoms.ts      per-doc currentFrame/isPlaying/speed/loop; rAF tick in an atom onMount (no component effect)
    2-open-files-atoms.ts  doSetFilesFromDropAtom (write atom), doSetFilesFromPickerAtom, pendingOpenAtom, confirmOpenAtom
    3-export-atoms.ts      exportCurrentFrameAtom, exportAllFramesZipAtom (jszip)
    4-idb.ts               tiny promise wrapper over IndexedDB (documents+blobs stores), save/load/delete, quota errors -> notice
    5-restore.ts           atomLoader-style restore-on-mount (pattern in src/utils/util-hooks/atomsX.ts), rebuild frames from stored Blobs
  2-dnd/
    ui-drop-it-doc.tsx     copied from trace-viewer reference; only imports/type adapted, Wails code dropped
  3-decode/
    0-image-decoder.ts     ImageDecoder animated decode -> frames+durations (local minimal TS declarations), <img> fallback flag
    1-sprite-slice.ts      atlas/grid rect -> canvas/ImageBitmap, honoring rotated + spriteSourceSize/sourceSize padding
    2-frame-thumbs.ts      thumbnail object-URL generation for filmstrip (cached per frame id)
  4-ui/
    0-editor-all.tsx       Editor root: ResizablePanelGroup layout: tabs bar / preview+transport / filmstrip (reuses ui/shadcn/resizable)
    1-tabs-bar.tsx         shadcn Tabs from src/ui/shadcn/tabs.tsx, close buttons, "+" open button
    2-preview.tsx          canvas paint of active frame (checkerboard bg), sequence Select when >1 group
    3-transport.tsx        play/pause, step ±1/±10, Slider scrub (ui/shadcn/slider), speed, loop, frame counter, export buttons
    4-filmstrip.tsx        all-frames ScrollArea grid, canvas thumbs via callback ref, active ring (motion layoutId)
    5-empty-state.tsx      drop hint + Open button (hidden <input type=file multiple>) when no document
  5-dialogs/
    0-open-confirm-dialog.tsx  atom-open state; new-tab vs replace, sequence-vs-tabs, grid confirm (prefilled detect), A/B/C per file
  index.ts                 public exports (Editor, DropItDoc wiring props, atoms)
```

## Implementation steps

1. **Model + pure logic** (`0-model/`): Pixi JSON types/parser, A/B/C grouping with degenerate-A→B, classifier/pairer, grid detector. Pure functions only — unit-testable with vitest (existing `*.test.ts` pattern in `src/utils/`).
2. **Decode layer** (`3-decode/`): `ImageDecoder` path (metadata frameCount, `decode({frameIndex})`, close `VideoFrame`s, per-frame duration or 100 ms fallback); `<img>` fallback marker. Sprite slicing incl. `rotated` (90° CW) and trimmed-frame padding via `spriteSourceSize`/`sourceSize`.
3. **Store atoms** (`1-store/`): documents/active derived atoms; playback atoms with an `onMount` rAF ticker atom advancing by frame durations × speed (loop or stop-at-end); open-files write atoms; export write atoms.
4. **DnD** (`2-dnd/ui-drop-it-doc.tsx`): copy the reference file, change only the import/type to the local `DoSetFilesFrom_Dnd_Atom`; keep its `useEffect` listeners. The local atom replaces the trace-viewer internals with synchronous `item.getAsFile()` collection (required during the drop event), then classification/pairing — no `browser-fs-access`, no Wails/`.lnk` handling.
5. **Open flow:** atom classifies dropped/picked set → builds `pendingOpenAtom` → dialog shows only when a decision is needed (document already open: new tab vs replace; same-size stills: sequence vs tabs; bare sprite: grid confirm; JSON: A/B/C prefilled from default). `confirmOpenAtom` write atom materializes document(s), persists blobs to IndexedDB, revokes replaced docs' URLs/bitmaps, navigates to main page if dropped on Welcome.
6. **UI** (`4-ui/`): tabs bar, preview canvas, transport (shadcn Button/Slider/Select), filmstrip (`ScrollArea`, checkerboard CSS), empty state with file-picker button. Motion (`motion/react`, already a dep) used sparingly: drop-overlay/tab-change presence and active-thumb `layoutId`.
7. **Persistence:** every open/close/sequence change saves descriptors + original Blobs to IndexedDB; restore atom re-decodes on load (playback resets to paused frame 0). IndexedDB failure (private mode/quota) degrades to in-memory with a `notice.error`.
8. **Export:** current frame → canvas `toBlob` PNG download; all frames → `jszip` archive `frame_001.png…` plus a `document.json` manifest (order, durations, grouping mode). Adds one dep: `jszip` in [package.json](package.json).

## Minimal touchpoints outside the feature

- [src/components/0-all/0-app.tsx](src/components/0-all/0-app.tsx): mount `<DropItDoc doSetFilesFromDropAtom={...}/>` at App level.
- [src/components/2-main/0-main-all.tsx](src/components/2-main/0-main-all.tsx): the existing main-part shell; it mounts `<Editor/>` (from the new `editor/` subfolder) as its content, replacing the resizable-demo accordion (demo files themselves untouched). All application UI beyond that mount point lives under `src/components/2-main/editor/`, not in a separate top-level folder.
- [src/store/1-ui-settings.ts](src/store/1-ui-settings.ts): add persisted `playerDefaults` (grouping mode default `A`, default frame duration 100 ms) with the same merge/validation style as `welcomeTransition`.
- [src/components/4-dialogs/8-3-options/0-options-dialog.tsx](src/components/4-dialogs/8-3-options/0-options-dialog.tsx): add a grouping-mode `Select` mirroring `WelcomeTransitionSelect`.

## Open-flow diagram

```mermaid
flowchart TD
    A[Drop or file picker] --> B[doSetFilesFromDropAtom<br/>sync collect Files]
    B --> C[Classify and pair<br/>animated / still+JSON / stills]
    C --> D{Decision needed?}
    D -->|no| F[Build document<br/>decode frames]
    D -->|yes| E[Open-confirm dialog<br/>tab vs replace, sequence vs tabs,<br/>grid cols/rows, grouping A/B/C]
    E --> F
    F --> G[Persist Blobs+descriptor<br/>to IndexedDB]
    G --> H[Player tabs/preview/<br/>transport/filmstrip]
```

## Verification

- `pnpm tsc -b` / `pnpm build` clean; vitest unit tests for grouping, Pixi parsing (incl. rotated/trimmed), pairing, grid detection.
- Manual Chrome matrix: animated GIF, animated WebP, atlas+JSON (multi-prefix), bare sprite (detect→confirm→edit cols/rows), same-size stills (sequence vs tabs), drop while document open (new tab vs replace), export PNG/ZIP, page refresh restoring tabs from IndexedDB.
- Firefox smoke test: `<img>` playback fallback, step/export disabled with notice, sprite/JSON paths unaffected.

## Assumptions

- All-frames export is a ZIP (structured above); if you prefer plain sequential PNG downloads, drop `jszip` from step 8.
- Grouping default is `A`; per-file dialog prefills from the persisted default.
- Image-sequence frames use the persisted default duration (100 ms), adjustable via playback speed; per-frame durations only where the source provides them (GIF/WebP/ImageDecoder).
- No bundled sample assets; manual QA uses your own files (tests generate fixtures programmatically).
