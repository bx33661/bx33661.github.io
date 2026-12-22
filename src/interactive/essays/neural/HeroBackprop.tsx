import { useEffect, useId, useMemo, useRef, useState } from "react";
import { EssayHero, Slider, SvgStage, svgNumber, useAnimationLoop, useSpring, type EssayHeroChapter } from "@kit";
import { HERO_WEAVE_NET, computeHeroWeave } from "./model";
import "./neural.css";
import "../art-plate.css";

const HERO_CHAPTERS: ReadonlyArray<EssayHeroChapter> = [
  {
    num: "01",
    label: "激活与导数阀",
    href: "#nn-activation",
    icon: "M4 25C11 25 13 7 28 7M4 25H28",
  },
  {
    num: "02",
    label: "正向传与缓存",
    href: "#nn-forward",
    icon: "M5 16H25M19 10l6 6-6 6M5 9v14",
  },
  {
    num: "03",
    label: "反向逐步代入",
    href: "#nn-backprop",
    icon: "M27 16H7M13 10l-6 6 6 6M27 9v14",
  },
  {
    num: "04",
    label: "深度与残差",
    href: "#nn-depth",
    icon: "M5 24V12M11 24V15M17 24V18M23 24V9M27 24H3",
  },
  {
    num: "05",
    label: "PyTorch 验算",
    href: "#signal-7",
    icon: "M5 24Q16 8 27 22M10 18L22 10",
  },
  {
    num: "06",
    label: "训练实验室",
    href: "#signal-8",
    icon: "M11 4H21M13 4V13L5 26Q5 28 7 28H25Q27 28 27 26L19 13V4M10 19H22",
    primary: true,
  },
];

const W = 640;
const H = 380;
const CY = 190;
const COL_X = [67, 192, 317, 442, 565] as const;
const COL_SPAN = [108, 224, 300, 224, 0] as const;
const COL_NAMES = ["x", "h₁", "h₂", "h₃", "ŷ"] as const;
const COL_SIZES = [2, 10, 12, 10, 1] as const;
const GAUGE_R = 29;

type Pt = { x: number; y: number };

const seg = (a: Pt, b: Pt, k = 0.46) => {
  const dx = (b.x - a.x) * k;
  return `C${svgNumber(a.x + dx)} ${svgNumber(a.y)} ${svgNumber(b.x - dx)} ${svgNumber(b.y)} ${svgNumber(b.x)} ${svgNumber(b.y)}`;
};

const chain = (pts: readonly Pt[]) =>
  pts.slice(1).reduce((d, p, i) => `${d} ${seg(pts[i], p)}`, `M${pts[0].x} ${pts[0].y}`);

function usePrefersMotion() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setOk(!mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return ok;
}

