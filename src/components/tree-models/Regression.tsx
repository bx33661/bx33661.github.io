import { useMemo, useState } from "react";
import { avg, boost, fit, forest, homes, leaves, mse, predict, train, valid, type Model } from "./model";
import { blue, Branches, Buttons, FitPlot, fmt, gold, Lines, names, purple, red, Slider, usePlayer } from "./Charts";

const cuts = Array.from({ length: 93 }, (_, i) => 43 + i);
function stump(cut: number) {
  const left = train.filter((p) => p.x[0] <= cut),
    right = train.slice(left.length);
  const a = avg(left.map((p) => p.y)),
    b = avg(right.map((p) => p.y));
  const fn: Model = (x) => (x[0] <= cut ? a : b);
  return { fn, a, b, n: left.length, error: mse(train, fn) };
}
const losses = cuts.map((c) => stump(c).error);
const best = losses.indexOf(Math.min(...losses));
const mean = avg(train.map((r) => r.y)),
  flat = () => mean;
const root = fit(homes, { depth: 3 });
export function Split({ step }: { step: number }) {
  const [id, choose] = useState(27);
  const { k, seek, controls } = usePlayer(27, 92, 42);
  const cut = cuts[k],
    { fn, a, b, n, error } = stump(cut);
  const row = homes[id];
  if (step === 3)
    return (
      <>
        <Branches tree={root} row={row} limit={3} />
        <FitPlot rows={homes} selected={id} onSelect={choose} fn={(x) => predict(root, [x[0], ...row.x.slice(1)])} />
        <Slider name="房源编号" value={id + 1} max={48} onChange={(v) => choose(v - 1)} />
        <p>
          {row.x[0]}㎡ · {row.x[1]} 年 · 地铁 {row.x[2]} m ➝ 预测 <b>{fmt(predict(root, row.x))} 万</b>，实际 {row.y} 万
        </p>
      </>
    );
  return (
    <>
      <p>
        房价（万） / 面积（㎡）　<span style={{ color: red }}>┆ 残差</span>
      </p>
      <FitPlot
        fn={step ? fn : flat}
        errors
        cut={step ? cut : undefined}
        onCut={step ? (v) => seek(v - 43) : undefined}
      />
      {step === 0 ? (
        <div className="tm-stats">
          <span>
            房源 <b>48 套</b>
          </span>
          <span>
            均值 <b>{fmt(mean)} 万</b>
          </span>
          <span>
            MSE <b>{fmt(mse(train, flat))}</b>
          </span>
        </div>
      ) : (
        <>
          <Slider name="面积阈值" value={cut} min={43} max={135} unit="㎡" onChange={(v) => seek(v - 43)} />
          <div className="tm-stats">
            <span>
              左 {n} 套　<b>{fmt(a)} 万</b>
            </span>
            <span>
              右 {48 - n} 套　<b>{fmt(b)} 万</b>
            </span>
          </div>
          <p>
            MSE　{fmt(mse(train, flat))} → <b>{fmt(error)}</b>　减少 {fmt(mse(train, flat) - error)}
          </p>
          {step === 2 && (
            <>
              <Lines series={[losses]} index={k} label="阈值从 43 到 135 平方米的训练均方误差" />
              <div className="tm-row">
                {controls}
                <button onClick={() => seek(best)}>跳到最优</button>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

export function Depth({ step }: { step: number }) {
  const [d, depth] = useState([1, 4, 10][step]),
    [changed, change] = useState(false);
  const rows = useMemo(() => train.map((p, i) => (changed && i === 22 ? { ...p, y: p.y + 100 } : p)), [changed]);
  const list = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const tree = fit(rows, { depth: i + 1 }),
          fn: Model = (x) => predict(tree, x);
        return { tree, fn, train: Math.sqrt(mse(rows, fn)), valid: Math.sqrt(mse(valid, fn)) };
      }),
    [rows],
  );
  const m = list[d - 1];
  return (
    <>
      <FitPlot fn={m.fn} rows={rows} selected={changed ? 22 : -1} />
      <Slider name="最大深度" value={d} max={12} onChange={depth} />
      <div className="tm-stats">
        <span>
          叶子 <b>{leaves(m.tree)} 片</b>
        </span>
        <span style={{ color: blue }}>
          训练 <b>{fmt(m.train)}</b>
        </span>
        <span style={{ color: red }}>
          验证 <b>{fmt(m.valid)}</b>
        </span>
      </div>
      <Lines
        series={[list.map((t) => t.train), list.map((t) => t.valid)]}
        index={d - 1}
        label="训练（实线）与验证（虚线）RMSE，横轴为深度 1 到 12"
      />
      <div className="tm-row">
        <span>RMSE（万） · 深度 1—12</span>
        <button aria-pressed={changed} onClick={() => change(!changed)}>
          {changed ? "还原房价" : "第 23 套 +100 万"}
        </button>
      </div>
    </>
  );
}

export function Forest({ step }: { step: number }) {
  const [seed, setSeed] = useState(42),
    [count, setCount] = useState([5, 5, 8, 60][step]);
  const [kind, setKind] = useState(0);
  const trees = useMemo(() => {
    const data = kind ? homes.map((p) => ({ ...p, y: Number(p.y >= 240) })) : homes;
    if (!step) {
      const t = fit(data, { depth: 5 });
      return Array.from({ length: 200 }, () => ({ tree: t, ids: data.map((_, i) => i) }));
    }
    return forest(data, 200, { depth: 5, features: step >= 2 ? 2 : 3 }, seed);
  }, [seed, step, kind]);
  const subset = trees.slice(0, count),
    x = [96, 8, 400],
    scores = subset.map((m) => predict(m.tree, x));
  const curves = subset.map(
    ({ tree }) =>
      (a: number[]) =>
        predict(tree, a),
  );
  return (
    <>
      {step === 3 && <Buttons labels={["预测房价", "是否 ≥ 240 万"]} value={kind} onChange={setKind} />}
      {!kind ? (
        <FitPlot curves={curves} color={purple} fn={(x) => avg(curves.map((f) => f(x)))} />
      ) : (
        <div className="tm-votes">
          {scores.map((n, i) => (
            <i key={i} style={{ background: n >= 0.5 ? gold : blue }} />
          ))}
        </div>
      )}
      {step > 0 && step < 3 && (
        <div className="tm-bags">
          {subset.slice(0, 3).map(({ ids, tree }, i) => (
            <div key={i}>
              <b>T{i + 1}</b>
              {homes.slice(0, 8).map((_, j) => (
                <span key={j} data-empty={!ids.includes(j)}>
                  {j + 1}×{ids.filter((v) => v === j).length}
                </span>
              ))}
              {step === 2 && <small>根节点候选：{tree.candidates.map((j) => names[j]).join("、")}</small>}
            </div>
          ))}
        </div>
      )}
      <Slider name="树的数量" value={count} max={200} onChange={setCount} />
      <p className="tm-result">
        96㎡ · 8 年 · 400 m　
        {kind ? (
          <b>
            正类票 {scores.filter((n) => n >= 0.5).length}/{count}（橙）
          </b>
        ) : (
          <b>均价 {fmt(avg(scores))} 万</b>
        )}
      </p>
      {step > 0 && <button onClick={() => setSeed(seed + 1)}>重新抽样</button>}
    </>
  );
}

export function Race({ step }: { step: number }) {
  const { k, controls } = usePlayer(step ? 4 : 0, 8, 650);
  const [noise, setNoise] = useState(false);
  const data = noise ? train.map((r, i) => ({ ...r, y: r.y + Math.sin(i * 25.2) * 38 })) : train;
  const bag = forest(data, 8, { depth: 5 }),
    model = boost(data, 8, { depth: 2 }, 0.4);
  const parallel: Model = (x) => (k ? avg(bag.map((t) => predict(t.tree, x))) : model.base);
  return (
    <>
      {["并行平均", "串行相加"].map((s, i) => {
        const fn = i ? model.at(k) : parallel;
        return (
          <div key={s}>
            <p>
              {s} · 验证 RMSE <b>{fmt(Math.sqrt(mse(valid, fn)))} 万</b>
            </p>
            <div className="tm-race">
              {bag.map((_, j) => (
                <span key={j} data-on={i ? j < k : !!k}>
                  T{j + 1}
                </span>
              ))}
            </div>
            <FitPlot fn={fn} color={i ? blue : purple} rows={data} />
          </div>
        );
      })}
      <div className="tm-row">
        {controls}
        <button aria-pressed={noise} onClick={() => setNoise(!noise)}>
          训练集加噪
        </button>
      </div>
    </>
  );
}

const rounds = Array.from({ length: 101 }, (_, i) => i);
export function Replay({ step = 0, lab = false }: { step?: number; lab?: boolean }) {
  const [rate, setRate] = useState([0.2, 0.2, 0.2, 0.05][step]),
    [focus, setFocus] = useState(-1);
  const { k, seek, controls } = usePlayer([0, 1, 4, 10][step], 100, 400);
  const { model, series } = useMemo(() => {
    const model = boost(train, 100, { depth: 2 }, rate);
    const series = lab
      ? [train, valid].map((rows) => {
          const errors = rows.map((p) => p.y - model.base);
          return rounds.map((i) => {
            if (i)
              rows.forEach((p, j) => {
                errors[j] -= rate * predict(model.trees[i - 1], p.x);
              });
            return Math.sqrt(avg(errors.map((r) => r * r)));
          });
        })
      : [];
    return { model, series };
  }, [rate, lab]);
  const now = model.at(k),
    old = model.at(Math.max(0, k - 1)),
    x = [96];
  const tree = model.trees[k - 1],
    delta = tree ? predict(tree, x) : 0;
  const showTarget = focus === 3 && !!tree;
  const residual = train.map((p) => p.y - (showTarget ? old : now)(p.x));
  const formula = [fmt(now(x)), fmt(old(x)), String(rate), fmt(delta)];
  const help = [
    "高亮线是本轮累积预测。",
    "虚线是更新前的预测。",
    "步子越小，每轮加得越少。",
    tree ? "金柱是新树的训练标签，叶值取组内均值。" : "第 0 轮尚未产生修正树。",
  ];
  return (
    <>
      <div className="tm-grid">
        <div>
          <p>房价（万） / 面积（㎡） · 第 {k} 轮</p>
          <FitPlot
            fn={now}
            focus={focus}
            onTerm={setFocus}
            previous={k ? old : undefined}
            errors
            color={focus === 0 ? purple : blue}
          />
        </div>
        <div>
          <p>{showTarget ? "上轮残差 · 本轮新树的训练标签" : "剩余残差 · 同一面积顺序"}</p>
          <svg
            className="tm-plot"
            preserveAspectRatio="none"
            viewBox={lab ? "0 0 480 235" : "0 0 480 112"}
            role="img"
            aria-label={showTarget ? "上轮的真实房价减模型预测" : "红柱为真实房价减当前预测，零线上方代表低估"}
          >
            <g transform={lab ? "translate(0 117) scale(1 2)" : "translate(0 56)"}>
              <path d="M12 0H468" stroke="currentColor" opacity=".45" />
              {residual.map((r, i) => (
                <path
                  className="tm-bar"
                  key={i}
                  d={"M" + (18 + i * 9.45) + " 0v" + -r * 0.31}
                  stroke={showTarget ? gold : red}
                  strokeWidth="6"
                />
              ))}
            </g>
          </svg>
        </div>
        {lab && (
          <>
            <div>
              <p>本轮修正树 · 未乘学习率</p>
              {tree ? (
                <Branches tree={tree} row={focus === 3 ? { x, y: 0 } : undefined} />
              ) : (
                <p>只有初始均价，向前走一步。</p>
              )}
            </div>
            <div>
              <p>
                RMSE · 训练 {fmt(series[0][k])} / 验证 {fmt(series[1][k])}
              </p>
              <Lines series={series} index={k} label="训练实线、验证虚线，横轴为 0 至 100 轮" />
            </div>
          </>
        )}
      </div>
      <div className="tm-row tm-formula" aria-label="96 平方米房价修正公式">
        <b>96㎡</b>
        {formula.map((t, i) => (
          <span key={i}>
            {["", "≈ ", "+ ", "× "][i]}
            <button
              aria-label={["新预测", "旧值", "学习率", "新树"][i] + t}
              aria-pressed={focus === i}
              onClick={() => setFocus(i)}
              onFocus={() => setFocus(i)}
              onMouseEnter={() => setFocus(i)}
            >
              {t}
            </button>
          </span>
        ))}
      </div>
      <p>{focus < 0 ? "新预测 ≈ 旧值 + 学习率 × 新树（万）" : help[focus]}</p>
      <Slider name="训练轮次" value={k} min={0} max={100} onChange={seek} />
      <div className="tm-rate" data-active={focus === 2}>
        <Slider
          name="学习率 η"
          value={rate}
          min={0.05}
          step={0.05}
          max={1}
          onChange={(r) => {
            setRate(r);
            setFocus(2);
          }}
        />
      </div>
      {controls}
    </>
  );
}
