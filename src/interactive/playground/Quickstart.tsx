import { useEffect, useState } from "react";

import { Specimen, SymbolIcon } from "./Specimen";

const templates = [
  {
    key: "lab",
    title: "参数实验",
    label: "直线的斜率与截距",
    hint: "拖动探测点，试验一组参数。适合只有一张主图的独立实验。",
    slug: "linear-probe",
  },
  {
    key: "scrolly",
    title: "滚动叙事",
    label: "沿抛物线下降",
    hint: "让段落和时间轴共用同一步骤。适合拆解一次迭代或一段推导。",
    slug: "descent-steps",
  },
  {
    key: "matrix",
    title: "矩阵联动",
    label: "因果遮罩",
    hint: "选中矩阵的一行，观察遮罩前后的权重。适合比较多项输入的贡献。",
    slug: "masked-weights",
  },
  {
    key: "package",
    title: "独立项目",
    label: "安装到另一个 React 项目",
    hint: "在博客根目录打包，把生成的 .tgz 拷到使用 React 19 的项目根目录，再执行安装。上方完整代码可直接作为组件文件使用。",
    slug: "",
  },
];

export default function Quickstart() {
  const [index, setIndex] = useState(0);
  const [custom, setCustom] = useState("");
  const [notice, setNotice] = useState("");
  const template = templates[index];
  const slug = custom || template.slug;
  const portable = template.key === "package";
  const valid = portable || (slug !== "auto" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug));
  const command = portable
    ? "npm run kit:pack\n# 复制 .task-artifacts/kit-v2/ 中的压缩包，在目标项目执行：\nnpm install ./bx33661-interactive-kit-2.0.0.tgz"
    : "npm run interactive:new -- --slug " +
      slug +
      " --template " +
      template.key +
      "\nnode --test scripts/" +
      slug +
      ".test.mjs\nnpm run kit:dev\n# 预览：/interactive/kit/preview/visual-" +
      slug +
      "/";
  useEffect(() => {
    setNotice("");
  }, [command]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2300);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <section id="start" className="pg-start">
      <div className="pg-section">
        <h2>开始创作</h2>
        <small>QUICK START</small>
        <a href="#main-content">
          回到页首 <SymbolIcon name="up" />
        </a>
      </div>
      <div className="pg-start-body">
        <div>
          <div role="group" aria-label="选择接入方式" className="pg-templates">
            {templates.map((t, i) => (
              <button type="button" key={t.key} aria-pressed={index === i} onClick={() => setIndex(i)}>
                <Specimen id={t.key} />
                {t.title}
              </button>
            ))}
          </div>
          <h3>{template.label}</h3>
          <p>{template.hint}</p>
        </div>
        <div className="pg-command">
          <div>
            {portable ? (
              <strong>React 19 · ESM</strong>
            ) : (
              <label>
                文章标识
                <input
                  type="text"
                  spellCheck={false}
                  maxLength={64}
                  autoCapitalize="none"
                  placeholder={template.slug}
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  aria-invalid={!valid}
                />
              </label>
            )}
            <button
              type="button"
              disabled={!valid}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(command);
                  setNotice("已复制");
                } catch {
                  setNotice("请手动复制");
                }
              }}
              aria-live="polite"
            >
              <SymbolIcon name="copy" />
              {notice || "复制命令"}
            </button>
          </div>
          {valid ? (
            <pre>
              <code>
                {command.split("\n").map((line, i, rows) => (
                  <span key={i} data-note={line.startsWith("#")}>
                    {line}
                    {i + 1 < rows.length ? "\n" : ""}
                  </span>
                ))}
              </code>
            </pre>
          ) : (
            <p role="alert">请用小写英文字母、数字和单个连字符分隔各段。auto 是保留名称。</p>
          )}
          {!portable && <small>仅生成草稿和测试，不覆盖已有文件。</small>}
        </div>
      </div>
    </section>
  );
}
