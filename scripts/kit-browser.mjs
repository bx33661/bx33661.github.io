import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { assertNoOverflow, blockExternalRequests, launchBrowser, withPreviewServer } from "./lib/browser-harness.mjs";

const output = ".task-artifacts/kit-v2";
fs.mkdirSync(output, { recursive: true });
const button = (region, name) => region.getByRole("button", { name, exact: true });
const shot = (page, name) => page.screenshot({ path: path.join(output, name + ".png"), animations: "disabled" });
const waitForIsland = (page, selector) =>
  page.waitForFunction((selector) => {
    const node = document.querySelector(selector);
    const island = node?.closest("astro-island");
    return island && !island.hasAttribute("ssr");
  }, selector);
async function center(page, target) {
  await target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function view(page, url) {
  const response = await page.goto(url, { waitUntil: "networkidle" });
  if (response) assert.equal(response.status(), 200, url);
  else assert.equal(page.url(), url);
  await page.evaluate(() => document.fonts.ready);
}

async function gallery(page, base, name) {
  await view(page, base + "/interactive/kit/");
  await waitForIsland(page, ".pg-cover");
  await waitForIsland(page, "#playground");
  await assertNoOverflow(page, name);
  assert.match(await page.locator("meta[name=robots]").getAttribute("content"), /noindex/);
  assert.equal(await page.locator("[data-pagefind-ignore] #playground").count(), 1);
  const plate = page.locator(".pg-plate");
  assert.equal(await plate.locator("use").count(), 39);
  await shot(page, "playground-" + name);
  await page.getByRole("slider", { name: "短臂圈数" }).press("ArrowRight");
  assert.match(await plate.locator("svg").getAttribute("aria-label"), /9 瓣/);
  const play = page.locator(".pg-play");
  const reduced = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  assert.equal(await play.innerText(), reduced ? "单步绘制" : "演示转臂");
  await play.click();
  assert.equal(await plate.locator("use").count(), 1);
  if (!reduced) await button(page, "暂停转臂").click();
  await page.locator(".pg-mode").click();
  assert.equal(await plate.locator("use").count(), 39);
  const search = page.getByRole("searchbox", { name: "搜索组件和示例" });
  await search.fill("missing component");
  await page.locator(".pg-index button").click();
  const keys = await page.locator(".pg-index a").evaluateAll((links) => links.map((link) => link.hash.slice(5)));
  assert.equal(
    keys.length,
    fs.readdirSync("src/interactive/playground/examples").filter((f) => f.endsWith(".tsx")).length,
  );
  const miniatures = await page
    .locator(".pg-index .pg-specimen")
    .evaluateAll((plates) => plates.map((svg) => ({ art: svg.innerHTML, width: svg.getBoundingClientRect().width })));
  assert.equal(new Set(miniatures.map((item) => item.art)).size, keys.length, "Each experiment needs its own plate");
  assert.ok(miniatures.every((item) => item.art && item.width > 0));
  if (name !== "desktop") {
    const rail = page.locator(".pg-index");
    await button(page, "向右浏览示例").click();
    assert.ok((await rail.evaluate((el) => el.scrollLeft)) > 0);
    await button(page, "向左浏览示例").click();
  }
  await search.fill("zoomlens");
  await search.press("Enter");
  await page.locator('.pg-bench[data-sample="marks"] .ik-frame').waitFor();
  await search.fill("");
  await button(page, "青瓷").click();
  assert.equal(await button(page, "青瓷").getAttribute("aria-pressed"), "true");
  const preview = page.locator(".pg-preview");
  for (const key of keys) {
    await page.locator('.pg-index a[href="#kit-' + key + '"]').click();
    await page
      .locator('.pg-bench[data-sample="' + key + '"] .pg-preview :is(.ik-frame,.ik-workspace)')
      .first()
      .waitFor();
    assert.equal(new URL(page.url()).hash, "#kit-" + key);
    await assertNoOverflow(page, name + "/" + key);
    const clipped = await preview.locator("svg text").evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const box = node.getBoundingClientRect();
          if (!box.width || !box.height) return false;
          const svg = node.ownerSVGElement.getBoundingClientRect();
          return Math.max(svg.left - box.left, box.right - svg.right, svg.top - box.top, box.bottom - svg.bottom) > 1;
        })
        .map((node) => node.textContent),
    );
    assert.deepEqual(clipped, [], name + "/" + key + ": clipped figure labels");
    if (key === "learning") {
      const verify = button(preview, "验证预测");
      assert.ok(await verify.isDisabled());
      await button(preview, "4 倍").click();
      assert.equal(await preview.locator(".ik-explain").count(), 0);
      await verify.click();
      assert.match(await preview.locator(".ik-explain").innerText(), /预测正确/);
      const radius = preview.getByRole("slider", { name: "圆的半径" });
      assert.equal(await radius.inputValue(), "4");
      for (let i = 0; i < 10; i++) await radius.press("ArrowLeft");
      assert.deepEqual(
        await radius.evaluate((el) => [
          getComputedStyle(el.closest("label")).outlineStyle,
          getComputedStyle(el).outlineStyle,
        ]),
        ["solid", "none"],
      );
      await preview.locator('.ik-challenge[data-complete="true"]').waitFor();
    } else if (key === "marks") {
      const region = button(preview, "切点附近");
      await region.click();
      assert.equal(await region.getAttribute("aria-pressed"), "true");
      await region.press("Escape");
      assert.equal(await region.getAttribute("aria-pressed"), "false");
      assert.equal(await preview.locator("svg use").count(), 1);
      await preview.getByRole("switch").click();
      assert.equal(await preview.locator("svg use").count(), 0);
    } else if (key === "plot-2d") {
      const pointer = preview.getByRole("slider", { name: "样本点坐标" });
      assert.equal(await preview.locator(".ik-focal-val").innerText(), "83.2%");
      await pointer.press("Shift+ArrowLeft");
      await pointer.press("Shift+ArrowLeft");
      assert.equal(await preview.locator(".ik-focal-val").innerText(), "50.0%");
      assert.match(await preview.locator(".ik-focal-sub").innerText(), /决策边界/);
    } else if (key === "motion") {
      const range = preview.locator(".ik-timeline-range");
      const count = () => preview.locator(".ik-curtain-layer").first().locator("rect").count();
      assert.equal(await count(), 160);
      await range.press("Home");
      assert.equal(await count(), 40);
    } else if (key === "scrolly") {
      const steps = preview.locator("[data-reading-step]");
      const last = steps.last();
      const paint = () =>
        page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      await last.click();
      await paint();
      assert.equal(await last.getAttribute("aria-current"), "step");
      // A click can land between native focus scrolling and the next scroll measurement.
      await steps.first().evaluate((node) => node.scrollIntoView({ block: "end", behavior: "instant" }));
      await paint();
      await steps.evaluateAll((nodes) => {
        nodes.at(-1).scrollIntoView({ block: "center", behavior: "instant" });
        nodes[1].click();
      });
      await paint();
      assert.equal(await steps.nth(1).getAttribute("aria-current"), "step", "explicit selection beats queued scroll");
      await last.click();
      await paint();
      assert.equal(await last.getAttribute("aria-current"), "step");
      assert.equal(await preview.locator("svg circle").last().getAttribute("r"), "30");
      assert.match(await preview.locator(".ik-scrolly-visual svg").getAttribute("aria-label"), /输出 y：4/);
    } else if (key === "canvas") {
      assert.ok(
        await preview
          .locator("canvas")
          .first()
          .evaluate((node) => node.width > 0 && node.height > 0),
      );
      const field = preview.locator(".ik-focal-val");
      const value = await field.innerText();
      await preview.getByRole("slider", { name: "横向 u" }).press("Home");
      assert.notEqual(await field.innerText(), value);
    } else if (key === "blocks") {
      const slider = preview.getByRole("slider", { name: "Softmax 温度 T" });
      for (const next of ["Home", "End"]) {
        await slider.press(next);
        const bar = parseFloat(await preview.locator(".ik-barchart-val").first().textContent());
        const legend = Number(await preview.locator(".ik-legend-item b").first().innerText());
        assert.ok(Math.abs(bar - 100 * legend) <= 0.1, "The cursor, bar and legend should show the same probability");
      }
    } else if (key === "editorial") {
      await preview.getByRole("slider", { name: "少数类样本数" }).press("Home");
      assert.equal(await preview.locator(".ik-focal-val").innerText(), "99%");
      assert.equal(await preview.locator("svg[role=img] path").count(), 1);
    }
    await button(page, "完整代码").click();
    const code = page.locator(".pg-source code").filter({ hasText: "@bx33661/interactive-kit" });
    await code.waitFor();
    const source = await code.textContent();
    assert.ok(source.includes("export default") && source.includes("style.css") && !source.includes('"@kit"'), key);
    if (name === "desktop" && key === "learning") {
      await button(page, "复制代码").click();
      await button(page, "已复制").waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), source);
      await button(page, "实时预览").click();
      assert.equal(await preview.locator("[data-complete=true]").count(), 1, "Source view must preserve state");
    }
  }
  await page.goBack();
  await page.locator('.pg-bench[data-sample="' + keys.at(-2) + '"] .pg-preview .ik-frame').waitFor();
  await page.locator('.pg-section a[href="#start"]').click();
  await waitForIsland(page, "#start");
  await button(page, "矩阵联动").click();
  const slug = page.locator(".pg-command input");
  await slug.fill("invalid;name");
  assert.ok(await page.locator(".pg-command button").isDisabled());
  await slug.fill("example-matrix");
  assert.match(await page.locator(".pg-command code").innerText(), /--slug example-matrix --template matrix/);
  await button(page, "独立项目").click();
  assert.match(await page.locator(".pg-command code").innerText(), /kit:pack/);
  await assertNoOverflow(page, name + "/quickstart");
  console.log("PASS", name, keys.length, "live examples + sources, hero, search, history and quick start");
}

