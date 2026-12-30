import {
  estimatePitch,
  hzToNote,
  relativeDb,
  rmsFromTime,
  toFloatSamples,
  findEcho,
  BpmTracker,
  DoseMeter,
  PeakHold,
} from "./metrics.js";
import { DetectorsUI } from "./detector-ui.js";
import {
  formatDistance,
  formatLength,
  formatSpeed,
  formatTemperature,
  temperature,
  temperatureToCelsius,
  onUnitsChange,
  getSystem,
} from "./units.js";
import { getThemeColors } from "./theme-colors.js";
import { t } from "./i18n.js";
import { onLangChange } from "./lang.js";

function speedOfSound(tempC) {
  return 331.3 + 0.606 * tempC;
}

const escapeHtml = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Clap threshold (normalized peak) that arms the echo measurement. */
const CLAP_PEAK = 0.3;
/** Give up when no measurable echo window arrives this long after the clap. */
const CLAP_TIMEOUT_MS = 500;

export class ToysController {
  constructor(engine) {
    this.engine = engine;
    this.bpm = new BpmTracker();
    this.dose = new DoseMeter();
    this.leakHold = new PeakHold(0.15);
    this.flashAt = 0;
    this.flashArmed = false;
    this.roomArmed = false;
    this.roomClapAt = 0;
    this.activeTool = "info";
    this.lastToolTick = 0;
    this.detectors = new DetectorsUI(engine);
    this.fbTempC = 20;
    this.lastFlashBang = null;
    this.lastRoom = null;
    this.fbStatus = null;
    this.roomStatus = null;
    this._bind();
    this._bindUnits();
    onLangChange(() => this.onLangChange());
  }

  _bindUnits() {
    const input = document.getElementById("fb-temp");
    input?.addEventListener("input", () => {
      if (input.value.trim() === "" || !Number.isFinite(Number(input.value))) return;
      this.fbTempC = temperatureToCelsius(Number(input.value), getSystem());
    });
    const sync = () => {
      if (input) input.value = String(Number(temperature(this.fbTempC, getSystem()).value.toFixed(1)));
      this._renderFlashBang();
      this._renderRoom();
    };
    onUnitsChange(sync);
    sync();
  }

  _bind() {
    document.querySelectorAll(".toy-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.selectTool(btn.dataset.tool));
    });

