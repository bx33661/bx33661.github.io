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
        x: [38, 166, 325, 482, 612][l] + Math.sin(t * 1.6 + l * 1.65) * (l === 0 || l === 4 ? 0 : 28),
        y: [198, 196, 203, 196, 194][l] + t * [52, 111, 144, 111, 0][l],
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
            <stop stopColor="#008e98" />
            <stop offset=".49" stopColor="#215ddb" />
            <stop offset="1" stopColor="#7653ba" />
          </linearGradient>
          <radialGradient id="nw-orb" cx=".32" cy=".25" r=".82">
            <stop stopColor="#ffdf9d" />
            <stop offset=".52" stopColor="#ff913d" />
            <stop offset="1" stopColor="#d64310" />
          </radialGradient>
        </defs>
        <g className="nw-legend">
          {["X", "H₁", "H₂", "H₃", "P"].map((name, k) => (
            <g key={name}>
              <path
                d={`M${[38, 166, 325, 482, 612][k]} 38v325`}
                stroke="currentColor"
                opacity=".21"
                strokeDasharray="2 5"
              />
              <text x={[38, 166, 325, 482, 612][k]} y="22" textAnchor="middle">
                {name}
              </text>
            </g>
          ))}
        </g>
        <g fill="none" stroke="url(#nw-ink)" opacity=".15">
          {Array.from({ length: 48 }, (_, i) => {
            const k = i / 47;
            return (
              <path
                key={i}
                strokeWidth=".8"
                d={`M 5 ${215 - k * 41} C 170 ${-220 + 825 * k} 224 ${548 - 650 * k} 344 ${198 + 143 * Math.sin(k * 6.28)} C 450 ${228 + 145 * Math.sin(k * 6.28)} 530 ${-50 + 510 * k} 645 ${177 + k * 34}`}
              />
            );
          })}
        </g>
        {[false, true].map((active) => (
          <g key={String(active)} fill="none">
            {net.map((layer, l) =>
              layer.map((w, i) =>
                points[l].map(({ x, y }, j) => {
                  if ((pick[l] === j && pick[l + 1] === i) !== active) return null;
                  const b = points[l + 1][i];
                  const strength = Math.abs(back ? grad[l][i][j] * 5 : w[j] * a[l][j]);
                  const d = `M${x} ${y} C${x + 84} ${y + 10 * Math.sin(i)} ${b.x - 84} ${b.y - 12 * Math.cos(j)} ${b.x} ${b.y}`;
                  return (
                    <g key={l + "-" + i + "-" + j}>
                      <path
                        d={d}
                        stroke={active ? "#ef6320" : ["#008f99", "#0876c3", "#4753b6", "#7551ae"][l]}
                        opacity={active ? 1 : Math.min(0.66, 0.125 + strength * 0.75)}
                        strokeWidth={active ? 4.5 : 1.12}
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
                <circle cx={x} cy={y} r={r + 2} fill="var(--nn-bg)" opacity=".85" />
                <circle cx={x} cy={y} r={r} fill={hot ? "url(#nw-orb)" : a[l][i] > 0 ? "#148e94" : "#4359ad"} />
                {hot && <circle cx={x} cy={y} r="15" fill="none" stroke="#f67a31" strokeWidth="1.25" />}
              </g>
            );
          }),
        )}
        <text x="26" y="117">
          x₁
        </text>
        <text x="26" y="289">
          x₂
        </text>
        <text x="639" y="136" textAnchor="end">
          p = {p.toFixed(3)}
        </text>
        <g className="nw-legend">
          <text x="6" y="385">
            {back ? "← BACKWARD" : "FORWARD →"}
          </text>
          <text x="644" y="385" textAnchor="end">
            {back ? "∂L/∂w" : "a · w"} = {(back ? grad[3][0][pick[3]] : net[3][0][pick[3]] * a[3][pick[3]]).toFixed(4)}
          </text>
        </g>
      </svg>
      <div>
        <div className="nw-switch">
          {["前向传播", "反向传播"].map((v, i) => (
            <button key={v} aria-pressed={back === Boolean(i)} onClick={() => flip(Boolean(i))}>
              {v}
            </button>
          ))}
        </div>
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
        <span>2 → 12 → 12 → 12 → 1　 /　 全连接网络</span>
        <span>
          ● 正激活　<span style={{ color: "#6873d4" }}>● 负激活</span>　<span className="nw-orange">━ 选中路径</span>
        </span>
      </footer>
    </div>
  );
}
const stories = [
  [
    [
      "最多能判对几个？",
      "底色是预测，圆点是标签。初始偏置为 −0.7，有三个点落在同色区域。转动分界线，能不能再救回最后一个点？",
    ],
    ["把整条线平移", "保持你刚才选的两个权重，只改偏置。试着让两个橙点都判对，再看两颗蓝点能否同时留在另一侧。"],
  ],
  [
    ["在零点折一下", "左右拖动输入。ReLU 把负数变成零，正数原样通过。橙线的斜率告诉你，一点小变化能传过去多少。"],
    ["信号怎么变弱了？", "切到 tanh 的右端。把输入从 3 推到 4，输出几乎不动。反向走时，梯度也会乘上这段接近零的斜率。"],
  ],
  [
    [
      "先算两个隐藏节点",
      "两条路共用输入 (1, −1)。初始时，上路做减法，下路做加法。试试选下路，改动 w₂₁，哪个节点仍然保持原值？",
    ],
    ["让两条路汇合", "输出层用上路减下路。把下路的权重调到 1.5，两个隐藏值就会相等。此时预测是多少？"],
    [
      "把预测交给裁判",
      "按「恢复初值」，橙色概率为 68.17%。模型猜对了，损失却仍有 0.3832。记住这个数，第五节我们会试着把它降下来。",
    ],
  ],
  [
    [
      "如果正确答案是橙色",
      "沿曲线拖动概率。0.51 和 0.99 都猜对了，但前者的损失更大。把概率拉到左端，看看自信地猜错有多贵。",
    ],
    [
      "同一个预测，换个答案",
      "保持刚才的概率，把正确答案换成蓝色。曲线左右翻转了，因为这次奖励的是 1 − p。看输出分数的梯度是否也换了方向。",
    ],
  ],
  [
    [
      "先问输出层",
      "按「恢复初值」。橙色是 1，预测约为 0.6817。相减得到 −0.3183，说明增加输出分数可以降低损失。两条路应该一起增大吗？",
    ],
    ["回到第一条边", "点「下路」，再逐个点击四个因子。是哪一项翻转了符号？哪一项让激活为零的下路反而传回更强的信号？"],
    [
      "一起向下走一步",
      "学习率固定为 0.2。先选「只改这条边」，再选「全部参数」。两次都从同一组旧参数出发。比较两次损失，差额能算在这条边头上吗？",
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
    [
      "用两次预测验算",
      "选中任意一个参数，往两边各挪 ε。橙色割线只用这两次预测，不看反向传播。试试激活为零的下路，分别选它的入边和出边。",
    ],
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
