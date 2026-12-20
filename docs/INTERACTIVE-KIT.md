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

## 3. `@kit` 导出清单（v0.3）

```ts
import {
  // 容器与叙事壳
  EssayHero,
  FigureFrame,
  Workspace,
  SplitStage,
  ScrollyStage,
  // 教学交互控件
  Slider,
  Segmented,
  PlayBar,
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
  // Hooks & 跨岛状态
  useReadingStep,
  useAnimationLoop,
  useReducedMotion,
  createInteractiveStore,
  useStore,
  useStoreSelector,
  // 纯数学与坐标映射
  clamp,
  lerp,
  invLerp,
  snap,
  niceTicks,
  createScale,
  createPlot,
  // 感知均匀数据色阶
  lerpRgb,
  rgbCss,
  divergingColor,
  sequentialColor,
} from "@kit";
```

- **容器与叙事壳**：
  - `FigureFrame`：统一图号、标题、副标题、图注与主题色作用域（支持 `accent` / `accentSoft`）。
  - `Workspace`：基于原生 `<dialog>` 的内联/全屏实验室容器，切换时不卸载 React 子树与画布。
  - `SplitStage`：宽画布 + 控件栏双栏布局（`ratio="wide" | "balanced"`），窄屏自动单列堆叠。
  - `ScrollyStage` + `useReadingStep`：桌面端固定画布随段落滚动切换，同时支持点击步骤手动锁定。
- **教学交互控件**：
  - `Slider`：带 `tabular-nums` 等宽读数、自定义 `format`、预设 `marks` 与复位按钮。
  - `Segmented`：泛型分段切换器 / 场景预设组（`role="group"` + `aria-pressed`）。
  - `PlayBar` + `useAnimationLoop`：播放/暂停、单步、重置、倍速切换；离屏或页面隐藏时自动暂停。
  - `MetricStrip`：等宽指标卡片条，避免拖动参数时数字抖动。
  - `Toggle`：无障碍布尔开关（`role="switch"`），适合图层/遮罩/对数轴切换。
  - `SignedMeter`：零中心对称有符号计量条（正负双色），适合展示权重、梯度、残差与得分。
  - `FormulaLine`：轻量实时公式代入条（免 KaTeX 重排，拖动时等宽不抖动）。
  - `Callout`：带 `aria-live="polite"` 的实时判定与教学观察提示条。
- **SVG / HiDPI Canvas 画布层与坐标/色彩工具**：
  - `createScale` / `createPlot`：纯函数坐标系统（`toScreen`、`toData`、`clampData`、`pathFromPoints`、`niceTicks`），可在 `node --test` 中直接单测。
  - `divergingColor` / `sequentialColor` / `lerpRgb` / `rgbCss`：明暗两套校准的出版级连续色阶（暖陶–深青双极色阶与靛青–羊皮纸顺序色阶），适合 `ImageData` 热力图与地形场。
  - `SvgStage`：内置 `getScreenCTM().inverse()` 拖拽期矩阵缓存 + `requestAnimationFrame` 指针合帧、`setPointerCapture` 与移动端 `touch-action: none`。
  - `DragHandle`：带大触控热区、双环焦点态、可选 `dropTo` 坐标轴虚线投影以及键盘方向键微调（`Shift` 5 倍步进）的可拖拽 SVG 点。
  - `GridAxes`：基于 `PlotSystem` 一行渲染低噪点虚线网格、零轴线与等宽刻度。
  - `PlotCanvas`：`ResizeObserver` + `devicePixelRatio` 自适应高分屏 `<canvas>`，支持单层 `draw` 或**双层离屏缓存（`drawBackground` + `drawOverlay`）**与 rAF 指针合帧。
- **首批领域积木（`blocks/`）**：
  - `Sparkline`：多序列趋势/损失曲线图，支持线性与对数纵轴（`logScale`）及当前步标记。
  - `BarChart`：紧凑概率/权重分布柱状图，支持正负值与高亮项。
- **跨岛状态与无障碍钩子**：
  - `createInteractiveStore` / `useStore` / `useStoreSelector`：零依赖跨 Astro Island 共享状态工具。
  - `useReducedMotion`：响应式订阅系统 `prefers-reduced-motion` 偏好。

---

## 4. 主题与样式约定

每篇文章只需覆写 `--ik-accent`（及可选 `--ik-accent-soft`），其余明暗背景、边框、字体、焦点环和 `prefers-reduced-motion` 均由 `tokens.css` 自动处理：

```css
.essay-my-topic {
  --ik-accent: #1c6b7c;
  --ik-accent-soft: color-mix(in srgb, var(--ik-accent) 14%, transparent);
}
```

本地实时样本间：运行 `npm run dev` 后访问 `/interactive/kit/`（已设置 `noindex` 和 `data-pagefind-ignore`）。

---

## 5. 新建一篇交互文章（脚手架）

```bash
npm run interactive:new -- --slug bayes-theorem --title "贝叶斯更新直觉" --subtitle "Bayes Update" --accent "#1c6b7c"
```

命令会自动生成 6 个文件（默认 `draft: true`）：
- `src/interactive/essays/<slug>/model.ts`（纯函数模型）
- `src/interactive/essays/<slug>/manifest.ts`（专栏清单，构建时自动发现）
- `src/interactive/essays/<slug>/essay.css`
- `src/interactive/essays/<slug>/Lab.tsx`（基于 `@kit`）
- `scripts/<slug>.test.mjs`（`node --test` 单元测试）
- `src/content/blog/visual-<slug>.mdx`（含 `cover: auto` 与 `lab` 锚点）

专栏封面无需再修改 `src/content.config.ts` 的 enum：`cover: auto` 会自动生成确定性几何封面；如需定制交互式封面，在 `manifest.ts` 中提供 `dial` 与懒加载 `loadDriver` 即可。

---

## 6. 何时晋升到 `kit/blocks/`（三次法则）

某个可视化图形只在 1～2 篇文章中出现时，保留在各自 `essays/<slug>/` 目录内；**第 3 次在不同文章中复用时**，再提炼进 `src/interactive/kit/blocks/`。
