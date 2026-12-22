// The orange handle sits on the first crest, 30–75% of the 740-unit viewBox.
export const initial = 60;
const strands = 54;
const round = (n: number) => Math.round(n * 10) / 10;

export function wave(value: number) {
  const x = round(222 + 3.33 * value);
  const y = round(35 + 0.012 * (value - initial) ** 2);
  const paths = Array.from({ length: strands }, (_, i) => {
    const t = i / (strands - 1);
    const s = Math.sin(Math.PI * t);
    const crest = round(x + t * 112 - 31 * s);
    const height = round(y + 185 * t - 40 * s);
    const trough = round(crest * 0.55 + 30 * t);
    const depth = round(258 - 180 * t + 41 * s);
    const bend = round((crest - trough) * (0.44 + 0.16 * s));
    return [
      `M0 ${round(142 + 42 * t)}`,
      `C${round(trough * 0.4)} ${round(22 + 275 * t)} ${round(trough * 0.54)} ${depth} ${trough} ${depth}`,
      `C${round(trough + bend)} ${depth} ${round(crest - bend)} ${height} ${crest} ${height}`,
      `C${round((crest + 740) / 2)} ${height} ${round(630 + 66 * t)} ${round(313 - 268 * t)} 740 ${round(188 - t * 55)}`,
    ].join("");
  });
  return { paths, x, y };
}
