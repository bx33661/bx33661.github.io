# Interactive Kit (`@kit`) · 交互组件库规范

`src/interactive/kit/` 是面向交互式技术写作（Explorable Explanations）的轻量组件库底座。它与博客页面、内容集合和具体文章彻底解耦，方便未来直接抽离为独立 npm 包。

---

## 1. 四层架构与依赖红线

```text
Layer 0 · Tokens 契约       src/interactive/kit/tokens.css
Layer 1 · 通用交互原语      src/interactive/kit/{primitives,hooks,state}
Layer 2 · 领域积木（按需）  src/interactive/kit/blocks/     # 遵循“三次法则”
Layer 3 · 作品自治模块      src/interactive/essays/<slug>/  # 每篇独立
```

ESLint（`eslint.config.js`）强制执行两条边界规则：
1. **`src/interactive/kit/**` 禁止引入博客耦合模块**：不能 import `@/components/*`、`@/layouts/*`、`@/pages/*`、`@/config`、`@/lib/*`、`@/i18n`、`astro:content` 或 `essays/*`。
2. **`src/interactive/essays/**` 禁止跨文章互相引入**：共享逻辑必须上浮到 `@kit`。

---

## 2. 交互内容三级选型

| 层级 | 适用场景 | 推荐实现 |
| :--- | :--- | :--- |
| **L1 轻图解** | 架构图、流程示意、普通文章里的轻量切换卡 | 纯 Astro + SVG + 少量原生 `<script>`（零 React 运行时） |
| **L2 段落小实验** | 1～3 个滑块/预设联动、参数读数、局部可视化 | React Island (`client:visible`) + `@kit` 原语 |
| **L3 交互视界长文** | 多章节联动、滚动叙事、动画模拟、全屏实验室 | `src/interactive/essays/<slug>/`（`model.ts` + 单测 + 拆分后的 Lab 岛 + `Workspace`） |

---

## 3. `@kit` 导出清单（v0.6）

```ts
import {
  // 容器与叙事壳
  EssayHero,
  FigureFrame,
  Workspace,
  SplitStage,
  ScrollyStage,
  // 印刷排版与教学交互控件
  FocalStat,
  ReadoutList,
  QuizCheck,
  Slider,
  Segmented,
  PlayBar,
  TimelineScrubber,
  MetricStrip,
  Toggle,
  SignedMeter,
  Callout,
  FormulaLine,
  // SVG / HiDPI Canvas 画布层
  SvgStage,
  DragHandle,
  GridAxes,
  PlotCanvas,
  // 领域积木（三次法则）
  Sparkline,
  BarChart,
  WeightBars,
  MatrixGrid,
  CompareCurtain,
  FlowRibbons,
  // Hooks & 跨岛/URL 状态
  useReadingStep,
  useAnimationLoop,
  useReducedMotion,
  useSpring,
  useThemeMode,
  createInteractiveStore,
  useStore,
  useStoreSelector,
  useUrlState,
  encodeUrlParams,
  decodeUrlParams,
  // 纯数学、弹簧物理与坐标映射
  clamp,
  lerp,
  invLerp,
  snap,
  niceTicks,
  createScale,
  createPlot,
  stepSpring,
  computeRibbonGeometry,
  // 感知均匀数据色阶
  lerpRgb,
  rgbCss,
  divergingColor,
  sequentialColor,
} from "@kit";
```

- **容器与叙事壳**：
  - `EssayHero`：左右分栏杂志封面 + 深色玻璃舞台（支持顶部标尺 `figureLabel` / `figureMeta`、底部图例 `legend`、下方平静控制条 `controls` 与 6 格章节导航 `chapters`）。
  - `FigureFrame`：纸面图板容器，支持三种变体 `variant="default" | "slim" | "bare"`（`slim` 为单行极细顶栏，`bare` 无顶栏，把视觉焦点让给图形与大号衬线读数）。
  - `Workspace`：基于原生 `<dialog>` 的单层全屏实验室容器（无需再内嵌 `FigureFrame`），切换全屏时不卸载 React 子树与画布。
  - `SplitStage`：点阵制图纸画布 + 留白舒展控件栏双栏布局（`ratio="wide" | "balanced"`），窄屏自动单列堆叠。
  - `ScrollyStage` + `useReadingStep`：桌面端固定画布随段落滚动切换，同时支持点击步骤手动锁定。
- **印刷排版与教学交互控件**：
  - `FocalStat`：大号衬线主读数 + 可选 `kicker` 与等宽副指标（`tone="accent" | "warn" | "default"`）。
  - `ReadoutList`：极细底线键值列表，支持彩色圆点 `dotColor` 与等宽数字对齐。
  - `QuizCheck`：嵌入式随堂小测横条（`CHECK / 01` + 问题 + 平铺印刷按钮 + `aria-live` 即时解析）。
  - `Slider`：支持 `layout="stacked" | "inline"`，带 `tabular-nums` 等宽读数、自定义 `format`、预设 `marks` 与复位按钮。
  - `Segmented`：平铺深墨反白印刷按钮组（`role="group"` + `aria-pressed`）。
  - `PlayBar` + `useAnimationLoop`：播放/暂停、单步、重置、倍速切换；离屏或页面隐藏时自动暂停。
  - `TimelineScrubber`：带关键阶段里程碑（`milestones`）、前后单步与可拖拽滑轨的统一时间轴。
  - `MetricStrip`：等宽指标横条，避免拖动参数时数字抖动。
  - `Toggle`：无障碍布尔开关（`role="switch"`），适合图层/遮罩/对数轴切换。
  - `SignedMeter`：零中心对称有符号计量条（正负双色），适合展示权重、梯度、残差与得分。
  - `FormulaLine`：左竖线等宽实时公式块（免 KaTeX 重排，拖动时等宽不抖动）。
  - `Callout`：带 `aria-live="polite"` 的实时判定与警告提示条（建议仅用于关键警告或观察，常规说明优先用 `.ik-note` 段落）。