async function notebook(page, base) {
  await view(page, base + "/interactive/kit/#kit-demo-lab");
  const root = page.locator("#sample-demo-lab");
  await root.waitFor();
  const seed = root.getByRole("slider", { name: "随机种子" });
  const sample = root.locator("svg circle").nth(1);
  const before = await sample.getAttribute("cx");
  assert.equal(await seed.inputValue(), "42");
  await button(root, "固定为 A").click();
  await button(root, "换一组样本").click();
  assert.equal(await seed.inputValue(), "43");
  const changed = await sample.getAttribute("cx");
  assert.notEqual(before, changed);
  await root.locator(".ik-workhead button").click();
  await page.locator("#sample-demo-lab:modal").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#sample-demo-lab:modal").waitFor({ state: "detached" });
  assert.equal(await seed.inputValue(), "43");
  await button(root, "上条记录").click();
  assert.equal(await sample.getAttribute("cx"), before);
  await button(root, "下条记录").click();
  await button(root, "回放").click();
  await button(root, "停止").waitFor();
  assert.equal(await seed.inputValue(), "42");
  await button(root, "回放").waitFor();
  assert.equal(await seed.inputValue(), "43");
  const download = page.waitForEvent("download");
  await button(root, "导出 JSON").click();
  const json = JSON.parse(fs.readFileSync(await (await download).path(), "utf8"));
  assert.equal(json.experiment, "kit-demo-lab");
  assert.equal(json.reference.inputs.seed, 42);
  assert.deepEqual(
    json.history.map(({ inputs }) => inputs.seed),
    [42, 43],
  );
  assert.equal(json.cursor, 1);
  await button(root, "分享实验").click();
  await button(root, "已复制").waitFor();
  const shared = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  assert.equal(shared.hash, "#kit-demo-lab");
  assert.equal(shared.searchParams.get("a.seed"), "42");
  assert.equal(shared.searchParams.get("b.seed"), "43");
  await button(root, "换一组样本").click();
  await page.reload({ waitUntil: "networkidle" });
  await root.locator(".ik-log-note").filter({ hasText: "已恢复" }).waitFor();
  assert.equal(await seed.inputValue(), "44");
  await view(page, shared.href);
  await root.locator(".ik-log-note").filter({ hasText: "已载入分享" }).waitFor();
  assert.equal(await sample.getAttribute("cx"), changed);
  assert.equal(await root.locator(".ik-reference").count(), 1);
  await view(page, base + "/interactive/kit/#kit-demo-lab");
  await root.locator(".ik-log-note").filter({ hasText: "已恢复" }).waitFor();
  assert.equal(await seed.inputValue(), "44", "Viewing a shared experiment must not replace local history");
  await view(page, shared.href);
  await root.locator(".ik-log-note").filter({ hasText: "已载入分享" }).waitFor();
  await button(root, "载入 A").click();
  assert.equal(new URL(page.url()).search, "");
  assert.equal(await sample.getAttribute("cx"), before);
  await button(root, "清空实验").click();
  await button(root, "确认清空").press("Escape");
  assert.equal(await root.locator(".ik-reference").count(), 1);
  await button(root, "清空实验").click();
  await button(root, "确认清空").click();
  await page.waitForFunction(() => !localStorage.getItem("ik:2:kit-demo-lab:1"));
  assert.equal(await root.locator(".ik-reference").count(), 0);
  console.log("PASS seeded lab: fullscreen, undo/redo, replay, JSON, links, local resume and reset");
}

