import { memo, useId, useMemo, useRef, useState } from "react";
import { InlineSlider, useAnimationLoop, useReducedMotion } from "@kit";
import { engravingLayers as layers, penAt, tracePen } from "./pen";

const ticks = Array.from({ length: 120 }, (_, i) => i * 3);

const Engraving = memo(function Engraving({ n, single }: { n: number; single: boolean }) {
  const uid = useId();
  const path = useMemo(() => tracePen(n), [n]);
  const ink = `url(#${uid}-ink)`;
  return (
    <>
      <defs>
        <path d={path} id={uid} />
        <linearGradient id={uid + "-ink"} x1=".035" y1=".18" x2=".93" y2=".85">
          <stop stopColor="var(--pg-sea)" />
          <stop offset=".36" stopColor="var(--pg-azure)" />
          <stop offset=".7" stopColor="var(--pg-blue)" />
          <stop offset="1" stopColor="var(--pg-violet)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="var(--pg-hair)">
        <circle r="205" />
        <circle r="195" strokeDasharray="1 4" />
        <path d="M-240 0H240M0 -224V224" />
        {ticks.map((a) => (
          <path
            key={a}
            transform={`rotate(${a})`}
            d={a % 90 === 0 ? "M0 -201v-18" : a % 15 === 0 ? "M0 -205v-9" : "M0 -205v-3"}
            strokeWidth={a % 15 === 0 ? 1.35 : 0.85}
          />
        ))}
      </g>
      <g stroke={ink} strokeLinejoin="round" fill={single ? "none" : ink} fillOpacity=".012">
        {single ? (
          <use href={"#" + uid} strokeWidth="2.05" />
        ) : (
          layers.map(({ offset, scale, width }, i) => (
            <use
              key={i}
              href={"#" + uid}
              transform={`rotate(${(offset / (n + 1)).toFixed(4)}) scale(${scale.toFixed(4)})`}
              strokeWidth={width}
              strokeOpacity={i === layers.length - 1 ? 1 : 0.74}
            />
          ))
        )}
      </g>
      <g stroke="var(--pg-blue)" fill="var(--ik-paper)">
        {Array.from({ length: n + 1 }, (_, i) => {
          const p = penAt(i / (n + 1), n);
          return <circle key={i} cx={p.x.toFixed(3)} cy={p.y.toFixed(3)} r="2.6" strokeWidth="1.35" />;
        })}
      </g>
      <path d="M-5 0H5M0 -5V5" stroke="currentColor" strokeWidth="1.25" />
    </>
  );
});

function Nib({ turn, n, single }: { turn: number; n: number; single: boolean }) {
  const { x, y, joint } = penAt(turn, n);
  // Sample in time (not stroke length): the speed along the curve is nonuniform.
  const trail = single
    ? Array.from({ length: 41 }, (_, i) => {
        const p = penAt(turn - (40 - i) / (125 * (n + 1)), n);
        return (i === 0 ? "M" : "L") + p.x.toFixed(2) + " " + p.y.toFixed(2);
      }).join("")
    : "";
  return (
    <g fill="none">
      <g transform={`rotate(${(turn * 360).toFixed(3)})`} stroke="var(--pg-red)">
        <path d="M0 -200v-16" strokeWidth="1.8" />
        <path d="M-3.5 -220H3.5L0 -215Z" fill="var(--pg-red)" />
      </g>
      {single && (
        <>
          <g stroke="var(--pg-hair)" strokeDasharray="2.5 4">
            <circle r="117" />
            <circle r="72" cx={joint.x} cy={joint.y} />
          </g>
          <path d={trail} stroke="var(--pg-red)" strokeWidth="3" strokeLinecap="round" />
          <path
            d={`M0 0L${joint.x} ${joint.y}L${x} ${y}`}
            stroke="var(--ik-ink)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <g fill="var(--ik-paper)" stroke="var(--ik-ink)" strokeWidth="1.5">
            <circle cx={joint.x} cy={joint.y} r="4" />
            <circle r="4" />
          </g>
        </>
      )}
      <g transform={`translate(${x.toFixed(3)} ${y.toFixed(3)})`} fill="var(--pg-red)">
        <circle r="12" opacity=".16" />
        <circle r="5.5" strokeWidth="2" stroke="var(--ik-paper)" />
      </g>
    </g>
  );
}

