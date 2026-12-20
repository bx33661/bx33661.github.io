import { clamp } from "./scale.ts";

export type RGB = readonly [number, number, number];

export function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const u = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

export function rgbCss(rgb: RGB, alpha?: number): string {
  if (alpha === undefined || alpha >= 1) {
    return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`;
  }
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function sampleStops(stops: readonly RGB[], t: number): RGB {
  const u = clamp(t, 0, 1);
  const scaled = u * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  return lerpRgb(stops[idx], stops[idx + 1], scaled - idx);
}

// Editorial diverging palette: warm terracotta <-> calm paper/slate <-> deep ocean teal
const DIVERGING_LIGHT: readonly RGB[] = [
  [172, 62, 34],
  [219, 134, 96],
  [244, 239, 230],
  [104, 174, 186],
  [21, 96, 118],
];

const DIVERGING_DARK: readonly RGB[] = [
  [235, 116, 78],
  [162, 82, 64],
  [28, 36, 44],
  [54, 126, 144],
  [106, 206, 224],
];

// Editorial sequential palette: deep slate-indigo -> ocean teal -> botanical sage -> warm parchment
const SEQUENTIAL_LIGHT: readonly RGB[] = [
  [26, 42, 68],
  [26, 94, 116],
  [64, 148, 134],
  [162, 192, 136],
  [242, 222, 168],
];

const SEQUENTIAL_DARK: readonly RGB[] = [
  [18, 26, 38],
  [30, 76, 102],
  [52, 138, 138],
  [144, 188, 136],
  [244, 218, 152],
];

export function divergingColor(t: number, dark = false): RGB {
  return sampleStops(dark ? DIVERGING_DARK : DIVERGING_LIGHT, (clamp(t, -1, 1) + 1) * 0.5);
}

export function sequentialColor(t: number, dark = false): RGB {
  return sampleStops(dark ? SEQUENTIAL_DARK : SEQUENTIAL_LIGHT, t);
}
