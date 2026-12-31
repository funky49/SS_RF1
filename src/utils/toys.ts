import {
  CLAP_PEAK,
  CLAP_TIMEOUT_MS,
  DEFAULT_TOOL,
  FLASH_ARM_DELAY_MS,
  FLASH_BANG_RMS,
  TOOL_IDS,
  type ToolId,
} from "../config.ts";
import type { AudioEngine, AudioFrame } from "./audioEngine.ts";
import { DetectorsUI } from "./detectorUi.ts";
import { t } from "./i18n.ts";
import {
  BpmTracker,
  DoseMeter,
  PeakHold,
  estimatePitch,
  findEcho,
  hzToNote,
  relativeDb,
  rmsFromTime,
  toFloatSamples,
} from "./metrics.ts";
import { getThemeColors } from "./themeColors.ts";
import {
  formatDistance,
  formatLength,
  formatSpeed,
  formatTemperature,
  getSystem,
  onUnitsChange,
  temperature,
  temperatureToCelsius,
} from "./units.ts";

function speedOfSound(tempC: number) {
  return 331.3 + 0.606 * tempC;
}

const escapeHtml = (v: unknown) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] || c);

export function isToolId(value: unknown): value is ToolId {
  return typeof value === "string" && (TOOL_IDS as readonly string[]).includes(value);
}

export type DeviceInfoRow = [string, string];

export function deviceInfoRows(engine: AudioEngine): DeviceInfoRow[] {
  const info = engine.trackSettings();
  return info
    ? [
        [t("info.label"), info.label],
        [t("info.deviceId"), info.deviceId || "—"],
        [t("info.sampleRate"), `${info.sampleRate} Hz`],
        [t("info.channels"), String(info.channelCount ?? "—")],
        [t("info.state"), info.readyState],
        [t("info.agc"), String(info.autoGainControl)],
        [t("info.echo"), String(info.echoCancellation)],
        [t("info.ns"), String(info.noiseSuppression)],
        [t("info.ua"), `${navigator.userAgent.slice(0, 80)}…`],
      ]
    : [[t("info.mic"), t("info.inactive")]];
}

export class ToysController {
  engine: AudioEngine;
  bpm: BpmTracker;
  dose: DoseMeter;
  leakHold: PeakHold;
  flashAt: number;
  flashArmed: boolean;
  roomArmed: boolean;
  roomClapAt: number;
  activeTool: string;
  lastToolTick: number;
  detectors: DetectorsUI;
  fbTempC: number;
  lastFlashBang: { dt: number; meters: number; c: number; tempC: number } | null;
  lastRoom: { dt: number; dist: number } | null;
  fbStatus: string | null;
  roomStatus: string | null;
  onInfoChange: (() => void) | null;

  constructor(engine: AudioEngine) {
    this.engine = engine;
    this.bpm = new BpmTracker();
    this.dose = new DoseMeter();
    this.leakHold = new PeakHold(0.15);
    this.flashAt = 0;
    this.flashArmed = false;
    this.roomArmed = false;
    this.roomClapAt = 0;
    this.activeTool = DEFAULT_TOOL;
    this.lastToolTick = 0;
    this.detectors = new DetectorsUI(engine);
    this.fbTempC = 20;
    this.lastFlashBang = null;
    this.lastRoom = null;
    this.fbStatus = null;
    this.roomStatus = null;
    this.onInfoChange = null;
    onUnitsChange(() => this.syncUnits());
    this.syncUnits();
  }

  syncUnits() {
    const input = document.getElementById("fb-temp") as HTMLInputElement | null;
    if (input) input.value = String(Number(temperature(this.fbTempC, getSystem()).value.toFixed(1)));
    this._renderFlashBang();
    this._renderRoom();
  }

  readTempInput() {
    const input = document.getElementById("fb-temp") as HTMLInputElement | null;
    if (input && input.value.trim() !== "" && Number.isFinite(Number(input.value))) {
      this.fbTempC = temperatureToCelsius(Number(input.value), getSystem());
    }
  }

  selectTool(id: string) {
    if (!isToolId(id)) id = DEFAULT_TOOL;
    this.activeTool = id;
    this.detectors.onToolSelected(id);
    if (id === "info") this.updateDeviceInfo();
    return id;
  }

  markFlash() {
    this.flashAt = performance.now();
    this.lastFlashBang = null;
    this.fbStatus = "flash.waiting";
    const el = document.getElementById("fb-result");
    if (el) el.textContent = t("flash.waiting");
  }

  armFlash() {
    this.flashArmed = true;
    this.fbStatus = "flash.armed";
    const el = document.getElementById("fb-result");
    if (el) el.textContent = t("flash.armed");
  }

