import { useEffect, useRef, useState } from "react";
import { train, pixels, width, height } from "./tiles";
import Microscope, { windows } from "./Microscope";
import Workspace from "../interactive/Workspace";
import { pct } from "./Diagram";

let trained: ReturnType<typeof train> | undefined;
const palette = [
  [14, 19, 51],
  [55, 59, 116],
  [145, 108, 154],
  [232, 147, 114],
  [255, 238, 186],
];
function paint(canvas: HTMLCanvasElement, values: ArrayLike<number>) {
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(width, height);
  for (let i = 0; i < values.length; i++) {
    const v = Math.max(0, Math.min(3.9999, values[i] / 64)),
      j = Math.floor(v);
    for (let c = 0; c < 3; c++) img.data[4 * i + c] = palette[j][c] + (v - j) * (palette[j + 1][c] - palette[j][c]);
    img.data[4 * i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
export default function Landscape() {
  const [tile, choose] = useState(0);
  const [k, set] = useState(8),
    [split, slide] = useState(34);
  const raw = useRef<HTMLCanvasElement>(null),
    output = useRef<HTMLCanvasElement>(null);
  const [data, load] = useState<typeof trained>();
  useEffect(() => {
    paint(raw.current!, pixels);
    trained ??= train();
    load(trained);
  }, []);
  useEffect(() => {
    if (data) paint(output.current!, data.rebuild(k));
  }, [data, k]);
  return (
    <div className="pc pc-panel not-prose" id="pc-5">
      <Workspace id="pc-image" title="05 / IMAGE STUDIO">
        <div className="pc-grid">
          <div className="pc-picture">
            <canvas ref={output} width={width} height={height} aria-label="按主成分重建的山景" />
            <canvas
              ref={raw}
              width={width}
              height={height}
              aria-label="原始山景"
              style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
            />
            <i
              className="pc-window"
              style={{ left: (windows[tile][1] * 100) / 32 + "%", top: (windows[tile][2] * 100) / 18 + "%" }}
            />
            <span style={{ left: split + "%" }}>
              <b>‹ ›</b>
            </span>
            {split > 19 && <em>原图</em>}
            {split < 74 && <em className="pc-after">重建 · {k}</em>}
            <input
              aria-label="左右对照分界线"
              type="range"
              min="0"
              max="100"
              value={split}
              onChange={(e) => slide(+e.target.value)}
            />
          </div>
          <div className="pc-tools">
            <small>BLOCK PCA　/　8 × 8</small>
            <label className="pc-range">
              保留维数
              <input type="range" min="0" max="64" value={k} onChange={(e) => set(+e.target.value)} />
              <b>{k} / 64</b>
            </label>
            <div className="pc-buttons">
              {[0, 1, 4, 8, 16, 64].map((n) => (
                <button key={n} aria-pressed={n === k} onClick={() => set(n)}>
                  {n}
                </button>
              ))}
            </div>
            <div className="pc-read">
              <span>累计解释方差</span>
              <b>{data ? pct(data.ratios.slice(0, k).reduce((a, b) => a + b, 0)) : "—"}</b>
            </div>
            <div className="pc-read">
              <span>存储数值个数</span>
              <b>
                {data?.cost(k) ?? "—"} / {pixels.length}
              </b>
            </div>
            <p>
              {k === 0
                ? "每块都只剩下同一张均值模板。"
                : k === 64
                  ? "细节全部回来，但存的数比原图更多。"
                  : "左右拖动白线。看看树梢、山脊和水面的倒影，哪一处最先模糊？"}
            </p>
          </div>
        </div>
        {data && <Microscope data={data} k={k} set={set} tile={tile} choose={choose} />}
      </Workspace>
    </div>
  );
}
