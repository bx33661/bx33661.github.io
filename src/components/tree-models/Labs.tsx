import { useMemo, useState } from "react";
import { accuracy, avg, boost, challenge, fit, forest, points, predict, shapes, type Model } from "./model";
import { Boundary, Buttons, fmt, Slider } from "./Charts";

const score = (data: ReturnType<typeof points>, fn: Model) => fmt(accuracy(data, fn)) + "%";
function Board() {
  const [shape, setShape] = useState(0),
    [noise, setNoise] = useState(0.12),
    [seed, setSeed] = useState(32);
  const [data, setData] = useState(() => points(shape, noise, seed));
  const [kind, setKind] = useState(0),
    [tool, setTool] = useState(0),
    [depth, setDepth] = useState(4),
    [size, setSize] = useState(20);
  const fn = useMemo<Model>(() => {
    if (kind === 2) return boost(data, size, { depth }, 0.15).at(size);
    if (!kind) {
      const tree = fit(data, { depth });
      return (x) => predict(tree, x);
    }
    const trees = forest(data, size, { depth, features: 1 });
    return (x) => avg(trees.map((t) => predict(t.tree, x)));
  }, [data, kind, size, depth]);
  const reset = (s = shape, n = noise, r = seed) => {
    setShape(s);
    setNoise(n);
    setSeed(r);
    setData(points(s, n, r));
  };
  function edit(x: number, y: number) {
    if (tool === 2) {
      if (data.length < 3) return;
      const distance = data.map((p) => Math.hypot(p.x[0] - x, p.x[1] - y));
      const nearest = distance.indexOf(Math.min(...distance));
      setData(data.filter((_, i) => i !== nearest));
    } else if (data.length < 240) setData([...data, { x: [x, y], y: tool }]);
  }
  return (
    <div className="tm-board">
      <Boundary rows={data} fn={fn} edit={edit} />
      <div>
        <div className="tm-tool">
          <small>数据分布</small>
          <Buttons labels={shapes} value={shape} onChange={(s) => reset(s)} />
        </div>
        <div className="tm-tool">
          <small>模型</small>
          <Buttons labels={["单树", "随机森林", "GBDT"]} value={kind} onChange={setKind} />
        </div>
        <Slider name="样本扰动" value={noise} min={0} step={0.02} max={0.5} onChange={(n) => reset(shape, n)} />
        <Slider name="最大深度" value={depth} max={9} onChange={setDepth} />
        {!!kind && <Slider name="树的数量" value={size} max={60} onChange={setSize} />}
        <p>点画布编辑 · {data.length} / 240（换分布或扰动会重置）</p>
        <Buttons labels={["加蓝点", "加橙块", "删最近点"]} value={tool} onChange={setTool} />
        <div className="tm-stats">
          <span>
            训练 <b>{score(data, fn)}</b>
          </span>
          <span>
            独立验证 <b>{score(points(shape, noise, 5361, 240), fn)}</b>
          </span>
        </div>
        <div className="tm-row">
          <button onClick={() => reset(shape, noise, seed + 1)}>重新生成</button>
          <button onClick={() => reset()}>撤销画布编辑</button>
        </div>
      </div>
    </div>
  );
}
const training = challenge(42, true),
  validation = challenge(77);
const initial = { depth: 12, min: 1, count: 40, rate: 1, sample: 1, lambda: 0 };
const baseline = boost(training, initial.count, initial, initial.rate).at(initial.count);
function Challenge() {
  const [settings, update] = useState(initial),
    [done, finish] = useState(false);
  const { count, rate, sample } = settings;
  const fn = useMemo(() => boost(training, count, settings, rate, sample).at(count), [settings, count, rate, sample]);
  const passed = accuracy(validation, fn) >= 90;
  function control(key: keyof typeof initial, name: string, min: number, max: number, step = 1) {
    return (
      <Slider
        name={name}
        value={settings[key]}
        min={min}
        max={max}
        step={step}
        onChange={(n) => update({ ...settings, [key]: n })}
      />
    );
  }
  return (
    <div className="tm-board">
      <Boundary rows={training} fn={fn} />
      <div>
        <div className="tm-stats">
          <span>
            训练 {score(training, baseline)} → <b>{score(training, fn)}</b>
          </span>
          <span>
            验证 {score(validation, baseline)} → <b>{score(validation, fn)}</b>
          </span>
        </div>
        <fieldset disabled={done}>
          {control("depth", "树深", 1, 12)}
          {control("min", "叶子最少样本", 1, 20)}
          {control("count", "训练轮数", 1, 60)}
          {control("rate", "学习率", 0.05, 1, 0.05)}
          {control("sample", "抽样比例", 0.5, 1, 0.05)}
          {control("lambda", "L2 惩罚", 0, 5, 0.5)}
        </fieldset>
        <p aria-live="polite">
          {done
            ? "最终测试准确率：" + score(challenge(123), fn)
            : passed
              ? "达标了！试着解释模型忽略了哪些孤立点。"
              : "提示：先降低树深，再提高叶子最少样本数。"}
        </p>
        <div className="tm-row">
          <button disabled={!passed || done} onClick={() => finish(true)}>
            锁定并揭晓测试分数
          </button>
          {!done && <button onClick={() => update(initial)}>重置</button>}
        </div>
      </div>
    </div>
  );
}
export { Board, Challenge };
