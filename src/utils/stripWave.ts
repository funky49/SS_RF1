/** Live top-strip waveform. Canvas drawing stays imperative; React only owns the element. */

/** Display-only gain. Analyser samples and meter math stay unchanged. */
export const STRIP_DISPLAY_GAIN = 8;

function resizeCanvas(canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { w, h };
}

export function drawStripWave(canvas: HTMLCanvasElement, timeData: Uint8Array | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { w, h } = resizeCanvas(canvas);
  const styles = getComputedStyle(document.documentElement);
  const windowFill = styles.getPropertyValue("--instrument-bg").trim() || "#0b0c0e";
  const trace = styles.getPropertyValue("--trace").trim() || "#39ff14";
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = windowFill;
  ctx.fillRect(0, 0, w, h);
  if (!timeData) return;
  ctx.strokeStyle = trace;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const step = Math.max(1, Math.floor(timeData.length / w));
  for (let x = 0; x < w; x++) {
    const i = Math.min(timeData.length - 1, x * step);
    const gained = ((timeData[i] - 128) / 128) * STRIP_DISPLAY_GAIN;
    const y = Math.max(0, Math.min(h - 1, gained * (h * 0.4) + h / 2));
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}
