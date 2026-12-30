# SpectraSeer

Audio tricorder for phone and tablet microphones. Web-first (test in Android Chrome), with an optional Capacitor 6 Android shell.

Repo: [funky49/SS_RF1](https://github.com/funky49/SS_RF1) (SpectraSeer refactor). Companion to [P1_BassLab](https://github.com/funky49/basslab1.6ff).

## Features

- **Top strip** — live mic waveform  
- **DATA** — dB, RMS, peak (+ hold), pitch/note, ZCR, spectral centroid, **mains hum (50 / 60 Hz)**, loudness with real-world comparisons, mic disclaimer, multi-mic best-input picker; "What do these mean?" shows a definition under every value  
- **GRAPH** — waveform, oscilloscope, FFT bars, spectrogram, circular/radial, waterfall; zoom presets; frequency band color markers; frequency-axis zoom/pan and band zoom buttons; fullscreen + portrait (View / Zoom / Exit stay on screen in fullscreen; Esc also exits); the part of a view above Nyquist is shaded  
- **ETC...** — Settings (units: Metric / American; language: English / Français / Español / Klingon; theme: 1960s / 1970s / 1980s), Tools (mic/device info, sound toys, flash-to-bang, room size, RPM, loudness dose, pitch/note), and Toylab (mosquito detector, aircraft detector, leak/hiss, BPM, periodicity)

### DATA values

Tap **What do these mean?** on the DATA tab to show these definitions in the app (hover the labels on desktop).

| Value | What it is |
|-------|------------|
| Level (dB) | RMS of the last ~85 ms window in decibels, offset so digital full scale ≈ 94 dB. Relative, not calibrated SPL; +6 dB ≈ twice the amplitude. Hold = recent maximum. |
| RMS | Root-mean-square amplitude (0–1, 1 = full scale); a full-scale sine reads 0.707. |
| Peak | Largest absolute sample in the window (0–1); near 1.0 = clipping. |
| Pitch / note | Fundamental frequency (20 Hz–2 kHz) from normalized autocorrelation (McLeod NSDF: first strong repeat, parabolic interpolation), nearest note and cents. "—" for noise, silence or sounds with no clear period. Two tones share one period at their common divisor (40 + 60 Hz → 20 Hz). |
| ZCR | Zero crossings per sample (≈ 2·f ÷ sample rate for a tone, shown as Hz below the value). Low for bass/tones, high for hiss. |
| Centroid | Spectral centroid: magnitude-weighted mean frequency ("brightness"). |
| Mains hum | 50 Hz vs 60 Hz power-line hum and its harmonics; see below. |

DATA uses `getFloatTimeDomainData` (byte data only as a fallback) so quiet signals keep their resolution.

### Mains hum detector (DATA)

Looks for narrow, steady tones at 50 or 60 Hz and their harmonics (100/120, 150/180, 200/240 Hz). DSP lives in `www/js/hum.js` (pure, unit tested in `tests/hum.test.mjs`).

- A dedicated `AnalyserNode` (fftSize 32768 ≈ 0.68 s at 48 kHz) supplies a contiguous float window every 250 ms. It is low-passed (Blackman-windowed sinc) and decimated to ~3 kHz, then Goertzel filters probe a 0.2 Hz grid around each harmonic (±0.5 Hz at 50/60 Hz, wider for higher harmonics) through a Hann window. The main 4096-point analyser (11.7 Hz bins) is too coarse to tell 50 from 60 Hz.
- Each harmonic is compared with its local noise floor (median of probes ~6–10 Hz away, measured through a Blackman-Harris window so a strong hum's own leakage does not lift it) and must beat everything 3–6 Hz around it (rejects window side lobes of a nearby tone such as 55 Hz). It counts as present at ≥ 10 dB above the floor.
- Stability: a family (50 or 60) counts once its harmonics stay present in ≥ 70 % of the analyses over ~1.25 s at a steady frequency (±0.3 Hz). **possible** = one harmonic, **likely** = two or more at ≥ 12 dB. If both families are steady at similar strength the mains frequency reads **ambiguous**.
- Shows status, mains frequency, the measured fundamental (from the strongest harmonic ÷ its number), the hum level above the noise floor (strongest harmonic) and a bar per harmonic.
- Phone mics and noise suppression / high-pass filters often remove the 50/60 Hz fundamental itself, so the harmonics count as much as the fundamental (a lone 100 Hz tone reads "possible, 50 Hz"). Musical notes near a harmonic (e.g. G2 98 Hz, D3 146.8 Hz) and tones 3–5 Hz off are rejected in the tests, but a steady machine tone that happens to sit on 100/120 Hz will still read as hum.

### Mosquito + aircraft detectors (TOOLS → Toylab)

Both are *sound-pattern spotters* built on the shared mic/analyser (no extra mic stream); DSP lives in `www/js/detectors.js`, UI glue in `www/js/detector-ui.js`. They only run while their panel is open and the screen is on.

- **Mosquito detector** — looks for a narrow tone at ~300–900 Hz that holds within ±25 Hz for ~1 s, sits ≥12 dB above the local noise floor, and has 2x/3x harmonics. Shows none / possible / likely, wingbeat Hz, a 300–900 Hz spectrum zoom, a detection log, and optional vibrate/beep. Works only when the mosquito is very close to the mic in a quiet room; whistles, beeps, fans and mains hum can false-trigger it.
- **Aircraft detector** — scores helicopter (10–40 Hz rotor modulation), drone (100–400 Hz harmonic series, pitch wobble, high whine), propeller airplane (low tonal series) and jet/airplane (low-frequency broadband rumble). Approaching / receding comes from the smoothed level trend over ~10 s, plus Doppler pitch drift for tonal sounds (a weak cue). Wind, traffic, HVAC and fans cause false positives; confidence is a heuristic score, not a probability, and this is not reliable identification.

### Zooming the spectrum (GRAPH tab)

In FFT bars, spectrogram, waterfall and radial views you can zoom into the frequency axis (spectrogram: vertical axis):

- **Pinch** with two fingers to zoom, **drag** to pan; on desktop use the **mouse wheel** to zoom and **drag** to pan (horizontal wheel/shift+wheel pans). **Double-tap / double-click** resets the view.
- **Band buttons** under the graph (All, Sub-bass 20–60 Hz, Bass, Low mid, Mid, High mid, Presence, Brilliance) animate the view to that band; the strip scrolls horizontally on small screens. Manual pinch/pan clears the highlighted button.
- **Voice Types** next to Reset hold toggles singing-range markers on FFT bars, spectrogram, and waterfall: Bass 82–330 Hz, Baritone 98–392 Hz, Tenor 131–523 Hz, Alto 175–698 Hz, Mezzo-soprano 220–880 Hz, Soprano 262–1047 Hz. Band markers stay visible. The toggle is not persisted.
- The view is limited to 20 Hz up to the top of the selected **Zoom** preset. Picking a preset (Bass 20–80 Hz, Human Voice 60–2800 Hz, Human Hearing 20 Hz–20 kHz, Cat Hearing 20 Hz–64 kHz) resets the view to that range. Zoom state is not persisted.
- **Low-frequency resolution** — the spectrum views use their own analyser whose FFT size follows the visible range (`www/js/spectrum-res.js`): enough for ~128 bins across the view, from 4096 up to 32768 points. At 48 kHz the 20–80 Hz view goes from 11.7 Hz bins (5 bins, blocky) to 1.46 Hz bins (41 bins). 32768 is used only when the view tops out at ≤ 300 Hz (FFT bars, radial); spectrogram and waterfall stop at 16384 (2.9 Hz bins, ~0.34 s window) to keep onsets readable; views up to 1.2 kHz get ≤ 16384, wider views ≤ 8192, and full-range views stay at 4096. When bins are ≥ 2 px wide, FFT bars become a smooth curve and the three strongest peaks are labeled with parabolically interpolated Hz. Peak hold resets when the FFT size changes. DATA, TOOLS, detectors and the oscilloscope keep the fixed 4096-point analyser.

### Oscilloscope (GRAPH → View → Oscilloscope)

Time-domain scope with a 10 × 8 graticule, green phosphor trace with adjustable persistence, and a control strip under the canvas (works in fullscreen and portrait; no canvas gestures are registered).

- **Trigger** — rising edge at an adjustable level with hysteresis (0.1 div). Modes: *Auto* (free-runs when nothing triggers), *Normal* (holds the last triggered trace, shows WAIT), *Off*. The amber dashed line and arrow mark the level; the small triangle marks the trigger point (1 div from the left).
- **Time/div** — 0.2 to 10 ms/div, computed from the real sample rate. The analyser buffer is 4096 samples, so spans longer than the buffer minus a trigger search margin (≈8 ms/div at 44.1 kHz) are clamped and the UI says so.
- **Amplitude** — normalized units/div (full scale = ±1, 0.25 u/div at x1) with x1–x16 gain; uncalibrated, not volts. Uses `getFloatTimeDomainData` when available for low-level resolution (byte path still used elsewhere).
- **Readouts** — frequency from the trigger period, Vpp and RMS (normalized) of the pulled buffer. Freeze/Run holds a trace; Peak hold draws a faint max/min envelope (cleared by *Reset hold*).

## Try it on your phone (easiest)

Open **https://funky49.github.io/SS_RF1/** in Android Chrome and tap **Enable mic**. It is HTTPS, so the mic works with no setup. Every push to `main` that touches `www/` redeploys it (see [Deploying to GitHub Pages](#deploying-to-github-pages)).

## Run locally (no build, no Android tooling)

`www/` is plain HTML/CSS/ES modules. There is no build step; any static web server works. `www/` is still the shipped app; the React shell in `src/` is unreleased and is opened with `npm run dev` (Node 22+ for the TypeScript tests). The React DATA page is in that dev server; `npm start` still serves `www/`.

```bash
npm install   # optional for the web app; only the Capacitor shell needs the packages
npm start     # zero-dependency Node server for www/ on port 4173 (Node 18+)
```

Then open `http://localhost:4173/`. Use another port with `npm start -- 8080` or `PORT=8080 npm start`.

Other static servers work too:

```bash
python3 -m http.server 4173 -d www
npx serve www -l 4173
```

Do **not** open `www/index.html` by double-clicking it. Browsers block ES modules on `file://` pages, so the app cannot start (it shows a message saying so).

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

`.github/workflows/pages.yml` publishes `www/` to GitHub Pages on every push to `main` that changes `www/` (or run it manually from the Actions tab).

One-time setup: in the repo go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. Then re-run the "Deploy www to GitHub Pages" workflow from the **Actions** tab. The site is at https://funky49.github.io/SS_RF1/.

Until the source is switched, the workflow skips deployment with a notice, and Pages keeps serving the repo root from the `main` branch; the root `index.html` redirects to `www/`, so the same URL still opens the app.

## Capacitor Android (optional)

```bash
npm install
npx cap add android   # once
npx cap sync android
npx cap open android
```

`webDir` is `www`. Grant `RECORD_AUDIO` when prompted.

## Scripts

| Script | Purpose |
|--------|---------|
| `npm start` | Zero-dependency static server for `www` on port 4173 (prints local + LAN URLs) |
| `npm run serve` | Same as `npm start` |
| `npm test` | Node unit tests (`tests/*.test.js`, `tests/*.test.mjs`; Node 18+): metrics/pitch, hum detector, detectors, scope, spectrum resolution, units, theme, language |
| `npm run cap:sync` | Copy web assets into Android project |
| `npm run cap:open:android` | Open Android Studio |

## Units (Metric / American)

TOOLS → Settings has a Metric / American toggle, saved in `localStorage` (`soundseer.units.v1`). The default comes from `navigator.language` (`*-US` → American, otherwise Metric); a saved choice wins. Frequencies, dB, BPM and RPM are never converted.

## Theme (1960s / 1970s / 1980s)

TOOLS → Settings has a Theme control under Language. The choice is saved in `localStorage` (`soundseer.theme.v1`) and applied as `document.documentElement.dataset.theme`. Missing or invalid values use **1980s**. Tokens live in `www/css/styleguide.css`. Fonts are local system stacks; the app does not load Google Fonts. Frequency-band colors, peak hold, warnings, and danger stay the same in every theme. Canvas traces, grids, and instrument labels follow the active theme.

## Language (English / Français / Español / tlhIngan Hol)

TOOLS → Settings has a Language control under Units. The choice is saved in `localStorage` (`soundseer.lang.v1`) and applied as `document.documentElement.lang`. Missing or invalid values use **English** (`en`). The default does not follow `navigator.language`. Codes: `en`, `fr`, `es`, `tlh`. In English, French, and Spanish the Klingon button reads **Klingon**. When the UI is already Klingon, that button reads **tlhIngan Hol**. Klingon uses Latin orthography; DSP tokens such as Hz, dB, FFT, and note names stay readable. Strings live in `www/js/locales/` and are applied by `www/js/i18n.js` with no framework.

Reuse in new tools with `www/js/units.js`: compute in SI, format for display, and re-render on change.

```js
import { formatDistance, formatLength, formatSpeed, formatTemperature,
         temperatureToCelsius, onUnitsChange, getSystem } from "./units.js";

formatDistance(meters);        // "343 m" / "1.50 km"  |  "1125 ft" / "0.93 mi"
formatLength(meters);          // "4.3 m" / "50 cm"    |  "14.1 ft" / "4 in"
formatSpeed(mps);              // "343.0 m/s"          |  "1125.3 ft/s"  ({ large: true } → km/h | mph)
formatTemperature(celsius);    // "20.0°C"             |  "68.0°F"       ({ digits: 0 })
const c = temperatureToCelsius(inputValue, getSystem());   // user input → SI
onUnitsChange(() => render());                             // live updates
```

In HTML, `<span data-unit="temperature">°C</span>` is relabelled automatically (`temperature`, `length`, `distance`, `speed`). Run the unit tests with `npm test`.

### TOOLS notes

- Pitch / note, periodicity and RPM use the same pitch estimator as DATA (pitch finder 20 Hz–2 kHz, RPM/periodicity 20–400 Hz). Tools only compute while their panel is visible; the loudness dose keeps accumulating in the background while running.
- **Room size** waits until the clap has scrolled into the first quarter of the 4096-sample window, then measures the delay to the first echo that rises out of the clap's decay (`findEcho` in `metrics.js`), so it reaches surfaces up to ~14 m away.
- **Loudness dose** uses the NIOSH rule (100 % = 8 h at 85 dB, 3 dB exchange rate, nothing counted below 80 dB). Gaps longer than 1 s (mic off, screen off) are not counted.
- **RPM** = 120 × hum frequency ÷ poles; for N pulses per revolution enter 2 × N.

### Build stamp

TOOLS → Settings shows the build. `www/build-info.json` is committed with placeholder values (so local runs do not 404) and the Pages workflow overwrites it with the commit SHA and date at deploy time.

## Disclaimer

Levels are **not** calibrated SPL. They depend on device mic hardware. Real-world comparisons and dose estimates are for orientation only — not medical, safety, or legal certification.
