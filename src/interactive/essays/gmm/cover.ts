import type { PlateDriver } from "@/interactive/catalog/registry";

export const drawCover: PlateDriver = (card) => {
  const specs = [
    { cx: 230, cy: 235, rx: 148, ry: 44, rot: -32, circleR: 84 },
    { cx: 418, cy: 192, rx: 136, ry: 46, rot: 28, circleR: 82 },
    { cx: 306, cy: 106, rx: 64, ry: 50, rot: -10, circleR: 58 },
  ];
  const rings = Array.from(card.querySelectorAll<SVGElement>("[data-gmm-ring]"));
  return (v) => {
    const t = v / 100;
    for (const el of rings) {
      const idx = Number(el.dataset.gmmIdx);
      const s = specs[idx];
      if (!s) continue;
      const mult = el.dataset.gmmRing === "outer" ? 1.42 : 1;
      const rx = (s.circleR + (s.rx - s.circleR) * t) * mult;
      const ry = (s.circleR + (s.ry - s.circleR) * t) * mult;
      const rot = s.rot * t;
      el.setAttribute("rx", rx.toFixed(1));
      el.setAttribute("ry", ry.toFixed(1));
      el.setAttribute("transform", `rotate(${rot.toFixed(1)} ${s.cx} ${s.cy})`);
    }
    return v < 30 ? "正圆硬切分" : v < 75 ? "协方差过渡" : "椭圆软归属";
  };
};
