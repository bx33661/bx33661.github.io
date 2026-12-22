import { useState } from "react";
import { FigureFrame, Slider, Observation, Segmented, PredictFirst } from "@kit";
import { Chart, blue, orange, fmt, Stats, Lines } from "./Charts";
import { batchStats, gradients, reversal, replay, decayTrace } from "./model";

export function Sample() {
  const [selection, set] = useState([-3, 1]);
  const size = selection.length;
  const { bins, count, sd } = batchStats(size);
  const mean = selection.reduce((a, b) => a + b, 0) / size;
  const x = (v: number) => 280 + (v - 0.5) * 68;
  return (
    <FigureFrame
      id="opt-sample"
      className="op"
      number="01 / SGD"
      title="八个样本，会投出多少种方向？"
      caption="每颗圆点代表一种等概率抽法。橙色圈出当前均值所在的一列；竖线是完整梯度。"
    >
      <Chart label={`抽取 ${size} 个样本，共 ${count} 种组合。当前梯度 ${fmt(mean)}，总体梯度 0.5。`} height={222}>
        <path d="M30 170H530M280 33V173" stroke={blue} strokeDasharray="3 4" />
        <text x="280" y="24" textAnchor="middle">
          μ = 0.5
        </text>
        {gradients.map((g) => (
          <text x={x(g)} y="202" key={g} textAnchor="middle">
            {g}
          </text>
        ))}
        {bins.map(([g, n]) => (
          <g key={g}>
            {Array.from({ length: n }, (_, i) => (
              <circle key={i} cx={x(g)} cy={161 - i * 14} r="5.6" fill={g === mean ? orange : blue} />
            ))}
            {g === mean && (
              <rect x={x(g) - 8} width="16" y={166 - n * 14} height={n * 14 + 4} rx="8" stroke={orange} fill="none" />
            )}
          </g>
        ))}
      </Chart>
      <Stats
        rows={[
          [`批量 B = ${size}`, `${count} 种`],
          ["批梯度", fmt(mean, 2)],
          ["标准差", fmt(sd)],
        ]}
      />
      <div className="op-picks" role="group" aria-label="点选样本梯度">
        {gradients.map((g) => (
          <button
            type="button"
            key={g}
            disabled={size === 1 && mean === g}
            aria-pressed={selection.includes(g)}
            onClick={() => set(selection.includes(g) ? selection.filter((n) => n !== g) : [...selection, g])}
          >
            {g > 0 ? "+" : ""}
            {g}
          </button>
        ))}
      </div>
      <div className="op-actions">
        <button type="button" onClick={() => set([-3, 1])}>
          恢复初始
        </button>
        <button type="button" onClick={() => set(gradients)}>
          选择全部
        </button>
      </div>
      <Observation label="η = 0.10">
        本步位移 {fmt(-0.1 * mean)}。
        {mean < 0
          ? "这次抽样让参数往相反方向走。"
          : mean === 0
            ? "样本刚好抵消，虽然总体梯度仍非零。"
            : size === 8
              ? "没有抽样噪声了。"
              : "这次方向和全批量一致。"}{" "}
        点选数字来增删样本。
      </Observation>
    </FigureFrame>
  );
}

