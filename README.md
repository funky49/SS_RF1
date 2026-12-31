# SpectraSeer

Audio tricorder for phone and tablet microphones. Web-first (test in Android Chrome), with an optional Capacitor 6 Android shell.

Repo: [funky49/SS_RF1](https://github.com/funky49/SS_RF1) (SpectraSeer refactor). Companion to [P1_BassLab](https://github.com/funky49/basslab1.6ff).

The shipped app is the Vite / React build in `dist/`. The previous vanilla tree stays in `www/` for now and is not what Pages, `npm start`, or Capacitor serve.

## Features

- **Top strip** — live mic waveform  
- **DATA** — dB, RMS, peak (+ hold), pitch/note with a short pitch-over-time trace, ZCR, spectral centroid, **mains hum (50 / 60 Hz)**, loudness with real-world comparisons, mic disclaimer, multi-mic best-input picker; "What do these mean?" shows a definition under every value  
- **GRAPH** — waveform, oscilloscope, FFT bars, spectrogram, circular/radial, waterfall; zoom presets; frequency band color markers; frequency-axis zoom/pan and band zoom buttons; fullscreen + portrait (View / Zoom / Exit stay on screen in fullscreen; Esc also exits); the part of a view above Nyquist is shaded  
- **ETC...** — Settings (units: Metric / American; language: English / Français / Español / Klingon; theme: 1960s / 1970s / 1980s), Tools (mic/device info, sound toys, flash-to-bang, room size, RPM, loudness dose, pitch/note), and Toylab (mosquito detector, aircraft detector, leak/hiss, BPM, periodicity)

### DATA values

Tap **What do these mean?** on the DATA tab to show these definitions in the app (hover the labels on desktop).

| Value | What it is |
|-------|------------|
| Level (dB) | RMS of the last ~85 ms window in decibels, offset so digital full scale ≈ 94 dB. Relative, not calibrated SPL; +6 dB ≈ twice the amplitude. Hold = recent maximum. |
| RMS | Root-mean-square amplitude (0–1, 1 = full scale); a full-scale sine reads 0.707. |
| Peak | Largest absolute sample in the window (0–1); near 1.0 = clipping. |
| Pitch / note | Fundamental frequency (20 Hz–2 kHz) from normalized autocorrelation (McLeod NSDF: first strong repeat, parabolic interpolation), nearest note and cents. "—" for noise, silence or sounds with no clear period. Two tones share one period at their common divisor (40 + 60 Hz → 20 Hz). A short trace under the note scrolls the last 180 samples and breaks the line when pitch drops out. |
| ZCR | Zero crossings per sample (≈ 2·f ÷ sample rate for a tone, shown as Hz below the value). Low for bass/tones, high for hiss. |
| Centroid | Spectral centroid: magnitude-weighted mean frequency ("brightness"). |
| Mains hum | 50 Hz vs 60 Hz power-line hum and its harmonics; see below. |

DATA uses `getFloatTimeDomainData` (byte data only as a fallback) so quiet signals keep their resolution.

### Mains hum detector (DATA)

Looks for narrow, steady tones at 50 or 60 Hz and their harmonics (100/120, 150/180, 200/240 Hz). DSP lives in `src/utils/hum.ts` (pure, unit tested in `tests/hum.test.mjs`).

- A dedicated `AnalyserNode` (fftSize 32768 ≈ 0.68 s at 48 kHz) supplies a contiguous float window every 250 ms. It is low-passed (Blackman-windowed sinc) and decimated to ~3 kHz, then Goertzel filters probe a 0.2 Hz grid around each harmonic (±0.5 Hz at 50/60 Hz, wider for higher harmonics) through a Hann window. The main 4096-point analyser (11.7 Hz bins) is too coarse to tell 50 from 60 Hz.
- Each harmonic is compared with its local noise floor (median of probes ~6–10 Hz away, measured through a Blackman-Harris window so a strong hum's own leakage does not lift it) and must beat everything 3–6 Hz around it (rejects window side lobes of a nearby tone such as 55 Hz). It counts as present at ≥ 10 dB above the floor.
- Stability: a family (50 or 60) counts once its harmonics stay present in ≥ 70 % of the analyses over ~1.25 s at a steady frequency (±0.3 Hz). **possible** = one harmonic, **likely** = two or more at ≥ 12 dB. If both families are steady at similar strength the mains frequency reads **ambiguous**.
- Shows status, mains frequency, the measured fundamental (from the strongest harmonic ÷ its number), the hum level above the noise floor (strongest harmonic) and a bar per harmonic.
- Phone mics and noise suppression / high-pass filters often remove the 50/60 Hz fundamental itself, so the harmonics count as much as the fundamental (a lone 100 Hz tone reads "possible, 50 Hz"). Musical notes near a harmonic (e.g. G2 98 Hz, D3 146.8 Hz) and tones 3–5 Hz off are rejected in the tests, but a steady machine tone that happens to sit on 100/120 Hz will still read as hum.

### Mosquito + aircraft detectors (ETC... → Toylab)

Both are *sound-pattern spotters* built on the shared mic/analyser (no extra mic stream); DSP lives in `src/utils/detectors.ts`, UI in `src/components/MosquitoDetector.tsx` and `src/components/AircraftDetector.tsx`. They only run while their panel is open and the screen is on.

- **Mosquito detector** — looks for a narrow tone at ~300–900 Hz that holds within ±25 Hz for ~1 s, sits ≥12 dB above the local noise floor, and has 2x/3x harmonics. Shows none / possible / likely, wingbeat Hz, a 300–900 Hz spectrum zoom, a detection log, and optional vibrate/beep. Works only when the mosquito is very close to the mic in a quiet room; whistles, beeps, fans and mains hum can false-trigger it.
- **Aircraft detector** — scores helicopter (10–40 Hz rotor modulation), drone (100–400 Hz harmonic series, pitch wobble, high whine), propeller airplane (low tonal series) and jet/airplane (low-frequency broadband rumble). Approaching / receding comes from the smoothed level trend over ~10 s, plus Doppler pitch drift for tonal sounds (a weak cue). Wind, traffic, HVAC and fans cause false positives; confidence is a heuristic score, not a probability, and this is not reliable identification.

### Zooming the spectrum (GRAPH tab)

In FFT bars, spectrogram, waterfall and radial views you can zoom into the frequency axis (spectrogram: vertical axis):

- **Pinch** with two fingers to zoom, **drag** to pan; on desktop use the **mouse wheel** to zoom and **drag** to pan (horizontal wheel/shift+wheel pans). **Double-tap / double-click** resets the view.
- **Band buttons** under the graph (All, Sub-bass 20–60 Hz, Bass, Low mid, Mid, High mid, Presence, Brilliance) animate the view to that band; the strip scrolls horizontally on small screens. Manual pinch/pan clears the highlighted button.
- The view is limited to 20 Hz up to the top of the selected **Zoom** preset. Picking a preset (Bass 20–80 Hz, Human Voice 60–2800 Hz, Human Hearing 20 Hz–20 kHz, Cat Hearing 20 Hz–64 kHz) resets the view to that range. Zoom state is not persisted.
- **Low-frequency resolution** — the spectrum views use their own analyser whose FFT size follows the visible range (`src/utils/spectrumRes.ts`): enough for ~128 bins across the view, from 4096 up to 32768 points. At 48 kHz the 20–80 Hz view goes from 11.7 Hz bins (5 bins, blocky) to 1.46 Hz bins (41 bins). 32768 is used only when the view tops out at ≤ 300 Hz (FFT bars, radial); spectrogram and waterfall stop at 16384 (2.9 Hz bins, ~0.34 s window) to keep onsets readable; views up to 1.2 kHz get ≤ 16384, wider views ≤ 8192, and full-range views stay at 4096. When bins are ≥ 2 px wide, FFT bars become a smooth curve and the three strongest peaks are labeled with parabolically interpolated Hz. Peak hold resets when the FFT size changes. DATA, ETC... tools, detectors and the oscilloscope keep the fixed 4096-point analyser.

### Oscilloscope (GRAPH → View → Oscilloscope)

Time-domain scope with a 10 × 8 graticule, green phosphor trace with adjustable persistence, and a control strip under the canvas (works in fullscreen and portrait; no canvas gestures are registered).

- **Trigger** — rising edge at an adjustable level with hysteresis (0.1 div). Modes: *Auto* (free-runs when nothing triggers), *Normal* (holds the last triggered trace, shows WAIT), *Off*. The amber dashed line and arrow mark the level; the small triangle marks the trigger point (1 div from the left).
- **Time/div** — 0.2 to 10 ms/div, computed from the real sample rate. The analyser buffer is 4096 samples, so spans longer than the buffer minus a trigger search margin (≈8 ms/div at 44.1 kHz) are clamped and the UI says so.
- **Amplitude** — normalized units/div (full scale = ±1, 0.25 u/div at x1) with x1–x16 gain; uncalibrated, not volts. Uses `getFloatTimeDomainData` when available for low-level resolution (byte path still used elsewhere).
- **Readouts** — frequency from the trigger period, Vpp and RMS (normalized) of the pulled buffer. Freeze/Run holds a trace; Peak hold draws a faint max/min envelope (cleared by *Reset hold*).

## Try it on your phone (easiest)

Open **https://funky49.github.io/SS_RF1/** in Android Chrome and tap **Enable mic**. It is HTTPS, so the mic works with no setup. After this cutover is merged, every push to `main` that touches the React app redeploys it (see [Deploying to GitHub Pages](#deploying-to-github-pages)). Until that merge and Pages deploy, the live phone page still serves the previous `www/` build.

## Run locally

The React app needs a Vite build or the Vite dev server. Node 20.19+ (Vite 8). Hash routes (`#/data`, `#/graph`, `#/toys`) work on Pages and inside Capacitor.

```bash
npm install
npm start     # Vite dev server on port 4173
```

Then open `http://localhost:4173/`. `npm run dev` is the same server. For the production build:

```bash
npm run build
npm run preview   # serves dist/ on port 4173
```

`scripts/serve.mjs` can also serve a built `dist/` with no Vite process: `npm run build && node scripts/serve.mjs`.

Do **not** open `index.html` or `dist/index.html` by double-clicking it. Browsers block ES modules on `file://` pages, so the app cannot start (it shows a message saying so).

`www/` is still in the repo as the previous vanilla app. It is not started by `npm start`.

## Microphone needs HTTPS or localhost

`getUserMedia` only works in a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts): an `https://` URL, or `http://localhost` / `http://127.0.0.1`. On `http://<lan-ip>:4173` the UI loads but the browser hides the mic; the app shows a red notice when that happens.

Ways to test on an Android phone:

1. **GitHub Pages (HTTPS)**: open https://funky49.github.io/SS_RF1/. Nothing to install.
2. **USB + adb reverse** (to test local, unpushed changes): enable USB debugging on the phone, plug it in, then on the computer:
   ```bash
   npm start
   adb reverse tcp:4173 tcp:4173
   ```
   On the phone open `http://localhost:4173/`. Chrome treats it as secure, so the mic works.
3. **Chrome flag over Wi-Fi** (no cable, local changes): run `npm start`, then on the phone open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `http://<your-computer-lan-ip>:4173` (the LAN URL `npm start` prints), set it to Enabled, relaunch Chrome, and open that URL. This is for testing only.
4. **HTTPS tunnel** (any network): for example `npx localtunnel --port 4173` or `cloudflared tunnel --url http://localhost:4173`, then open the `https://` URL it prints.
5. **Capacitor Android WebView**: see below.

## Deploying to GitHub Pages

`.github/workflows/pages.yml` runs `npm ci` and `npm run build`, stamps `dist/build-info.json`, and publishes `dist/` to GitHub Pages on every push to `main` that changes the React app (`src/`, `index.html`, `public/`, Vite/TS config, `package.json`) or the workflow (or run it manually from the Actions tab).

One-time setup: in the repo go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. Then re-run the "Deploy React build to GitHub Pages" workflow from the **Actions** tab. The site is at https://funky49.github.io/SS_RF1/.

Until the source is switched, the workflow skips deployment with a notice, and Pages keeps serving the repo root from the `main` branch. After this cutover the root `index.html` is the Vite entry, so a branch-source Pages site will not run the app until Source is **GitHub Actions**.

## Capacitor Android (optional)

```bash
npm install
npm run build
npx cap sync android
npx cap open android
```

`webDir` is `dist`. `npm run cap:sync` builds first, then copies `dist/` into the Android project. Keep `appId` `com.funky49.soundseer`, display name SpectraSeer, and `androidScheme` `https`. Grant `RECORD_AUDIO` when prompted. Android Studio waits until after this React cutover; this slice does not open it.

## Scripts

| Script | Purpose |
|--------|---------|
| `npm start` | Vite dev server for the React app on port 4173 (LAN host enabled) |
| `npm run serve` / `npm run dev` | Same as `npm start` |
| `npm run build` | Typecheck and write the production app to `dist/` |
| `npm run preview` | Serve the production `dist/` build on port 4173 |
| `npm test` | Node unit tests (`tests/*.test.js`, `tests/*.test.mjs`, `tests/*.test.ts`) |
| `npm run cap:sync` | Build `dist/` and copy it into the Android project |
| `npm run cap:open:android` | Open Android Studio |

## Units (Metric / American)

ETC... → Settings has a Metric / American toggle, saved with Capacitor Preferences (`soundseer.units.v1`), with a one-time read of the legacy `localStorage` key. The default comes from `navigator.language` (`*-US` → American, otherwise Metric); a saved choice wins. Frequencies, dB, BPM and RPM are never converted.

## Theme (1960s / 1970s / 1980s)

ETC... → Settings has a Theme control. The choice is saved with Preferences (`soundseer.theme.v1`) and applied as `document.documentElement.dataset.theme`. A `localStorage` paint cache is also written so the head script can set the theme before first paint. Missing or invalid values use **1980s**. Tokens live in `src/styles/variables.css`. Fonts are local system stacks; the app does not load Google Fonts. Frequency-band colors, peak hold, warnings, and danger stay the same in every theme. Canvas traces, grids, and instrument labels follow the active theme.

## Language (English / Français / Español / tlhIngan Hol)

ETC... → Settings has a Language control. The choice is saved with Preferences (`soundseer.lang.v1`) and applied as `document.documentElement.lang`. A `localStorage` paint cache is also written for the head script. Missing or invalid values use **English** (`en`). The default does not follow `navigator.language`. Codes: `en`, `fr`, `es`, `tlh`. In English, French, and Spanish the Klingon button reads **Klingon**. When the UI is already Klingon, that button reads **tlhIngan Hol**. Klingon uses Latin orthography; DSP tokens such as Hz, dB, FFT, and note names stay readable. Strings live in `src/utils/localeEn.ts` (and `localeFr.ts`, `localeEs.ts`, `localeTlh.ts`) and are applied by `src/utils/i18n.ts`.

Reuse in new tools with `src/utils/units.ts`: compute in SI, format for display, and re-render on change.

```ts
import { formatDistance, formatLength, formatSpeed, formatTemperature,
         temperatureToCelsius, onUnitsChange, getSystem } from "./units";

formatDistance(meters);        // "343 m" / "1.50 km"  |  "1125 ft" / "0.93 mi"
formatLength(meters);          // "4.3 m" / "50 cm"    |  "14.1 ft" / "4 in"
formatSpeed(mps);              // "343.0 m/s"          |  "1125.3 ft/s"  ({ large: true } → km/h | mph)
formatTemperature(celsius);    // "20.0°C"             |  "68.0°F"       ({ digits: 0 })
const c = temperatureToCelsius(inputValue, getSystem());   // user input → SI
onUnitsChange(() => render());                             // live updates
```

Run the unit tests with `npm test`.

### ETC... notes

- Pitch / note, periodicity and RPM use the same pitch estimator as DATA (pitch finder 20 Hz–2 kHz, RPM/periodicity 20–400 Hz). Tools only compute while their panel is visible; the loudness dose keeps accumulating in the background while running.
- **Room size** waits until the clap has scrolled into the first quarter of the 4096-sample window, then measures the delay to the first echo that rises out of the clap's decay (`findEcho` in `src/utils/metrics.ts`), so it reaches surfaces up to ~14 m away.
- **Loudness dose** uses the NIOSH rule (100 % = 8 h at 85 dB, 3 dB exchange rate, nothing counted below 80 dB). Gaps longer than 1 s (mic off, screen off) are not counted.
- **RPM** = 120 × hum frequency ÷ poles; for N pulses per revolution enter 2 × N.
- The third tab label is **ETC...**. The route and saved tab id stay `toys`.

### Build stamp

ETC... → Settings shows the build. `public/build-info.json` is copied into `dist/` with placeholder values (so local runs do not 404) and the Pages workflow overwrites `dist/build-info.json` with the commit SHA and date at deploy time.

## Disclaimer

Levels are **not** calibrated SPL. They depend on device mic hardware. Real-world comparisons and dose estimates are for orientation only — not medical, safety, or legal certification.
