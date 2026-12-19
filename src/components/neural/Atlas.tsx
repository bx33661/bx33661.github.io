import { useState, useRef, useEffect, type ReactNode } from "react";
import { init, forward, gradient } from "./model";
const chapters = ["分界线", "激活", "前向传播", "损失", "反向传播", "分叉", "验算", "实验室"];
const names = ["BOUNDARY", "ACTIVATION", "FORWARD", "LOSS", "BACKWARD", "BRANCHES", "GRADIENT CHECK", "LAB"];
const icons = [
  "M4 26L26 4M6 8h4m-2-2v4m12 11h5m-17-1h4m7-10h5",
  "M3 17H29M16 3V29M3 26C23 26 9 6 29 6",
  "M4 9H27l-5-5M4 16H24M4 23H27l-5 5",
  "M3 4Q16 49 29 4M16 8V26M13 8h6",
  "M28 9H5l5-5M28 16H8M28 23H5l5 5",
  "M3 16H10C16 16 16 5 23 5H29M10 16H29M10 16C16 16 16 27 23 27H29",
  "M3 5Q16 48 29 6M2 15L24 30M8 12V22M18 20V30",
  "M11 3H21M13 4V13L5 26Q4 29 8 29H24Q28 29 27 26L19 13V4M10 19H22M14 23h1M19 25h1",
];
function Icon({ id }: { id: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={icons[id - 1]} />
    </svg>
  );
}
const net = init(3, 12);
function Weave() {
  const [v, set] = useState(0.6),
    [back, flip] = useState(false);
  const { a, p } = forward(net, [v, -0.6], "tanh");
  const { grad } = gradient(net, [[v, -0.6, 1]], "tanh");
  const points = a.map((r, l) =>
    r.map((_, i) => {
      const t = r.length === 1 ? 0 : (2 * i) / (r.length - 1) - 1;
      return {
        x: [39, 168, 324, 480, 608][l] + Math.sin(t * 1.8 + l * 1.4) * (l === 0 || l === 4 ? 0 : 30),
        y: [188, 195, 184, 181, 182][l] + t * [48, 118, 146, 110, 0][l],
      };
    }),
  );
  const pick = [0, 0, 0, 0, 0];
  for (let l = 3; l >= 0; l--) {
    const weights = net[l][pick[l + 1]];
    const scores = a[l].map((x, j) => Math.abs(back ? grad[l][pick[l + 1]][j] : x * weights[j]));
    pick[l] = scores.indexOf(Math.max(...scores));
  }
  return (
    <div className="nw-art">
      <svg
        viewBox="0 0 650 390"
        role="img"
        aria-label="两项输入，三层各十二个隐藏节点，一个输出；橙线表示逐层选出的局部强连接。"
      >
        <defs>
          <linearGradient id="nw-ink">
            <stop stopColor="#20878a" />
            <stop offset=".5" stopColor="#3554af" />
            <stop offset="1" stopColor="#924e98" />
          </linearGradient>
        </defs>
        {Array.from({ length: 28 }, (_, i) => (
          <path
            key={i}
            d={`M20 ${328 + i * 0.6} C180 ${215 + i * 6} 410 ${465 - i * 7} 632 ${310 + i * 0.95}`}
            stroke="url(#nw-ink)"
            opacity=".18"
            strokeWidth=".75"
            fill="none"
          />
        ))}
        {[false, true].map((active) => (
          <g key={String(active)} fill="none">
            {net.map((layer, l) =>
              layer.map((w, i) =>
                points[l].map(({ x, y }, j) => {
                  if ((pick[l] === j && pick[l + 1] === i) !== active) return null;
                  const b = points[l + 1][i];
                  const strength = Math.abs(back ? grad[l][i][j] * 5 : w[j] * a[l][j]);
                  const d = `M${x} ${y} C${x + 78} ${y + 28 * Math.sin(l + i * 0.23)} ${b.x - 78} ${b.y - 30 * Math.cos(l + j * 0.24)} ${b.x} ${b.y}`;
                  return (
                    <g key={l + "-" + i + "-" + j}>
                      <path
                        d={d}
                        stroke={active ? "#f37a24" : "currentColor"}
                        opacity={active ? 1 : Math.min(0.48, 0.07 + strength * 0.43)}
                        strokeWidth={active ? 4 : 1.05}
                      />
                      {active && (
                        <path
                          d={d}
                          className="nw-pulse"
                          pathLength="1"
                          stroke="#fff6db"
                          strokeWidth="2.5"
                          style={{ animationDirection: back ? "reverse" : "normal", animationDelay: l * 0.16 + "s" }}
                        />
                      )}
                    </g>
                  );
                }),
              ),
            )}
          </g>
        ))}
        {points.map((layer, l) =>
          layer.map(({ x, y }, i) => {
            const hot = pick[l] === i;
            const r = hot ? 10 : 3 + Math.abs(a[l][i]) * 4;
            return (
              <g key={l + "-" + i}>
                <circle cx={x} cy={y} r={r + 3} fill="var(--nn-bg)" opacity=".85" />
                <circle cx={x} cy={y} r={r} fill={hot ? "#f37a24" : a[l][i] > 0 ? "#148e94" : "#4359ad"} />
                {hot && <circle cx={x} cy={y} r="3" fill="white" />}
              </g>
            );
          }),
        )}
        <text x="12" y="112">
          x₁
        </text>
        <text x="12" y="267">
          x₂
        </text>
        <text x="635" y="148" textAnchor="end">
          p = {p.toFixed(2)}
        </text>
      </svg>
      <div>
        <button onClick={() => flip(!back)}>{back ? "← 反向传播" : "前向传播 →"}</button>
        <label>
          输入 x₁
          <input
            aria-label="改变输入"
            type="range"
            min="-1"
            max="1"
            step=".01"
            value={v}
            onChange={(e) => set(+e.target.value)}
          />
          {v.toFixed(2)}
        </label>
      </div>
    </div>
  );
}
export function Atlas() {
  return (
    <div className="nn not-prose nw-map">
      <Weave />
      <nav aria-label="实验路线">
        {chapters.map((c, i) => (
          <a key={c} href={"#signal-" + (i + 1)}>
            <Icon id={i + 1} />
            <span>
              <small>0{i + 1}</small> {c}
            </span>
          </a>
        ))}
      </nav>
      <footer>
        <span>沿图探索　/　7 个关卡　/　16 步推演</span>
        <span>
          ● 正激活　<span style={{ color: "#6873d4" }}>● 负激活</span>　<span className="nw-orange">━ 局部强连接</span>
        </span>
      </footer>
    </div>
  );
}
const stories = [
  [
    ["最多能判对几个？", "拖动两个权重，让分界线转起来。底色是网络的猜测，圆点是正确答案。把颜色配对，试着拿到四分。"],
    [
      "把整条线平移",
      "两个权重保持不变，只改偏置。每救回一个角，看看对角的点发生了什么。两组点有同一个中心，一条直线分不开。",
    ],
  ],
  [
    ["在零点折一下", "左右拖动输入。ReLU 把负数变成零，正数原样通过。橙线的斜率告诉你，一点小变化能传过去多少。"],
    ["信号怎么变弱了？", "切到 tanh 的右端。把输入从 3 推到 4，输出几乎不动。反向走时，梯度也会乘上这段接近零的斜率。"],
  ],
  [
    [
      "先算两个隐藏节点",
      "输入是 1 和 −1。第一行权重是 0.5 和 −0.5，算出来的分数是 1。经过 tanh，变成 0.762。试着改第一条边，第二个节点会跟着变吗？",
    ],
    ["让两条路汇合", "输出层拿上面的数减去下面的数，再用 Sigmoid 压到 0 和 1 之间。橙色概率超过一半，这次猜对了。"],
    ["把预测交给裁判", "正确答案是橙色。概率越接近 1，代价越小。先记住损失值，等反向传播结束，再回来对照。"],
  ],
  [
    [
      "如果正确答案是橙色",
      "沿曲线拖动概率。0.51 和 0.99 都猜对了，但前者的损失更大。把概率拉到左端，看看自信地猜错有多贵。",
    ],
    ["同一个预测，换个答案", "现在真值是蓝色。模型仍报出 68% 的橙色概率。曲线左右翻转了，因为这次该奖励的是 1 − p。"],
  ],
  [
    ["先问输出层", "橙色是 1，预测只有 0.682。二者相减得到 −0.318。这是损失对输出分数的导数。沿橙色箭头倒着看。"],
    [
      "回到第一条边",
      "依次乘上输出权重、tanh 的斜率和输入值。拖动 w，留意梯度的大小。初值下，负梯度指向增大 w 的方向。",
    ],
    [
      "一起向下走一步",
      "保持旧权重算完整张网的梯度，再用学习率 0.2 同时更新。按「应用这一步」，比较更新前后的损失。反向传播负责算，梯度下降负责改。",
    ],
  ],
  [
    ["一个节点，两条去路", "上游信号 h 同时送到两个分支。先只看上路：权重乘以下游梯度，就是这条路对 h 的贡献。"],
    [
      "两股力量会抵消吗？",
      "下路的权重为负。把下路梯度调到 0.6，看两条路径的贡献相互抵消。此时上游收到零，不代表下面两条路都没信号。",
    ],
  ],
  [
    ["用两次预测验算", "把第一条权重分别往两边挪 ε，量出损失的高度差。两点间的割线就是一个独立的斜率估计。"],
    ["把两个点拉近", "缩小 ε，看数值结果逐渐逼近反传结果。继续缩小，浮点数舍入又可能让误差变大。"],
  ],
];
const checks = [
  ["增加偏置能把直线弯成圆吗？", "可以", "不能", 1, "偏置移动分界线，不能改变它的形状。"],
  ["tanh 进入饱和区，局部斜率接近多少？", "0", "1", 0, "切线越平，向前传递的微小变化就越弱。"],
  ["仅改变第一行权重会改变第二个隐藏节点吗？", "会", "不会", 1, "同层的两个节点分别读取自己的权重。"],
  ["真值为蓝，橙色概率越高，损失越……", "大", "小", 0, "蓝色的概率是 1 − p。"],
  ["哪一步真正改变了参数？", "反向传播", "梯度下降", 1, "求导和更新是两个独立步骤。"],
  ["两个分支传回 +0.3 和 −0.1，总和是？", "0.2", "0.4", 0, "贡献带符号相加，不能只看绝对值。"],
  ["检查单个权重，其他参数怎么办？", "一起改", "固定", 1, "只有保持其他参数不变，测到的才是偏导数。"],
] as const;
export function Story({ id, view }: { id: number; view: (s: number) => ReactNode }) {
  const [step, set] = useState(0),
    [ans, answer] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  const rows = stories[id - 1],
    check = checks[id - 1];
  useEffect(() => {
    const el = ref.current!;
    function read() {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight || innerWidth <= 840 || innerHeight < 740) return;
      const ds = Array.from(el.children, (c) => {
        const r = c.getBoundingClientRect();
        return Math.abs(r.top + r.height / 2 - innerHeight * 0.52);
      });
      set(ds.indexOf(Math.min(...ds)));
    }
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);
  function go(i: number) {
    set(i);
    if (innerWidth > 840 && innerHeight >= 740)
      ref.current?.children[i].scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
  }
  return (
    <section className="nn not-prose nw-chapter" id={"signal-" + id}>
      <div className="vx-scrolly-act nw-story">
        <div className="nw-board">
          <header>
            <Icon id={id} />
            <strong>
              0{id}　/　{names[id - 1]}
            </strong>
            {rows.map(([title], i) => (
              <button key={title} aria-label={title} aria-pressed={step === i} onClick={() => go(i)}>
                0{i + 1}
              </button>
            ))}
          </header>
          <div className="nw-stage">{view(step)}</div>
        </div>
        <div className="nw-rail" ref={ref}>
          {rows.map(([title, copy], i) => (
            <div key={title} data-on={step === i}>
              <button onClick={() => go(i)}>
                <small>
                  STEP　0{i + 1}　/　{names[id - 1]}
                </small>
                {title}
              </button>
              <p>{copy}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="nw-check">
        <small>CHECKPOINT　/　0{id}</small>
        <strong>{check[0]}</strong>
        {[0, 1].map((i) => (
          <button key={i} aria-pressed={i === ans} onClick={() => answer(i)}>
            {check[i + 1]}
          </button>
        ))}
        <div aria-live="polite">{ans >= 0 && (ans === check[3] ? "答对了。" : "再想想。") + check[4]}</div>
      </div>
    </section>
  );
}
