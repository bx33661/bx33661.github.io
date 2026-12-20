import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createInteractiveStore } from "../src/interactive/kit/state/createStore.ts";
import {
  clamp,
  createPlot,
  createScale,
  invLerp,
  lerp,
  niceTicks,
  snap,
} from "../src/interactive/kit/math/scale.ts";
import { divergingColor, lerpRgb, rgbCss, sequentialColor } from "../src/interactive/kit/math/color.ts";
import {
  formatDialReadout,
  getDial,
  getEssayManifest,
  getLabAnchor,
  listRegisteredCovers,
  registerEssay,
} from "../src/interactive/catalog/registry.ts";
import { planInteractiveScaffold, writeInteractiveScaffold } from "./interactive-new.mjs";

test("createInteractiveStore notifies subscribers, skips identical values, and resets", () => {
  const store = createInteractiveStore({ count: 1, label: "a" });
  assert.deepEqual(store.get(), { count: 1, label: "a" });

  let calls = 0;
  const unsubscribe = store.subscribe(() => {
    calls += 1;
  });

  // Same reference should not trigger subscribers
  store.set(store.get());
  assert.equal(calls, 0);

  store.update((prev) => ({ ...prev, count: prev.count + 1 }));
  assert.equal(calls, 1);
  assert.equal(store.get().count, 2);

  store.reset();
  assert.equal(calls, 2);
  assert.deepEqual(store.get(), { count: 1, label: "a" });

  unsubscribe();
  store.set({ count: 99, label: "b" });
  assert.equal(calls, 2);
});

test("catalog registry exposes built-in covers, graceful fallbacks, and dynamic registration", () => {
  const covers = listRegisteredCovers();
  for (const key of ["attention", "logistic", "linear", "pca", "kmeans", "trees", "neural", "descent", "browser"]) {
    assert.ok(covers.includes(key), `missing built-in cover: ${key}`);
    assert.ok(getDial(key), `missing dial for: ${key}`);
    assert.ok(getEssayManifest(key)?.loadDriver, `missing lazy driver for: ${key}`);
  }

  assert.equal(getDial("auto"), null);
  assert.equal(getDial("unregistered-essay"), null);
  assert.equal(formatDialReadout("linear", 14), "1.4 °C");
  assert.equal(formatDialReadout("unregistered-essay", 42), "42%");
  assert.equal(getLabAnchor("unregistered-essay", "custom-lab"), "custom-lab");
  assert.equal(getLabAnchor("attention"), "at-lab");

  registerEssay({
    id: "test-custom-essay",
    dial: {
      name: "步长",
      min: 1,
      max: 10,
      start: 5,
      step: 1,
      readout: (v) => `step ${v}`,
    },
    labAnchor: "test-custom-lab",
  });

  assert.equal(getDial("test-custom-essay")?.name, "步长");
  assert.equal(formatDialReadout("test-custom-essay", 7), "step 7");
  assert.equal(getLabAnchor("test-custom-essay"), "test-custom-lab");
});