- **SVG / HiDPI Canvas 画布层与坐标/色彩工具**：
  - `createScale` / `createPlot`：纯函数坐标系统（`toScreen`、`toData`、`clampData`、`pathFromPoints`、`niceTicks`），可在 `node --test` 中直接单测。
  - `divergingColor` / `sequentialColor` / `lerpRgb` / `rgbCss`：明暗两套校准的出版级连续色阶，适合 `ImageData` 热力图与地形场。
  - `SvgStage`：内置 `getScreenCTM().inverse()` 拖拽期矩阵缓存 + `requestAnimationFrame` 指针合帧、`setPointerCapture` 与移动端 `touch-action: none`。
  - `DragHandle`：带大触控热区、双环焦点态、可选 `dropTo` 坐标轴虚线投影以及键盘方向键微调（`Shift` 5 倍步进）的可拖拽 SVG 点。
  - `GridAxes`：基于 `PlotSystem` 一行渲染低噪点虚线网格、零轴线与等宽刻度。
  - `PlotCanvas`：`ResizeObserver` + `devicePixelRatio` 自适应高分屏 `<canvas>`，支持单层 `draw` 或**双层离屏缓存（`drawBackground` + `drawOverlay`）**、主题切换自动重绘与 rAF 指针合帧。
- **领域积木（`blocks/`）**：
  - `Sparkline`：多序列趋势/损失曲线图，支持线性与对数纵轴（`logScale`）及当前步标记。
  - `BarChart`：紧凑概率/权重/BIC 对比柱状图，支持正负值与高亮项。
  - `WeightBars`：横向概率/权重比例条，支持 `baseline` 垂直对比刻度线与 `blocked` 屏蔽态。
  - `MatrixGrid`：可点选行或单元格的矩阵热力图（注意力矩阵、混淆矩阵、相关系数矩阵），支持 `sequential` / `diverging` 双色阶与斜纹遮罩态。
  - `CompareCurtain`：支持拖拽与键盘方向键的左右拉帘前后对比器（适用于图像压缩、量化、去噪或模型前后对比）。
  - `FlowRibbons` + `computeRibbonGeometry`：源到目标的非重叠三次贝塞尔流线编织图，支持点击聚焦目标、入向权重动画脉络与 `prefers-reduced-motion` 自动降级。
- **动效、主题、跨岛状态与无障碍钩子**：
  - `useSpring` / `stepSpring`：阻尼弹簧数值插值钩子（点击预设时丝滑过渡，自动响应 `useReducedMotion`，收敛后零空转）。
  - `useThemeMode`：响应式订阅当前站点 `light` / `dark` 主题模式，方便 Canvas/SVG 画布与色板实时重绘。
  - `useUrlState` / `encodeUrlParams` / `decodeUrlParams`：零依赖可分享实验状态钩子，一键生成包含非默认参数的分享链接。
  - `createInteractiveStore` / `useStore` / `useStoreSelector`：零依赖跨 Astro Island 共享状态工具。
  - `useReducedMotion`：响应式订阅系统 `prefers-reduced-motion` 偏好。

---

## 4. 主题与样式约定

所有强调底色均按当前作用域的 `--ik-accent` 实时 `color-mix()` 计算，每篇文章只需覆写 `--ik-accent`（及可选 `--ik-accent-2`），无需再维护 `--ik-accent-soft`：

```css
.essay-my-topic {
  --ik-accent: #1c6b7c;
  --ik-accent-2: #c95228;
}
```

本地实时样本间：运行 `npm run dev` 后访问 `/interactive/kit/`（已设置 `noindex` 和 `data-pagefind-ignore`）。

---

## 5. 新建一篇交互文章（脚手架）

```bash
npm run interactive:new -- --slug bayes-theorem --title "贝叶斯更新直觉" --subtitle "Bayes Update" --accent "#1c6b7c" --template lab
```

支持三种内置模板（`--template`）：
- `lab`（默认）：单层 `Workspace` + `SvgStage` + `DragHandle` + `FocalStat` + `ReadoutList` + `QuizCheck`
- `scrolly`：`ScrollyStage` 滚动叙事 + `TimelineScrubber` 时间轴 + `QuizCheck`
- `matrix`：`MatrixGrid` 交互热力矩阵 + `WeightBars` 基线对比比例条 + `QuizCheck`

命令会自动生成 6 个文件（默认 `draft: true`）：
- `src/interactive/essays/<slug>/model.ts`（纯函数模型）
- `src/interactive/essays/<slug>/manifest.ts`（专栏清单，构建时自动发现）
- `src/interactive/essays/<slug>/<slug>.css`（避免大小写不敏感文件系统上的 CSS 命名冲突）
- `src/interactive/essays/<slug>/Lab.tsx`（单层 `Workspace` + `FocalStat` + `ReadoutList` + `QuizCheck`）
- `scripts/<slug>.test.mjs`（`node --test` 单元测试）
- `src/content/blog/visual-<slug>.mdx`（含 `cover: auto` 与 `lab` 锚点）

专栏封面无需再修改 `src/content.config.ts` 的 enum：`cover: auto` 会自动生成确定性几何封面；如需定制交互式封面，在 `manifest.ts` 中提供 `dial` 与懒加载 `loadDriver` 即可。

---

## 6. 何时晋升到 `kit/blocks/`（三次法则）

某个可视化图形只在 1～2 篇文章中出现时，保留在各自 `essays/<slug>/` 目录内；**第 3 次在不同文章中复用时**，再提炼进 `src/interactive/kit/blocks/`。
