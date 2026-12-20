import { useEffect, useRef, useState } from "react";
import Terrain, { amber } from "../descent/Terrain";
import { fields, simulate, type XY } from "../descent/math";

export default function Experiment({ href, lab }: { href: string; lab: string }) {
  const f = fields.peaks;
  const [start, place] = useState<XY>(f.start);
  const [step, seek] = useState(7);
  const [playing, play] = useState(false);
  const [flat, toggle] = useState(false);
  const run = simulate(f, start, f.rate, "GD", 30);
  const max = run.points.length - 1;
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);
  const running = visible && playing && step < max;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => seek(step + 1), 225);
    return () => clearTimeout(timer);
  }, [running, step]);
  function choose(p: XY) {
    place(p);
    seek(0);
    play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  return (
    <div ref={host} className="ie-lab">
      <div className="ie-notes">
        <div className="ie-mark">
          梯度下降
          <i />
          GRADIENT DESCENT
        </div>
        <h2>
          换个起点，还会走到
          <br />
          同一个谷底吗？
        </h2>
        <p>点选{flat ? "等高线图" : "曲面"}上的起点，观察橙色轨迹。</p>
        <div className="ie-actions">
          <button
            onClick={() => {
              if (step >= max) seek(0);
              play(!running);
            }}
          >
            {running ? "暂停" : step === max ? "重播" : "播放"}
          </button>
          <button onClick={() => toggle(!flat)}>{flat ? "三维视图" : "等高线"}</button>
          <button
            onClick={() => {
              toggle(false);
              place(f.start);
              seek(0);
              play(false);
            }}
          >
            重置
          </button>
        </div>
        <div className="ie-controls">
          <a href={href}>
            读懂梯度下降 <span>↗</span>
          </a>
          <a href={lab}>
            进入实验室 <span>→</span>
          </a>
        </div>
      </div>
      <Terrain
        hero
        field={f}
        flat={flat}
        choose={choose}
        trails={[{ active: true, color: amber, points: run.points.slice(0, step + 1) }]}
      />
    </div>
  );
}
