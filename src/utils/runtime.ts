import { AudioEngine } from "./audioEngine.ts";
import { HumTracker } from "./hum.ts";
import { PeakHold } from "./metrics.ts";

export const engine = new AudioEngine();
export const dbHold = new PeakHold(0.5);
export const peakHold = new PeakHold(0.4);
export const humTracker = new HumTracker();

export function resetLiveState() {
  humTracker.reset();
  dbHold.reset();
  peakHold.reset();
}

export function resetHolds() {
  dbHold.reset();
  peakHold.reset();
}