async function essays(page, base, name) {
  await view(page, base + "/interactive/?q=GMM");
  const card = page.locator('.ie-grid article[data-art="gmm"]');
  const dial = card.locator(".ie-dial input");
  await dial.press("Home");
  await card.locator(".ie-note").filter({ hasText: "正圆硬切分" }).waitFor({ state: "attached" });
  const ring = card.locator("[data-gmm-ring]").first();
  const rx = await ring.getAttribute("rx");
  await dial.press("End");
  await card.locator(".ie-note").filter({ hasText: "椭圆软归属" }).waitFor({ state: "attached" });
  assert.notEqual(await ring.getAttribute("rx"), rx);
  await view(page, base + "/blog/visual-gmm-em/#gmm-soft");
  const root = page.locator("#gmm-soft");
  await center(page, root);
  await waitForIsland(page, "#gmm-soft");
  const prior = root.locator("input[type=range]");
  const weights = root.locator(".ik-weight-row output");
  const buoyColor = () => root.locator(".ik-drag-core").getAttribute("fill");
  const initialInk = await buoyColor();
  if (name === "desktop") {
    const hint = root.locator(".ik-challenge details");
    assert.ok((await hint.boundingBox()).width < 150, "Article styles must not stretch the collapsed hint");
  }
  assert.equal(await weights.first().innerText(), "71.5%");
  await button(root, "寒流带").click();
  await button(root, "代入验证").click();
  assert.equal(await weights.nth(1).innerText(), "54.4%");
  assert.notEqual(await buoyColor(), initialInk, "The buoy follows the leading component");
  assert.equal(await prior.getAttribute("aria-valuetext"), "25.0%");
  assert.match(await root.locator(".ik-reference").innerText(), /71.5%/);
  await button(root, "暖寒等概率线").click();
  await button(root, "上条记录").click();
  assert.equal(await prior.inputValue(), "0.5");
  await button(root, "下条记录").click();
  for (let i = 0; i < 7; i++) await prior.press("ArrowRight");
  await root.locator('.ik-challenge[data-complete="true"]').waitFor();
  assert.equal(await prior.getAttribute("aria-valuetext"), "28.5%");
  assert.deepEqual(await weights.allTextContents(), ["50.02%", "49.96%", "<0.1%"]);
  await assertNoOverflow(page, name + "/GMM");
  await center(page, root.locator(".ik-split").first());
  await shot(page, "gmm-lab-" + name);
  await root.locator(".ik-derive summary").click();
  for (let i = 0; i < 2; i++) await button(root, "下一步 →").click();
  assert.equal(await root.locator(".ik-derive li").count(), 3);
  const buoy = root.getByRole("slider", { name: "待判定浮标位置" });
  await buoy.press("ArrowUp");
  assert.equal(await buoy.getAttribute("aria-valuetext"), "(0.2, 0.3)");
  assert.equal(await root.locator(".ik-challenge").getAttribute("data-complete"), "false");
  if (name !== "desktop") {
    await button(root, "分享实验").click();
    const url = new URL(await root.locator(".ik-share-manual input").inputValue());
    assert.equal(url.hash, "#gmm-soft");
    assert.equal(url.searchParams.get("b.y"), "0.3");
  }
  await view(page, base + "/blog/visual-self-attention/#at-lab");
  const attention = page.locator("#at-lab");
  await center(page, attention);
  await waitForIsland(page, "#at-lab");
  await page.locator('.at-cover nav a[href="#at-lab"][aria-current=step]').waitFor({ state: "attached" });
  const icons = await attention
    .locator(".ik-log .ik-tool-mark")
    .evaluateAll((items) =>
      items.filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect().width),
    );
  assert.ok(icons.length && icons.every((w) => w > 0 && w < 25), "The host article must not stretch the toolbar icons");
  await button(attention, "固定为 A").click();
  await attention.locator('input[type="range"]').last().press("ArrowRight");
  await button(attention, "因果").click();
  const rows = attention.locator(".at-grid button");
  await rows.first().click();
  assert.equal(await attention.locator("option:not(:disabled)").count(), 1);
  await rows.nth(2).click();
  await attention.locator("select").selectOption("0");
  assert.match(await attention.locator(".ik-reference").innerText(), /因果/);
  await assertNoOverflow(page, name + "/attention");
  await center(page, attention);
  await shot(page, "attention-lab-" + name);
  if (name === "desktop") {
    const download = page.waitForEvent("download");
    await button(attention, "导出 JSON").click();
    const file = JSON.parse(fs.readFileSync(await (await download).path(), "utf8"));
    const frame = file.history[file.cursor];
    assert.equal(frame.inputs.omit, 0);
    assert.equal(frame.results["可见范围"], "因果");
    assert.equal(frame.results["输出向量"].length, 2);
    assert.ok(frame.results["输出向量"].every(Number.isFinite));
    assert.notDeepEqual(frame.results["输出向量"], file.reference.results["输出向量"]);
  }
  console.log("PASS", name, "auto-registered GMM cover, prior challenge + derivation, attention causal mask");
}

