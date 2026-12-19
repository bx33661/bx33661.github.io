import Workspace from "../interactive/Workspace";
import { useEffect, useRef, useState } from "react";
import { Fit, Tangent, Explorer, usePlay, num } from "./Play";
import Terrain, { amber } from "./Terrain";
import { fields, simulate, type XY } from "./math";
import "./descent.css";

const sections = [
  {
    title: "拟合直线",
    name: "FITTING",
    text: [
      [
        "斜率如何改变残差？",
        "横轴是居中并缩放后的面积，纵轴是同样处理过的价格。蓝线是模型的报价。先只调斜率 w，看看哪些橙色虚线在缩短，哪些反而变长。",
      ],
      [
        "截距与系统性偏差",
        "斜率差不多了，但报价普遍偏高。这时改截距 b 比改斜率管用。留意损失旁的两个偏导数，点一次「更新一次」，它们会一起决定两个参数怎么改。",
      ],
    ],
  },
  {
    title: "损失地形",
    name: "LANDSCAPE",
    text: [
      [
        "参数与曲面上的点",
        "刚才的一对参数，在这里是地面上的一个点。用损失值决定它的高度，就能把所有可能的直线铺成曲面。横向拖动旋转地形，点击坡面换个位置。",
      ],
      [
        "从正上方俯视",
        "切到等高线，亮处高、暗处低。每条线上的参数组合虽然不同，预测误差却一样。点一处浅色区域，单步向前，看看读数怎样变化。",
      ],
    ],
  },
  {
    title: "导数",
    name: "SLOPE",
    text: [
      [
        "右边的切线朝上",
        "把橙点放在 u = 1.5。往右挪一点，损失上升，导数为正。所以想下坡，就得往左走。试着把位置慢慢拉近零，观察切线怎样变平。",
      ],
      [
        "换到山谷另一侧",
        "现在导数变成负数。更新式里的减号会让下一步向右。虽然走的方向反过来了，目标依旧是减小损失。把位置调到零，看看下一步还走不走。",
      ],
    ],
  },
  {
    title: "下降路径",
    name: "DESCENT",
    text: [
      [
        "为什么走之字形？",
        "这条山谷在 y 方向陡，在 x 方向缓。橙点跨过谷底，下一步又被拉回来。把步数拉回零，逐步观察每一次穿越，特别留意 y 的正负号。",
      ],
      [
        "走得远不等于降得快",
        "切换到三维视角。横向振荡已经很小，沿着谷底前进的速度却慢了下来。把学习率从 0.18 改成 0.05，再回到同一步数，比较剩余的损失。",
      ],
    ],
  },
  {
    title: "学习率",
    name: "STEP SIZE",
    text: [
      [
        "一小步，还是一步到位？",
        "回到刚才的抛物线。试试「缓慢」和「一步到达」，每次都从 1.5 出发。后者在这里恰好奏效，因为这条曲线的曲率刚好是 1。",
      ],
      [
        "跨过谷底之后",
        "选「振荡」再播放。方向交替并不一定是坏事，只要离零越来越近。把学习率调成 2，观察两个等高点之间的往返；再试 2.1。",
      ],
    ],
  },
  {
    title: "随机采样",
    name: "SAMPLING",
    text: [
      [
        "单样本梯度估计",
        "橙线用全部 12 个样本，粉线每步只抽一个。单个样本会把直线往自己身上拉，哪怕同一时间其他样本的误差正在变大。尝试播放到第 60 步。",
      ],
      [
        "批量大小与波动",
        "切换单样本、4 个样本和全量模式。图中始终显示整批数据的损失。小批量通常能减弱抖动，但相同步数不代表相同的计算成本。",
      ],
    ],
  },
  {
    title: "优化器",
    name: "OPTIMIZERS",
    text: [
      [
        "动量的累积效应",
        "橙线还是普通 GD。蓝线的 Momentum 会把上一步积累的方向带过来。盯着谷底看：它有时越过最优点，却能在连续同向的路段走得更快。",
      ],
      [
        "逐坐标调整步长",
        "试试 AdaGrad、RMSProp 和 Adam。它们都参考过去的梯度平方来调整不同坐标的步幅。后两者更看重近期记录，Adam 还保留了方向信息。",
      ],
    ],
  },
  {
    title: "鞍点",
    name: "STATIONARY POINTS",
    text: [
      [
        "梯度为零，仍有下降方向",
        "从原点开始，按播放。即使步数在变，橙点也纹丝不动。沿一个方向看它是谷底，换一个方向看却是山脊。点「轻推 0.04」再播放。",
      ],
      [
        "同一座山，不同的终点",
        "这里换成有四个谷底的 Himmelblau 函数。先从一个起点走完，再换到对侧。两个解的坐标相差很远，但都可能给出很小的损失。",
      ],
    ],
  },
];
function Hero() {
  const [start, place] = useState<XY>(fields.peaks.start);
  const [flat, view] = useState(false);
  const [initial, setInitial] = useState(true);
  const f = fields.peaks,
    run = simulate(f, start, f.rate, "GD", 30);
  const { step, playing, begin, restart } = usePlay(run.points.length - 1, 7, 280);
  return (
    <nav className="gd gd-map not-prose" aria-label="梯度下降学习路线">
      <div className="gd-plate" data-pagefind-ignore="">
        <div className="gd-coordinates">
          <span>FIG. 01　多峰损失曲面</span>
          <span>
            η = {f.rate}　 /　 STEP {String(step).padStart(2, "0")}
          </span>
        </div>
        <Terrain
          hero
          field={f}
          flat={flat}
          trails={[{ points: run.points.slice(0, step + 1), active: true, color: amber }]}
          choose={(p) => {
            setInitial(false);
            place(p);
            restart();
          }}
        />
        <div className="gd-hero-tools">
          <span className="gd-instruction">{flat ? "点选起点" : "拖动旋转 · 点选起点"}</span>
          <button
            className="gd-main"
            onClick={() => {
              if (initial) restart();
              else begin();
              setInitial(false);
            }}
          >
            {playing ? "Ⅱ 暂停" : initial || step === run.points.length - 1 ? "重播" : "继续"}
          </button>
          <button onClick={() => view(!flat)}>{flat ? "三维视图" : "等高线"}</button>
          <span>L = {num(run.losses[step])}</span>
        </div>
      </div>
      <div className="gd-route">
        {sections.map((s, i) => (
          <a key={s.name} href={"#descent-" + (i + 1)}>
            <span>
              <small>0{i + 1}</small>
              {s.title}
            </span>
          </a>
        ))}
        <a href="#descent-9">
          <span>
            <small>09</small>对照实验
          </span>
        </a>
      </div>
    </nav>
  );
}
function Chapter({ id }: { id: number }) {
  const { name, text } = sections[id - 1];
  const ref = useRef<HTMLDivElement>(null);
  const [active, choose] = useState(0);
  const second = active === 1;
  useEffect(() => {
    const node = ref.current!;
    const update = () => {
      const r = node.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const steps = node.querySelectorAll(".gd-copy");
      const mid = Array.from(steps).map((el) => {
        const b = el.getBoundingClientRect();
        return b.top + b.height / 2;
      });
      choose(innerHeight * (innerWidth < 840 ? 0.78 : 0.5) > (mid[0] + mid[1]) / 2 ? 1 : 0);
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, []);
  function go(i: number) {
    choose(i);
    ref.current?.querySelectorAll(".gd-copy")[i].scrollIntoView({ block: "center", behavior: "instant" });
  }
  return (
    <section className="gd gd-chapter vx-scrolly-act not-prose" ref={ref} id={"descent-" + id}>
      <div className="gd-stage">
        <header>
          <small>
            FIG. {String(id + 1).padStart(2, "0")}　{sections[id - 1].title}
          </small>
          <div>
            {text.map(([title], i) => (
              <button key={title} aria-label={title} aria-pressed={i === active} onClick={() => go(i)}>
                0{i + 1}
              </button>
            ))}
          </div>
        </header>
        <div className="gd-panel" key={active}>
          {id === 1 ? (
            <Fit second={second} />
          ) : id === 3 || id === 5 ? (
            <Tangent rateMode={id === 5} second={second} />
          ) : (
            <Explorer act={id} second={second} />
          )}
        </div>
      </div>
      <div className="gd-stream">
        {text.map(([title, body], i) => (
          <div key={title} className="gd-copy" data-active={active === i}>
            <small>
              {name}　 /　 {i === 0 ? "A" : "B"}
            </small>
            <button onClick={() => go(i)}>{title}</button>
            <p>{body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
export default function Descent({ id }: { id: number }) {
  if (id === 0) return <Hero />;
  if (id === 9)
    return (
      <section className="gd gd-stage gd-arena not-prose" id="descent-9">
        <Workspace id="optimizer-lab" title="优化路径与收敛曲线">
          <div className="gd-panel">
            <Explorer act={9} arena />
          </div>
        </Workspace>
      </section>
    );
  return <Chapter id={id} />;
}
