import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { useThemeMode } from "@kit";
import { Specimen, SymbolIcon } from "./Specimen";
import Learning from "./examples/learning";

type Recipe = { id: string; name: string; tools: string; article?: string };
const gmm = "/blog/visual-gmm-em/";
const attention = "/blog/visual-self-attention/";
const recipes: readonly Recipe[] = [
  {
    id: "learning",
    name: "预测与验证",
    tools: "PredictFirst · InlineSlider · Observation · Challenge · Derivation · Transition · SceneTransition",
    article: gmm + "#gmm-soft",
  },
  {
    id: "marks",
    name: "标注与放大",
    tools: "Annotation · MathLabel · LinkedHighlight · FocusRegion · ZoomLens · ColorScale",
    article: gmm + "#gmm-soft",
  },
  {
    id: "demo-lab",
    name: "可复现实验",
    tools: "Experiment · useExperiment · seededRandom · Workspace · 快照 记录 回放 分享",
    article: attention + "#at-lab",
  },
  {
    id: "controls",
    name: "波形与播放",
    tools: "Slider · PlayBar · MetricStrip · useAnimationLoop",
    article: gmm + "#gmm-lab",
  },
  {
    id: "plot-2d",
    name: "拖拽与公式",
    tools: "SvgStage · DragHandle · GridAxes · createPlot · SignedMeter · FormulaLine · FocalStat",
    article: gmm + "#gmm-soft",
  },
  { id: "matrix", name: "矩阵与权重", tools: "MatrixGrid · WeightBars · Toggle", article: attention + "#at-lab" },
  { id: "ribbons", name: "流线编织", tools: "FlowRibbons · computeRibbonGeometry · useSpring", article: attention },
  { id: "motion", name: "拉帘与时间轴", tools: "CompareCurtain · TimelineScrubber · useUrlState · useSpring" },
  { id: "scrolly", name: "滚动叙事", tools: "ScrollyStage · useReadingStep" },
  { id: "canvas", name: "标量场画布", tools: "PlotCanvas · divergingColor · sequentialColor · HiDPI" },
  { id: "blocks", name: "趋势与分布", tools: "BarChart · Sparkline · Softmax", article: gmm + "#gmm-lab" },
  {
    id: "editorial",
    name: "排版与小测",
    tools: "FigureFrame · SplitStage · FocalStat · ReadoutList · QuizCheck · Segmented · Slider",
  },
  { id: "store", name: "跨岛状态", tools: "createInteractiveStore · useStore" },
];
const accents = [
  ["靛蓝", "#1657bb", "#8ebfff"],
  ["青瓷", "#096775", "#74dbd2"],
  ["赤陶", "#b34929", "#ff987b"],
  ["松绿", "#1d6f52", "#6adaad"],
] as const;
// The first example is part of the server-rendered page; lazy-load only the rest.
const demos = import.meta.glob<{ default: ComponentType }>(["./examples/*.tsx", "!./examples/learning.tsx"]);
const sources = import.meta.glob<string>("./examples/*.tsx", { query: "?raw", import: "default" });
const pad = (n: number) => String(n).padStart(2, "0");

// Keep source as text: no injected markup, and no highlighter in the preview bundle.
function Listing({ code }: { code: string }) {
  const lines = code.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <span key={i} className="pg-line">
          {line
            .split(
              /(\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`|\b(?:import|export|const|let|return|type|function|default|from|if|else|for|of|true|false|null|undefined)\b|\b[A-Z]\w*|\b\d+(?:\.\d+)?\b)/g,
            )
            .map((part, j) => {
              if (j % 2 === 0) return part;
              const token = part.startsWith("//")
                ? "comment"
                : /^[`'"]/.test(part)
                  ? "string"
                  : /^[A-Z]/.test(part)
                    ? "type"
                    : /^\d/.test(part)
                      ? "number"
                      : "keyword";
              return (
                <span key={j} data-token={token}>
                  {part}
                </span>
              );
            })}
          {i + 1 < lines.length ? "\n" : ""}
        </span>
      ))}
    </>
  );
}

