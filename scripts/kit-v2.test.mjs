import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { collectManifests } from "../src/interactive/essays/index.ts";
import { registerEssay, getLabAnchor, resolveCover, getDial } from "../src/interactive/catalog/registry.ts";
import { example, trial, normalizeProbe, probeAt, makeContour } from "../src/interactive/essays/gmm/softModel.ts";
import { penAt, engravingLayers, tracePen } from "../src/interactive/playground/pen.ts";
import { svgNumber } from "../src/interactive/kit/math/scale.ts";
import {
  experimentUrl,
  readExperimentUrl,
  initialNotebook,
  recordFrame,
  readNotebook,
  HISTORY_LIMIT,
  seededRandom,
} from "../src/interactive/kit/state/notebook.ts";
import { planInteractiveScaffold } from "./interactive-new.mjs";

const spec = {
  id: "area",
  revision: 2,
  anchor: "experiment",
  defaults: { name: "圆 A & B", radius: 1, locked: false },
  normalize: (p) => ({ ...p, radius: Math.max(0, Math.min(10, p.radius)) }),
};
const first = initialNotebook(spec.defaults);
test("SVG attributes are stable despite small browser/Node floating-point differences", () => {
  assert.equal(svgNumber(92.61924449453407), svgNumber(92.61924449453394));
  assert.equal(svgNumber(-1e-14), 0);
  assert.equal(svgNumber(0.00006), 0.00006);
});
const update = (book, radius, coalesce = false) => recordFrame(book, { ...spec.defaults, radius }, coalesce);

test("notebook preserves a pin, coalesces one drag and branches after undo", () => {
  const a = { ...first, reference: spec.defaults };
  assert.equal(update(a, 1), a);
  const b = update(update(a, 2, true), 3, true);
  assert.deepEqual(
    b.frames.map((p) => p.radius),
    [1, 3],
  );
  assert.equal(b.reference.radius, 1);
  const branch = update({ ...b, cursor: 0 }, 4);
  assert.deepEqual(
    branch.frames.map((p) => p.radius),
    [1, 4],
  );
  assert.equal(b.frames[1].radius, 3);
  assert.equal(branch.cursor, 1);
  let log = first;
  for (let i = 0; i < 100; i++) log = update(log, i / 10);
  assert.equal(log.frames.length, HISTORY_LIMIT);
  assert.equal(log.cursor, HISTORY_LIMIT - 1);
  assert.deepEqual(readNotebook(JSON.stringify(log), spec), log);
});

test("links carry precise public inputs, not previous history or unrelated parameters", () => {
  const last = { ...spec.defaults, radius: 1.000000125, locked: true };
  const book = { ...recordFrame(update(first, 8), last), reference: spec.defaults };
  const url = new URL(experimentUrl("https://example.test/path/?other=private#old", spec, book));
  assert.equal(url.pathname, "/path/");
  assert.equal(url.hash, "#experiment");
  assert.equal(url.searchParams.has("other"), false);
  assert.deepEqual(readExperimentUrl(url.search, spec), { frames: [last], cursor: 0, reference: spec.defaults });
  assert.equal(readExperimentUrl(url.search, { ...spec, revision: 3 }), null);
  assert.equal(readExperimentUrl(url.search, { ...spec, id: "other" }), null);
  url.searchParams.set("b.radius", "500");
  assert.equal(readExperimentUrl(url.search, spec).frames[0].radius, 10);
  for (const [key, value] of [
    ["radius", ""],
    ["radius", "NaN"],
    ["radius", "1e999"],
    ["locked", "yes"],
    ["name", "x".repeat(257)],
  ]) {
    const bad = new URL(url);
    bad.searchParams.set("b." + key, value);
    assert.equal(readExperimentUrl(bad.search, spec), null);
  }
});

test("damaged or stale storage cannot create undefined frames", () => {
  for (const raw of [
    null,
    "null",
    "[",
    "{}",
    '{"cursor":0,"frames":[]}',
    JSON.stringify({ ...first, cursor: 1 }),
    JSON.stringify({ ...first, frames: [{ ...spec.defaults, locked: "false" }] }),
    JSON.stringify({ ...first, frames: Array(HISTORY_LIMIT + 1).fill(spec.defaults) }),
  ]) {
    assert.equal(readNotebook(raw, spec), null);
  }
  const record = JSON.stringify({ ...first, frames: [{ ...spec.defaults, radius: -4, unknown: "ignored" }] });
  assert.deepEqual(readNotebook(record, spec).frames[0], { ...spec.defaults, radius: 0 });
});

test("seeded samples reproduce a prefix and distinguish the seed", () => {
  const sample = (seed, n) => Array.from({ length: n }, seededRandom(seed));
  const a = sample(42, 100);
  assert.deepEqual(a, sample(42, 200).slice(0, 100));
  assert.notDeepEqual(a, sample(43, 100));
  assert.ok(a.every((x) => x >= 0 && x < 1));
});

