# Graphics, Surfaces & Lite Play

Lite ships two complementary 2D graphics stacks plus portable color, audio, board, and timing modules so the same creative-coding and game skills work in both the **Browser Playground** and **native desktop windows** via `./bin/lite play`.

## Browser & Portable Play Canvas (`gfx/canvas`, `gfx/board`, `media/audio`)

[gfx/canvas](lite://module/gfx/canvas) provides a lightweight pixel/rectangle canvas with packed ARGB colors (`0xAARRGGBB` or `canvas.rgb(r, g, b)`). Combine it with [gfx/board](lite://module/gfx/board) for pixel-grid sprites and [media/audio](lite://module/media/audio) for WebAudio / native PCM tones:

```lite
canvas := import "gfx/canvas";
audio := import "media/audio";

canvas.create(160, 100, "Lite Canvas");
canvas.clear(canvas.rgb(11, 12, 14));
canvas.fillRect(20, 20, 120, 60, canvas.rgb(201, 123, 20));
canvas.fillRect(36, 36, 88, 28, canvas.rgb(240, 180, 90));
audio.tone(440, 120, 40);
```

Use `canvas.play` for interactive graphics. Run this example, then click or tap the canvas or press Space to change its color.

```lite
canvas := import "gfx/canvas";
canvas.play(160, 100, "Color Switch");

var warm := false;
draw := fn(): Unit {
    canvas.clear(if warm { canvas.rgb(240, 180, 90) } else { canvas.rgb(104, 196, 224) });
};
toggle := fn(): Unit {
    warm = not warm;
    draw();
};
onCanvasKeyDown := fn(key: String): Unit #export("__lite_play_onCanvasKeyDown") {
    if key == " " { toggle(); }
};
onCanvasPointerDown := fn(_x: Int, _y: Int, _button: Int): Unit #export("__lite_play_onCanvasPointerDown") { toggle(); };
draw();
```

Annotate every Play hook (`onCanvasInit`, `onCanvasUpdate`, `onCanvasKeyDown`, `onCanvasKeyUp`, `onCanvasPointerDown`, `onCanvasPointerMove`, `onCanvasPointerUp`) with `#export("__lite_play_onCanvas*")` so dead-code elimination keeps and exports it to the Play host. For animation, add `onCanvasUpdate := fn(dt: Float): Int #export("__lite_play_onCanvasUpdate") { ... 0 };` (returning `0` to keep running). The same program can run in Play and on desktop with `./bin/lite play`.

## Native Desktop & Headless Surfaces (`gfx/surface`, `gfx/color`)

[gfx/surface](lite://module/gfx/surface) is Lite's target-independent 2D desktop and headless surface API (`lite.gfx.surface.v1`), exposing nominal `Point`, `Rect`, `FrameInput`, `Vitals`, and `Bounds` records alongside `Surface` and `Texture` handles. On macOS it opens a native resizable, fullscreenable AppKit `NSWindow` with GPU-backed presentation, keyboard/pointer polling, native `NSSound` audio (`surface.playTone`), and live frame pacing and resource vitals.

[gfx/color](lite://module/gfx/color) provides encoding-independent `Color` values (`Rgba<Float>`) with static palette constants (`Color.RED`, `Color.CYAN`, `Color.WHITE`, ...), static constructors (`Color.fromRgb`, `Color.fromRgba8`, `Color.fromHsl`), blending (`lerp`, `withAlpha`), and `#packed Rgba<T>` channel types (`Rgba4`, `Rgba8`, `Rgba16`, `Rgba32`, `RgbaF8`, `RgbaF16`, `RgbaF32`) with `Rgba8.packU32`/`unpackU32` shared with `gfx/surface`:

```lite
io := import "core/io";
color := import "gfx/color";

amber := color.Color.fromHsl(36.0, 0.85, 0.55);
dusk := color.Color.fromRgb(0.08, 0.10, 0.16);
mid := dusk.lerp(amber, 0.5);
mid8 := color.Rgba8.fromColor(mid);
io.outputLine(cast<Int>(mid8.r), cast<Int>(mid8.g), cast<Int>(mid8.b));
```

Key `gfx/surface` capabilities:

- **Window & geometry control**: `Surface.open`, `s.resize(w, h)`, `s.setFullscreen(on)`, `s.toggleFullscreen()`.
- **Passive geometry queries**: `s.bounds()` (returns `Bounds { x, y, width, height, fullscreen }`), `s.size`, `s.position`, `s.isFullscreen`.
- **Drawing & textures**: `clear`, `fillRect`, `strokeRect`, `strokeLine`, `fillCircle`, `fillTriangle`, `drawText`, `Texture.create`, `tex.setPixel`, `s.blit`, `tex.destroy`, and `s.present()`.
- **Frame pacing & vitals**: `s.setTargetFps(fps)` (default 60 FPS, `0.0` uncapped) and `s.vitals()` (`frameCount`, `frameTimeMs`, `avgFrameTimeMs`, `fps`, `cpuTimeMs`, `memoryBytes`).

## Fixed-Timestep Clocks & Cooldowns (`core/timer`)

[core/timer](lite://module/core/timer) supplies nominal `record` game-loop timing primitives: fixed-timestep accumulators (`StepClock.create`, `advance`, `reset`), cooldowns (`Cooldown.create`, `tick`, `trigger`, `isReady`, `progress`), and monotonic stopwatches (`Stopwatch.start`, `elapsedMs`, `lap`):

```lite
io := import "core/io";
timer := import "core/timer";

mut clock := timer.StepClock.create(60.0, 0.25);
mut clock.advance(0.05);
mut cd := timer.Cooldown.create(1.0, false);
mut cd.tick(0.4);
io.outputLine(clock.lastSteps, clock.totalSteps, cd.isReady);
```

## Native Desktop Runner (`./bin/lite play`)

Launch any `gfx/canvas` Play game in a native desktop window with `./bin/lite play`:

```sh
./bin/lite play samples/games/arcade/paddle-pong.lts
./bin/lite play --fullscreen samples/graphics/animation/hello-play.lts
./bin/lite play --hide-bar --debug samples/games/arcade/paddle-pong.lts
```

The native Play Stage includes a bottom control bar (`[PAUSE] [RST] [SOUND] [60FPS] [DBG] [FULL]`) and built-in keyboard shortcuts:

| Shortcut | Action |
| --- | --- |
| `F` | Toggle native fullscreen (also available via the Playground Fullscreen button) |
| `T` | Cycle target FPS cap (`60` → `120` → `30` → uncapped) |
| `F12` | Toggle the Play Stage bottom control bar |
| `Space` / `R` / `M` / `D` | Pause/resume, restart, mute/unmute audio, toggle live vitals overlay |

Explore the module references: [gfx/canvas](lite://module/gfx/canvas), [gfx/surface](lite://module/gfx/surface), [gfx/color](lite://module/gfx/color), [media/audio](lite://module/media/audio), [gfx/board](lite://module/gfx/board), and [core/timer](lite://module/core/timer).

## Next Chapter

Continue to [Math, Vectors, Matrices & Grids](lite://handbook/math-vectors-and-matrices).