export function Memory() {
  const [gs, set] = useState<number[]>(reversal);
  const [b, setB] = useState(0.9);
  const [t, setT] = useState(9);
  const steps = replay(gs, "Momentum", { lr: 0.1, b1: b });
  const row = steps[t - 1];
  const x = (i: number) => 40 + i * 32,
    y = (n: number) => 111 - n * 73;
  return (
    <FigureFrame
      id="opt-memory"
      className="op"
      number="02 / MOMENTUM"
      title="改变过去的符号，看看今天往哪走"
      caption="竖条是每次输入的梯度，折线是未校正的一阶矩。点按下方正负号可以重写这段历史。"
    >
      <Chart
        label={`第 ${t} 步梯度 ${row.g}，一阶矩 ${fmt(row.m, 5)}`}
        height={223}
        inspect={(px) => setT(1 + Math.max(0, Math.min(15, Math.round((px - 40) / 32))))}
      >
        <path d="M22 38H538M22 184H538" stroke="var(--ik-line-strong)" strokeDasharray="3 6" />
        <path d="M22 111H538" stroke="var(--ik-line-strong)" />
        {steps.map(({ g }, i) => (
          <rect
            key={i}
            x={x(i) - 9}
            y={Math.min(y(g), 111)}
            width="18"
            height="73"
            rx="3"
            fill={g > 0 ? blue : orange}
            opacity={i < t ? 0.39 : 0.13}
          />
        ))}
        <path d={`M${x(t - 1)} 21V196`} stroke="var(--ik-ink-muted)" strokeDasharray="4 3" />
        <path
          d={"M" + steps.map(({ m }, i) => x(i) + "," + y(m).toFixed(3)).join("L")}
          stroke="var(--ik-ink)"
          fill="none"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx={x(t - 1)} cy={y(row.m)} r="7.5" fill={orange} stroke="var(--ik-paper)" strokeWidth="3" />
        {[1, 4, 8, 12, 16].map((i) => (
          <text key={i} x={x(i - 1)} y="213" textAnchor="middle">
            {i}
          </text>
        ))}
      </Chart>
      <div className="op-picks op-signs">
        {gs.map((g, i) => (
          <button
            type="button"
            key={i}
            aria-label={`反转第 ${i + 1} 步梯度，当前 ${g}`}
            aria-current={i === t - 1 ? "step" : undefined}
            onClick={() => {
              set(gs.map((s, j) => (j === i ? -s : s)));
              setT(i + 1);
            }}
          >
            {g > 0 ? "+" : "−"}
          </button>
        ))}
      </div>
      <Stats
        rows={[
          ["旧记忆 βm", fmt(b * (steps[t - 2]?.m ?? 0), 4)],
          ["新输入", fmt((1 - b) * row.g, 4)],
          ["合计 m", fmt(row.m, 4)],
        ]}
      />
      <div className="op-controls">
        <Slider label="读到第几步" min={1} max={16} value={t} onChange={setT} />
        <Slider
          label="记忆系数 β"
          min={0}
          max={0.99}
          step={0.01}
          value={b}
          onChange={setB}
          format={(v) => v.toFixed(2)}
        />
      </div>
      <div className="op-actions">
        <button
          type="button"
          onClick={() => {
            set(reversal);
            setB(0.9);
            setT(9);
          }}
        >
          恢复封面输入
        </button>
        <button type="button" onClick={() => setB(0)}>
          忘掉过去
        </button>
      </div>
      <Observation>
        位移 {fmt(row.delta, 5)}。
        {row.m === 0
          ? "新旧信息恰好抵消。"
          : row.m * row.g < 0
            ? "旧记忆仍占上风，位移和当前梯度同号。"
            : "方向与普通 SGD 一致。"}
      </Observation>
    </FigureFrame>
  );
}

export function Scale() {
  const [pulse, set] = useState(8);
  const [beta, setBeta] = useState(0.9);
  const [step, seek] = useState(12);
  const gs = Array.from({ length: 32 }, (_, i) => (i === 4 ? pulse : 1));
  const run = (method: "AdaGrad" | "RMSProp") =>
    replay(gs, method, { lr: 0.1, b2: beta }).map((s) => Math.abs(s.delta));
  const a = run("AdaGrad"),
    r = run("RMSProp");
  return (
    <FigureFrame
      id="opt-scale"
      className="op"
      number="03 / ADAPTIVE STEPS"
      title="一次尖峰，多久才会被忘记？"
      caption="在图中横向拖动，查看每次更新的实际步幅 |Δθ|。除第 5 步外，梯度都为 +1。η = 0.1，RMSProp 不做偏差校正。"
    >
      <Lines
        seek={seek}
        names={["AdaGrad", "RMSProp"]}
        lines={[a, r]}
        at={step}
        first={1}
        min={0}
        max={Math.ceil(Math.max(...r) * 10) / 10}
        label="第 5 步后 AdaGrad 步幅持续缩小，RMSProp 的变化取决于历史平方均值"
      />
      <Stats
        rows={[
          ["当前梯度", gs[step - 1]],
          ["AdaGrad", fmt(a[step - 1], 4)],
          ["RMSProp", fmt(r[step - 1], 4)],
        ]}
      />
      <Slider label="观察步数" value={step} min={1} max={32} onChange={seek} />
      <div className="op-controls">
        <Slider label="第 5 步梯度" value={pulse} min={1} max={16} onChange={set} defaultValue={8} />
        <Slider
          label="平方记忆 ρ"
          value={beta}
          min={0.5}
          max={0.98}
          step={0.01}
          onChange={setBeta}
          defaultValue={0.9}
        />
      </div>
      <Observation>
        {step < 5
          ? "尖峰尚未发生。"
          : `与第 5 步也输入 1 相比，尖峰给平方和多留下 ${pulse ** 2 - 1}；给移动平均多留下 ${fmt((pulse ** 2 - 1) * (1 - beta) * beta ** (step - 5), 4)}。`}
      </Observation>
    </FigureFrame>
  );
}

