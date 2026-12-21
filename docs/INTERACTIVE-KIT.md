# Interactive Kit 2.0 · 交互视界写作指南

写作时先找一个**读者能亲手改变的变量**。预测、图形、公式和结论应读同一份模型状态。例如，GMM 的浮标可以不动，只改变先验，后验就会反转。读者既能猜结果，也能把变化前后固定下来，寻找两者相等的临界值。

| 想做什么 | 从哪里开始 |
| --- | --- |
| 选组件、试配色、复制完整示例 | `npm run kit:dev`，在终端给出的本地地址打开 `/interactive/kit/` |
| 把一道题改成能动手的图解 | [GMM：预测 → 验证 → 临界值 → 推导](../src/interactive/essays/gmm/SoftAssignLab.tsx) |
| 给现有实验加历史、对照和分享，不重画图 | [自注意力：Lab](../src/components/attention/Essay.tsx) |
| 开一篇新文 | [三种模板](#5-新建一篇交互文章脚手架) |
| 在博客以外安装 | [独立包使用示例](../packages/interactive-kit/README.md) |

当前为私有本地验收版，包名 `@bx33661/interactive-kit`，版本 `2.0.0`。没有公共仓库安装步骤，也不自动发布。旧文章继续从 `@kit` 导入，原有的样本间锚点（例如 `#kit-matrix`）依然可用。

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

## 3. 从实验问题选择组件

### 3.1 图解与讲解

| 需要 | V2 原语 | 使用要点 |
| --- | --- | --- |
| 将参数嵌在句子中 | `InlineSlider` | 一个短数值，给出读屏标签和上下限，保留键盘微调 |
| 关联文字和图形 | `LinkedHighlight`、`FocusRegion` | 按钮负责开关；`controls` 指向同一张图中由 `useId()` 生成的目标。再次点击或按 Esc 撤销 |
| 标注和局部放大 | `Annotation`、`MathLabel`、`ZoomLens` | 使用 SVG 坐标。镜头复用现有的 `<g id=...>`，不要把镜头自身或交互控件放入该组 |
| 标量读数 | `ColorScale` | `value` 是 0–1 归一化位置；用文字标记两个端点，颜色之外也显示真实读数 |
| 连续变化或切换场景 | `Transition`、`SceneTransition` | 前者用弹簧插值显示值；后者只切换短说明。不要用中间动画值做判题或保存 |
| 分步叙事 | `ScrollyStage`、`TimelineScrubber` | 同一个 `step` 同时驱动图、段落和时间轴。传 `activeStep` 与 `onStepChange` 受控联动，`pace="story"` 增加滚动空间；默认保留紧凑布局 |
| 让读者猜、试、解释 | `PredictFirst`、`Observation`、`Challenge`、`Derivation` | 选中选项时先不判题。验证时将题设参数真正代入图中，按未舍入的模型结果检查目标，分步说明推导 |

### 图版设计约定

- **一张图只回答一个问题。** 把控制项放在图旁边，手机上按「图 → 读数 → 操作」排列。读数写清单位，不用调试变量名代替解释。
- **让图形和读数共用一组数据。** 例如 [温度与分布](/interactive/kit/#kit-blocks) 的柱高、折线光标和图例都取同一行概率。用 `svgNumber` 稳定最终坐标，不把取整后的数送回模型。
- **线型也要能讲清关系。** 主曲线用实线，参照用虚线，遮罩用斜纹，比较或切点用第二种墨色。用 `--ik-paper`、`--ik-ink`、`--ik-accent`、`--ik-accent-2` 适配两套主题。渐变、遮罩和裁剪路径用 `useId()`，保证同页多个实验互不干扰。
- **给小屏和键盘留位置。** 检查 320 与 390 像素下的端点标注、开关、对照读数和折叠提示。图上的拖动操作要有等价的方向键或滑块。减少动态效果模式下，用单步或直接切换，不靠循环动画传递结论。
- **加新示例时同步画一张索引小图。** 在 `playground/examples/` 放可独立运行的组件，在 `Playground.tsx` 登记名称和检索词，在 `Specimen.tsx` 用同一组形状概括实验；不要截屏缩小。运行 `npm run kit:pack` 和构建后的 `npm run kit:browser` 检查可复制性及图文联动。

图谱的 `#kit-learning`、`#kit-marks` 和 `#kit-demo-lab` 分别演示教学流程、图形标注和可复现实验。示例按需加载；切到“完整代码”不会卸载当前实验。源码按独立包写法展示；在本博客粘贴时把包名换回 `@kit`，删去独立样式导入即可。

### 3.2 为实验加记录

将确定性的输入和模型放在文章里，通用层只管理输入的历史。下面是一个带初始半径和快照的最小实验：

```tsx
import { Experiment, InlineSlider, clamp, useExperiment, type ExperimentSpec } from "@kit";

type Inputs = { radius: number };
const spec: ExperimentSpec<Inputs> = {
  id: "circle-area",
  revision: 1,
  defaults: { radius: 2 },
  normalize: ({ radius }) => ({ radius: clamp(Math.round(radius), 1, 8) }),
};
const area = ({ radius }: Inputs) => Math.PI * radius ** 2;

export default function Area() {
  const book = useExperiment(spec);
  return (
    <section id={spec.id}>
      <Experiment session={book} metrics={[
        { label: "面积", value: area, format: v => Number(v).toFixed(2) }
      ]}>
        半径 <InlineSlider label="半径" value={book.current.radius} min={1} max={8}
          onChange={radius => book.patch({ radius }, "radius")} />
        面积 {area(book.current).toFixed(2)}
      </Experiment>
    </section>
  );
}
```

- **输入契约**：`id` 全站唯一，默认也是页面锚点；锚点不同可指定 `anchor`。模型或参数语义变更时递增 `revision`。组件挂载期间保持配置不变，切换模型时用 React 的 `key` 重新挂载。
- **范围校验**：输入只含有限数字、布尔和不超过 256 字符的短字符串。只带上 `defaults` 声明的公开字段。`normalize` 负责范围、步进和枚举的校验。随机实验把种子也作为输入，每次从 `seededRandom(seed)` 重新计算，不能在渲染中调用 `Math.random()`。
- **历史与快照**：`patch(partial, "radius")` 将 360 ms 内相同手势名的连续操作合并，预设按钮省略手势名。记录上限 40 帧，回退后修改会舍弃后续分支；`pin(current)` 独立固定 A，`pin(null)` 移除。回放从第一帧开始，新操作会停止回放。
- **恢复**：有效分享参数优先于本地记录，再回退到默认值。打开链接本身不覆盖本地实验，首次编辑后才接管并清理该实验的查询参数。关闭本地存储时仅保留内存状态；作者可用 `persist: false` 主动关闭保存。“清空实验”需要再次确认，确认后回到默认输入并清除该版本的本地历史和快照；按 Esc 可取消。
- **分享与导出**：链接仅携带实验标识、版本及 A/B 当前输入（明文），不包含整段历史及其他查询参数。无法写剪贴板时显示可选中的链接。JSON 导出记录 `reference`、`history` 和从 0 开始的 `cursor`；每条含 `inputs` 和 `results`。用唯一的 `label`，用 `format` 做展示舍入，向量等复杂指标用 `raw` 返回数值数组。

### 3.3 其他基础接口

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
  svgNumber,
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
  - `svgNumber`：将最终 SVG 坐标、半径或旋转角保留五位小数，避免不同 JS 引擎的末位浮点差异导致首次渲染不一致。不要把显示值写回模型。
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

图谱页面设为 `noindex`、`data-pagefind-ignore`。所有画布需给出可读标签；拖动点用 `DragHandle.axis` 指定真实数据范围并实现 `onNudge`。滑块的数值刻度稀疏时可用 `alignMarks` 按数值定位；文字较长时保留默认的折行预设。

---

## 5. 新建一篇交互文章（脚手架）

```bash
npm run interactive:new -- --slug bayes-theorem --title "贝叶斯更新直觉" --subtitle "Bayes Update" --accent "#1c6b7c" --template lab
node --test scripts/bayes-theorem.test.mjs
npm run kit:dev
```

可先加 `--dry-run` 查看文件清单；已有同名文件会让生成直接停止。保持 `draft: true`，从图谱底部“本地草稿”或 `/interactive/kit/preview/visual-bayes-theorem/` 打开实际文章布局。该预览仅在 `kit:dev` 的本地开发模式启用，普通 `dev` 和静态构建不生成草稿页面。模板展示的是可运行的模型样例，不会根据标题自动生成新算法；正式写作前请替换模型、测试、题设、导语和说明。

支持三种内置模板（`--template`）：
- `lab`（默认）：直线的斜率与截距。拖动探测点、固定参照线，找出通过两点的直线。含全屏、实验记录和挑战。
- `scrolly`：在抛物线上做三次梯度下降。滚动、手动选段、时间轴共用同一步；位置减半，损失变为四分之一。
- `matrix`：开关因果遮罩，观察归一化前后的比例。斜纹代表不可见，基线代表遮罩前的权重。

命令会自动生成 6 个文件（默认 `draft: true`）：
- `src/interactive/essays/<slug>/model.ts`（纯函数模型）
- `src/interactive/essays/<slug>/manifest.ts`（专栏清单，构建时自动发现）
- `src/interactive/essays/<slug>/<slug>.css`（避免大小写不敏感文件系统上的 CSS 命名冲突）
- `src/interactive/essays/<slug>/Lab.tsx`（对应模板的交互组件）
- `scripts/<slug>.test.mjs`（`node --test` 单元测试）
- `src/content/blog/visual-<slug>.mdx`（含 `cover: auto` 与 `lab` 锚点）

专栏从 `essays/*/manifest.ts` 自动发现具名 `manifest` 或默认导出。使用唯一的小写短横线标识，保留名 `auto` 不可用。对于 `visual-foo`，`cover: auto` 会匹配 `id: "foo"`；没有专用图形时仍渲染确定性的几何封面。实验室锚点优先读 MDX 的 `lab`，其次为清单的 `labAnchor`，最后兼容旧表。

定制封面时在清单内提供 `dial`（`name/min/max/start/step`，可选 `readout`）与 `loadDriver: async () => (await import("./cover")).drawCover`。驱动接收卡片根元素，返回随数值更新图形和读数的函数。清单保持轻量，模型和图形放进延迟加载模块。参考 [GMM 清单](../src/interactive/essays/gmm/manifest.ts) 与 [封面驱动](../src/interactive/essays/gmm/cover.ts)。

---

## 6. 何时晋升到 `kit/blocks/`（三次法则）

某个可视化图形只在 1～2 篇文章中出现时，保留在各自 `essays/<slug>/` 目录内；**第 3 次在不同文章中复用时**，再提炼进 `src/interactive/kit/blocks/`。

## 7. 打包与验收

| 命令 | 验证内容 |
| --- | --- |
| `npm run kit:build` | 从同一份源码构建 ESM、声明、独立样式到 `packages/interactive-kit/dist/` |
| `npm run kit:pack` | 本地打包并在独立临时项目离线安装，检查三个模板、类型、样式和所有图谱示例的服务端渲染；产物在 `.task-artifacts/kit-v2/` |
| `npm run verify:quick` | 代码规范、类型、单元测试和内容检查 |
| `npm run verify:full` | 在快速验收基础上构建静态站、索引并检查主要路由和视觉回归 |
| `npm run kit:browser` | 对已构建站点做专测，覆盖 1440、390、320 像素，检查图谱、文章、历史、分享、导出和降级；截图写入 `.task-artifacts/kit-v2/` |

博客入口 `@kit` 自动加载样式。外部 React 19 项目使用独立包入口，并显式加载一次 `@bx33661/interactive-kit/style.css`。只计算模型时可以单独使用 `@bx33661/interactive-kit/core`，该入口不引入 React、DOM 或 CSS。博客页面特有的版心和封面定位留在 `src/components/interactive/kit-article.css`，不进入独立包。