export default function HeroBackprop() {
  const [x1, setX1] = useState(0.65);
  const [x2, setX2] = useState(-0.6);
  const [backward, setBackward] = useState(true);
  const [sweeping, setSweeping] = useState(false);
  const [selectedNode, setSelectedNode] = useState<{ l: number; i: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef(0.5);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const motion = usePrefersMotion();

  const smoothX1 = useSpring(x1, { stiffness: 180, damping: 24, precision: 0.005 });
  const smoothX2 = useSpring(x2, { stiffness: 180, damping: 24, precision: 0.005 });

  useAnimationLoop(
    (dt) => {
      phaseRef.current += dt * 0.85;
      const next = Number((Math.sin(phaseRef.current) * 1.25).toFixed(2));
      setX1(next);
    },
    { playing: sweeping, rootRef },
  );

  const weave = useMemo(() => computeHeroWeave(smoothX1, smoothX2), [smoothX1, smoothX2]);
  const primaryPath = backward ? weave.backwardPath : weave.forwardPath;
  const secondaryPath = backward ? weave.secondaryBackwardPath : weave.secondaryForwardPath;

  // Bow the hidden layers around the signal axis. All nodes keep their model indices.
  const nodes = useMemo<Pt[][]>(
    () =>
      COL_SIZES.map((n, l) =>
        Array.from({ length: n }, (_, i) => {
          const t = n === 1 ? 0 : i / (n - 1) - 0.5;
          return {
            x: svgNumber(COL_X[l] + (l === 0 ? 0 : (l - 2) * t * t * 95 + t * 24)),
            y: svgNumber(CY + t * COL_SPAN[l]),
          };
        }),
      ),
    [],
  );

  // Edge strengths normalised per layer, so every layer stays legible.
  const edges = useMemo(() => {
    return HERO_WEAVE_NET.map((layer, l) => {
      const raw = layer.map((w, i) => nodes[l].map((_, j) => (backward ? weave.grad[l][i][j] : w[j] * weave.a[l][j])));
      const max = Math.max(1e-9, ...raw.flat().map(Math.abs));
      return raw.map((row) => row.map((v) => ({ v, s: Math.abs(v) / max })));
    });
  }, [backward, weave, nodes]);

  // Node intensity: |activation| forward, accumulated incoming blame backward.
  const intensity = useMemo(() => {
    return nodes.map((layer, l) => {
      const raw = layer.map((_, i) => {
        if (!backward) return Math.abs(weave.a[l][i]);
        if (l === 0) return weave.grad[0].reduce((s, row) => s + Math.abs(row[i]), 0);
        return weave.grad[l - 1][i].reduce((s, g) => s + Math.abs(g), 0);
      });
      const max = Math.max(1e-9, ...raw);
      return raw.map((v) => v / max);
    });
  }, [backward, weave, nodes]);

  const primaryPts = primaryPath.map((idx, l) => nodes[l][idx]);
  const secondaryPts = secondaryPath.map((idx, l) => nodes[l][idx]);
  const primaryD = chain(primaryPts);
  const secondaryD = chain(secondaryPts);

  const colors = backward ? ["#c4334f", "#ef5022", "#d37306"] : ["#007e83", "#0766e2", "#6b39cc"];
  const bright = colors[1];
  const out = nodes[4][0];
  const gaugeLen = 2 * Math.PI * GAUGE_R;
  const fmt = (v: number) => (v >= 0 ? `+${v.toFixed(2)}` : v.toFixed(2));
  const xValues = [smoothX1, smoothX2];

  function handleSlider(val: number) {
    setSelectedNode(null);
    setSweeping(false);
    setX1(val);
  }

  function handleStageDrag(pt: { x: number; y: number }) {
    setSelectedNode(null);
    setSweeping(false);
    const nx1 = Math.max(-1.4, Math.min(1.4, ((pt.x / W) * 2 - 1) * 1.4));
    const nx2 = Math.max(-1.4, Math.min(1.4, (1 - (pt.y / H) * 2) * 1.4));
    setX1(Number(nx1.toFixed(2)));
    setX2(Number(nx2.toFixed(2)));
  }

  const probeInfo = useMemo(() => {
    if (!selectedNode) return null;
    const { l, i } = selectedNode;
    const act = weave.a[l]?.[i] ?? 0;
    let gradMag = 0;
    if (l === 0) {
      gradMag = weave.grad[0].reduce((s, row) => s + Math.abs(row[i]), 0);
    } else {
      gradMag = weave.grad[l - 1][i].reduce((s, g) => s + Math.abs(g), 0);
    }
    return {
      label: `${COL_NAMES[l]}·#${i + 1}`,
      act,
      gradMag,
    };
  }, [selectedNode, weave]);

  const visual = (
    <SvgStage
      width={W}
      height={H}
      label="多层神经网络正向信号与反向梯度光网，可拖动画布调节输入或点击神经元探针"
      onDrag={handleStageDrag}
    >
      <defs>
        <linearGradient id={`${uid}-signal`} gradientUnits="userSpaceOnUse" x1="60" x2="580">
          {colors.map((color, i) => (
            <stop key={i} offset={i / 2} stopColor={color} />
          ))}
        </linearGradient>
        <radialGradient id={`${uid}-flare`}>
          <stop stopColor="#fff" />
          <stop offset=".16" stopColor={bright} />
          <stop offset=".44" stopColor={bright} stopOpacity=".42" />
          <stop offset="1" stopColor={bright} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-ion`} cx=".32" cy=".22" r=".8">
          <stop stopColor="#ffffff" />
          <stop offset=".23" stopColor="#a1edff" />
          <stop offset=".61" stopColor="#2679b7" />
          <stop offset=".92" stopColor="#0b2850" />
          <stop offset="1" stopColor="#beadff" />
        </radialGradient>
        <filter id={`${uid}-bloom`} filterUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      {/* Fine orbits run behind the nodes, without an opaque canvas. */}
      <g stroke="var(--ik-accent)" fill="none" opacity=".18">
        {Array.from({ length: 9 }, (_, k) => (
          <ellipse
            key={k}
            cx="316"
            cy={CY}
            rx={248 + k * 8}
            ry={152 + k * 3}
            transform={`rotate(${-14 + k * 1.7} 316 190)`}
            strokeWidth=".8"
            strokeDasharray={k === 4 ? "3 6" : undefined}
          />
        ))}
      </g>
      <g fill="none">
        {edges.map((layer, l) =>
          layer.map((row, i) =>
            row.map(({ v, s }, j) => {
              const from = nodes[l][j],
                to = nodes[l + 1][i];
              const inspected =
                selectedNode &&
                ((selectedNode.l === l && selectedNode.i === j) || (selectedNode.l === l + 1 && selectedNode.i === i));
              return (
                <path
                  key={`${l}-${i}-${j}`}
                  d={`M${from.x} ${from.y} ${seg(from, to)}`}
                  stroke={inspected ? "var(--ik-ink)" : v >= 0 ? "var(--axon-a)" : "var(--axon-b)"}
                  strokeOpacity={inspected ? 0.85 : svgNumber(0.11 + 0.49 * s)}
                  strokeWidth={svgNumber(0.75 + 1.42 * s)}
                />
              );
            }),
          ),
        )}
      </g>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
        <path d={primaryD} stroke="var(--ik-paper)" strokeWidth="10" />
        <path d={secondaryD} stroke={colors[0]} strokeWidth="2" strokeOpacity=".9" strokeDasharray="1 5" />
        <path d={primaryD} stroke={bright} strokeWidth="18" opacity=".32" filter={`url(#${uid}-bloom)`} />
        <path d={primaryD} stroke={`url(#${uid}-signal)`} strokeWidth="7" />
        <path d={primaryD} stroke="#fffbea" strokeWidth="1.25" />
      </g>
      {nodes.map((layer, l) =>
        layer.map((pt, i) => {
          const hot = primaryPath[l] === i;
          const picked = selectedNode?.l === l && selectedNode.i === i;
          const k = intensity[l][i];
          const r = l === 4 ? 17 : l === 0 ? 12 : hot ? 9.5 : svgNumber(5.6 + 2.6 * k);
          const tone = colors[l <= 1 ? 0 : l === 2 ? 1 : 2];
          return (
            <g
              key={`${l}-${i}`}
              transform={`translate(${pt.x} ${pt.y})`}
              style={{ cursor: "pointer" }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setSelectedNode({ l, i })}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setSelectedNode({ l, i });
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse") setSelectedNode(null);
              }}
            >
              {(hot || picked) && <circle r={r * 2.7} fill={`url(#${uid}-flare)`} opacity=".55" />}
              <circle
                r={r}
                fill={`url(#${uid}-ion)`}
                opacity={hot || picked ? 1 : svgNumber(0.66 + 0.34 * k)}
                stroke={hot ? tone : "#fff"}
                strokeWidth={hot ? 2 : 0.85}
              />
              {hot && (
                <>
                  <circle r={r * 0.78} fill={tone} />
                  <circle r={r * 0.51} fill="#fffce8" />
                </>
              )}
              {picked && <circle r={r + 5} fill="none" stroke="var(--ik-ink)" strokeDasharray="2 3" />}
              <circle r={Math.max(12, r + 2)} fill="transparent" />
            </g>
          );
        }),
      )}
      {motion &&
        [0, 1].map((delay) => (
          <g key={`${delay}-${backward}`} pointerEvents="none">
            <circle r="12" fill={`url(#${uid}-flare)`} />
            <circle r="3.5" fill="#fff" />
            <animateMotion
              dur="2s"
              begin={`-${delay}s`}
              repeatCount="indefinite"
              path={primaryD}
              keyPoints={backward ? "1;0" : "0;1"}
              keyTimes="0;1"
              calcMode="linear"
            />
          </g>
        ))}
      <g
        fill="var(--ik-ink)"
        fontWeight="600"
        fontSize="17"
        fontFamily="var(--ik-font-mono)"
        textAnchor="middle"
        pointerEvents="none"
      >
        {nodes[0].map((pt, i) => (
          <text key={i} x={pt.x} y={pt.y + (i === 0 ? -26 : 36)}>
            {fmt(xValues[i])}
          </text>
        ))}
        <g transform={`translate(${out.x} ${out.y})`}>
          <circle r={GAUGE_R} fill="none" stroke="var(--ik-ink)" opacity=".42" />
          <circle
            r={GAUGE_R}
            fill="none"
            stroke={colors[2]}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={`${svgNumber(gaugeLen * weave.p)} ${svgNumber(gaugeLen)}`}
            transform="rotate(-90)"
          />
          <text y="55">{weave.p.toFixed(3)}</text>
        </g>
      </g>
    </SvgStage>
  );

  const legend = probeInfo ? (
    <>
      <span>{probeInfo.label}</span>
      <span>
        激活 <b>{probeInfo.act.toFixed(2)}</b>
      </span>
      <span>
        Σ|∇| <b>{probeInfo.gradMag.toFixed(3)}</b>
      </span>
    </>
  ) : (
    <>
      <span>
        预测 p <b>{weave.p.toFixed(3)}</b>
      </span>
      <span>
        损失 L <b>{weave.loss.toFixed(3)}</b>
      </span>
      <span className="plate-detail">
        {backward
          ? `∂L/∂w* = ${weave.dominantBackwardGrad.toFixed(4)}`
          : `a·w* = ${weave.dominantForwardValue.toFixed(3)}`}
      </span>
    </>
  );

  const controls = (
    <>
      <Slider
        className="plate-slider"
        layout="inline"
        label="输入 x₁"
        min={-1.4}
        max={1.4}
        step={0.05}
        value={x1}
        onChange={handleSlider}
        format={fmt}
      />
      <div className="plate-options" role="group" aria-label="切换正向与反向传播模式">
        <button type="button" aria-pressed={!backward} onClick={() => setBackward(false)}>
          ① 正向信号 →
        </button>
        <button type="button" aria-pressed={backward} onClick={() => setBackward(true)}>
          ② 反向梯度 ←
        </button>
        <button type="button" aria-pressed={sweeping} onClick={() => setSweeping((s) => !s)}>
          {sweeping ? "暂停" : "扫频"}
        </button>
      </div>
    </>
  );

  return (
    <div ref={rootRef}>
      <EssayHero
        className="essay-neural-hero essay-nn art-plate"
        figureLabel="FIG. 01　/　信号通路"
        figureMeta={backward ? "← BACKWARD" : "FORWARD →"}
        visual={visual}
        legend={legend}
        controls={controls}
        chapters={HERO_CHAPTERS}
      />
    </div>
  );
}
