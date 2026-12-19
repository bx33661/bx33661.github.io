import Arithmetic from "./Arithmetic";
import { useState } from "react";
import Workspace from "../interactive/Workspace";
import { axis, fit, model, range, rescale, sets, wrap, type Point, type Model } from "./model";
import { Angle, Diagram, Scores, pct } from "./Diagram";
import Landscape from "./Landscape";
import "./essay.css";

const chapters = ["投影", "主轴", "重建", "量纲", "图像压缩", "实验室"];
const icons = [
  "M3 23H29M7 9V23M17 4V23M26 14V23M5 9H9M15 4H19M24 14H28",
  "M3 26L29 6M8 6L24 26M22 6H29V13",
  "M4 22L26 5M8 29L30 12M4 22L8 29M26 5L30 12",
  "M3 6H29M3 16H29M3 26H29M11 3V9M21 13V19M14 23V29",
  "M3 5H29V27H3ZM3 23L14 12L21 20L24 16L29 22M21 10H24",
  "M11 4H21M13 4V13L5 26Q5 28 7 28H25Q27 28 27 26L19 13V4M10 19H22",
];
function Intro() {
  const [angle, set] = useState(7);
  return (
    <div className="pc pc-intro not-prose">
      <div className="pc-cover">
        <Diagram f={model} angle={angle} set={set} hero />
        <div className="pc-strip">
          <Angle angle={angle} set={set} />
          <button onClick={() => set(7)}>复位 ↺</button>
        </div>
      </div>
      <nav aria-label="实验导航">
        {chapters.map((v, i) => (
          <a key={v} href={i === 5 ? "#pc-lab" : "#pc-" + (i + 1)}>
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <path d={icons[i]} />
            </svg>
            <span>
              <small>0{i + 1}</small> {v}
            </span>
          </a>
        ))}
      </nav>
    </div>
  );
}
function Curve({ f, angle, set }: { f: Model; angle: number; set: (n: number) => void }) {
  const y = (a: number) => 124 - (112 * f.variance(a)) / f.total;
  return (
    <svg className="pc-curve" viewBox="0 0 360 155" aria-label="方向与方差占比">
      {[12, 68, 124].map((v, i) => (
        <g key={v}>
          <path d={`M32 ${v}H338`} stroke="currentColor" strokeDasharray="3 4" opacity=".26" />
          <text x="24" y={v + 4} textAnchor="end">
            {100 - i * 50}
          </text>
        </g>
      ))}
      <polyline
        points={range(181)
          .map((i) => [32 + 1.7 * i, y(i)].join(","))
          .join(" ")}
        fill="none"
        stroke="var(--pc-tint)"
        strokeWidth="2.6"
      />
      {[0, 45, 90, 135, 180].map((a) => (
        <text key={a} x={32 + 1.7 * a} y="146" textAnchor="middle">
          {a}°
        </text>
      ))}
      <circle r="6" cx={32 + 1.7 * angle} cy={y(angle)} fill="var(--pc-ray)" />
      <rect
        x="32"
        width="306"
        height="128"
        fill="transparent"
        style={{ cursor: "pointer" }}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          set(Math.round(((e.clientX - r.left) * 180) / r.width));
        }}
      />
    </svg>
  );
}
function Modes({ f, set }: { f: Model; set: (n: number) => void }) {
  return (
    <div className="pc-buttons">
      <button onClick={() => set(0)}>水平</button>
      <button onClick={() => set(f.angle)}>{f.tied ? "参考轴" : "对准 PC1"}</button>
      <button onClick={() => set(wrap(f.angle + 90))}>{f.tied ? "垂直轴" : "切到 PC2"}</button>
    </div>
  );
}
function Explore({ id }: { id: number }) {
  const single = id === 1,
    rebuild = id === 3,
    scale = id === 4;
  const [a, set] = useState(rebuild ? 32 : 0);
  const [unit, change] = useState(0),
    [fold, move] = useState(0);
  const f = scale ? rescale(unit === 0 ? 1 : 100, unit === 2) : model;
  const angle = scale ? f.angle : a;
  const variance = f.variance(angle);
  const v = axis(angle),
    score = 3 * v.x + 4 * v.y;
  const mse = ((f.total - variance) * (f.points.length - 1)) / f.points.length;
  return (
    <div className="pc pc-panel pc-grid not-prose" id={"pc-" + id}>
      <Diagram f={f} angle={angle} set={scale ? undefined : set} single={single} fold={fold / 100} />
      <div className="pc-tools">
        <small>
          0{id}　/　{["", "PROJECTION", "VARIANCE", "RESIDUAL", "SCALE"][id]}
        </small>
        {single ? (
          <>
            <div className="pc-number">z = {score.toFixed(2)}</div>
            <p>蓝点是原始样本，轴上的橙色方块是它的垂足。旋转轴，读数可以变成负数。</p>
            <div className="pc-buttons">
              {[0, 53.13, 90, 180].map((n, i) => (
                <button key={n} onClick={() => set(n)}>
                  {i === 1 ? "穿过样本" : n + "°"}
                </button>
              ))}
            </div>
            <div className="pc-read">
              重建坐标
              <b>
                ({(score * v.x).toFixed(2)}, {(score * v.y).toFixed(2)})
              </b>
            </div>
          </>
        ) : scale ? (
          <>
            <div className="pc-buttons">
              {["米 / 米", "厘米 / 米", "再标准化"].map((s, i) => (
                <button key={s} aria-pressed={i === unit} onClick={() => change(i)}>
                  {s}
                </button>
              ))}
            </div>
            <div className="pc-read">
              PC1 角度<b>{angle.toFixed(2)}°</b>
            </div>
            <div className="pc-read">
              解释方差比<b>{pct(f.major / f.total)}</b>
            </div>
            <div className="pc-read">
              横轴方差<b>{f.xx.toFixed(2)}</b>
            </div>
            <div className="pc-read">
              纵轴方差<b>{f.yy.toFixed(2)}</b>
            </div>
            <p>
              {
                [
                  "两列用相同单位记录。留意主轴倾角。",
                  "横坐标乘了 100，横轴方差就乘了 10,000。接近 100% 的读数经过了四舍五入。",
                  "每列减均值、除以各自的样本标准差。现在两个方向的边际方差都是 1。",
                ][unit]
              }
            </p>
          </>
        ) : (
          <>
            <div className="pc-read">
              {rebuild ? "完全压平的均方误差" : "投影方差占比"}
              <b>{rebuild ? mse.toFixed(3) : pct(variance / f.total)}</b>
            </div>
            {rebuild ? (
              <>
                <label className="pc-range">
                  压平点云
                  <input type="range" min="0" max="100" value={fold} onChange={(e) => move(+e.target.value)} />
                  <b>{fold}%</b>
                </label>
                <div className="pc-read">
                  当前平均平方位移<b>{(mse * (fold / 100) ** 2).toFixed(3)}</b>
                </div>
                <p>拖到 100% 看重建结果，再切换两根主轴。虚线保留了原来每个点的去向。</p>
              </>
            ) : (
              <Curve f={f} angle={angle} set={set} />
            )}
            <Modes f={f} set={set} />
          </>
        )}
        {!scale && <Angle angle={angle} set={set} />}
      </div>
    </div>
  );
}
function Lab() {
  const [type, choose] = useState(0),
    [extra, update] = useState<Point[]>([]),
    [pen, toggle] = useState(false),
    [angle, set] = useState(32);
  const f = fit([...sets[type], ...extra]);
  function reset(i: number) {
    choose(i);
    update([]);
    toggle(false);
    set(fit(sets[i]).angle);
  }
  return (
    <div className="pc pc-panel not-prose">
      <Workspace title="06 / PCA LAB" id="pc-lab">
        <div className="pc-grid">
          <div>
            <Diagram
              f={f}
              angle={angle}
              set={set}
              classes={type === 2}
              add={
                pen
                  ? (x, y) => {
                      if (extra.length < 40) update([...extra, { x, y }]);
                    }
                  : undefined
              }
            />
            {type === 2 && <Scores f={f} angle={angle} />}
            <Angle angle={angle} set={set} />
          </div>
          <div className="pc-tools">
            <div className="pc-buttons">
              {["斜点云", "圆环", "两类样本"].map((s, i) => (
                <button key={s} aria-pressed={i === type} onClick={() => reset(i)}>
                  {s}
                </button>
              ))}
            </div>
            <div className="pc-read">
              当前 / 最大方差占比
              <b>
                {pct(f.variance(angle) / f.total)} / {pct(f.major / f.total)}
              </b>
            </div>
            <Curve f={f} angle={angle} set={set} />
            <Modes f={f} set={set} />
            <div className="pc-buttons">
              <button aria-pressed={pen} onClick={() => toggle(!pen)}>
                {pen ? "结束添加" : "点按添样本"}
              </button>
              <button disabled={!extra.length} onClick={() => update(extra.slice(0, -1))}>
                撤销
              </button>
              <button onClick={() => reset(type)}>复位 ↺</button>
            </div>
            <p role="status">
              {pen
                ? extra.length === 40
                  ? "已添加 40 个点。可撤销或复位。"
                  : "点按圆内任意位置。每加一个点，图都会重新居中，必要时等比例缩放。"
                : extra.length
                  ? "已加入 " + extra.length + " 个点。试试重新对准 PC1，比较新方向。"
                  : f.tied
                    ? "两个特征值相等。曲线是水平的，每个方向都是最优解。"
                    : type === 2
                      ? "上下两排属于不同类别。把投影轴切到 PC2，看看哪根轴更容易区分类别。"
                      : "沿短轴方向添加几个点，观察最大值的位置和高度。"}
            </p>
          </div>
        </div>
      </Workspace>
    </div>
  );
}
export default function Essay({ id }: { id: number }) {
  if (id === 8) return <Arithmetic />;
  return id === 0 ? <Intro /> : id === 5 ? <Landscape /> : id === 6 ? <Lab /> : <Explore id={id} />;
}
