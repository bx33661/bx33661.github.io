import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { planInteractiveScaffold, writeInteractiveScaffold } from "./interactive-new.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const pkg = path.join(root, "packages/interactive-kit");
const out = path.join(pkg, "dist");
const source = path.join(root, "src/interactive/kit");
const artifacts = path.join(root, ".task-artifacts/kit-v2");
const compiler = path.join(root, "node_modules/typescript/bin/tsc");
const run = (exe, args, cwd) => execFileSync(exe, args, { cwd, stdio: "inherit" });

fs.rmSync(out, { recursive: true, force: true });
run(process.execPath, [compiler, "-p", pkg], root);
const load = (file) => fs.readFileSync(path.join(source, file), "utf8");
fs.copyFileSync(path.join(source, "tokens.css"), path.join(out, "tokens.css"));
const css = load("kit.css").replace(/@import "\.\/(\w+\.css)";/g, (_, file) => load(file));
assert.doesNotMatch(css, /@import|\.post-page|\.pg-page|\.essay-gmm|\.astro/, "Site CSS or unresolved import");
fs.writeFileSync(path.join(out, "style.css"), css);
console.log("Built standalone ESM, types and CSS");
if (!process.argv.includes("--build")) verifyPack();

function verifyPack() {
  fs.mkdirSync(artifacts, { recursive: true });
  const [packed] = JSON.parse(
    execFileSync("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", artifacts], {
      cwd: pkg,
      encoding: "utf8",
    }),
  );
  const tarball = path.join(artifacts, packed.filename);
  assert.ok(packed.files.every(({ path: file }) => !/Showcase|playground|essays|node_modules/.test(file)));
  // Test the tarball as a consumer, not a linked workspace or an Astro alias.
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "bx-kit-consumer-"));
  const write = (file, contents) => fs.writeFileSync(path.join(cwd, file), contents);
  try {
    write("package.json", '{"private":true,"type":"module"}');
    run(
      "npm",
      [
        "install",
        "--offline",
        "--no-audit",
        "--no-fund",
        "--legacy-peer-deps",
        "--ignore-scripts",
        "--no-save",
        tarball,
      ],
      cwd,
    );
    // Reuse only the host's React peer, its renderer and their direct dependencies.
    // A missing library dependency must not silently resolve through the blog's node_modules.
    for (const name of ["react", "react-dom", "scheduler", "@types/react", "csstype"]) {
      fs.cpSync(path.join(root, "node_modules", name), path.join(cwd, "node_modules", name), { recursive: true });
    }
    const example = fs.readFileSync(path.join(pkg, "README.md"), "utf8").split("```tsx")[1].split("```")[0];
    write("AreaLab.tsx", example);
    const examples = path.join(root, "src/interactive/playground/examples");
    const files = fs
      .readdirSync(examples)
      .filter((file) => file.endsWith(".tsx"))
      .sort();
    fs.mkdirSync(path.join(cwd, "examples"));
    for (const file of files) {
      const code = fs
        .readFileSync(path.join(examples, file), "utf8")
        .replaceAll('from "@kit"', 'from "@bx33661/interactive-kit"');
      assert.doesNotMatch(code, /from ["'](?:\.|@kit|@\/)/, file + " must be standalone");
      write("examples/" + file, code);
    }
    const tests = [];
    for (const template of ["lab", "matrix", "scrolly"]) {
      const plan = planInteractiveScaffold({ slug: "verify-" + template, title: 'Test "x" & y', template });
      writeInteractiveScaffold(plan, cwd);
      tests.push("scripts/" + plan.slug + ".test.mjs");
    }
    run(process.execPath, ["--test", ...tests], cwd);
    write(
      "tsconfig.json",
      JSON.stringify({
        compilerOptions: {
          target: "ES2022",
          module: "ESNext",
          moduleResolution: "Bundler",
          jsx: "react-jsx",
          strict: true,
          outDir: "./out",
          noEmitOnError: true,
          types: ["react"],
          paths: { "@kit": ["./node_modules/@bx33661/interactive-kit/dist/public.d.ts"] },
        },
        include: ["AreaLab.tsx", "src/**/*.tsx", "examples/*.tsx"],
      }),
    );
    run(process.execPath, [compiler, "-p", "."], cwd);
    write(
      "check.mjs",
      String.raw`
      import assert from "node:assert/strict";
      import {readFileSync} from "node:fs";
      import {createElement} from "react";
      import {renderToString} from "react-dom/server";
      import {FigureFrame, useExperiment, InlineSlider, Experiment} from "@bx33661/interactive-kit";
      import {seededRandom} from "@bx33661/interactive-kit/core";
      assert.equal(seededRandom(4)(), seededRandom(4)());
      const read = file => readFileSync(new URL(import.meta.resolve("@bx33661/interactive-kit/" + file)), "utf8");
      assert.match(read("style.css"), /\.ik-experiment/);
      assert.match(read("tokens.css"), /--ik-accent/);
      const metadata = JSON.parse(read("package.json"));
      assert.ok(metadata.private && metadata.license === "UNLICENSED");
      for (const file of ${JSON.stringify(files)}) {
        const {default: Example} = await import("./out/examples/" + file.replace(/\.tsx$/, ".js"));
        const markup = renderToString(createElement(Example));
        assert.match(markup, /ik-(frame|workspace)/, file);
        assert.doesNotMatch(markup, /\bNaN\b|\bInfinity\b/, file);
      }
      function Demo() {
        const session = useExperiment({id:"fixture",revision:1,defaults:{r:5},normalize:t=>t});
        return createElement(FigureFrame,{title:"Fixture"},createElement(Experiment,{session,metrics:[]},
          createElement(InlineSlider,{label:"Radius",min:1,max:9,value:session.current.r,onChange:()=>{}})));
      }
      const html = renderToString(createElement(Demo));
      assert.ok(html.includes("Fixture") && html.includes("Radius") && html.includes('value="5"'));
    `,
    );
    run(process.execPath, ["check.mjs"], cwd);
    console.log("PASS: isolated offline install + 3 templates + TypeScript + React SSR of", files.length, "examples");
    console.log(packed.id, packed.size, "bytes ·", tarball);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}
