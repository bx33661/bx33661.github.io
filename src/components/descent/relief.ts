import { heightValue, type Field, type XY } from "./math";

export const W = 660,
  H = 456;
const N = 192,
  side = N + 1;
const cache = new WeakMap<Field, { samples: Float32Array; lo: number; hi: number }>();
const clamp = (x: number, min = 0, max = 1) => Math.max(min, Math.min(x, max));
function heights(field: Field) {
  const saved = cache.get(field);
  if (saved) return saved;
  const samples = new Float32Array(side * side);
  let lo = Infinity,
    hi = -Infinity;
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const z = heightValue(field, field.value(field.domain * ((2 * i) / N - 1), field.domain * ((2 * j) / N - 1)));
      samples[i + j * side] = z;
      lo = Math.min(lo, z);
      hi = Math.max(hi, z);
    }
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] - lo) / (hi - lo);
  const data = { samples, lo, hi };
  cache.set(field, data);
  return data;
}
const stops = [
  [19, 49, 82],
  [29, 81, 119],
  [45, 126, 153],
  [89, 167, 177],
  [146, 199, 195],
  [198, 222, 202],
  [244, 235, 199],
];
// Ink, glacier blue, turquoise and sunlit snow. Only the atlas uses
// this scale: shared gallery thumbnails retain their original palette.
const alpine = [
  [9, 30, 72],
  [21, 65, 140],
  [22, 107, 177],
  [17, 153, 175],
  [86, 193, 180],
  [166, 217, 194],
  [246, 220, 152],
  [255, 247, 215],
];
const ramp = (stops: number[][]) =>
  Array.from({ length: 256 }, (_, i) => {
    const t = (i / 255) * (stops.length - 1),
      k = Math.min(stops.length - 2, Math.floor(t));
    return stops[k].map((c, j) => c + (stops[k + 1][j] - c) * (t - k));
  });
const oceanInk = ramp(stops),
  alpineInk = ramp(alpine);
const distance = (n: number) => Math.abs(n - Math.round(n));

