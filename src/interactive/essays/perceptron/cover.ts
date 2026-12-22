import type { PlateDriver } from "@/interactive/catalog/registry";
import { HERO_POINTS, HERO_TRACE, clipHyperplaneToBox, weightNorm } from "./model";

const X_DOMAIN: readonly [number, number] = [-3.8, 3.8];
const Y_DOMAIN: readonly [number, number] = [-2.5, 2.5];

function toSvg(x: number, y: number): { x: number; y: number } {
  const sx = 40 + ((x - X_DOMAIN[0]) / (X_DOMAIN[1] - X_DOMAIN[0])) * 560;
  const sy = 360 - ((y - Y_DOMAIN[0]) / (Y_DOMAIN[1] - Y_DOMAIN[0])) * 320;
  return { x: sx, y: sy };
}

export const drawCover: PlateDriver = (card) => {
  const halfEl = card.querySelector<SVGPolygonElement>("[data-perc-half]");
  const lineEl = card.querySelector<SVGLineElement>("[data-perc-line]");
  const normalEl = card.querySelector<SVGLineElement>("[data-perc-normal]");
  const activeEl = card.querySelector<SVGCircleElement>("[data-perc-active]");

  return (v) => {
    const idx = Math.max(0, Math.min(HERO_TRACE.steps.length - 1, Math.round(v)));
    const step = HERO_TRACE.steps[idx];
    const clipped = clipHyperplaneToBox(step.w, X_DOMAIN, Y_DOMAIN);

    if (halfEl) {
      const pts = clipped.positivePoly
        .map((p) => {
          const s = toSvg(p.x, p.y);
          return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
        })
        .join(" ");
      halfEl.setAttribute("points", pts);
    }

    if (lineEl && clipped.line) {
      const a = toSvg(clipped.line[0].x, clipped.line[0].y);
      const b = toSvg(clipped.line[1].x, clipped.line[1].y);
      lineEl.setAttribute("x1", a.x.toFixed(1));
      lineEl.setAttribute("y1", a.y.toFixed(1));
      lineEl.setAttribute("x2", b.x.toFixed(1));
      lineEl.setAttribute("y2", b.y.toFixed(1));
    }

    if (normalEl) {
      const n = weightNorm(step.w) || 1;
      const origin = toSvg(0, 0);
      const tip = toSvg((step.w.w1 / n) * 1.15, (step.w.w2 / n) * 1.15);
      normalEl.setAttribute("x1", origin.x.toFixed(1));
      normalEl.setAttribute("y1", origin.y.toFixed(1));
      normalEl.setAttribute("x2", tip.x.toFixed(1));
      normalEl.setAttribute("y2", tip.y.toFixed(1));
    }

    if (activeEl) {
      if (step.activeIndex !== null) {
        const pt = HERO_POINTS[step.activeIndex];
        const s = toSvg(pt.x, pt.y);
        activeEl.setAttribute("cx", s.x.toFixed(1));
        activeEl.setAttribute("cy", s.y.toFixed(1));
        activeEl.setAttribute("opacity", "1");
      } else {
        activeEl.setAttribute("opacity", "0");
      }
    }

    if (step.converged) return "完全线性分离";
    if (idx === 0) return `误分 ${step.mistakes} / ${HERO_POINTS.length}`;
    return `剩 ${step.mistakes} 个错点`;
  };
};
