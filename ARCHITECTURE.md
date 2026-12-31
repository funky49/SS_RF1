# SpectraSeer — Architecture

Accurate to the React cutover in [funky49/SS_RF1](https://github.com/funky49/SS_RF1). Features that exist only on open PR **#7** are called out at the end.

## Tech stack

| Layer | Choice |
|-------|--------|
| App shell | Capacitor 6 (`@capacitor/core`, `@capacitor/android`, `@capacitor/preferences`, CLI) |
| UI | React + TypeScript, Vite |
| Router | `HashRouter` (`#/data`, `#/graph`, `#/toys`). Third tab label is ETC...; route id stays `toys`. |
| Audio | Web Audio API: `getUserMedia` → `MediaStreamAudioSourceNode` → `AnalyserNode`(s) |
| Serve | Vite (`npm start` / `npm run preview`) on port 4173. `scripts/serve.mjs` can serve a built `dist/`. |
| Native | Optional Android project under `android/` |
| Backend | **None** — static `dist/` only |
| Deploy | GitHub Pages (`.github/workflows/pages.yml`) publishes the Vite `dist/` build |

`capacitor.config.json`: `appId` `com.funky49.soundseer`, `appName` `SpectraSeer`, `webDir` `dist`, `androidScheme` `https`. Internal `appId` and storage keys keep the earlier `soundseer` identifier so saved settings stay intact. Vite `base` is `./` so the same build works on GitHub Pages (`/SS_RF1/`) and in the Capacitor WebView.

`www/` remains in the repo as the previous vanilla tree. Pages, `npm start`, and Capacitor no longer serve it.

## Folder structure

```
SS_RF1/
├── index.html                 # Vite entry (theme/lang boot script)
├── package.json               # React, Vite, Capacitor deps + npm scripts
├── vite.config.ts             # base './'; dev/preview host + port 4173
├── capacitor.config.json      # webDir dist
├── PROJECT_PLAN.md
├── ARCHITECTURE.md
├── README.md
├── .github/workflows/pages.yml
├── public/build-info.json     # Placeholder; copied into dist; stamped on Pages deploy
├── scripts/
│   └── serve.mjs              # Optional static server for dist/ (port 4173)
├── src/
│   ├── main.tsx               # Mount, console signature, HashRouter
│   ├── App.tsx                # Shell: splash, strip, tabs, mic, hidden-page suspend
│   ├── config.ts
│   ├── pages/                 # DataPage, GraphPage, EtcPage
│   ├── components/
│   ├── styles/                # variables.css tokens, app.css
│   └── utils/                 # DSP, audio, storage, i18n, locales
├── tests/                     # Node --test unit tests
├── android/                   # Capacitor Android shell (RECORD_AUDIO, etc.)
└── www/                       # Previous vanilla app; kept, not shipped
```

## Core data flow

```
Mic (getUserMedia)
  → AudioEngine
       ├── analyser      (fftSize 4096)     — DATA, ETC..., strip, scope, detectors
       ├── specAnalyser  (adaptive 4096–32768) — GRAPH spectrum views via pullSpectrum()
       └── humAnalyser   (fftSize 32768)    — mains hum window every ~250 ms
  → engine.pull() frame { time, timeFloat, freq, freqFloat, sampleRate, fftSize, … }
  → App requestAnimationFrame loop
       ├── DATA   — metrics + hum → React readouts and pitch trace
       ├── GRAPH  — visualizers (+ scope when Oscilloscope)
       └── ETC... — Tools / Toylab (compute only visible tool; dose can run in bg)
  → Capacitor Preferences (soundseer.settings.v1, soundseer.units.v1, soundseer.theme.v1, soundseer.lang.v1)
     with a one-time copy from legacy localStorage; theme and language also keep a localStorage paint cache
```

- Suspend processing while the page is hidden; resume on return / next tap.
- Mic requires a secure context: **HTTPS or localhost**.
- Multi-mic: enumerate devices, pick one best input (no multi-stream compare).

## Key modules (`src/`)

| File | Role |
|------|------|
| `App.tsx` | Boot, tabs, mic enable, rAF loop, DATA + GRAPH wiring |
| `utils/audioEngine.ts` | Context, stream, analysers, generators, `pull()` / `pullSpectrum()` / hum window |
| `utils/metrics.ts` | RMS/peak/ZCR/centroid, McLeod pitch, bands, zoom presets, peak hold, BPM, dose, clap echo, loudness compare |
| `utils/pitchTrace.ts` | Short DATA pitch-over-time trace |
| `utils/hum.ts` | 50/60 Hz mains hum (decimate + Goertzel + stability tracker) |
| `utils/visualizers.ts` | Strip wave, band markers, waveform/FFT/spectrogram/circular/waterfall |
| `utils/spectrumRes.ts` | Adaptive FFT size / resample / peak labels for low-freq zoom |
| `utils/spectrumZoom.ts` | Pinch/pan/wheel gestures for frequency axis |
| `utils/scope.ts` / `components/ScopeControls.tsx` | Oscilloscope DSP + controls |
| `pages/EtcPage.tsx` + tool components | ETC... Tools and Toylab panels |
| `utils/detectors.ts` | Mosquito + approaching-aircraft pattern spotters |
| `utils/units.ts` | Metric / American formatting |
| `utils/theme.ts` / `themeColors.ts` | 1960s / 1970s / 1980s theme and canvas color lookup |
| `utils/lang.ts` / `i18n.ts` / `locale*.ts` | English / French / Spanish / Klingon string catalogs |
| `utils/storage.ts` | Preferences load/save, legacy `localStorage` migration, zoom rewrite |

Tests mirror pure logic: `tests/metrics.test.mjs`, `hum.test.mjs`, `detectors.test.mjs`, `scope.test.js`, `spectrum-res.test.js`, `units.test.js`, `theme.test.js`, `lang.test.js`, `i18n.test.js`, plus React-side `tests/*.test.ts`. Some tests still import the frozen `www/js` copies.

## External deps

| Dep | Use |
|-----|-----|
| `react`, `react-dom`, `react-router-dom` | UI and hash routes |
| `vite`, `@vitejs/plugin-react`, `typescript` | Dev server and production `dist/` |
| `@capacitor/core`, `@capacitor/android`, `@capacitor/cli`, `@capacitor/preferences` | Optional Android shell / sync and on-device settings |
| Local system fonts | Theme stacks in `src/styles/variables.css` (no CDN fonts) |
| GitHub Pages | HTTPS hosting of `dist/` |
| Android permissions | `RECORD_AUDIO`, `INTERNET`, `MODIFY_AUDIO_SETTINGS` |

No analytics, no API server, no audio cloud pipeline.

## How to run

```bash
npm install
npm start            # http://localhost:4173/  (Vite)
npm run build        # dist/
npm run preview      # production build on port 4173
npm test
```

- **Do not** open `index.html` as `file://` (ES modules blocked).
- **Pages:** https://funky49.github.io/SS_RF1/ — set Settings → Pages → Source to **GitHub Actions**, then run/re-run the workflow. The live site updates after this cutover is merged and Pages deploys.
- **Phone local:** `adb reverse tcp:4173 tcp:4173` then open `http://localhost:4173/` on device.
- **Android:** `npm run cap:sync` → `npx cap open android` (grant mic when prompted). Android Studio is a later step.

## PR #7 only (unmerged)

Branch `cursor/graph-visualizers-1f05` — [PR #7](https://github.com/funky49/SS_RF1/pull/7) **open**, not on `main`:

- New: `www/js/viz-extras.js`, `www/js/viz-extras-ui.js`, `tests/viz-extras.test.js`
- Extends GRAPH: XY/Lissajous, multi-band scopes, spectrum vectors, particles, ASCII spectrum, ghost-trail control (+ optional scope mirror)
- Also: `scripts/viz-screenshots.mjs`, screenshot assets under `docs/screenshots/graph-extras/`