  resolveFlashBang(now = performance.now()) {
    if (!this.flashAt) {
      this.fbStatus = "flash.needFlash";
      const el = document.getElementById("fb-result");
      if (el) el.textContent = t("flash.needFlash");
      return;
    }
    const dt = (now - this.flashAt) / 1000;
    this.readTempInput();
    const c = speedOfSound(this.fbTempC);
    this.lastFlashBang = { dt, meters: c * dt, c, tempC: this.fbTempC };
    this.fbStatus = null;
    this._renderFlashBang();
    this.flashArmed = false;
  }

  _renderFlashBang() {
    const el = document.getElementById("fb-result");
    const r = this.lastFlashBang;
    if (!el || !r) return;
    el.textContent = t("flash.result", {
      dt: r.dt.toFixed(2),
      dist: formatDistance(r.meters),
      speed: formatSpeed(r.c),
      temp: formatTemperature(r.tempC, { digits: 0 }),
    });
  }

  armRoom() {
    this.roomArmed = true;
    this.roomClapAt = 0;
    this.lastRoom = null;
    this.roomStatus = "room.armed";
    const el = document.getElementById("room-result");
    if (el) el.textContent = t("room.armed");
  }

  resetRoom() {
    this.roomArmed = false;
    this.lastRoom = null;
    this.roomStatus = null;
    const el = document.getElementById("room-result");
    if (el) el.textContent = "—";
  }

  _renderRoom() {
    const el = document.getElementById("room-result");
    const r = this.lastRoom;
    if (!el || !r) return;
    el.textContent = t("room.result", { ms: (r.dt * 1000).toFixed(1), dist: formatLength(r.dist) });
  }