// Orthographic height-field renderer. For each screen column scan from the near
// edge to the far edge. Only the part above the existing skyline is visible.
// A depth buffer maps a tap back to the actual parameter pair, including hills.
export function render(
  field: Field,
  angle: number,
  flat: boolean,
  scale: number,
  dark: boolean,
  compact: boolean,
  atlas = false,
  cutaway = false,
) {
  const ink = atlas ? alpineInk : oceanInk;
  const surface = document.createElement("canvas");
  const width = (surface.width = Math.round(W * scale)),
    height = (surface.height = Math.round(H * scale));
  const ctx = surface.getContext("2d")!,
    img = ctx.createImageData(width, height),
    pixels = img.data;
  const depth = new Float32Array(width * height).fill(NaN);
  const { samples: z, lo, hi } = heights(field),
    limit = field.domain;
  const co = flat ? 1 : Math.cos(angle),
    si = flat ? 0 : Math.sin(angle);
  const unit = flat ? 194 : 205,
    dy = flat ? 194 : 76,
    base = flat ? H / 2 - (compact ? 16 : 9) : 260,
    amplitude = flat ? 0 : cutaway ? 163 : 148;
  const inv = (u: number, v: number): XY => [co * u + si * v, co * v - si * u];
  const project = (x: number, y: number, h = 0): XY => [
    W / 2 + unit * (x * co - y * si),
    base + dy * (x * si + y * co) - amplitude * h,
  ];
  function sample(x: number, y: number) {
    if (flat) y = -y;
    const a = clamp(((x + 1) * N) / 2, 0, N - 0.00001),
      b = clamp(((y + 1) * N) / 2, 0, N - 0.00001);
    const i = a | 0,
      j = b | 0,
      r = a - i,
      s = b - j,
      k = i + j * side;
    return (z[k] + r * (z[k + 1] - z[k])) * (1 - s) + (z[k + side] + r * (z[k + side + 1] - z[k + side])) * s;
  }
  function bounds(u: number, c: number, s: number): XY {
    if (Math.abs(s) < 1e-8) return Math.abs(c * u) <= 1 ? [-2, 2] : [2, -2];
    const a = (-1 - c * u) / s,
      b = (1 - c * u) / s;
    return [Math.min(a, b), Math.max(a, b)];
  }
  for (let col = 0; col < width; col++) {
    const u = ((col + 0.5) / scale - W / 2) / unit;
    const a = bounds(u, co, si),
      b = bounds(u, -si, co);
    const far = Math.max(a[0], b[0]),
      near = Math.min(a[1], b[1]);
    if (far >= near) continue;
    const step = 1 / (114 * scale);
    let prevV = near,
      prevH = sample(co * u + si * near, co * near - si * u);
    let prevY = scale * (base + near * dy - prevH * amplitude),
      top = Math.min(height, Math.round(prevY));
    // Cut the two visible edges down to the same datum used by the axes.
    // These are section faces, not valid sample locations; leave depth empty.
    if (cutaway && !flat) {
      const datum = base + near * dy + 148 * 0.33;
      const sideLight = Math.abs(co * u + si * near) > 0.999 ? 0.77 : 1;
      for (let row = top; row < Math.round(datum * scale); row++) {
        const p = 4 * (row * width + col),
          d = datum - (row + 0.5) / scale;
        const layer = d + 2.4 * Math.sin(u * 8 + d * 0.04) + 3 * Math.cos(u * 4);
        const seam = distance(layer / 10) < 0.047;
        const brightness =
          (0.65 + 0.44 * Math.min(1, d / 90) + 0.065 * Math.sin(layer * 0.55) + 0.045 * Math.cos(col * 0.7)) *
          sideLight;
        const edge = d < 2.3 || row - top < 1.4 * scale;
        pixels[p] = edge ? 94 : 17 * brightness + (seam ? 9 : 0);
        pixels[p + 1] = edge ? 163 : 59 * brightness + (seam ? 24 : 0);
        pixels[p + 2] = edge ? 179 : 100 * brightness + (seam ? 24 : 0);
        pixels[p + 3] = 255;
      }
    }
    for (let v = near - step; v > far - step; v -= step) {
      const vv = Math.max(v, far);
      const h = sample(co * u + si * vv, co * vv - si * u);
      const sy = scale * (base + dy * vv - amplitude * h);
      const next = Math.max(0, Math.round(sy));
      if (next < top) {
        for (let row = next; row < top; row++) {
          const t = clamp((row + 0.5 - sy) / (prevY - sy));
          const d = vv + t * (prevV - vv),
            x = co * u + si * d,
            y = co * d - si * u,
            e = h + t * (prevH - h);
          const dx = sample(x + 0.008, y) - sample(x - 0.008, y),
            dz = sample(x, y + 0.008) - sample(x, y - 0.008);
          const light = flat ? 1 : clamp(1.01 + 8.5 * (dx * (co + 0.45 * si) + dz * (0.45 * co - si)), 0.64, 1.14);
          const color = ink[clamp(Math.round(e * 255), 0, 255)];
          // Contour weight depends on the local derivative; avoid bright blobs at stationary points.
          const slope = Math.hypot(dx, dz);
          const contour =
            flat || atlas
              ? clamp(1 - distance(e * (flat ? 14 : 25)) / Math.max(0.00001, slope * (flat ? 3.5 : 5))) *
                (flat ? 0.6 : 0.52)
              : 0;
          const grid = flat
            ? 0
            : atlas
              ? clamp(1 - Math.min(distance(x * 8), distance(y * 8)) / 0.04) * 0.19
              : clamp(1 - Math.min(distance(x * 15), distance(y * 15)) / 0.09) * 0.48;
          const p = row * width + col;
          depth[p] = d;
          const line = Math.max(grid, contour);
          for (let ch = 0; ch < 3; ch++)
            pixels[p * 4 + ch] =
              color[ch] * light * (1 - line) + (246 - 222 * clamp((e - (atlas ? 0.52 : 0.29)) / 0.32)) * line;
          pixels[p * 4 + 3] = 255;
        }
        top = next;
      }
      prevV = vv;
      prevY = sy;
      prevH = h;
    }
  }
  ctx.putImageData(img, 0, 0);
  const axes = field.title === "回归损失" ? ["w", "b"] : ["x", "y"];
  const inkColor = dark ? "#c9dce6" : "#28465c";
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const line = (a: XY, b: XY, alpha = 0.4, weight = 1) => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = weight;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  const text = (str: string, x: number, y: number, variable = false, align: CanvasTextAlign = "center") => {
    ctx.fillStyle = inkColor;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.font = variable
      ? compact
        ? "italic 30px Georgia, serif"
        : "italic 23px Georgia, serif"
      : (compact ? "25px" : "16px") + " ui-monospace, monospace";
    ctx.fillText(str, x, y);
  };
  const label = (v: number) => String(+v.toFixed(2)).replace("-", "−");
  const value = (fraction: number) => {
    const h = lo + (hi - lo) * fraction;
    return label(field.log ? Math.expm1(h) / field.log : h);
  };
  const ticks = compact ? [-1, 0, 1] : [-1, -0.5, 0, 0.5, 1];
  if (flat) {
    const left = W / 2 - unit,
      right = W / 2 + unit,
      bottom = base + dy,
      top = base - dy;
    for (const t of ticks) {
      const x = W / 2 + t * unit,
        y = base - t * dy;
      line([x, bottom], [x, bottom + 5]);
      text(label(t * limit), x, bottom + (compact ? 28 : 20));
      line([left - 5, y], [left, y]);
      text(label(t * limit), left - 10, y, false, "right");
    }
    text(axes[0], right + 20, bottom + 16, true);
    text(axes[1], left - 24, top + 48, true);
    const x = right + (compact ? 23 : 45),
      barHeight = dy * 1.44,
      y = base - barHeight / 2;
    const grad = ctx.createLinearGradient(0, y + barHeight, 0, y);
    (atlas ? alpine : stops).forEach((rgb, i, palette) =>
      grad.addColorStop(i / (palette.length - 1), "rgb(" + rgb.join(",") + ")"),
    );
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, 10, barHeight);
    text("L", x + 5, y - 20, true);
    for (const t of compact ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]) {
      const py = y + (1 - t) * barHeight;
      line([x + 11, py], [x + 16, py]);
      text(compact ? String(+Number(value(t)).toPrecision(2)) : value(t), x + 21, py, false, "left");
    }
  } else {
    // Plot a second, horizontal plane under the surface in the same coordinate system.
    const floor = (x: number, y: number): XY => project(x, y, (-148 * 0.33) / amplitude);
    if (!cutaway) {
      ctx.globalCompositeOperation = "destination-over";
      for (let i = -8; i <= 8; i++) {
        const t = i / 8,
          alpha = i % 8 === 0 ? 0.56 : i === 0 ? 0.35 : 0.16;
        line(floor(t, -1), floor(t, 1), alpha);
        line(floor(-1, t), floor(1, t), alpha);
      }
      // Project constant-height curves with marching squares on a coarse grid.
      const intervals = 64;
      ctx.lineWidth = 1.05;
      ctx.strokeStyle = dark ? "#83bec8" : "#23647e";
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      for (let j = 0; j < intervals; j++)
        for (let i = 0; i < intervals; i++) {
          const d = 2 / intervals,
            x = i * d - 1,
            y = j * d - 1;
          const corners: XY[] = [
            [x, y],
            [x + d, y],
            [x + d, y + d],
            [x, y + d],
          ];
          const levels = corners.map(([a, b]) => sample(a, b) * 10);
          for (let k = Math.ceil(Math.min(...levels)); k <= Math.max(...levels); k++) {
            let pair = false;
            for (let a = 0; a < 4; a++) {
              const b = (a + 1) % 4;
              if (levels[a] < k === levels[b] < k) continue;
              const t = (k - levels[a]) / (levels[b] - levels[a]);
              const point = floor(
                corners[a][0] * (1 - t) + corners[b][0] * t,
                corners[a][1] * (1 - t) + corners[b][1] * t,
              );
              if (pair) ctx.lineTo(...point);
              else ctx.moveTo(...point);
              pair = !pair;
            }
          }
        }
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    const sx = si >= 0 ? 1 : -1,
      sy = co >= 0 ? 1 : -1;
    const tickLimit = (limit > 3 ? 4 : 1.5) / limit;
    for (const t of compact ? [0] : [-tickLimit, 0, tickLimit]) {
      for (const axis of [0, 1]) {
        const [x, y] = axis === 0 ? floor(t, sy) : floor(sx, t);
        const sign = (axis === 0 ? -1 : 1) * sx * sy;
        const labelValue = label(t * limit);
        if (Math.abs(axis === 0 ? co : si) > 0.3) {
          line([x, y], [x + sign * 2, y + 5]);
          text(labelValue, x + sign * 5, y + (compact ? 22 : 16));
        }
      }
    }
    const one = floor(0.39 * sx, sy),
      two = floor(sx, 0.39 * sy);
    if (Math.abs(co) > 0.3) text(axes[0], one[0], one[1] + 26, true);
    if (Math.abs(si) > 0.3) text(axes[1], two[0] + 12 * sx * sy, two[1] + 24, true);
    const [ax, ay] = floor(-sx, sy);
    const direction = -sx * sy;
    line([ax, ay], [ax, ay - 49 - amplitude], 0.48);
    text("L", ax, ay - 65 - amplitude, true);
    for (const t of [0, 0.5, 1]) {
      const tick = ay - 148 * 0.33 - amplitude * t;
      line([ax, tick], [ax + direction * 6, tick]);
      if (!compact && ax > 46 && ax < W - 46)
        text(
          String(+Number(value(t)).toFixed(1)),
          ax + direction * 10,
          tick,
          false,
          direction === 1 ? "left" : "right",
        );
    }
  }
  function screen([x, y]: XY): XY {
    const a = x / limit,
      b = y / limit;
    return project(a, flat ? -b : b, sample(a, b));
  }
  function pick(px: number, py: number): XY | undefined {
    const d = depth[Math.floor(py * scale) * width + Math.floor(px * scale)];
    if (!Number.isFinite(d)) return;
    const [x, y] = inv((px - W / 2) / unit, d);
    return [clamp(x, -1, 1) * limit, clamp(flat ? -y : y, -1, 1) * limit];
  }
  return { surface, screen, pick, flat };
}
export type Projection = ReturnType<typeof render>;