await withPreviewServer(
  { port: Number(process.env.KIT_PORT || 4342), readyPath: "/interactive/kit/" },
  async ({ base }) => {
    const browser = await launchBrowser();
    try {
      for (const [name, width, height, theme] of [
        ["desktop", 1440, 960, "light"],
        ["mobile", 390, 844, "dark"],
        ["compact", 320, 730, "light"],
      ]) {
        const context = await browser.newContext({
          viewport: { width, height },
          hasTouch: name !== "desktop",
          reducedMotion: name === "desktop" ? "no-preference" : "reduce",
          colorScheme: theme,
        });
        await blockExternalRequests(context, base);
        if (name === "desktop") await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
        else await context.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
        await context.addInitScript((t) => localStorage.setItem("theme", t), theme);
        const page = await context.newPage();
        page.setDefaultTimeout(7000);
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (msg) => {
          if (msg.type() === "error" && /react|hydrati/i.test(msg.text())) errors.push(msg.text());
        });
        try {
          await gallery(page, base, name);
          if (name === "desktop") await notebook(page, base);
          if (name === "compact") {
            // Simulate storage denial for this lab, without disabling site preferences.
            await page.addInitScript(() => {
              const get = Storage.prototype.getItem;
              Storage.prototype.getItem = function (key) {
                if (key.startsWith("ik:2:")) throw new DOMException("Disabled", "SecurityError");
                return get.call(this, key);
              };
            });
            await view(page, base + "/interactive/kit/?test=storage#kit-demo-lab");
            await page.locator(".ik-log-note").filter({ hasText: "本地保存不可用" }).waitFor();
            await button(page, "换一组样本").click();
            assert.equal(await page.getByRole("slider", { name: "随机种子" }).inputValue(), "43");
            console.log("PASS storage blocked: experiment remains interactive");
          } else await essays(page, base, name);
          assert.deepEqual(errors, []);
        } catch (error) {
          console.error("Failed on", name, page.url(), errors);
          await shot(page, "failure-" + name);
          throw error;
        } finally {
          await context.close();
        }
      }
    } finally {
      await browser.close();
    }
  },
);
