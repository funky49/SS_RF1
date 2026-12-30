/**
 * Web Audio engine: getUserMedia → AnalyserNode, multi-mic pick, generators.
 */

import { ANALYSER_FFT_SIZE, HUM_FFT_SIZE } from "../config.ts";
import { t } from "./i18n.ts";

type AudioContextCtor = typeof AudioContext;

export type AudioFrame = {
  time: Uint8Array<ArrayBuffer>;
  timeFloat: Float32Array<ArrayBuffer> | null;
  freq: Uint8Array<ArrayBuffer>;
  freqFloat: Float32Array<ArrayBuffer>;
  sampleRate: number;
  fftSize: number;
  binCount: number;
};

export type TrackInfo = {
  label: string;
  readyState: MediaStreamTrackState;
  settings: MediaTrackSettings;
  constraints: MediaTrackConstraints;
  capabilities: MediaTrackCapabilities;
  echoCancellation: boolean | string | undefined;
  noiseSuppression: boolean | string | undefined;
  autoGainControl: boolean | string | undefined;
  sampleRate: number;
  channelCount: number | undefined;
  deviceId: string;
};

type Stoppable = { stop?: (when?: number) => void; disconnect?: () => void };

function audioContextCtor(): AudioContextCtor {
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext || w.webkitAudioContext!;
}

function byteBuffer(length: number) {
  return new Uint8Array(new ArrayBuffer(length));
}

function floatBuffer(length: number) {
  return new Float32Array(new ArrayBuffer(length * 4));
}

function readFloatTime(analyser: AnalyserNode, target: Float32Array<ArrayBuffer>) {
  const reader = (analyser as AnalyserNode & { getFloatTimeDomainData?: (array: Float32Array<ArrayBuffer>) => void }).getFloatTimeDomainData;
  if (typeof reader === "function") {
    reader.call(analyser, target);
    return true;
  }
  return false;
}

/** Explains why the mic cannot be opened here, or returns "" when getUserMedia is usable. */
export function micUnavailableReason() {
  if (!window.isSecureContext) {
    return t("mic.needHttps", { origin: `${location.protocol}//${location.host}` });
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return t("mic.noGetUserMedia");
  }
  return "";
}

export class AudioEngine {
  ctx: AudioContext | null;
  stream: MediaStream | null;
  source: MediaStreamAudioSourceNode | null;
  analyser: AnalyserNode | null;
  gain: GainNode | null;
  deviceId: string;
  devices: MediaDeviceInfo[];
  timeData: Uint8Array<ArrayBuffer> | null;
  timeFloat: Float32Array<ArrayBuffer> | null;
  freqData: Uint8Array<ArrayBuffer> | null;
  freqFloat: Float32Array<ArrayBuffer> | null;
  specAnalyser: AnalyserNode | null;
  specFrame: AudioFrame | null;
  specPulledAt: number;
  specFreq: Uint8Array<ArrayBuffer> | null;
  specFreqFloat: Float32Array<ArrayBuffer> | null;
  humAnalyser: AnalyserNode | null;
  humWindow: Float32Array<ArrayBuffer> | null;
  genNodes: Stoppable[];
  onDeviceChange: ((devices: MediaDeviceInfo[], id: string) => void) | null;
  onStreamEnded: (() => void) | null;

  constructor() {
    this.ctx = null;
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.gain = null;
    this.deviceId = "";
    this.devices = [];
    this.timeData = null;
    this.timeFloat = null;
    this.freqData = null;
    this.freqFloat = null;
    this.specAnalyser = null;
    this.specFrame = null;
    this.specPulledAt = 0;
    this.specFreq = null;
    this.specFreqFloat = null;
    this.humAnalyser = null;
    this.humWindow = null;
    this.genNodes = [];
    this.onDeviceChange = null;
    this.onStreamEnded = null;
  }

  get sampleRate() {
    return this.ctx?.sampleRate ?? 48000;
  }

  get active() {
    return !!(this.ctx && this.analyser && this.stream);
  }

  async ensureContext() {
    if (!this.ctx) {
      this.ctx = new (audioContextCtor())();
    }
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  async listMics() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const all = await navigator.mediaDevices.enumerateDevices();
    this.devices = all.filter((d) => d.kind === "audioinput");
    return this.devices;
  }

  /** Prefer labeled non-default mics with higher channel hints; else first. */
  pickBestDevice(devices = this.devices) {
    if (!devices.length) return "";
    const scored = devices.map((d, i) => {
      let score = 0;
      const label = (d.label || "").toLowerCase();
      if (label.includes("default") || label.includes("comunicaciones") || label.includes("communications")) score -= 5;
      if (label.includes("usb") || label.includes("external") || label.includes("headset")) score += 3;
      if (label.includes("built-in") || label.includes("internal") || label.includes("bottom") || label.includes("back")) score += 2;
      if (label.includes("front") || label.includes("earpiece")) score -= 1;
      if (d.deviceId && d.deviceId !== "default") score += 1;
      if (label.length > 0) score += 1;
      return { id: d.deviceId, score, i };
    });
    scored.sort((a, b) => b.score - a.score || a.i - b.i);
    return scored[0].id;
  }