test("manifest discovery supports named/default exports, rejects ambiguity and resolves auto by slug", () => {
  const dial = { name: "level", min: 0, max: 1, start: 0.2, step: 0.1 };
  const lesson = { id: "new-example", dial, labAnchor: "new-lab" };
  const modules = collectManifests({ a: { default: lesson }, b: { manifest: { id: "other-example" } } });
  assert.deepEqual(
    modules.map((item) => item.id),
    ["new-example", "other-example"],
  );
  assert.throws(() => collectManifests({ a: { default: lesson }, b: { manifest: lesson } }), /Duplicate/);
  assert.throws(() => collectManifests({ a: { manifest: { ...lesson, dial: { ...dial, step: 0 } } } }), /Invalid dial/);
  assert.throws(() => collectManifests({ a: { default: { id: "auto" } } }), /Invalid/);
  modules.forEach(registerEssay);
  const id = resolveCover("auto", "visual-new-example");
  assert.equal(id, lesson.id);
  assert.equal(getLabAnchor(id), "new-lab");
  assert.equal(getLabAnchor(id, "explicit-lab"), "explicit-lab");
  assert.deepEqual(getDial(id), dial);
  assert.equal(resolveCover("auto", "unknown"), "auto");
  assert.equal(resolveCover("kmeans", "visual-new-example"), "kmeans");
});

test("scaffold rejects reserved cover ids, broken metadata and invalid styling", () => {
  assert.throws(() => planInteractiveScaffold({ slug: "auto" }), /Reserved/);
  assert.throws(() => planInteractiveScaffold({ slug: "invalid", title: "two\nlines" }), /single-line/);
  assert.throws(() => planInteractiveScaffold({ slug: "invalid", accent: "not-a-color" }), /accent/);
  assert.throws(() => planInteractiveScaffold({ slug: "invalid", date: "2026-02-29" }), /Invalid date/);
});

test("real CLI previews without writing, generates a draft, then protects existing work", (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "kit-scaffold-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL("./interactive-new.mjs", import.meta.url));
  const invoke = (...args) =>
    spawnSync(process.execPath, [cli, "--slug", "unit-lab", "--template", "lab", ...args], { cwd, encoding: "utf8" });
  const preview = invoke("--dry-run");
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /visual-unit-lab\.mdx/);
  assert.notEqual(invoke("--dryrun").status, 0);
  assert.deepEqual(fs.readdirSync(cwd), []);
  const create = invoke();
  assert.equal(create.status, 0, create.stderr);
  assert.match(create.stdout, /6 files generated/);
  const mdx = path.join(cwd, "src/content/blog/visual-unit-lab.mdx");
  assert.match(fs.readFileSync(mdx, "utf8"), /draft: true/);
  fs.writeFileSync(mdx, "author notes");
  assert.notEqual(invoke().status, 0);
  assert.equal(fs.readFileSync(mdx, "utf8"), "author notes");
});

test("the worked buoy changes leader; the analytic tie and slider challenge agree", () => {
  const a = probeAt(example),
    b = probeAt(trial);
  assert.equal(a.leader, 0);
  assert.equal(b.leader, 1);
  assert.equal(a.total.toFixed(5), "0.09123");
  assert.equal((a.gamma[0] * 100).toFixed(1), "71.5");
  assert.equal((b.gamma[1] * 100).toFixed(1), "54.4");
  assert.deepEqual(a.pdf, b.pdf);
  const tie = { ...example, prior: a.crossover };
  const { gamma } = probeAt(tie);
  assert.ok(Math.abs(gamma[0] - gamma[1]) < 1e-12);
  const snapped = probeAt(normalizeProbe(tie)).gamma;
  assert.ok(Math.abs(snapped[0] - snapped[1]) < 0.01);
  assert.deepEqual(normalizeProbe({ x: -80, y: 30, prior: 10 }), { x: -4.2, y: 3.6, prior: 0.85 });
});

test("plotted warm/cold contours stay within half a percentage point of equal posteriors", () => {
  const contour = makeContour();
  for (const prior of [0.1, 0.25, 0.5, 0.85]) {
    const lines = contour(prior);
    assert.ok(lines.length > 0);
    for (const point of lines.flat()) {
      const [a, b] = probeAt({ ...point, prior }).gamma;
      assert.ok(Math.abs(a - b) < 0.005);
    }
  }
});

test("engraved folds fan outward with a full-size, unturned last impression", () => {
  assert.equal(engravingLayers.at(-1).scale, 1);
  assert.equal(engravingLayers.at(-1).offset, 0);
  for (const [i, layer] of engravingLayers.entries()) {
    assert.ok(layer.offset >= 0 && layer.offset < 180 && layer.scale > 0 && layer.width > 0);
    if (i === 0) continue;
    assert.ok(layer.scale > engravingLayers[i - 1].scale);
    assert.ok(layer.offset < engravingLayers[i - 1].offset);
  }
});

test("the painted trace samples every tip and trough for all slider values", () => {
  for (let n = 2; n <= 12; n++) {
    const points = tracePen(n)
      .slice(1)
      .split("L")
      .map((pair) => pair.split(" ").map(Number));
    const stride = (points.length - 1) / (2 * (n + 1));
    assert.ok(Number.isInteger(stride) && stride > 0);
    for (let i = 0; i < points.length; i += stride) {
      const expected = (i / stride) % 2 === 0 ? 189 : 45;
      assert.ok(Math.abs(Math.hypot(...points[i]) - expected) < 0.008);
    }
  }
});

test("engraving closes and reaches the outer radius exactly n + 1 times", () => {
  for (let n = 2; n <= 12; n++) {
    const radius = (t) => {
      const p = penAt(t, n);
      return Math.hypot(p.x, p.y);
    };
    for (let i = 0; i <= n; i++) {
      assert.ok(Math.abs(radius(i / (n + 1)) - 189) < 1e-9);
      assert.ok(Math.abs(radius((i + 0.5) / (n + 1)) - 45) < 1e-9);
    }
    assert.ok(Math.abs(penAt(1, n).x - penAt(0, n).x) < 1e-9);
    assert.equal(penAt(1, n).y, penAt(0, n).y);
  }
});
