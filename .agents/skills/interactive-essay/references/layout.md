# 从一篇 MDX 到滚动实验

## 选文件，不要重造通用层

已有文章先从 `src/content/blog/visual-<slug>.mdx` 追踪实际 import。旧文章的岛可能在 `src/components/<专题>/`，不强制迁移。改文章页封面看第一个 Hero 岛；`src/components/essays/Plate.astro`、`manifest.ts` 的 dial / driver 服务栏目缩略图，不是文章首图。

全新文章先预览脚手架清单。传不带 `visual-` 的短名，选实际分类；示例只演示命令，不要直接把它当选题。

```sh
npm run interactive:new -- --slug feature-maps --title "特征图" --subtitle "Feature Maps" --category deep-learning --template scrolly --dry-run
```

确认无同名文件、确需新建后再去掉 `--dry-run`。替换演示算法、测试、文案和预设。保留 MDX 的 `interactive` 元数据，`lab` 是不带井号的真实元素 ID。单篇实现放在 `src/interactive/essays/<slug>/`；模型写纯函数，单测放 `scripts/<slug>.test.mjs`。跨篇重复后再评估提炼，禁止 Kit 反向引入博客。

## 图版骨架

- 文章页已有 `PostDetails` 的标题和元信息，不在岛里画第二套。使用 `EssayHero` 的 `visual`、`legend`、`controls` 和 `chapters`，在 `className` 加 `art-plate` 和专题类。先导入 `../art-plate.css`，再导入自己的样式。检查 `src/components/interactive/kit-article.css` 的首屏预留宽高；当前 930px 起图在右侧，窄屏回到正常流。首屏断点和正文断点是两件事。
- SVG 用透明 viewBox，给极值、描边、引线和拖动手柄留空间。可复用图的渐变、遮罩和裁剪 ID 通过 `useId()` 隔离。按需设定 `--ik-ink`、`--ik-paper`、`--ik-accent`、`--ik-accent-2`，只在专题根或 `.post-page:has(.专题类)` 下覆盖。不要用全局 `svg`、`button` 选择器。
- 首图通常 `client:load`，正文优先 `client:visible`。首帧应能服务端渲染；真实预览检查 hydration，尤其是初始坐标、控件值和 CSS 变量。别用关闭 SSR 或屏蔽报错掩盖差异。

## 左右交替的最小接线

以下是局部片段，不是整篇模板。传入从 1 开始的图组序号、稳定的锚点和该节的图形渲染函数。若要加步骤按钮，用 `renderVisual` 第二个参数 `select(index)`。使用本地专题前缀替换 `iv-`。

```tsx
import type { ReactNode } from "react";
import { ScrollyStage, type ScrollyStep } from "@kit";

type SpreadProps = {
  id: string;
  order: number;
  steps: ScrollyStep[];
  draw: (step: number, select: (i: number) => void) => ReactNode;
};

export function Spread({ id, order, steps, draw }: SpreadProps) {
  return (
    <div id={id} className="iv-spread not-prose" data-figure={order % 2 ? "right" : "left"}>
      <ScrollyStage className="iv-story vx-scrolly-act" pace="story"
        steps={steps} renderVisual={draw} />
    </div>
  );
}
```

```css
/* 只放宽实验岛，别让正文和公式跟着铺满。 */
.post-page .post-reading #article > :is(.iv-spread, :has(> .iv-spread)) { max-width: none; }
.iv-spread { margin: 3rem auto; scroll-margin-top: 5.5rem; }
.iv-spread .iv-story { align-items: start; gap: clamp(2rem, 4vw, 5rem); }
@media (min-width: 841px) {
  .iv-spread .iv-story { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); }
  .iv-spread[data-figure="right"] .iv-story { grid-template-columns: minmax(0, 1fr) minmax(0, 1.45fr); }
  .iv-spread[data-figure="right"] .ik-scrolly-visual { grid-area: 1 / 2; }
  .iv-spread[data-figure="right"] .ik-scrolly-steps { grid-area: 1 / 1; }
}
@media (max-width: 840px) {
  .iv-spread .iv-story { display: block; }
  .iv-spread .ik-scrolly-visual { top: 4.2rem; }
}
@media (max-height: 640px) {
  .iv-spread .iv-story[data-pace="story"] .ik-scrolly-visual { position: static; }
}
```

- 把图放在 DOM 前面，换列只用 CSS Grid。不要反转读段数组、镜像 SVG、用 `direction: rtl` 或劫持鼠标滚轮。图组和段落数量来自论证，没有固定的八节或每节恰好两段配额。
- `ScrollyStage` 把每条 step 包成按钮，`body` 不再嵌按钮或链接。滑块放在图旁；需要跨步骤保留的参数提升到父组件。横向操作使用 `touch-action: pan-y`，拖动和键盘输入都调同一更新函数。全屏用 `Workspace`，只挂载一份实验。
- sticky 不生效时，检查祖先 `overflow`、网格拉伸、图组高度、顶栏偏移。文字轨道应比画布高，必要时增加步骤间距与底部留白。右图提前切换时检查 `useReadingStep.ts`：只有图文的水平区间重叠才按上下堆叠处理，不能只比较一个左边缘。
- 动效服务于状态变化。离屏暂停，尊重 `useReducedMotion`。数值用模型真值，展示舍入；固定随机样本以便复现。单测至少覆盖文中默认值、边界和容易推翻直觉的反例。

## 实际验收顺序

1. 从项目根运行 `node --test scripts/<slug>.test.mjs`（按实际文件名）和 `node .agents/skills/blog-post-publisher/scripts/lint-post.mjs src/content/blog/visual-<slug>.mdx`。再跑 `npm run verify:full`，已包含 `verify:quick`。避免两个构建同时写入 `dist`。
2. 用入口里的检查脚本测真实页面。它只测试标准故事图组，输出到 `.task-artifacts/interactive-essay/<文章标识>/`。使用旧版或自定义图组时，用 `scripts/lib/browser-harness.mjs` 按同一标准实测。全站截图回归不一定访问当前草稿。
3. 找一个有代表性的数值实验，拖至上下限再还原；验证步骤不是只换了文案。打开相邻两节深链接，逆向滚动核对，如有实验室还需测试状态保持。检查 929/930px、正文实际断点两侧、窄屏与横屏。截图须包含标题和图文关系，不只截画布。
