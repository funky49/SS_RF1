# SpectraSeer — Project Plan

Repo: [funky49/SS_RF1](https://github.com/funky49/SS_RF1). Companion to [P1_BassLab](https://github.com/funky49/basslab1.6ff).

## Product

**SpectraSeer** — audio tricorder for phone/tablet mics. Help people *see* the audio world. Prioritize **pitch/note** and **ear-protection levels** (loudness / dose), with honest mic-hardware limits.

## Tabs

- **Top strip** — live mic waveform
- **DATA** — levels, pitch/note, spectrum metrics, mains hum, loudness comparisons, mic picker + disclaimer
- **GRAPH** — visualizers (fullscreen + portrait)
- **ETC...** — tools, Toylab detectors, sound toys, Settings (units, language, theme). Saved tab id stays `toys`.

## Platforms

- **Now:** Android + web (web-first: test in Android Chrome / Pages before Android Studio / Play AAB)
- **Later:** iOS

## Decided requirements

| Decision | Notes |
|----------|--------|
| Keep all visualizers for now | User will cut/adjust later |
| Tools under ETC... | Not a separate tab; saved id stays `toys` |
| BassLab strip sync | Deferred |
| GRAPH | Fullscreen + portrait first-class |
| Peak hold | Levels + visualizers where it fits |
| Mic disclaimer | Readings depend on device hardware |
| Band markers | Colored vertical lines (sub-bass → brilliance) |
| Tempo | Auto + tap |
| ETC... tools | Flash-to-bang, room size, RPM, leak/hiss, loudness dose, periodicity, pitch/note, BPM; Toylab holds mosquito, aircraft, leak, BPM, periodicity |
| Loudness | Real-world comparisons (e.g. vacuum, motorcycle) |
| Multi-mic | Best input only (not multi-source compare) |
| Units | Metric / American (ETC... → Settings) |

## Shipped (main)

As of latest `main` (post–2026-12-05):

| Item | Status |
|------|--------|
| [#2](https://github.com/funky49/SS_RF1/pull/2) Web serve + GitHub Pages HTTPS | **Merged** |
| [#3](https://github.com/funky49/SS_RF1/pull/3) Spectrum zoom/pan + band buttons | **Merged** |
| [#4](https://github.com/funky49/SS_RF1/pull/4) Mosquito + aircraft detectors | **Merged** |
| [#5](https://github.com/funky49/SS_RF1/pull/5) Metric / American units | **Merged** |
| [#6](https://github.com/funky49/SS_RF1/pull/6) Oscilloscope | **Merged** |
| Low-freq FFT resolution (`spectrum-res.js`, adaptive analyser) | **On main** |
| Mains hum detector (`hum.js`) + related DATA/engine fixes | **On main** |
| Pitch (McLeod/NSDF), dose, clap-echo, ETC... visibility fixes | **On main** |
| Pages workflow stamps `www/build-info.json`; root redirect for legacy Pages | **On main** until the React cutover merges |
| React shell, DATA (including pitch trace), GRAPH, ETC... Tools/Toylab | **On main**; `www/` still shipped until cutover |

### Open PR

| Item | Status |
|------|--------|
| [#7](https://github.com/funky49/SS_RF1/pull/7) Six GRAPH modes: XY/Lissajous, multi-band scopes, vectors, particles, ASCII, ghost trail (+ scope mirror) | **Open** — branch `cursor/graph-visualizers-1f05`; **not merged** (body: do not merge until user asks) |

Live site: https://funky49.github.io/SS_RF1/

## Brainstormed / not built or partial

- Audience profiles: bass enthusiast / musician / speaker-box / classroom
- Doppler **speed-of-moving-object** toy
- Simplified app icon
- Chord / progression jam assist (honest limits — not reliable detection)
- Drone sensing beyond pattern spotting (aircraft toy is heuristic only)
- Calibrated SPL (out of scope without disclaimer / calibration path)
- Audience-facing description / marketing copy

## Unfinished

- Pages **Source** may still need Settings → GitHub Actions (workflow skips deploy until then)
- React cutover PR: switch Pages, Capacitor `webDir`, and `npm start` to the Vite `dist/` build; keep `www/` on disk
- Real-device phone testing (HTTPS / adb reverse)
- PR **#7** merge decision
- Icon simplification
- Profile modes
- Doppler speed tool
- DATA field focus still user-led

## Prioritized next steps

1. Merge **#7** if/when approved
2. Phone HTTPS test (Pages or local + adb reverse)
3. Simplified icon
4. Audience profiles — start with bass / speaker-builder
5. Doppler speed toy
6. Android Studio / Play AAB later