  updateDeviceInfo() {
    const dl = document.getElementById("device-info");
    if (!dl) return;
    const rows = deviceInfoRows(this.engine);
    dl.innerHTML = rows.map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`).join("");
    this.onInfoChange?.();
  }

  resetLeak() {
    this.leakHold.reset();
  }

  startDose() {
    this.dose.start();
  }

  pauseDose() {
    this.dose.pause();
  }

  resetDose() {
    this.dose.reset();
    const el = document.getElementById("dose-result");
    if (el) el.textContent = "—";
  }

  tapBpm() {
    const tap = this.bpm.tap();
    this._renderBpm(this.bpm.autoBpm(), tap);
  }

  resetBpmTaps() {
    this.bpm.resetTaps();
    this._renderBpm(this.bpm.autoBpm(), 0);
  }

  isToolVisible(tool: string) {
    return this.activeTool === tool && !document.getElementById("panel-toys")?.hidden;
  }

  tick(frame: AudioFrame | null) {
    this.detectors.tick(frame);
    if (!frame) return;
    const now = performance.now();
    const gap = now - this.lastToolTick > 1000;
    this.lastToolTick = now;
    const samples = frame.timeFloat || frame.time;
    const rms = rmsFromTime(samples);
    const db = relativeDb(rms);

    if (this.flashArmed && this.flashAt && now - this.flashAt > FLASH_ARM_DELAY_MS && rms > FLASH_BANG_RMS) {
      this.resolveFlashBang();
    }

    if (this.roomArmed) this._tickRoom(samples, frame.sampleRate, now);

    const dose = this.dose.feed(db, now);
    if ((this.dose.running || this.dose.samples) && this.isToolVisible("dose")) {
      const el = document.getElementById("dose-result");
      if (el) {
        el.textContent = t("dose.result", {
          db: db.toFixed(0),
          hours: dose.hours.toFixed(2),
          pct: dose.dosePct.toFixed(1),
          advice: t(dose.adviceKey),
        });
      }
    }

    const pitchTool = (["rpm", "periodicity", "pitch"] as const).find((id) => this.isToolVisible(id));
    if (pitchTool) {
      const pitch = estimatePitch(samples, frame.sampleRate, 20, pitchTool === "pitch" ? 2000 : 400);
      if (pitchTool === "rpm") this._renderRpm(pitch);
      if (pitchTool === "periodicity") {
        const el = document.getElementById("period-result");
        if (el) {
          el.textContent = pitch.hz
            ? t("period.result", {
                hz: pitch.hz.toFixed(2),
                ms: (1000 / pitch.hz).toFixed(2),
                pct: (pitch.confidence * 100).toFixed(0),
              })
            : t("period.none");
        }
      }
      if (pitchTool === "pitch") {
        const note = hzToNote(pitch.hz);
        const el = document.getElementById("pitch-result");
        if (el) {
          el.textContent = pitch.hz
            ? `${pitch.hz.toFixed(1)} Hz · ${note.name}${note.octave} (${note.cents >= 0 ? "+" : ""}${note.cents}¢)`
            : "—";
        }
        this._drawPitch(note);
      }
    }

    if (this.isToolVisible("leak")) {
      const binHz = frame.sampleRate / frame.fftSize;
      let hiss = 0;
      let total = 0;
      for (let i = 0; i < frame.freq.length; i++) {
        total += frame.freq[i];
        if (i * binHz >= 4000) hiss += frame.freq[i];
      }
      const ratio = total > 0 ? hiss / total : 0;
      const hold = this.leakHold.update(ratio);
      const el = document.getElementById("leak-result");
      if (el) {
        el.textContent = t("leak.result", {
          ratio: (ratio * 100).toFixed(1),
          hold: (hold * 100).toFixed(1),
        });
      }
      this._drawLeak(ratio, hold);
    }

    if (this.isToolVisible("bpm")) {
      if (gap) this.bpm.resetFlux();
      const auto = this.bpm.feed(frame.freq, now);
      this._renderBpm(auto, this.bpm.tapBpm());
    }
  }

  _tickRoom(samples: ArrayLike<number>, sampleRate: number, now: number) {
    const x = toFloatSamples(samples);
    let p = 0;
    for (let i = 1; i < x.length; i++) if (Math.abs(x[i]) > Math.abs(x[p])) p = i;
    const peak = Math.abs(x[p]);
    const el = document.getElementById("room-result");
    if (!this.roomClapAt) {
      if (peak < CLAP_PEAK) return;
      this.roomClapAt = now;
      this.roomStatus = "room.heard";
      if (el) el.textContent = t("room.heard");
    }
    if (peak >= CLAP_PEAK && p <= x.length * 0.25) {
      const echo = findEcho(x, sampleRate);
      this.roomArmed = false;
      this.roomClapAt = 0;
      if (!echo) {
        this.roomStatus = "room.noEcho";
        if (el) el.textContent = t("room.noEcho");
        return;
      }
      this.lastRoom = { dt: echo.delaySec, dist: (speedOfSound(this.fbTempC) * echo.delaySec) / 2 };
      this.roomStatus = null;
      this._renderRoom();
    } else if (now - this.roomClapAt > CLAP_TIMEOUT_MS) {
      this.roomArmed = false;
      this.roomClapAt = 0;
      this.roomStatus = "room.noEcho";
      if (el) el.textContent = t("room.noEcho");
    }
  }

  _renderRpm(pitch: { hz: number }) {
    const input = document.getElementById("rpm-poles") as HTMLInputElement | null;
    const raw = Math.round(Number(input?.value));
    const poles = Number.isFinite(raw) && raw >= 1 ? raw : 2;
    const el = document.getElementById("rpm-result");
    if (!el) return;
    if (!pitch.hz) {
      el.textContent = t("rpm.none");
      return;
    }
    const rpm = (pitch.hz * 60) / (poles / 2);
    el.textContent = t("rpm.result", { hz: pitch.hz.toFixed(1), rpm: rpm.toFixed(0), poles });
  }

  _renderBpm(auto: number, tap: number) {
    const el = document.getElementById("bpm-result");
    if (el) el.textContent = t("bpm.result", { auto: auto || "—", tap: tap || "—" });
  }

  _drawLeak(ratio: number, hold: number) {
    const canvas = document.getElementById("leak-canvas") as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const colors = getThemeColors();
    ctx.fillStyle = colors.window;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = colors.trace;
    ctx.fillRect(0, h * 0.3, ratio * w, h * 0.4);
    ctx.fillStyle = colors.danger;
    ctx.fillRect(hold * w - 2, 8, 2, h - 16);
  }

  _drawPitch(note: { cents: number }) {
    const canvas = document.getElementById("pitch-canvas") as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const colors = getThemeColors();
    ctx.fillStyle = colors.window;
    ctx.fillRect(0, 0, w, h);
    const cents = note.cents || 0;
    const x = ((cents + 50) / 100) * w;
    ctx.strokeStyle = colors.muted;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.fillStyle = colors.trace;
    ctx.beginPath();
    ctx.arc(x, h / 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.muted;
    ctx.font = `12px ${colors.fontMono}`;
    ctx.fillText("-50¢", 6, h - 8);
    ctx.fillText("+50¢", w - 40, h - 8);
  }

  onLangChange() {
    this.updateDeviceInfo();
    this.detectors.onLangChange();
    if (this.lastFlashBang) this._renderFlashBang();
    else if (this.fbStatus) {
      const el = document.getElementById("fb-result");
      if (el) el.textContent = t(this.fbStatus);
    }
    if (this.lastRoom) this._renderRoom();
    else if (this.roomStatus) {
      const el = document.getElementById("room-result");
      if (el) el.textContent = t(this.roomStatus);
    }
    this._renderBpm(this.bpm.autoBpm(), this.bpm.tapBpm());
  }
}
