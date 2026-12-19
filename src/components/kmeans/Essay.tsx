import { useEffect, useRef, useState } from "react";
import { frame, solve, silhouettes, initialize, colors, samples, d2, type Point } from "./model";
import { MapView, letter } from "./Map";
import { Run, Range, Plot, Counts, cost, town } from "./Lab";
import { Audit, Trials } from "./Audit";
import "./essay.css";
const titles = ["最近邻", "均值", "迭代", "初始化", "选择 K", "失效边界", "实验室"];
const codes = ["DISTANCE", "CENTROID", "LLOYD", "SEEDING", "ELBOW", "LIMITS", "PLAYGROUND"];
const icons = [
  "M5 16H27M16 3V29M5 13a3 3 0 1 0 .1 0M27 13a3 3 0 1 0 .1 0",
  "M4 25L16 4 28 25ZM16 4V18L4 25M16 18L28 25",
  "M4 15a12 12 0 0 1 21-7l3 4m0-8v8h-8M28 17A12 12 0 0 1 7 24l-3-4m0 8v-8h8",
  "M5 8h6m-3-3v6m12 8h9m-4.5-4.5v9M5 25h4m-2-2v4M22 5h4m-2-2v4",
  "M4 3V28H30M8 6L13 16 19 22 29 24",
  "M16 3a13 13 0 1 0 .01 0M16 10a6 6 0 1 0 .01 0",
  "M10 3H22M13 3V12L5 27H27L19 12V3M11 18H21",
];
function Icon({ i }: { i: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="30"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[i]} />
    </svg>
  );
}
const prompts = [
  [
    ["先盯住圈里的住户", "拖动 A 站，或者用滑杆把它向右推。实线指向最近的站。哪一刻，住户会改去 A 站？"],
    [
      "让两座站一样远",
      "先看虚线，再把 A 往左挪一点。两站间的垂直平分线划出了边界。两边一样远时，本图把住户分给编号靠前的站。",
    ],
  ],
  [
    [
      "把站放在最中间？",
      "三户人家住在同一条街的 1、2、9 公里处。先试 2 公里：两户很近，可第三户要走 7 公里。那一项平方后就有 49。",
    ],
    ["找曲线的最低点", "把站移到 4 公里，或拖到两旁。每离开均值 1 公里，总平方误差就多 3 平方公里。"],
  ],
  [
    [
      "先按最近距离分组",
      "灰色虚线是当前边界。点击下一步，看看哪些东西动了：住户的颜色没变，每座站却搬到了自己这组的均值。",
    ],
    ["把地图重新切一次", "更新中心时暂时隐藏边界，因为住户还保留上一步的归属。再走一步，新边界出现，住户可以换站。"],
    [
      "什么时候停？",
      "按播放，直到没有住户换组。路径上的空心小圆是旧站址。拖动时间轴，回看哪一步把橙色站从左边带到了右边。",
    ],
  ],
  [
    [
      "给同一张地图两个起点",
      "两次都运行到分组稳定，比较图旁的误差。切换起点与终点，看哪一次把两座站挤到了同一片街区。",
    ],
    [
      "换种挑起点的方式",
      "K-means++ 优先照顾离已有站点远的住户。这里固定第一座站，比较两种抽法。试试换一组随机数，哪一种总是赢？",
    ],
  ],
  [
    ["从一座站开始", "点曲线上的圆，或改变 K。每个 K 都用 12 组起点试算，取其中最小的误差。留意从 2 增至 3 时的落差。"],
    [
      "再加一座值不值？",
      "从 3 调到 4，再调到 5。收益还在，但已经变小。算法能报出省下多少平方距离，不能告诉你建站预算。",
    ],
  ],
  [
    ["两个圈，为什么切成两半？", "把两座站拖到圆心与外圈，试着让一个中心收下整条内环。两个中心只能划出一道直线。"],
    [
      "三个点能拉动一座站吗？",
      "切换远端的三个样本。观察下方质心的位移和误差。远处的点在平方距离里比肉眼看上去更有分量。",
    ],
  ],
];
const quiz = [
  ["两站等距，换站会改变 J 吗？", "会", "不会", 1, "两项距离相等，平方也相等。"],
  ["加一户住在 12 公里处，新均值是？", "6 公里", "4 公里", 0, "(1 + 2 + 9 + 12) ÷ 4 = 6。"],
  ["哪一步允许住户改变归属？", "更新中心", "重新分配", 1, "更新时固定分组，分配时固定中心。"],
  ["分组稳定就一定是全局最优吗？", "是", "否", 1, "不同初值可能走进不同的局部解。"],
  ["能直接选误差最小的 K 吗？", "不宜", "当然", 0, "样本各自成簇时，误差甚至可以为零。"],
  ["把迭代次数翻倍能分开同心圆吗？", "不能", "能", 0, "两个欧氏质心的分界仍是一条直线。"],
] as const;
const initial = [
  { x: 115, y: 113 },
  { x: 457, y: 87 },
  { x: 350, y: 256 },
];
function useStations(c: Point[]) {
  const [sites, set] = useState(c);
  return {
    sites,
    move: (i: number, p: Point) => set((old) => old.map((v, j) => (i === j ? p : v))),
    reset: () => set(c),
  };
}
function Hero() {
  const { sites, move, reset } = useStations(initial);
  const f = frame(town, sites);
  return (
    <div className="km km-intro not-prose">
      <div className="km-cover">
        <div className="km-ticket">
          <span>PLATE 01　/　VORONOI</span>
          <span>J = {cost(f.cost)} km²</span>
        </div>
        <MapView points={town} state={f} move={move} terrain hero />
        <div className="km-legend">
          <Counts f={f} />
          <button onClick={reset}>复位 ↺</button>
        </div>
      </div>
      <nav aria-label="实验路线">
        {titles.map((t, i) => (
          <a key={i} href={"#km-" + (i === 6 ? "lab" : i + 1)}>
            <Icon i={i} />
            <span>
              <small>0{i + 1}　</small>
              {t}
            </span>
          </a>
        ))}
      </nav>
      <div className="km-ticket">
        <span>FIELD NOTES　/　06 章　·　13 步</span>
        <span>● 住户　◎ 站点　┈ 服务边界</span>
      </div>
    </div>
  );
}
function Border({ stage }: { stage: number }) {
  const { sites, move } = useStations([
    { x: stage ? 180 : 75, y: 180 },
    { x: 420, y: 180 },
  ]);
  const p = { x: 300, y: 180 },
    points = [...town, p],
    f = frame(points, sites);
  return (
    <>
      <MapView state={f} points={points} probe={144} move={move} />
      <div className="km-status">
        {sites.map((v, i) => (
          <span key={i}>
            到 {letter(i)}　{cost(Math.sqrt(d2(v, p)) / 60)} km
          </span>
        ))}
        <b>→ {letter(f.labels[144])}</b>
      </div>
      <Range
        label="A 的横向位置 %"
        value={Math.round(sites[0].x / 6)}
        min={3}
        max={97}
        set={(v) => move(0, { x: v * 6, y: sites[0].y })}
      />
    </>
  );
}
function Mean({ stage }: { stage: number }) {
  const [v, set] = useState(stage ? 40 : 20),
    x = v / 10;
  const homes = [1, 2, 9],
    terms = homes.map((h) => (h - x) ** 2);
  const X = (n: number) => 40 + 48 * n,
    Y = (n: number) => 238 - 1.42 * homes.reduce((sum, h) => sum + (h - n) ** 2, 0);
  return (
    <>
      <svg viewBox="0 0 560 340" className="km-graph">
        {[0, 2, 4, 6, 8, 10].map((n) => (
          <g key={n}>
            <path d={`M${X(n)} 32V240`} stroke="currentColor" opacity=".12" />
            <text x={X(n)} y="261" textAnchor="middle">
              {n}
            </text>
          </g>
        ))}
        <text x="36" y="25">
          J / km²
        </text>
        <polyline
          points={Array.from({ length: 101 }, (_, i) => X(i / 10) + "," + Y(i / 10)).join(" ")}
          fill="none"
          stroke="var(--km-accent)"
          strokeWidth="3"
        />
        <path d={`M${X(x)} ${Y(x)}V292`} stroke={colors[1]} strokeDasharray="4 4" />
        <circle r="7" fill={colors[1]} cx={X(x)} cy={Y(x)} />
        <path d="M40 296H520" stroke="currentColor" />
        {homes.map((n, i) => (
          <g key={n}>
            <circle r="6" fill="var(--km-accent)" cx={X(n)} cy="296" />
            <text x={X(n)} y="323" textAnchor="middle">
              {homes[i]}
            </text>
          </g>
        ))}
        <path d={`M${X(x) - 9} 275h18l-9 15Z`} fill={colors[1]} />
      </svg>
      <div className="km-status">
        <span>{terms.map(cost).join(" + ")}</span>
        <b>J = {cost(terms.reduce((a, b) => a + b))}</b>
      </div>
      <label className="km-slider">
        站址
        <input type="range" min="0" max="100" value={v} onChange={(e) => set(+e.target.value)} />
        <b>{x.toFixed(1)} km</b>
      </label>
    </>
  );
}
function Compare({ stage }: { stage: number }) {
  const [seed, set] = useState(2),
    [end, toggle] = useState(!stage);
  const runs = [false, true].map((plus) => solve(town, initialize(town, 3, seed, plus)));
  return (
    <>
      <div className="km-row">
        <button aria-pressed={!end} onClick={() => toggle(false)}>
          起点
        </button>
        <button aria-pressed={end} onClick={() => toggle(true)}>
          终点
        </button>
        <button onClick={() => set(seed + 1)}>换一组 ↻</button>
        {seed !== 2 && <button onClick={() => set(2)}>回到种子 2</button>}
        <small>SEED {seed}</small>
      </div>
      {runs.map((r, i) => {
        const f = r[end ? r.length - 1 : 0];
        return (
          <div className="km-compare" key={i}>
            <MapView points={town} state={f} paths={end ? r : []} />
            <div>
              <strong>{i ? "K-means++" : "随机选点"}</strong>
              <div>J = {cost(f.cost)}</div>
              <small>{stage && i ? "按 D² 抽样" : end ? (r.length - 1) / 2 + " 轮" : "未迭代"}</small>
            </div>
          </div>
        );
      })}
    </>
  );
}
const best = colors.map(
  (_, i) =>
    Array.from({ length: 12 }, (_, seed) => solve(town, initialize(town, i + 1, seed + 1, true)).at(-1)!).sort(
      (a, b) => a.cost - b.cost,
    )[0],
);
const quality = best.map((f) => silhouettes(town, f));
function Elbow({ stage }: { stage: number }) {
  const [k, set] = useState(stage ? 4 : 1);
  return (
    <>
      <MapView points={town} state={best[k - 1]} />
      <Plot values={best.map((f) => f.cost)} chosen={k - 1} change={(i) => set(i + 1)} elbow />
      <div className="km-status">
        <b>J = {cost(best[k - 1].cost)}</b>
        {k > 1 ? "比上一个 K 少 " + cost(best[k - 2].cost - best[k - 1].cost) : "基线"}
      </div>
      <div className="km-status km-quality">
        平均轮廓系数 <b>{quality[k - 1]?.mean.toFixed(3) ?? "单簇无定义"}</b>
      </div>
      <Range label="簇数 K" min={1} max={8} value={k} set={set} />
    </>
  );
}
function Limits({ stage }: { stage: number }) {
  const { sites, move, reset } = useStations([
    { x: 215, y: 95 },
    { x: 385, y: 265 },
  ]);
  const [far, set] = useState(true);
  const points = stage ? (far ? samples(3) : town.slice(0, -3)) : samples(2);
  const path = solve(points, initial),
    f = stage ? path.at(-1)! : frame(points, sites);
  return (
    <>
      <MapView points={points} state={f} move={stage ? undefined : move} paths={stage ? path : []} />
      <div className="km-status">
        <b>J = {cost(f.cost)}</b>
        {stage ? (
          <button aria-pressed={far} onClick={() => set(!far)}>
            {far ? "移除远端三点" : "加回远端三点"}
          </button>
        ) : (
          <button onClick={reset}>复位 ↺</button>
        )}
      </div>
      <Counts f={f} />
    </>
  );
}
const views = [
  Border,
  Mean,
  ({ stage }: { stage: number }) => <Run initial={[0, 1, 4][stage]} />,
  Compare,
  Elbow,
  Limits,
];
function Story({ i }: { i: number }) {
  const [stage, set] = useState(0),
    [ans, answer] = useState(-1);
  const pinned = useRef(false);
  const rail = useRef<HTMLDivElement>(null),
    rows = prompts[i],
    check = quiz[i],
    View = views[i];
  useEffect(() => {
    const el = rail.current!;
    function sync() {
      if (pinned.current || innerWidth < 930 || innerHeight < 780) return;
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) return;
      const ds = Array.from(el.children, (e) => {
        const b = e.getBoundingClientRect();
        return Math.abs(b.top + b.height / 2 - innerHeight * 0.5);
      });
      set(ds.indexOf(Math.min(...ds)));
    }
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);
  function go(j: number) {
    pinned.current = false;
    set(j);
    if (innerWidth >= 930 && innerHeight >= 780)
      rail.current?.children[j].scrollIntoView({ block: "center", behavior: "instant" });
  }
  return (
    <section className="km km-chapter not-prose" id={"km-" + (i + 1)}>
      <div className="km-story vx-scrolly-act">
        <div ref={rail} className="km-rail">
          {rows.map(([title, copy], j) => (
            <div key={j} data-on={j === stage}>
              <button onClick={() => go(j)}>
                <small>
                  STEP　0{j + 1} / {codes[i]}
                </small>
                {title}
              </button>
              <p>{copy}</p>
            </div>
          ))}
        </div>
        <div className="km-board">
          <header>
            <Icon i={i} />
            <small>
              0{i + 1}　/　{codes[i]}
            </small>
            {rows.map(([t], j) => (
              <button key={j} aria-pressed={stage === j} title={t} aria-label={t} onClick={() => go(j)}>
                0{j + 1}
              </button>
            ))}
          </header>
          <div
            className={"km-fig km-fig" + i}
            onPointerDownCapture={() => (pinned.current = true)}
            onKeyDownCapture={() => (pinned.current = true)}
          >
            <View key={stage} stage={stage} />
          </div>
        </div>
      </div>
      <div className="km-quiz">
        <small>CHECK　/　0{i + 1}</small>
        <strong>{check[0]}</strong>
        {[0, 1].map((j) => (
          <button key={j} aria-pressed={j === ans} onClick={() => answer(j)}>
            {check[j + 1]}
          </button>
        ))}
        <div aria-live="polite">{ans >= 0 && (ans === check[3] ? "答对了。" : "再想想。") + check[4]}</div>
      </div>
    </section>
  );
}
export default function Essay({ id }: { id: number }) {
  if (id === 8) return <Audit />;
  if (id === 9) return <Trials />;
  return !id ? <Hero /> : id === 7 ? <Run lab /> : <Story i={id - 1} />;
}
