export function consoleSignature() {
  const fib = [0, 1];
  while (fib.length < 12) fib.push(fib[fib.length - 1] + fib[fib.length - 2]);
  const phi = (1 + Math.sqrt(5)) / 2;
  console.log(
    `%cSpectraSeer%c  φ ${phi.toFixed(8)}  fib ${fib.join(" ")}`,
    "font-weight:700;color:#39ff14",
    "color:inherit",
  );
}