function Source({ id }: { id: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let obsolete = false;
    sources["./examples/" + id + ".tsx"]()
      .then((src) => {
        if (!obsolete)
          setCode(
            'import "@bx33661/interactive-kit/style.css";\n' +
              src.replaceAll('from "@kit"', 'from "@bx33661/interactive-kit"'),
          );
      })
      .catch(() => {
        if (!obsolete) setError(true);
      });
    return () => {
      obsolete = true;
    };
  }, [id]);
  useEffect(() => {
    const timer = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <div className="pg-source">
      <div>
        <span>{id}.tsx</span>
        <button
          type="button"
          disabled={!code}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setNotice("已复制");
            } catch {
              setNotice("请手动选择并复制");
            }
          }}
          aria-live="polite"
        >
          <SymbolIcon name="copy" />
          {notice || "复制代码"}
        </button>
      </div>
      <pre tabIndex={0} aria-label="当前示例的完整源代码">
        <code>{error ? "源码加载失败，请刷新页面。" : code ? <Listing code={code} /> : "正在读取…"}</code>
      </pre>
    </div>
  );
}

function Demo({ id }: { id: string }) {
  const [Example, setExample] = useState<ComponentType | null>(() => (id === "learning" ? Learning : null));
  const [error, setError] = useState(false);
  useEffect(() => {
    if (id === "learning") return;
    let obsolete = false;
    demos["./examples/" + id + ".tsx"]()
      .then((mod) => {
        if (!obsolete) setExample(() => mod.default);
      })
      .catch(() => {
        if (!obsolete) setError(true);
      });
    return () => {
      obsolete = true;
    };
  }, [id]);
  if (!Example)
    return (
      <div role="status" className="pg-loading">
        {error ? "示例加载失败，请刷新页面。" : "正在加载实验…"}
      </div>
    );
  return <Example />;
}

