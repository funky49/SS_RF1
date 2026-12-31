/** Scrolling DATA pitch trace. Last 180 samples, break on hz 0, min 8 Hz span. */

import { PITCH_TRACE_LEN } from "../config.ts";
import { getThemeColors } from "./themeColors.ts";

const pitchTrace: number[] = [];

export function clearPitchTrace() {
  pitchTrace.length = 0;
  drawPitchTrace();
}

export function pushPitchTrace(hz: number) {
  pitchTrace.push(hz > 0 ? hz : 0);
  if (pitchTrace.length > PITCH_TRACE_LEN) pitchTrace.shift();
  drawPitchTrace();
}

export function drawPitchTrace() {
  const canvas = document.getElementById("pitch-trace") as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const colors = getThemeColors();
  ctx.fillStyle = colors.window;
  ctx.fillRect(0, 0, w, h);
  const valid = pitchTrace.filter((hz) => hz > 0);
  if (!valid.length) return;

  let lo = Math.min(...valid);
  let hi = Math.max(...valid);
  const minSpan = 8;
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  } else {
    const pad = (hi - lo) * 0.12;
    lo -= pad;
    hi += pad;
  }

  const xAt = (i: number) => {
    const slot = PITCH_TRACE_LEN - pitchTrace.length + i;
    return (slot / (PITCH_TRACE_LEN - 1)) * (w - 1);
  };
  const yAt = (hz: number) => h - 3 - ((hz - lo) / (hi - lo)) * (h - 6);

  ctx.strokeStyle = colors.trace;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  let drawing = false;
  for (let i = 0; i < pitchTrace.length; i++) {
    const hz = pitchTrace[i];
    if (!(hz > 0)) {
      drawing = false;
      continue;
    }
    const x = xAt(i);
    const y = yAt(hz);
    if (!drawing) {
      ctx.moveTo(x, y);
      drawing = true;
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
}
