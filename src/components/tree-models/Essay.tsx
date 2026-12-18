import { useEffect, useRef, useState } from "react";
import { Depth, Forest, Race, Replay, Split } from "./Regression";
import { Growth, Penalty } from "./Growth";
import { Board, Challenge } from "./Labs";
import { Buttons } from "./Charts";
import Canopy, { Mark } from "./Canopy";
import "./essay.css";

const acts = [
  {
    name: "CART",
    title: "决策树",
    view: Split,
    steps: [
      [
        "先猜一个数",
        "如果不知道面积，只能给 48 套房报同一个价，你会报多少？在平方损失下，均价是最好的常数。每一条红线都在提醒我们：这套房还差多少。",
      ],
      [
        "只能问一个是非题",
        "拖动橙色竖线。左边是面积不超过阈值的房子，右边是其余房子。两边各报自己的均价。留意一套房跨过边界时，两个报价都会变。",
      ],
      [
        "让机器试完所有切法",
        "按播放，沿面积轴扫一遍。下图是每个阈值的均方误差。两套相邻房源之间移动阈值，分组没变，损失也就不变。点「跳到最优」，看看你刚才差了多少。",
      ],
      [
        "再问两个问题",
        "现在允许比较面积、房龄和到地铁的距离。点一套房看橙色路径：满足条件走左，否则走右。叶子报均价。蓝线固定这套房的房龄和距离，只改变面积，因此并非所有绿点都应落在线上。",
      ],
    ],
    correct: 0,
    quiz: [
      "同一片叶子里只有 100 万和 200 万两套房，平方损失下报多少？",
      "150 万",
      "100 万",
      "叶子取均值。报 150 万时两个误差平方和是 5000，报 100 万则是 10000。",
    ],
  },
  {
    name: "GENERALIZATION",
    title: "泛化",
    view: Depth,
    steps: [
      [
        "太少的问题",
        "先回到只看面积的模型。树深为 1 时，48 套房只有两种报价。即使换一批训练数据，它也很难画出更细的台阶。这是模型表达能力不足造成的偏差。",
      ],
      [
        "把验证集藏起来",
        "另一批房源没有参与分裂。慢慢增加深度，观察下方两条线。蓝色实线记录训练误差，红色虚线记录验证误差。它们在哪一层开始走向不同的方向？",
      ],
      [
        "一笔异常成交",
        "把第 23 套房的价格调高 100 万。深树可能为它单独造一片叶子。再把深度拉回 2 做同样的实验。拟合结果对训练集有多敏感，正是理解方差的入口。",
      ],
    ],
    correct: 1,
    quiz: [
      "训练误差已经为零，下一步该看什么？",
      "继续降低训练误差",
      "未参与训练的样本",
      "训练误差为零只说明模型复现了见过的答案。",
    ],
  },
  {
    name: "BAGGING",
    title: "随机森林",
    view: Forest,
    steps: [
      [
        "复印两百份",
        "先把同一棵树复制 200 次。蓝线全部重叠，无论怎么调数量，紫色平均线都不会动。要从平均中获益，先让每棵树有机会犯不同的错。",
      ],
      [
        "有放回地抽 48 次",
        "每行是一棵树，只展示前 8 个房源的抽中次数。比如 3×2 就是第 3 套出现两次。灰色房源没被这棵树见过，可用于袋外评估。点击重新抽样。",
      ],
      [
        "每个节点也抽签",
        "每次分裂随机留下三个特征中的两个，再在候选中找最优切法。看前三棵树的根节点：如果没有抽到面积，它只好从房龄或距离下手。",
      ],
      [
        "从一根线到一片林",
        "细线是不同树对同一组房龄和距离的报价，粗线是平均。拉动树数后再重新抽样，比较报价波动。切换分类模式，同一套房改问是否达到 240 万，每棵树按叶内多数投一票。",
      ],
    ],
    correct: 1,
    quiz: [
      "让同一棵树重复投票能降低方差吗？",
      "能",
      "不能",
      "完全相同的输出求平均，得到的还是原值。关键是误差不完全同步。",
    ],
  },
  {
    name: "BOOSTING",
    title: "梯度提升",
    view: Replay,
    steps: [
      [
        "把误差立起来",
        "上图红线是成交价减去蓝线预测。把每条红线挪到同一条零线上，就得到下图的红柱。正数表示低估，负数表示高估。下一轮的训练标签就在这里。",
      ],
      [
        "第一棵树报的不是房价",
        "点「上一步」再点「下一步」。新树观察面积，给每组房子报一个修正量。假设一片叶子平均低估 50 万，学习率为 0.2，本轮就只补 10 万。",
      ],
      [
        "一张不断重写的错题单",
        "按播放，盯住 96㎡ 的报价。每一轮先更新累计预测，再重新计算整批残差。单套房的误差偶尔会变大，因为同一片叶子要兼顾好几套房。",
      ],
      [
        "每次改多少？",
        "把轮次固定在 10，分别试试 0.05 和 1。小步走需要更多轮；大步走可能更快追上训练噪声。点公式末尾的新树输出，看它学的是哪一批残差。",
      ],
    ],
    correct: 0,
    quiz: [
      "现在预测 260 万，新树输出 +25 万，学习率 0.2，新报价是？",
      "265 万",
      "285 万",
      "本轮只走 25 × 0.2 = 5 万。",
    ],
  },
  {
    name: "ENSEMBLE",
    title: "两种集成",
    view: Race,
    steps: [
      [
        "同时开工，还是等上一轮？",
        "按播放。上面的八棵树各自学完再平均；下面的树逐个读取前面留下的残差。亮起的 T 表示这棵树已进入预测。这里画的是依赖顺序，不是实际耗时。",
      ],
      [
        "给同一批样本添点乱",
        "打开训练集加噪，验证集仍保持原样。重新播放，比较两条曲线。上方用深度 5 的自助采样树，下方用深度 2 的修正树，学习率 0.4。哪种表现好取决于数据和参数。",
      ],
    ],
    correct: 1,
    quiz: [
      "GBDT 的第八棵树能和第一棵独立训练吗？",
      "能",
      "不能",
      "第八轮要先拿到前七轮的累计预测，但一轮内部仍可以并行计算。",
    ],
  },
  {
    name: "GROWTH",
    title: "生长策略",
    view: Growth,
    steps: [
      [
        "HistGBDT：先把尺子变粗",
        "下方是各面积桶里的样本数。把桶数从 16 降到 2，模型只能在桶边界切分。少试了许多候选点，也可能错过好切法。这里用等宽桶演示，实际还可以按分位数分桶。",
      ],
      [
        "XGBoost：离根近的先来",
        "圆圈里的数字是面积阈值。点播放，看第一种策略如何逐层扩展。每个节点自己选切法，左右不必用同一个问题。切换标签可查看每种策略的阈值列表。",
      ],
      [
        "LightGBM：谁最值得切？",
        "点重置后一步一步走。逐叶策略比较所有叶子的最佳损失下降，每次只扩展收益最大的一个。即使限制了最大深度，挑选叶子的原则也没有改变。",
      ],
      [
        "CatBoost：同层只问一个问题",
        "看第三种策略，每层所有节点共用一个阈值。这里故意只用面积，所以有些分支注定为空。结构很规整，但对称并不能保证模型不会过拟合。",
      ],
      [
        "类别里藏着答案",
        "假设小区名是一个特征。把同小区所有房子的成交均价填回每一行，会把每行自己的答案泄漏进去。试着移动顺序，只用排列中位于当前记录之前的成交价与先验做平滑。这是有序目标统计的简化示意。",
      ],
    ],
    correct: 0,
    quiz: ["分桶和逐叶生长能同时使用吗？", "可以", "互斥", "分桶决定在哪里试切；生长策略决定下一步切哪个节点。"],
  },
  {
    name: "REGULARIZATION",
    title: "正则化",
    view: Penalty,
    steps: [
      [
        "别让少数房源定调",
        "固定树的结构，想象每个叶子只有一条残差。蓝条是它想报的修正值。逐渐增加惩罚，看橙条怎样退向零。负值在零线左边。",
      ],
      [
        "L1：先过一道门槛",
        "把 λ 调到零，慢慢增大 α。小修正先归零，大修正也会减掉一截。这里归零的是叶子输出，并不表示直接删掉了这个分支。",
      ],
      [
        "L2：把步子缩小",
        "把 α 设为零，λ 设为 1。此时四个输出都减半。若一个叶子里有更多样本，同样强度的惩罚对它的相对影响会更小。",
      ],
    ],
    correct: 1,
    quiz: [
      "限制深度与收缩叶子输出是同一种操作吗？",
      "是",
      "不是",
      "一个约束能问几层问题，一个约束最终能给多大的修正。",
    ],
  },
];
function Legend() {
  return (
    <div className="tm-key" aria-label="图例">
      <span>样本</span>
      <span>预测</span>
      <span>残差</span>
      <span>集成均值</span>
    </div>
  );
}
function Map() {
  const [current, set] = useState(0);
  useEffect(() => {
    const update = () => {
      const id = acts.findLastIndex(
        (_, i) =>
          (document.getElementById("tree-" + (i + 1))?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.6,
      );
      if (id >= 0) set(id);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <nav className="tm tm-map not-prose" aria-label="树模型学习路径">
      <Canopy />
      <div className="tm-trail">
        {acts.map((a, i) => (
          <a
            key={a.name}
            aria-current={current === i ? "step" : undefined}
            data-read={i <= current}
            href={"#tree-" + (i + 1)}
            onClick={() => set(i)}
          >
            <Mark id={i + 1} />
            <span>
              <small>0{i + 1}</small>
              {a.title}
            </span>
          </a>
        ))}
        <a href="#tree-8">
          <Mark id={8} />
          <span>实验室 ↗</span>
        </a>
      </div>
      <div className="tm-map-foot">
        <span>沿图阅读 · 7 幕 / 3 个实验</span>
        <Legend />
      </div>
    </nav>
  );
}
function Story({ id }: { id: number }) {
  const { view: View, steps, name, quiz, correct } = acts[id - 1];
  const [step, setStep] = useState(0),
    [answer, setAnswer] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  function go(i: number) {
    ref.current
      ?.querySelectorAll(".tm-step")
      [i]?.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
  }
  useEffect(() => {
    const box = ref.current!;
    const items = Array.from(box.querySelectorAll<HTMLElement>(".tm-step"));
    const resize = () => {
      const rect = box.getBoundingClientRect();
      if (rect.top > innerHeight || rect.bottom < 0) return;
      const y = innerHeight * (innerWidth < 840 ? 0.78 : 0.48);
      const distances = items.map((el) => {
        const r = el.getBoundingClientRect();
        return Math.abs(r.top + r.height / 2 - y);
      });
      setStep(distances.indexOf(Math.min(...distances)));
    };
    resize();
    window.addEventListener("scroll", resize, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("scroll", resize);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return (
    <section id={"tree-" + id} className="tm not-prose tm-act">
      <div className="tm-story vx-scrolly-act" ref={ref}>
        <div className={"tm-card tm-scene-" + id}>
          <header>
            <Mark id={id} />
            <div>
              <small>
                {name}　/　0{id}
              </small>
              <strong>{steps[step][0]}</strong>
            </div>
            <div className="tm-progress" aria-label="切换步骤">
              {steps.map(([title], i) => (
                <button
                  key={title}
                  title={title}
                  aria-label={title}
                  aria-current={step === i ? "step" : undefined}
                  onClick={() => go(i)}
                />
              ))}
            </div>
          </header>
          <div className="tm-body">
            <View key={step} step={step} />
          </div>
        </div>
        <div className="tm-stream">
          {steps.map(([title, description], i) => (
            <div className="tm-step" key={title} data-active={step === i}>
              <button onClick={() => go(i)}>
                <small>
                  0{id} / 0{i + 1}　·　{name}
                </small>
                {title}
              </button>
              <p>{description}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="tm-quiz" data-result={answer < 0 ? "idle" : answer === correct ? "right" : "retry"}>
        <small>CHECKPOINT　/　0{id}</small>
        <strong>{quiz[0]}</strong>
        <Buttons labels={quiz.slice(1, 3)} value={answer} onChange={setAnswer} />
        <div aria-live="polite">
          {answer !== -1 && (
            <p>
              {answer === correct ? "答对了。" : "再想想。"}
              {quiz[3]}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
export default function Essay({ id }: { id: number }) {
  if (!id) return <Map />;
  if (id <= 7) return <Story id={id} />;
  return (
    <section className="tm tm-card tm-lab not-prose" id={"tree-" + id}>
      <header>
        <Mark id={8} />
        <div>
          <small>LAB　/　0{id - 7}</small>
          <strong>{["分类边界", "梯度提升回放", "过拟合挑战"][id - 8]}</strong>
        </div>
        <span className="tm-live">本地计算</span>
      </header>
      <div className="tm-body">{id === 8 ? <Board /> : id === 9 ? <Replay lab /> : <Challenge />}</div>
    </section>
  );
}