export default function Playground() {
  const [active, setActive] = useState(recipes[0]);
  const [query, setQuery] = useState("");
  const [color, setColor] = useState(0);
  const [source, setSource] = useState(false);
  const index = useRef<HTMLDivElement>(null);
  const mode = useThemeMode();
  const tone = mode === "dark" ? 2 : 1;
  const visible = recipes.filter((r) =>
    (r.id + " " + r.name + " " + r.tools).toLowerCase().includes(query.toLowerCase().trim()),
  );
  useEffect(() => {
    const read = () => {
      const match = recipes.find((r) => location.hash === "#kit-" + r.id);
      if (!match) {
        if (!location.hash) setActive(recipes[0]);
        return;
      }
      setActive(match);
      setQuery("");
      setSource(false);
      document.getElementById("playground")?.scrollIntoView({ block: "start" });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  useEffect(() => {
    const list = index.current;
    const current = list?.querySelector<HTMLElement>("[aria-current]");
    if (!list || !current || list.scrollWidth <= list.clientWidth) return;
    const box = current.getBoundingClientRect(),
      viewport = list.getBoundingClientRect();
    if (box.left < viewport.left - 1 || box.right > viewport.right + 1) list.scrollLeft += box.left - viewport.left;
  }, [active, query]);

  function open(recipe: Recipe) {
    setActive(recipe);
    setSource(false);
    const hash = "#kit-" + recipe.id;
    if (location.hash !== hash) history.pushState(history.state, "", hash);
    const panel = document.getElementById("playground");
    if (panel && (panel.getBoundingClientRect().top < 0 || matchMedia("(max-width: 800px)").matches))
      panel.scrollIntoView({ block: "start" });
  }

  const [arrows, setArrows] = useState({ left: false, right: false });
  useEffect(() => {
    const list = index.current;
    if (!list) return;
    const sync = () => {
      const left = list.scrollLeft > 1;
      const right = list.scrollLeft + list.clientWidth < list.scrollWidth - 1;
      setArrows((p) => (p.left === left && p.right === right ? p : { left, right }));
    };
    sync();
    // Fit whole plates to the rail, including on a rotated phone. The number
    // of visible items does not depend on how many search results remain.
    const resize = new ResizeObserver(() => {
      const slots = Math.max(1, Math.min(recipes.length, Math.floor(list.clientWidth / 84)));
      list.style.setProperty("--pg-slots", String(slots));
      sync();
    });
    resize.observe(list);
    list.addEventListener("scroll", sync, { passive: true });
    return () => {
      resize.disconnect();
      list.removeEventListener("scroll", sync);
    };
  }, [query]);
  const pan = (direction: 1 | -1) => {
    const list = index.current;
    if (list)
      list.scrollBy({
        left: direction * list.clientWidth * 0.75,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
  };
  return (
    <section
      id="playground"
      aria-label="组件实验室"
      style={
        {
          "--ik-accent": accents[color][tone],
          // Preserve a distinct secondary series when the main ink is terracotta.
          "--ik-accent-2": color === 2 ? accents[0][tone] : "var(--ik-data-2)",
          "--pg-count": recipes.length,
        } as CSSProperties
      }
    >
      <div className="pg-section">
        <h2>组件实验室</h2>
        <small>PLAYGROUND / {pad(recipes.length)}</small>
        <a href="#start">
          开始创作 <SymbolIcon name="down" />
        </a>
        <div className="pg-finder">
          <label className="pg-search">
            <SymbolIcon name="search" />
            <input
              type="search"
              aria-label="搜索组件和示例"
              placeholder="搜索组件和示例"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing && visible.length) open(visible[0]);
              }}
            />
          </label>
          {(arrows.left || arrows.right) && (
            <div className="pg-pan">
              <button type="button" aria-label="向左浏览示例" disabled={!arrows.left} onClick={() => pan(-1)}>
                <SymbolIcon name="left" />
              </button>
              <button type="button" aria-label="向右浏览示例" disabled={!arrows.right} onClick={() => pan(1)}>
                <SymbolIcon name="right" />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="pg-catalog">
        <nav aria-label="选择互动示例">
          <div ref={index} className="pg-index">
            {visible.map((recipe) => (
              <a
                key={recipe.id}
                href={"#kit-" + recipe.id}
                aria-current={active === recipe ? "true" : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  open(recipe);
                }}
              >
                <Specimen id={recipe.id} />
                <span>{recipe.name}</span>
              </a>
            ))}
            {!visible.length && (
              <button type="button" onClick={() => setQuery("")}>
                没有匹配项 · 清空
              </button>
            )}
          </div>
        </nav>
        <div className="pg-bench" data-sample={active.id}>
          <div className="pg-bar">
            <h3>
              <span>{pad(recipes.indexOf(active) + 1)}</span>
              {active.name}
            </h3>
            <div className="pg-format" role="group" aria-label="预览或源码">
              <button type="button" aria-pressed={!source} onClick={() => setSource(false)}>
                <SymbolIcon name="eye" />
                实时预览
              </button>
              <button type="button" aria-pressed={source} onClick={() => setSource(true)}>
                <SymbolIcon name="code" />
                完整代码
              </button>
            </div>
            <div className="pg-colors" role="group" aria-label="配色">
              {accents.map((entry, i) => (
                <button
                  key={entry[0]}
                  type="button"
                  title={entry[0]}
                  aria-label={entry[0]}
                  aria-pressed={color === i}
                  onClick={() => setColor(i)}
                  style={{ color: entry[tone] }}
                >
                  <i />
                </button>
              ))}
            </div>
          </div>
          <div className="pg-preview" hidden={source}>
            <Demo key={active.id} id={active.id} />
          </div>
          {source && <Source key={active.id} id={active.id} />}
          <div className="pg-meta">
            <p>{active.tools}</p>
            {active.article && (
              <a href={active.article}>
                文章实例 <SymbolIcon name="jump" />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