  async start(preferredDeviceId = "") {
    const reason = micUnavailableReason();
    if (reason) throw new Error(reason);
    await this.ensureContext();
    await this.stopStreamOnly();

    const constraints: MediaStreamConstraints = {
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
      video: false,
    };

    if (preferredDeviceId) {
      (constraints.audio as MediaTrackConstraints).deviceId = { exact: preferredDeviceId };
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      if (preferredDeviceId) {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
      } else {
        throw err;
      }
    }

    this.stream = stream;
    await this.listMics();

    const track = stream.getAudioTracks()[0];
    this.deviceId = track?.getSettings?.().deviceId || preferredDeviceId || "";

    // If no preference, re-open on best device when labels available
    if (!preferredDeviceId && this.devices.length > 1) {
      const best = this.pickBestDevice(this.devices);
      if (best && best !== this.deviceId) {
        await this.start(best);
        return;
      }
    }

    const ctx = this.ctx!;
    this.source = ctx.createMediaStreamSource(stream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = ANALYSER_FFT_SIZE;
    this.analyser.smoothingTimeConstant = 0.7;
    this.analyser.minDecibels = -90;
    this.analyser.maxDecibels = -10;
    this.gain = ctx.createGain();
    this.gain.gain.value = 1;

    this.source.connect(this.analyser);
    // Do not connect mic to destination (feedback)

    // GRAPH-only analyser whose fftSize follows the visible range (see pullSpectrum); the main
    // analyser stays at 4096 for DATA, TOYS, detectors and the scope.
    this.specAnalyser = ctx.createAnalyser();
    this.specAnalyser.fftSize = this.analyser.fftSize;
    this.specAnalyser.smoothingTimeConstant = this.analyser.smoothingTimeConstant;
    this.specAnalyser.minDecibels = this.analyser.minDecibels;
    this.specAnalyser.maxDecibels = this.analyser.maxDecibels;
    this.source.connect(this.specAnalyser);
    this.specFrame = null;

    // Mains hum detector: a long contiguous time window (32768 samples ≈ 0.68 s at 48 kHz) gives
    // the sub-Hz resolution needed to tell 50 Hz from 60 Hz. Only its time-domain data is read.
    this.humAnalyser = ctx.createAnalyser();
    this.humAnalyser.fftSize = HUM_FFT_SIZE;
    this.source.connect(this.humAnalyser);
    this.humWindow = floatBuffer(this.humAnalyser.fftSize);

    for (const trackEnded of stream.getAudioTracks()) {
      trackEnded.addEventListener("ended", () => {
        if (this.stream === stream) this.onStreamEnded?.();
      });
    }

    const bins = this.analyser.frequencyBinCount;
    this.timeData = byteBuffer(this.analyser.fftSize);
    this.timeFloat = floatBuffer(this.analyser.fftSize);
    this.freqData = byteBuffer(bins);
    this.freqFloat = floatBuffer(bins);

    if (typeof this.onDeviceChange === "function") {
      this.onDeviceChange(this.devices, this.deviceId);
    }
  }

  async switchDevice(deviceId: string) {
    this.deviceId = deviceId;
    await this.start(deviceId);
  }

  async stopStreamOnly() {
    this.stopGenerators();
    if (this.source) {
      try { this.source.disconnect(); } catch { /* */ }
      this.source = null;
    }
    if (this.analyser) {
      try { this.analyser.disconnect(); } catch { /* */ }
      this.analyser = null;
    }
    if (this.specAnalyser) {
      try { this.specAnalyser.disconnect(); } catch { /* */ }
      this.specAnalyser = null;
      this.specFrame = null;
    }
    if (this.humAnalyser) {
      try { this.humAnalyser.disconnect(); } catch { /* */ }
      this.humAnalyser = null;
      this.humWindow = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  async stop() {
    await this.stopStreamOnly();
    if (this.ctx) {
      await this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  pull(): AudioFrame | null {
    if (!this.analyser || !this.timeData || !this.timeFloat || !this.freqData || !this.freqFloat) return null;
    this.analyser.getByteTimeDomainData(this.timeData);
    const hasFloat = readFloatTime(this.analyser, this.timeFloat);
    this.analyser.getByteFrequencyData(this.freqData);
    this.analyser.getFloatFrequencyData(this.freqFloat);
    return {
      time: this.timeData,
      timeFloat: hasFloat ? this.timeFloat : null,
      freq: this.freqData,
      freqFloat: this.freqFloat,
      sampleRate: this.sampleRate,
      fftSize: this.analyser.fftSize,
      binCount: this.analyser.frequencyBinCount,
    };
  }

  /** Latest ~0.7 s of float samples for the hum detector, or null when the mic is off. */
  pullHumWindow() {
    const a = this.humAnalyser;
    if (!a || !this.humWindow) return null;
    if (!readFloatTime(a, this.humWindow)) {
      const bytes = byteBuffer(a.fftSize);
      a.getByteTimeDomainData(bytes);
      for (let i = 0; i < bytes.length; i++) this.humWindow[i] = (bytes[i] - 128) / 128;
    }
    return this.humWindow;
  }

  /** Pause audio processing while the page is hidden (nothing reads the analysers then). */
  async suspendWhileHidden() {
    if (this.ctx && this.ctx.state === "running") {
      try { await this.ctx.suspend(); } catch { /* */ }
    }
  }

  /** Resume a context the browser suspended (tab in background, phone call, screen lock). */
  async resumeIfSuspended() {
    if (this.ctx && this.ctx.state !== "running" && this.ctx.state !== "closed") {
      try { await this.ctx.resume(); } catch { /* needs a user gesture; the mic button retries */ }
    }
  }

  /**
   * `frame` with its spectrum replaced by one computed at `fftSize` (time-domain fields untouched).
   * Returns `frame` itself when the main analyser already has that resolution. FFTs of 16384+
   * points are recomputed at most every 30 ms: the window advances only a few percent per frame.
   */
  pullSpectrum(frame: AudioFrame | null, fftSize: number): AudioFrame | null {
    const a = this.specAnalyser;
    if (!frame || !a || fftSize <= frame.fftSize) {
      this.specFrame = null;
      return frame;
    }
    const now = performance.now();
    const resized = a.fftSize !== fftSize;
    if (resized) {
      a.fftSize = fftSize;
      this.specFreq = byteBuffer(a.frequencyBinCount);
      this.specFreqFloat = floatBuffer(a.frequencyBinCount);
    }
    if (!this.specFreq || !this.specFreqFloat) return frame;
    if (resized || !this.specFrame || fftSize < 16384 || now - this.specPulledAt >= 30) {
      a.getByteFrequencyData(this.specFreq);
      a.getFloatFrequencyData(this.specFreqFloat);
      this.specPulledAt = now;
    }
    this.specFrame = {
      ...frame,
      freq: this.specFreq,
      freqFloat: this.specFreqFloat,
      fftSize,
      binCount: a.frequencyBinCount,
    };
    return this.specFrame;
  }

  trackSettings(): TrackInfo | null {
    const track = this.stream?.getAudioTracks?.()[0];
    if (!track) return null;
    const settings = track.getSettings?.() || {};
    const constraints = track.getConstraints?.() || {};
    const capabilities = track.getCapabilities?.() || {};
    return {
      label: track.label || t("mic.unnamed"),
      readyState: track.readyState,
      settings,
      constraints,
      capabilities,
      echoCancellation: settings.echoCancellation,
      noiseSuppression: settings.noiseSuppression,
      autoGainControl: settings.autoGainControl,
      sampleRate: settings.sampleRate || this.sampleRate,
      channelCount: settings.channelCount,
      deviceId: settings.deviceId || this.deviceId,
    };
  }

  stopGenerators() {
    for (const n of this.genNodes) {
      try { n.stop?.(); } catch { /* */ }
      try { n.disconnect?.(); } catch { /* */ }
    }
    this.genNodes = [];
  }

  async playSweep() {
    const ctx = await this.ensureContext();
    this.stopGenerators();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(80, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 4);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 4);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 4.05);
    this.genNodes.push(osc, g);
  }

  async playQuindar() {
    const ctx = await this.ensureContext();
    this.stopGenerators();
    // Classic Quindar: ~2525 Hz intro / 2475 Hz outro short beeps
    const beep = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.3, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
      this.genNodes.push(osc, g);
    };
    const t0 = ctx.currentTime;
    beep(2525, t0, 0.25);
    beep(2475, t0 + 0.4, 0.25);
  }

  async playBird() {
    const ctx = await this.ensureContext();
    this.stopGenerators();
    const t0 = ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      const start = t0 + i * 0.18;
      const f0 = 2200 + i * 180;
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.6, start + 0.08);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.9, start + 0.14);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.18);
      this.genNodes.push(osc, g);
    }
  }

  async playNoiseHpf() {
    const ctx = await this.ensureContext();
    this.stopGenerators();
    const duration = 3;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const hpf = ctx.createBiquadFilter();
    hpf.type = "highpass";
    hpf.frequency.value = 2000;
    hpf.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = 0.12;
    src.connect(hpf);
    hpf.connect(g);
    g.connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + duration);
    this.genNodes.push(src, hpf, g);
  }
}
