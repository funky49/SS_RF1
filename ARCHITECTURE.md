# SpectraSeer — Architecture

Accurate to current `main` in [funky49/SS_RF1](https://github.com/funky49/SS_RF1). Features that exist only on open PR **#7** are called out at the end.

## Tech stack

| Layer | Choice |
|-------|--------|
| App shell | Capacitor 6 (`@capacitor/core`, `@capacitor/android`, CLI) |
| UI / logic | Vanilla JS ES modules (no bundler, no framework) |
| Audio | Web Audio API: `getUserMedia` → `MediaStreamAudioSourceNode` → `AnalyserNode`(s) |
| Serve | Zero-dependency `scripts/serve.mjs` via `npm start` / `npm serve` (Node ≥ 18) |
| Native | Optional Android project under `android/` |
| Backend | **None** — static `www/` only |
| Deploy | GitHub Pages (`.github/workflows/pages.yml`) |

`capacitor.config.json`: `appId` `com.funky49.soundseer`, `appName` `SpectraSeer`, `webDir` `www`, `androidScheme` `https`. Internal `appId` and `localStorage` keys keep the earlier `soundseer` identifier so saved settings stay intact.

## Folder structure

```
SS_RF1/
├── index.html                 # Root redirect → www/ (legacy Pages branch source)
├── package.json               # Capacitor deps + npm scripts
├── capacitor.config.json
├── PROJECT_PLAN.md
├── ARCHITECTURE.md
├── README.md
├── .github/workflows/pages.yml
├── scripts/
│   └── serve.mjs              # Static server for www/ (port 4173)
├── tests/                     # Node --test unit tests (*.test.js / *.test.mjs)
├── android/                   # Capacitor Android shell (RECORD_AUDIO, etc.)
└── www/                       # Web app (Capacitor webDir + Pages payload)
    ├── index.html
    ├── build-info.json        # Placeholder locally; stamped on Pages deploy
    ├── css/styleguide.css     # 1960s / 1970s / 1980s tokens
    ├── css/app.css
    └── js/                    # ES modules (see Key modules)
        └── locales/           # en / fr / es / tlh UI catalogs
```

## Core data flow

```
Mic (getUserMedia)
  → AudioEngine
       ├── analyser      (fftSize 4096)     — DATA, TOOLS, strip, scope, detectors
       ├── specAnalyser  (adaptive 4096–32768) — GRAPH spectrum views via pullSpectrum()
       └── humAnalyser   (fftSize 32768)    — mains hum window every ~250 ms
  → engine.pull() frame { time, timeFloat, freq, freqFloat, sampleRate, fftSize, … }
  → main.js requestAnimationFrame loop
       ├── DATA   — metrics.js + hum.js → DOM
       ├── GRAPH  — visualizers.js (+ scope when Oscilloscope)
       └── TOOLS  — toys.js / detector-ui.js (compute only visible tool; dose can run in bg)
  → localStorage settings (soundseer.settings.v1, soundseer.units.v1, soundseer.theme.v1, soundseer.lang.v1, …)
```

- Suspend processing while the page is hidden; resume on return / next tap.
- Mic requires a secure context: **HTTPS or localhost**.
- Multi-mic: enumerate devices, pick one best input (no multi-stream compare).

## Key modules (`www/js/`)

| File | Role |
|------|------|
| `main.js` | Boot, tabs, mic enable, rAF loop, DATA + GRAPH wiring, fullscreen |
| `audio-engine.js` | Context, stream, analysers, generators, `pull()` / `pullSpectrum()` / hum window |
| `metrics.js` | RMS/peak/ZCR/centroid, McLeod pitch, bands, zoom presets, peak hold, BPM, dose, clap echo, loudness compare |
| `hum.js` | 50/60 Hz mains hum (decimate + Goertzel + stability tracker) |
| `visualizers.js` | `VisualizerHost`, strip wave, band markers/buttons, waveform/FFT/spectrogram/circular/waterfall |
| `spectrum-res.js` | Adaptive FFT size / resample / peak labels for low-freq zoom |
| `spectrum-zoom.js` | Pinch/pan/wheel gestures for frequency axis |
| `scope.js` / `scope-ui.js` | Oscilloscope DSP + controls |
| `toys.js` | TOOLS and Toylab panels: flash-to-bang, room size, RPM, leak/hiss, dose, periodicity, pitch, BPM, sound toys |
| `detectors.js` / `detector-ui.js` | Mosquito + approaching-aircraft pattern spotters |
| `units.js` / `units-ui.js` | Metric / American formatting + Settings toggle |
| `theme.js` / `theme-ui.js` / `theme-colors.js` | 1960s / 1970s / 1980s theme, Settings control, canvas color lookup |
| `lang.js` / `lang-ui.js` / `i18n.js` / `locales/*.js` | English / French / Spanish / Klingon, Settings control, string catalogs |
| `storage.js` | `localStorage` load/save for tab/viz/zoom/device |

Tests mirror pure logic: `tests/metrics.test.mjs`, `hum.test.mjs`, `detectors.test.mjs`, `scope.test.js`, `spectrum-res.test.js`, `units.test.js`, `theme.test.js`, `lang.test.js`, `i18n.test.js`.

## External deps

| Dep | Use |
|-----|-----|
| `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` | Optional Android shell / sync |
| Node built-ins only in `scripts/serve.mjs` | Local static serve (no `serve` npm package required) |
| Local system fonts | Theme stacks in `www/css/styleguide.css` (no CDN fonts) |
| GitHub Pages | HTTPS hosting of `www/` |
| Android permissions | `RECORD_AUDIO`, `INTERNET`, `MODIFY_AUDIO_SETTINGS` |

No analytics, no API server, no audio cloud pipeline.

## How to run

```bash
npm install          # needed for Capacitor; web app itself has no build step
npm start            # http://localhost:4173/  (or: npm start -- 8080)
npm test             # Node unit tests
```

- **Do not** open `www/index.html` as `file://` (ES modules blocked).
- **Pages:** https://funky49.github.io/SS_RF1/ — set Settings → Pages → Source to **GitHub Actions**, then run/re-run the workflow.
- **Phone local:** `adb reverse tcp:4173 tcp:4173` then open `http://localhost:4173/` on device.
- **Android:** `npx cap sync android` → `npx cap open android` (grant mic when prompted).

## PR #7 only (unmerged)

Branch `cursor/graph-visualizers-1f05` — [PR #7](https://github.com/funky49/SS_RF1/pull/7) **open**, not on `main`:

- New: `www/js/viz-extras.js`, `www/js/viz-extras-ui.js`, `tests/viz-extras.test.js`
- Extends GRAPH: XY/Lissajous, multi-band scopes, spectrum vectors, particles, ASCII spectrum, ghost-trail control (+ optional scope mirror)
- Also: `scripts/viz-screenshots.mjs`, screenshot assets under `docs/screenshots/graph-extras/`
