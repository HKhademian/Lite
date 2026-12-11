# Tutorial 3: Play Canvas & Audio Orb Catcher

Build an interactive 240x160 arcade mini-game using `gfx/canvas`, `gfx/board`, and `media/audio`.

## Architecture

- **`canvas.play(...)` + Play Hooks**:
  - `onCanvasInit()` draws the opening frame immediately (and generates the static preview).
  - `onCanvasUpdate(dt)` advances orb physics smoothly on animation ticks and detects paddle catches vs misses.
  - `onCanvasKeyDown(key)` and `onCanvasPointerMove(col, row)` move the paddle cleanly via `clampPaddle` and trigger `audio.tone(...)` feedback.
- **Play WASM Exports & DCE**: Annotate each Play hook with `#export("__lite_play_onCanvas*")` (for example `#export("__lite_play_onCanvasInit")`, `#export("__lite_play_onCanvasUpdate")`, `#export("__lite_play_onCanvasKeyDown")`, and `#export("__lite_play_onCanvasPointerMove")`) so dead-code elimination preserves them and exports them to the Playground and desktop Play host.

## Controls

- Move with **Left/Right Arrows**, **A / D**, or by moving your pointer across the canvas stage.
- Press **Space** to reset score and miss counters.

See [gfx/canvas](lite://module/gfx/canvas), [media/audio](lite://module/media/audio), and [Paddle Pong sample](lite://play/play-paddle-pong).