export default function Rosette() {
  const [n, setN] = useState(7);
  const [single, setSingle] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [turn, setTurn] = useState(0.125);
  const [hover, setHover] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const t = playing || single || reduced ? turn : (hover ?? turn);
  useAnimationLoop((dt) => setTurn((a) => (a + dt / 15) % 1), { playing: playing && !reduced, rootRef: root });

  function toggle() {
    if (reduced) {
      setPlaying(false);
      setTurn((a) => (a + 1 / 48) % 1);
      setSingle(true);
      return;
    }
    setPlaying(!playing);
    if (!playing) setSingle(true);
  }
  return (
    <div className="pg-cover" ref={root}>
      <div className="pg-copy">
        <div className="pg-kicker">
          <svg
            width="27"
            height="20"
            viewBox="0 0 32 22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            {[0, 4.5, 9].map((y) => (
              <path key={y} transform={`translate(0 ${y})`} d="M1 9C12 9 9 2 18 2H31" />
            ))}
          </svg>
          INTERACTIVE KIT <span>V2.0</span>
        </div>
        <h1>
          交互<span>图谱</span>
        </h1>
        <p className="pg-sub">为交互式写作设计的图形与实验。</p>
        <div className="pg-prompt">
          <p>
            长臂正转一圈，短臂反转
            <InlineSlider
              label="短臂圈数"
              min={2}
              max={12}
              value={n}
              onChange={(v) => {
                setN(v);
                if (!single) setTurn(1 / (v + 1));
              }}
            />{" "}
            圈。
            <br />
            笔尖一共描出 <strong>{n + 1}</strong> 片花瓣。
          </p>
        </div>
        <div className="pg-tools">
          <button type="button" className="pg-play" onClick={toggle}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
              <path d={playing && !reduced ? "M3 2H7V14H3ZM10 2H14V14H10Z" : "M3 1L15 8L3 15Z"} />
            </svg>
            {reduced ? "单步绘制" : playing ? "暂停转臂" : "演示转臂"}
          </button>
          <button
            type="button"
            className="pg-mode"
            onClick={() => {
              setPlaying(false);
              setSingle(!single);
            }}
          >
            <svg
              viewBox="0 0 20 20"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.45"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {single ? (
                <path d="m1 6 9-4 9 4-9 4ZM1 10l9 4 9-4M1 14l9 4 9-4" />
              ) : (
                <path d="M1 14C14 13 13 3 10 3S6 13 19 14" />
              )}
            </svg>
            {single ? "叠印成图" : "只看一条曲线"}
          </button>
        </div>
      </div>
      <figure className="pg-plate">
        <svg
          viewBox="0 0 548 454"
          role="img"
          aria-label={`两支转臂合成的 ${n + 1} 瓣曲线，${single ? "单线" : layers.length + " 层叠印"}`}
          onPointerMove={(e) => {
            if (single || reduced || e.pointerType !== "mouse") return;
            const rect = e.currentTarget.getBoundingClientRect();
            const angle = Math.atan2(e.clientX - rect.left - rect.width / 2, rect.top + rect.height / 2 - e.clientY);
            setHover((1 + angle / (Math.PI * 2)) % 1);
          }}
          onPointerLeave={() => setHover(null)}
        >
          <g transform="translate(274 227)">
            <Engraving n={n} single={single} />
            <Nib turn={t} n={n} single={single} />
          </g>
          <g className="pg-stamps">
            <text x="12" y="40">
              FIG. 01
            </text>
            <text x="536" y="40" textAnchor="end">
              1 : −{n}
            </text>
            <text x="12" y="423" fill="var(--pg-red)">
              θ {String(Math.floor(t * 360)).padStart(3, "0")}°
            </text>
            <text x="536" y="423" textAnchor="end">
              {single ? "× 01" : "× " + layers.length}
            </text>
            <path stroke="currentColor" d="M12 51h32M504 51h32M12 402h32M504 402h32" opacity=".55" />
          </g>
        </svg>
        <figcaption>
          {single ? "两臂同向时，笔尖到达最外点。" : `同一条曲线，逐层旋转、缩放，叠印 ${layers.length} 次。`}
        </figcaption>
      </figure>
    </div>
  );
}
