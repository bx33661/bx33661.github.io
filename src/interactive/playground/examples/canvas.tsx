import { useState } from "react";
import {
  FigureFrame,
  FocalStat,
  PlotCanvas,
  Slider,
  SplitStage,
  Toggle,
  clamp,
  divergingColor,
  sequentialColor,
  type CanvasDrawInfo,
} from "@kit";

function field(u: number, v: number) {
  const x = (u - 0.5) * 4,
    y = (v - 0.5) * 4;
  return Math.sin(1.35 * x) * Math.cos(1.35 * y) + 0.32 * Math.exp(-x * x - y * y);
}

// Render once per size or palette. All contour lines are levels of the same
// function as the readout, not a second decorative texture.
function atlas(ctx: CanvasRenderingContext2D, info: CanvasDrawInfo, sequential: boolean) {
  const dark = document.documentElement.dataset.theme === "dark";
  const palette = Array.from({ length: 1025 }, (_, i) =>
    sequential ? sequentialColor(i / 1024, dark) : divergingColor(i / 512 - 1, dark),
  );
  const { width: w, height: h } = ctx.canvas;
  const img = ctx.createImageData(w, h);
  const values = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) values[y * w + x] = field((x + 0.5) / w, (y + 0.5) / h);
  }
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    const tone = palette[clamp(Math.round(512 + (512 * v) / 1.15), 0, 1024)];
    const level = Math.round(10 * v);
    // Normalize by the local slope so rapidly changing areas retain fine lines.
    const dx = i % w === w - 1 ? 0 : values[i + 1] - v;
    const dy = i >= w * (h - 1) ? 0 : values[i + w] - v;
    const distance = Math.abs(v - level / 10) / (Math.sqrt(dx * dx + dy * dy) + 1e-8);
    const radius = (level === 0 ? 0.88 : level % 5 === 0 ? 0.57 : 0.38) * info.dpr;
    const contrast = tone[1] > 139 ? 14 : 255;
    const ink = clamp(radius + 0.5 - distance, 0, 1) * (level === 0 ? 0.86 : level % 5 === 0 ? 0.6 : 0.36);
    for (let c = 0; c < 3; c++) img.data[i * 4 + c] = tone[c] + ink * (contrast - tone[c]);
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const { width, height } = info;
  ctx.beginPath();
  for (let i = 1; i < 20; i++) {
    const x = (width * i) / 20,
      y = (height * i) / 20;
    const tick = i % 5 ? 4 : 9;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, tick);
    ctx.moveTo(x, height);
    ctx.lineTo(x, height - tick);
    ctx.moveTo(0, y);
    ctx.lineTo(tick, y);
    ctx.moveTo(width, y);
    ctx.lineTo(width - tick, y);
  }
  ctx.strokeStyle = "rgb(255 255 255 / .78)";
  ctx.stroke();
}

function target(ctx: CanvasRenderingContext2D, { width, height }: CanvasDrawInfo, u: number, v: number) {
  const x = u * width,
    y = v * height;
  ctx.shadowColor = "#092736";
  ctx.shadowBlur = 3;
  ctx.strokeStyle = "#fff";
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, height);
  ctx.moveTo(0, y);
  ctx.lineTo(width, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#0b2a36";
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export default function Example() {
  const [{ u, v }, setPoint] = useState({ u: 0.62, v: 0.38 });
  const [sequential, setSequential] = useState(false);
  const z = field(u, v);
  return (
    <FigureFrame id="sample-canvas" title="等值线 · 寻找山脊和谷底">
      <SplitStage
        media={
          <PlotCanvas
            aspectRatio={1.54}
            label={`等值线地形图，探测点 (${u.toFixed(2)}, ${v.toFixed(2)})，场值 ${z.toFixed(3)}`}
            drawBackground={(ctx, info) => atlas(ctx, info, sequential)}
            backgroundDeps={[sequential]}
            drawOverlay={(ctx, info) => target(ctx, info, u, v)}
            overlayDeps={[u, v]}
            onDrag={(pt) => {
              if (pt.width && pt.height)
                setPoint({ u: clamp(pt.x / pt.width, 0, 1), v: clamp(pt.y / pt.height, 0, 1) });
            }}
          />
        }
        controls={
          <>
            <FocalStat
              kicker="场值  /  f(u, v)"
              value={z.toFixed(3)}
              sub={sequential ? "深蓝 → 浅黄" : "陶红 → 青蓝"}
            />
            <p className="ik-note">
              相邻等值线相差 0.1，粗线是零。拖动准星越过线条密集处，再走同样远的平缓地带，哪边读数变化更快？
            </p>
            <Slider
              layout="inline"
              label="横向 u"
              value={u}
              min={0}
              max={1}
              step={0.01}
              format={(n) => n.toFixed(2)}
              onChange={(u) => setPoint({ u, v })}
            />
            <Slider
              layout="inline"
              label="纵向 v"
              value={v}
              min={0}
              max={1}
              step={0.01}
              format={(n) => n.toFixed(2)}
              onChange={(v) => setPoint({ u, v })}
            />
            <Toggle
              label="顺序色阶"
              hint={sequential ? "从低到高连续着色" : "以零为界，暖色为负、冷色为正"}
              checked={sequential}
              onChange={setSequential}
            />
          </>
        }
      />
    </FigureFrame>
  );
}
