# BX Interactive Kit 2.0

React 19 · ESM · TypeScript declarations · explicit CSS. No Astro, Tailwind or site configuration is needed.

Private local evaluation build. No public registry release or open-source license.
Run `npm run kit:pack` from the blog root, copy the archive from `.task-artifacts/kit-v2/`
into the target React 19 project and run `npm install ./bx33661-interactive-kit-2.0.0.tgz`.

```tsx
import { FigureFrame, InlineSlider, Experiment, useExperiment, clamp } from "@bx33661/interactive-kit";
import "@bx33661/interactive-kit/style.css";

const spec = {
  id: "area", revision: 1, defaults: { r: 3 },
  normalize: ({r}: {r: number}) => ({ r: clamp(Math.round(r), 1, 10) }),
};

export default function AreaLab() {
  const log = useExperiment(spec);
  const area = ({ r }: { r: number }) => Math.PI * r ** 2;
  return (
    <FigureFrame id="area" title="圆的面积">
      <Experiment session={log} metrics={[{ label: "面积", value: area, format: v => Number(v).toFixed(2) }]}>
        半径 <InlineSlider label="半径" min={1} max={10} value={log.current.r}
          onChange={r => log.patch({ r }, "radius")} /> · 面积 {area(log.current).toFixed(2)}
      </Experiment>
    </FigureFrame>
  );
}
```

Use a stable, unique experiment id. The default anchor equals the id; pass `anchor` to override it.
Keep input records flat (finite numbers, short strings, booleans). Normalize ranges and enum choices,
and increase `revision` on breaking model changes. Set `persist: false` to skip browser storage.
Shared links include just the current and pinned inputs in clear text. Use public examples only.
A link takes priority over the device’s local history. Reset clears both the timeline and pinned comparison.

Use `@bx33661/interactive-kit/core` for platform-independent math and notebook functions. The main entry
can be server-rendered without a CSS loader. Load the stylesheet once from your app, not in Node.
Override `--ik-accent` on a parent. Set `data-theme="dark"` or `"light"` on the document element,
or leave it unset to follow the system preference.
