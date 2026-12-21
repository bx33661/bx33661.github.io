const TAU = 2 * Math.PI;

// Absolute angles, measured from 12 o'clock in screen space. There are
// n+1 radial maxima per turn: |z|² = a² + b² + 2ab cos((n+1)t).
export function penAt(turn: number, n: number) {
  const angle = TAU * turn;
  const joint = { x: 117 * Math.sin(angle), y: -117 * Math.cos(angle) };
  return {
    joint,
    x: joint.x - 72 * Math.sin(n * angle),
    y: joint.y - 72 * Math.cos(n * angle),
  };
}

// A denser fold on the inner edge gives the print a handedness. The final
// imprint must remain unscaled and unrotated so its tips meet the pen.
export const engravingLayers = Array.from({ length: 39 }, (_, i) => {
  const depth = 1 - i / 38;
  return {
    offset: 162 * Math.sin((depth * Math.PI) / 2) ** 1.15,
    scale: 1 - 0.52 * depth ** 1.46,
    width: depth === 0 ? 1.5 : 0.92 + depth * 0.46,
  };
});

// A whole number of samples per petal includes both radial extrema.
export function tracePen(n: number, samples = (n + 1) * 112) {
  return Array.from({ length: samples + 1 }, (_, i) => {
    const { x, y } = penAt(i / samples, n);
    return (i === 0 ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2);
  }).join("");
}
