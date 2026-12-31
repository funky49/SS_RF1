import { AudioEngine } from "./audioEngine.ts";
import { HumTracker } from "./hum.ts";
import { PeakHold } from "./metrics.ts";
import { ToysController } from "./toys.ts";
import { VisualizerHost } from "./visualizers.ts";

export const engine = new AudioEngine();
export const dbHold = new PeakHold(0.5);
export const peakHold = new PeakHold(0.4);
export const humTracker = new HumTracker();
export const viz = new VisualizerHost();
export const toys = new ToysController(engine);

export function resetLiveState() {
  humTracker.reset();
  dbHold.reset();
  peakHold.reset();
  viz.resetPeak();
}

export function resetHolds() {
  dbHold.reset();
  peakHold.reset();
  viz.resetPeak();
}