export function Adam() {
  const [t, seek] = useState(1);
  const [second, set] = useState(-1);
  const [correct, toggle] = useState(true);
  const rows = replay([2, second, 0], "Adam", { lr: 0.1, correct });
  const r = rows[t - 1];
  return (
    <FigureFrame
      id="opt-adam"
      className="op"
      number="04 / ADAM"
      title="拆开分子和分母，手算三次更新"
      caption="从 θ₀ = 0 出发。η = 0.1，β₁ = 0.9，β₂ = 0.999，ε = 10⁻⁸。切换校正会从起点重算。"
    >
      <PredictFirst
        question="若第二步 g = −1，打开校正后，参数会怎样？"
        options={["增大", "不变", "继续减小"]}
        answerIndex={2}
        onVerify={() => {
          seek(2);
          toggle(true);
          set(-1);
        }}
        explanation="第一步留下的 0.18 比新来的 −0.10 大。分子仍为正，更新量仍为负。"
      />
      <div className="op-steps">
        {rows.map((s) => (
          <button type="button" key={s.t} aria-pressed={t === s.t} onClick={() => seek(s.t)}>
            第 {s.t} 步<span>g = {s.g}</span>
          </button>
        ))}
      </div>
      <div className="op-fraction">
        <div>
          <span>一阶矩 m</span>
          <b>{fmt(r.m, 6)}</b>
        </div>
        <div>
          <span>二阶矩 v</span>
          <b>{fmt(r.v, 6)}</b>
        </div>
        <div>
          <span>{correct ? "校正后 m̂" : "原值 m"}</span>
          <b>{fmt(r.numerator, 5)}</b>
        </div>
        <div>
          <span>{correct ? "校正后 √v̂ + ε" : "√v + ε"}</span>
          <b>{fmt(r.denominator, 5)}</b>
        </div>
        <output>
          −0.1 × {fmt(r.numerator, 4)} / {fmt(r.denominator, 4)}
          <strong>Δθ ≈ {fmt(r.delta, 5)}</strong>
        </output>
      </div>
      <div className="op-controls">
        <Slider
          label="第二步梯度"
          min={-4}
          max={2}
          step={0.1}
          value={second}
          onChange={(g) => {
            set(g);
            seek(2);
          }}
        />
        <Segmented
          label="偏差校正"
          options={[
            { value: "on", label: "开启" },
            { value: "off", label: "关闭" },
          ]}
          value={correct ? "on" : "off"}
          onChange={(v) => toggle(v === "on")}
        />
      </div>
      <Observation label="参数">
        θ 从 {fmt(rows[t - 2]?.w ?? 0, 5)} 到 {fmt(r.w, 5)}。
        {t === 3
          ? "本步没有新信号，但旧的一阶矩仍按 0.9 衰减。"
          : t === 1
            ? "比较两种校正设置下的首步。"
            : "把梯度调到 −1.8，观察分子过零。"}
      </Observation>
    </FigureFrame>
  );
}

export function Decay() {
  const [lambda, set] = useState(0.1);
  const [w, start] = useState(1);
  const [t, seek] = useState(1);
  const a = decayTrace(w, lambda, "l2"),
    b = decayTrace(w, lambda, "decay");
  return (
    <FigureFrame
      id="opt-decay"
      className="op"
      number="05 / ADAMW"
      title="关掉数据梯度，只留下正则化"
      caption="横轴为更新步，纵轴为参数 θ。两边从零状态出发，都显式传入零数据梯度，η = 0.1。"
    >
      <Lines
        seek={seek}
        names={["Adam + L2", "AdamW"]}
        lines={[a, b]}
        min={-0.5}
        max={w + 0.1}
        at={t}
        label="L2 的梯度进入矩估计，而 AdamW 直接按比例收缩"
      />
      <Stats
        rows={[
          ["Adam + L2", fmt(a[t], 4)],
          ["AdamW", fmt(b[t], 4)],
          ["AdamW 保留", fmt((b[t] / w) * 100, 1) + "%"],
        ]}
      />
      <Slider label="观察步数" min={0} max={20} value={t} onChange={seek} />
      <div className="op-controls">
        <Slider label="初值 θ₀" value={w} min={0.2} max={2} step={0.1} onChange={start} defaultValue={1} />
        <Slider label="衰减 λ" value={lambda} min={0} max={0.5} step={0.01} onChange={set} defaultValue={0.1} />
      </div>
      <Observation>
        首步分别减去 {fmt(w - a[1], 5)} 和 {fmt(w - b[1], 5)}。
        {lambda === 0 ? "没有正则项，两种算法都留在起点。" : "试着把初值翻倍，哪一项也翻倍了？"}
      </Observation>
    </FigureFrame>
  );
}