test("interactive:new plans and writes a complete @kit-based essay scaffold", () => {
  const plan = planInteractiveScaffold({
    slug: "bayes-demo",
    title: "贝叶斯更新",
    subtitle: "Bayes Update",
    category: "machine-learning",
    accent: "#1c6b7c",
    date: "2026-12-20",
  });

  assert.equal(plan.files.length, 6);
  const paths = plan.files.map((f) => f.relPath);
  assert.ok(paths.includes("src/interactive/essays/bayes-demo/model.ts"));
  assert.ok(paths.includes("src/interactive/essays/bayes-demo/manifest.ts"));
  assert.ok(paths.includes("src/interactive/essays/bayes-demo/Lab.tsx"));
  assert.ok(paths.includes("src/interactive/essays/bayes-demo/bayes-demo.css"));
  assert.ok(paths.includes("scripts/bayes-demo.test.mjs"));
  assert.ok(paths.includes("src/content/blog/visual-bayes-demo.mdx"));

  const labFile = plan.files.find((f) => f.relPath.endsWith("Lab.tsx"));
  assert.match(labFile.content, /from "@kit"/);
  assert.match(labFile.content, /createPlot/);
  assert.match(labFile.content, /SvgStage/);
  assert.match(labFile.content, /GridAxes/);
  assert.match(labFile.content, /DragHandle/);

  const mdxFile = plan.files.find((f) => f.relPath.endsWith(".mdx"));
  assert.match(mdxFile.content, /draft: true/);
  assert.match(mdxFile.content, /cover: auto/);
  assert.match(mdxFile.content, /lab: "bayes-demo-lab"/);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "orbit-interactive-new-"));
  try {
    writeInteractiveScaffold(plan, tmpRoot);
    for (const file of plan.files) {
      assert.ok(fs.existsSync(path.join(tmpRoot, file.relPath)), `expected ${file.relPath} to exist`);
    }
    assert.throws(() => writeInteractiveScaffold(plan, tmpRoot), /Refusing to overwrite/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("math/scale helpers and createPlot round-trip screen and data coordinates", () => {
  assert.equal(clamp(12, 0, 10), 10);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(lerp(10, 20, 0.25), 12.5);
  assert.equal(invLerp(10, 20, 12.5), 0.25);
  assert.equal(snap(1.24, 0.1), 1.2);
  assert.equal(snap(1.26, 0.1), 1.3);

  const ticks = niceTicks(-2, 2, 5);
  assert.deepEqual(ticks, [-2, -1, 0, 1, 2]);

  const s = createScale([-3, 3], [40, 400]);
  assert.equal(s.to(-3), 40);
  assert.equal(s.to(3), 400);
  assert.ok(Math.abs(s.from(s.to(1.37)) - 1.37) < 1e-10);
  assert.equal(s.clampDomain(99), 3);

  const plot = createPlot({ width: 440, height: 280, pad: 40, xDomain: [-2, 2], yDomain: [-1, 3] });
  assert.equal(plot.innerWidth, 360);
  assert.equal(plot.innerHeight, 200);
  // Y axis is inverted (higher data y -> smaller screen y)
  assert.ok(plot.toScreen(0, 3).y < plot.toScreen(0, -1).y);
  const screen = plot.toScreen(0.75, 1.25);
  const back = plot.toData(screen.x, screen.y);
  assert.ok(Math.abs(back.x - 0.75) < 1e-10);
  assert.ok(Math.abs(back.y - 1.25) < 1e-10);
  assert.deepEqual(plot.clampData(5, -5), { x: 2, y: -1 });

  const d = plot.pathFromPoints([
    { x: -2, y: -1 },
    { x: 2, y: 3 },
  ]);
  assert.equal(d, "M40.00 240.00 L400.00 40.00");
});

test("math/color ramps clamp inputs and stay valid RGB channels in light and dark modes", () => {
  assert.deepEqual(lerpRgb([0, 0, 0], [100, 200, 50], 0.5), [50, 100, 25]);
  assert.equal(rgbCss([10, 20, 30]), "rgb(10 20 30)");
  assert.equal(rgbCss([10, 20, 30], 0.5), "rgb(10 20 30 / 0.500)");

  for (const dark of [false, true]) {
    for (const t of [-5, -1, -0.5, 0, 0.5, 1, 5]) {
      const rgb = divergingColor(t, dark);
      assert.equal(rgb.length, 3);
      for (const ch of rgb) assert.ok(Number.isInteger(ch) && ch >= 0 && ch <= 255);
    }
    for (const t of [-1, 0, 0.25, 0.75, 1, 2]) {
      const rgb = sequentialColor(t, dark);
      assert.equal(rgb.length, 3);
      for (const ch of rgb) assert.ok(Number.isInteger(ch) && ch >= 0 && ch <= 255);
    }
    // Endpoints should be visually distinct
    assert.notDeepEqual(divergingColor(-1, dark), divergingColor(1, dark));
    assert.notDeepEqual(sequentialColor(0, dark), sequentialColor(1, dark));
  }
});


