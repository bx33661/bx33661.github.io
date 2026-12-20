import { useRef, useEffect, useState, type PointerEvent } from "react";
import { render, W, H, type Projection } from "./relief";
import { fields, type XY, type Field } from "./math";
export const amber = "#f26932";
export type Trail = { points: XY[]; color: string; active: boolean };
type Props = {
  field: Field;
  flat: boolean;
  trails: Trail[];
  choose: (p: XY) => void;
  hero?: boolean;
  atlas?: boolean;
  forecast?: XY;
};
function paint(canvas: HTMLCanvasElement, view: Projection, trails: Trail[], hero: boolean, forecast?: XY) {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(view.surface, 0, 0, W, H);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  for (const { points, color, active } of [...trails].sort((a, b) => Number(a.active) - Number(b.active))) {
    if (!points.length) continue;
    ctx.globalAlpha = active ? 1 : 0.88;
    const [ax, ay] = view.screen(points[0]);
    // Draw the line on the relief instead of joining endpoints through the hill.
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    for (let j = 1; j < points.length; j++) {
      const [x, y] = points[j - 1],
        dx = points[j][0] - x,
        dy = points[j][1] - y;
      const count = Math.ceil(Math.hypot(dx, dy) * 14);
      for (let k = 1; k <= count; k++) ctx.lineTo(...view.screen([x + (dx * k) / count, y + (dy * k) / count]));
    }
    ctx.strokeStyle = "rgba(255,255,255,.84)";
    ctx.lineWidth = active ? 5.4 : 3.5;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 3.1 : 2.1;
    ctx.stroke();
    if (active) {
      dot(ax, ay, 6, "white");
      dot(ax, ay, 3.6, color);
      let last = [ax, ay];
      for (const p of points.slice(1)) {
        const [x, y] = view.screen(p);
        if (Math.hypot(x - last[0], y - last[1]) < 10) continue;
        dot(x, y, 2.4, "#fff7db");
        last = [x, y];
      }
    }
    const [x, y] = view.screen(points[points.length - 1]);
    const r = active ? (hero ? 6 : 5.6) : 4;
    if (active) dot(x, y, r + 6, "rgba(250,250,250,.25)");
    dot(x, y, r + 2, "#fff");
    dot(x, y, r, color);
    if (active && forecast) {
      const [bx, by] = view.screen(forecast);
      const distance = Math.hypot(x - bx, y - by);
      if (distance > 12) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(by - y, bx - x));
        // In the plane this is exactly the gradient update. On the
        // surface mark only the destination, not a chord through the hill.
        if (view.flat) {
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = "#fff8bb";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(distance - 9, 0);
          ctx.stroke();
          ctx.setLineDash([]);
          if (distance > 37) {
            ctx.fillStyle = "#ffe99f";
            ctx.beginPath();
            ctx.moveTo(distance - 7, 0);
            ctx.lineTo(distance - 20, -7);
            ctx.lineTo(distance - 20, 7);
            ctx.fill();
          }
        }
        ctx.beginPath();
        ctx.arc(distance, 0, 8, 0, Math.PI * 2);
        ctx.strokeStyle = "#102f53";
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = "#ffeb99";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (hero && Math.hypot(x - ax, y - ay) > 55) {
      const label = (x: number, y: number, value: string, dir: number) => {
        const side = x > 510 ? -1 : x < 150 ? 1 : dir;
        const dy = y < 65 ? 30 : -29;
        ctx.beginPath();
        ctx.moveTo(x + side * 7, y + Math.sign(dy) * 7);
        ctx.lineTo(x + side * 30, y + dy);
        ctx.lineTo(x + side * 60, y + dy);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = "#e97b49";
        ctx.stroke();
        ctx.font = "italic 21px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeStyle = "#ffffffed";
        ctx.lineWidth = 4;
        ctx.strokeText(value, x + side * 76, y + dy);
        ctx.fillStyle = "#142f48";
        ctx.fillText(value, x + side * 76, y + dy);
      };
      if (!view.flat) label(ax, ay, "θ₀", -1);
      label(x, y, "θ" + String(points.length - 1).replace(/\d/g, (n) => "₀₁₂₃₄₅₆₇₈₉"[+n]), 1);
    }
    ctx.globalAlpha = 1;
  }
}
export default function Terrain({ field, trails, flat, choose, hero = false, atlas = false, forecast }: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    view = useRef<Projection | null>(null);
  const initialAngle = field === fields.valley ? -1.26 : 0.49;
  const [angle, setAngle] = useState(initialAngle),
    [drag, setDrag] = useState(false);
  const origin = useRef<{ x: number; y: number; angle: number; moved: boolean } | null>(null);
  const probe = useRef<HTMLOutputElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 490));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setDark(root.dataset.theme === "dark");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    const obs = new IntersectionObserver((entries) => setVisible(entries[0].isIntersecting), { rootMargin: "320px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) {
      view.current = null;
      return;
    }
    const el = ref.current!;
    const scale = drag ? 0.8 : Math.min(2, Math.max(1.65, window.devicePixelRatio));
    el.width = W * scale;
    el.height = H * scale;
    view.current = render(field, angle, flat, scale, dark, compact, atlas, hero && atlas);
    if (probe.current) probe.current.hidden = true;
  }, [angle, drag, field, flat, dark, compact, visible, atlas, hero]);
  const previous = useRef<XY[]>([]);
  useEffect(() => {
    const surface = view.current;
    const el = ref.current;
    const from = previous.current;
    const points = trails[0].points;
    previous.current = points;
    if (!surface || !el) return;
    const n = points.length - 1;
    if (!hero || !n || n !== from.length || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paint(el, surface, trails, hero, forecast);
      return;
    }
    // Only interpolate the cover marker. The experiments display exact, discrete iterates.
    const [x, y] = points[n - 1];
    const [dx, dy] = [points[n][0] - x, points[n][1] - y];
    const start = performance.now();
    let frame = 0;
    function draw(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / 200));
      const path = points.slice(0, n);
      path.push([x + t * dx, y + t * dy]);
      paint(el!, surface!, [{ ...trails[0], points: path }], true);
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [angle, drag, field, flat, dark, compact, visible, trails, hero, atlas, forecast]);
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const o = origin.current;
    if (!o && e.pointerType === "mouse" && probe.current) {
      const b = e.currentTarget.getBoundingClientRect();
      const u = (e.clientX - b.left) / b.width,
        v = (e.clientY - b.top) / b.height;
      const point = view.current?.pick(u * W, v * H);
      const el = probe.current;
      el.hidden = !point;
      if (point) {
        const [x, y] = point;
        el.textContent = "(" + x.toFixed(2) + ", " + y.toFixed(2) + ")  L = " + field.value(x, y).toFixed(3);
        el.style.left = u * 100 + "%";
        el.style.top = v * 100 + "%";
        el.style.transform =
          "translate(" +
          (u > 0.5 ? "calc(-100% - 10px)" : "10px") +
          ", " +
          (v > 0.5 ? "calc(-100% - 14px)" : "14px") +
          ")";
      }
    }
    if (!o) return;
    if (Math.hypot(e.clientX - o.x, e.clientY - o.y) > 5) o.moved = true;
    if (o.moved && !flat) {
      setDrag(true);
      setAngle(o.angle + (e.clientX - o.x) * 0.01);
    }
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    const o = origin.current;
    if (o && !o.moved) {
      const b = e.currentTarget.getBoundingClientRect();
      const pos = view.current?.pick(((e.clientX - b.left) * W) / b.width, ((e.clientY - b.top) * H) / b.height);
      if (pos) choose(pos);
    }
    origin.current = null;
    setDrag(false);
  }
  return (
    <div className="gd-terrain" data-plane={flat}>
      <canvas
        width={W}
        height={H}
        ref={ref}
        tabIndex={0}
        aria-label={field.title + "。点击地形选择起点，左右键旋转视角，按回车恢复视角。"}
        onKeyDown={(e) => {
          if (e.key === "Enter") setAngle(initialAngle);
          if (!flat && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
            e.preventDefault();
            setAngle((a) => a + (e.key === "ArrowRight" ? 0.16 : -0.16));
          }
        }}
        onPointerLeave={() => {
          if (probe.current) probe.current.hidden = true;
        }}
        onPointerDown={(e) => {
          if (probe.current) probe.current.hidden = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          origin.current = { x: e.clientX, y: e.clientY, angle, moved: false };
        }}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={() => {
          origin.current = null;
          setDrag(false);
        }}
      />
      <output ref={probe} aria-hidden="true" hidden className="gd-probe" />
    </div>
  );
}