    document.querySelectorAll("[data-sound]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const kind = btn.dataset.sound;
        if (kind === "stop") return this.engine.stopGenerators();
        if (kind === "sweep") return this.engine.playSweep();
        if (kind === "quindar") return this.engine.playQuindar();
        if (kind === "bird") return this.engine.playBird();
        if (kind === "noise") return this.engine.playNoiseHpf();
      });
    });

    document.getElementById("fb-flash")?.addEventListener("click", () => {
      this.flashAt = performance.now();
      this.lastFlashBang = null;
      this.fbStatus = "flash.waiting";
      document.getElementById("fb-result").textContent = t("flash.waiting");
    });

    document.getElementById("fb-bang")?.addEventListener("click", () => this.resolveFlashBang());
    document.getElementById("fb-arm")?.addEventListener("click", () => {
      this.flashArmed = true;
      this.fbStatus = "flash.armed";
      document.getElementById("fb-result").textContent = t("flash.armed");
    });

    document.getElementById("room-arm")?.addEventListener("click", () => {
      this.roomArmed = true;
      this.roomClapAt = 0;
      this.lastRoom = null;
      this.roomStatus = "room.armed";
      document.getElementById("room-result").textContent = t("room.armed");
    });
    document.getElementById("room-reset")?.addEventListener("click", () => {
      this.roomArmed = false;
      this.lastRoom = null;
      this.roomStatus = null;
      document.getElementById("room-result").textContent = "—";
    });

    document.getElementById("leak-reset")?.addEventListener("click", () => {
      this.leakHold.reset();
    });

    document.getElementById("dose-start")?.addEventListener("click", () => this.dose.start());
    document.getElementById("dose-pause")?.addEventListener("click", () => this.dose.pause());
    document.getElementById("dose-reset")?.addEventListener("click", () => {
      this.dose.reset();
      document.getElementById("dose-result").textContent = "—";
    });

    document.getElementById("bpm-tap")?.addEventListener("click", () => {
      const tap = this.bpm.tap();
      this._renderBpm(this.bpm.autoBpm(), tap);
    });
    document.getElementById("bpm-reset")?.addEventListener("click", () => {
      this.bpm.resetTaps();
      this._renderBpm(this.bpm.autoBpm(), 0);
    });
  }

  selectTool(id) {
    if (!document.querySelector(`.toy-btn[data-tool="${id}"]`)) id = "info";
    this.activeTool = id;
    document.querySelectorAll(".toy-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tool === id);
    });
    document.querySelectorAll(".toy-panel").forEach((p) => {
      const on = p.dataset.toolPanel === id;
      p.classList.toggle("active", on);
      p.hidden = !on;
    });
    this.detectors?.onToolSelected(id);
    if (id === "info") this.updateDeviceInfo();
    return id;
  }

  resolveFlashBang(now = performance.now()) {
    if (!this.flashAt) {
      this.fbStatus = "flash.needFlash";
      document.getElementById("fb-result").textContent = t("flash.needFlash");
      return;
    }
    const dt = (now - this.flashAt) / 1000;
    const input = document.getElementById("fb-temp");
    if (input && input.value.trim() !== "" && Number.isFinite(Number(input.value))) {
      this.fbTempC = temperatureToCelsius(Number(input.value), getSystem());
    }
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

  _renderRoom() {
    const el = document.getElementById("room-result");
    const r = this.lastRoom;
    if (!el || !r) return;
    el.textContent = t("room.result", { ms: (r.dt * 1000).toFixed(1), dist: formatLength(r.dist) });
  }

  updateDeviceInfo() {
    const dl = document.getElementById("device-info");
    if (!dl) return;
    const info = this.engine.trackSettings();
    const rows = info
      ? [
          [t("info.label"), info.label],
          [t("info.deviceId"), info.deviceId || "—"],
          [t("info.sampleRate"), `${info.sampleRate} Hz`],
          [t("info.channels"), String(info.channelCount ?? "—")],
          [t("info.state"), info.readyState],
          [t("info.agc"), String(info.autoGainControl)],
          [t("info.echo"), String(info.echoCancellation)],
          [t("info.ns"), String(info.noiseSuppression)],
          [t("info.ua"), navigator.userAgent.slice(0, 80) + "…"],
        ]
      : [[t("info.mic"), t("info.inactive")]];
    dl.innerHTML = rows.map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`).join("");
  }

  /** True when the TOYS tab is showing and `tool` is the selected tool. */
  isToolVisible(tool) {
    return this.activeTool === tool && !document.getElementById("panel-toys")?.hidden;
  }

  tick(frame) {
    this.detectors.tick(frame);
    if (!frame) return;
    const now = performance.now();
    const gap = now - this.lastToolTick > 1000;
    this.lastToolTick = now;
    const samples = frame.timeFloat || frame.time;
    const rms = rmsFromTime(samples);
    const db = relativeDb(rms);

    // Flash auto-thunder: sudden level jump after flash
    if (this.flashArmed && this.flashAt && now - this.flashAt > 200 && rms > 0.25) {
      this.resolveFlashBang();
    }

    if (this.roomArmed) this._tickRoom(samples, frame.sampleRate, now);

    // Dose keeps accumulating while running, whichever tab is showing
    const dose = this.dose.feed(db, now);
    if ((this.dose.running || this.dose.samples) && this.isToolVisible("dose")) {
      document.getElementById("dose-result").textContent = t("dose.result", {
        db: db.toFixed(0),
        hours: dose.hours.toFixed(2),
        pct: dose.dosePct.toFixed(1),
        advice: t(dose.adviceKey),
      });
    }

    const pitchTool = ["rpm", "periodicity", "pitch"].find((t) => this.isToolVisible(t));
    if (pitchTool) {
      const pitch = estimatePitch(samples, frame.sampleRate, 20, pitchTool === "pitch" ? 2000 : 400);
      if (pitchTool === "rpm") this._renderRpm(pitch);
      if (pitchTool === "periodicity") {
        document.getElementById("period-result").textContent = pitch.hz
          ? t("period.result", {
              hz: pitch.hz.toFixed(2),
              ms: (1000 / pitch.hz).toFixed(2),
              pct: (pitch.confidence * 100).toFixed(0),
            })
          : t("period.none");
      }
      if (pitchTool === "pitch") {
        const note = hzToNote(pitch.hz);
        document.getElementById("pitch-result").textContent = pitch.hz
          ? `${pitch.hz.toFixed(1)} Hz · ${note.name}${note.octave} (${note.cents >= 0 ? "+" : ""}${note.cents}¢)`
          : "—";
        this._drawPitch(pitch.hz, note);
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
      document.getElementById("leak-result").textContent = t("leak.result", {
        ratio: (ratio * 100).toFixed(1),
        hold: (hold * 100).toFixed(1),
      });
      this._drawLeak(ratio, hold);
    }

    if (this.isToolVisible("bpm")) {
      if (gap) this.bpm.resetFlux();
      const auto = this.bpm.feed(frame.freq, now);
      this._renderBpm(auto, this.bpm.tapBpm());
    }
  }

  /** Waits until the clap has scrolled into the first quarter of the window, then looks for its echo. */
  _tickRoom(samples, sampleRate, now) {
    const x = toFloatSamples(samples);
    let p = 0;
    for (let i = 1; i < x.length; i++) if (Math.abs(x[i]) > Math.abs(x[p])) p = i;
    const peak = Math.abs(x[p]);
    const el = document.getElementById("room-result");
    if (!this.roomClapAt) {
      if (peak < CLAP_PEAK) return;
      this.roomClapAt = now;
      this.roomStatus = "room.heard";
      el.textContent = t("room.heard");
    }
    if (peak >= CLAP_PEAK && p <= x.length * 0.25) {
      const echo = findEcho(x, sampleRate);
      this.roomArmed = false;
      this.roomClapAt = 0;
      if (!echo) {
        this.roomStatus = "room.noEcho";
        el.textContent = t("room.noEcho");
        return;
      }
      this.lastRoom = { dt: echo.delaySec, dist: (speedOfSound(this.fbTempC) * echo.delaySec) / 2 };
      this.roomStatus = null;
      this._renderRoom();
    } else if (now - this.roomClapAt > CLAP_TIMEOUT_MS) {
      this.roomArmed = false;
      this.roomClapAt = 0;
      this.roomStatus = "room.noEcho";
      el.textContent = t("room.noEcho");
    }
  }

  _renderRpm(pitch) {
    const input = document.getElementById("rpm-poles");
    const raw = Math.round(Number(input?.value));
    const poles = Number.isFinite(raw) && raw >= 1 ? raw : 2;
    const el = document.getElementById("rpm-result");
    if (!pitch.hz) {
      el.textContent = t("rpm.none");
      return;
    }
    const rpm = (pitch.hz * 60) / (poles / 2);
    el.textContent = t("rpm.result", { hz: pitch.hz.toFixed(1), rpm: rpm.toFixed(0), poles });
  }

  _renderBpm(auto, tap) {
    const el = document.getElementById("bpm-result");
    if (el) el.textContent = t("bpm.result", { auto: auto || "—", tap: tap || "—" });
  }

  _drawLeak(ratio, hold) {
    const canvas = document.getElementById("leak-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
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

  _drawPitch(hz, note) {
    const canvas = document.getElementById("pitch-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const colors = getThemeColors();
    ctx.fillStyle = colors.window;
    ctx.fillRect(0, 0, w, h);
    // cents meter -50..+50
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
    this.detectors?.onLangChange();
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
