import { attend, ribbon, words } from "../attention/model";
import { sigmoid, score, reference } from "../logistic/model";
import { cell, colors, hubs, nearest, samples } from "../kmeans/model";
import { axis, cloud, dot, along, model } from "../pca/model";
import { cutoff, dials, probe, readout, type Dial } from "./dials";

function instrument(card: HTMLElement, kind: Dial): (v: number) => string | void {
  const all = (selector: string) => Array.from(card.querySelectorAll<SVGElement>(selector));
  const one = (selector: string) => card.querySelector<SVGElement>(selector)!;
  const move = (el: SVGElement, x: number, y: number) => el.setAttribute("transform", `translate(${x} ${y})`);
  if (kind === "attention") {
    const bands = all("[data-weft]");
    return (v: number) => {
      const {weights} = attend(3,{mix:v/100});
      bands.forEach((band,i)=>band.setAttribute("d",ribbon(i,3,3+65*weights[i])));
      const i=v>50?2:0;
      return words[i]+" "+(100*weights[i]).toFixed(1)+"%";
    };
  }
  if (kind === "logistic") {
    const line = one("[data-boundary]");
    return (v: number) => {
      line.setAttribute("d", cutoff(v));
      return v / 100 <= sigmoid(score(reference, 6, 4)) ? "今晚开顶" : "暂不开顶";
    };
  }
  if (kind === "linear") {
    const line = one("[data-cursor]"),
      dots = all("[data-reading]");
    return (v: number) => {
      const { x, upper, lower } = probe(v);
      line.setAttribute("d", "M" + x + " 40V360");
      dots.forEach((el, i) => {
        el.setAttribute("cx", String(x));
        el.setAttribute("cy", String(i ? lower : upper));
      });
      return "预测差 " + (Math.abs(v) * 0.9).toFixed(1) + " 杯";
    };
  }
  if (kind === "pca") {
    const rays = all("[data-ray]"),
      feet = all("[data-foot]"),
      bar = one("[data-axis]");
    return (v: number) => {
      const u = axis(v);
      bar.setAttribute("transform", "rotate(" + -v + ")");
      cloud.forEach((p, i) => {
        const q = along(u, dot(p, u));
        rays[i].setAttribute("d", `M${42 * p.x} ${-42 * p.y}L${42 * q.x} ${-42 * q.y}`);
        feet[i].setAttribute("cx", String(q.x * 42));
        feet[i].setAttribute("cy", String(-q.y * 42));
      });
      return "保留方差 " + ((model.variance(v) / model.total) * 100).toFixed(1) + "%";
    };
  }
  if (kind === "kmeans") {
    const polygons = all("polygon"),
      dots = all("[data-town]"),
      towns = samples(),
      markers = all('[data-station="0"],[data-rings="0"]');
    return (v: number) => {
      const centers = [{ ...hubs[0], x: v }, ...hubs.slice(1)];
      let count = 0;
      polygons.forEach((el, i) => el.setAttribute("points", cell(centers, i)));
      towns.forEach((p, i) => {
        const group = nearest(p, centers);
        if (group === 0) count++;
        dots[i].setAttribute("fill", colors[group]);
      });
      markers.forEach((el) => move(el, v - hubs[0].x, 0));
      return "服务 " + count + " 户";
    };
  }
  if (kind === "trees") {
    const nodes = all(".ie-bud"),
      leaves = nodes.filter((el) => el.dataset.depth === "4"),
      branches = all(".ie-branch");
    return (v: number) => {
      const path = new Set<number>();
      let i = nodes.indexOf(leaves[v - 1]);
      while (i > 0) {
        path.add(i);
        i = Number(branches[i - 1].dataset.parent);
      }
      nodes.forEach((node, i) => {
        const hot = i === 0 || path.has(i);
        node.setAttribute("opacity", hot ? "1" : ".56");
        node.firstElementChild!.setAttribute(
          "fill",
          hot ? "#e67723" : node.dataset.depth === "4" ? "#529273" : "#12544a",
        );
        if (!i) return;
        branches[i - 1].setAttribute("stroke", hot ? "#bc501a" : "#286858");
        branches[i - 1].setAttribute("stroke-width", hot ? "5" : "1.6");
      });
    };
  }
  if (kind === "neural") {
    const edges = all("[data-link]"),
      nodes = all("[data-node]");
    return (v: number) => {
      const path = [v % 2, v - 1, 5 - v, (v + 1) % 5, 0];
      const keys = path.map((n, i) => i + "-" + n);
      const links = keys.map((key, i) => key + "-" + path[i + 1]);
      for (const el of edges) {
        const hot = links.includes(el.dataset.link!);
        el.setAttribute("opacity", hot ? "1" : ".18");
        el.setAttribute("stroke", hot ? "#ca4516" : "#1649a0");
        el.setAttribute("stroke-width", hot ? "5" : "2");
      }
      for (const el of nodes)
        el.lastElementChild!.setAttribute("fill", keys.includes(el.dataset.node!) ? "#e85820" : "#245493");
    };
  }
  if (kind === "descent") {
    const [outline, line] = Array.from(card.querySelectorAll<SVGPathElement>("[data-trail] path"));
    const dots = all("[data-trail] circle");
    return (v: number) => {
      const length = line.getTotalLength();
      for (const el of [line, outline]) {
        el.setAttribute("pathLength", "100");
        el.setAttribute("stroke-dasharray", v + " 101");
      }
      dots.forEach((el, i) => {
        const point = line.getPointAtLength((length * (i === 4 ? v : i * 25)) / 100);
        el.setAttribute("cx", String(point.x));
        el.setAttribute("cy", String(point.y));
        el.setAttribute("opacity", i === 4 || i * 25 < v ? "1" : "0");
      });
    };
  }
  const layers = all("[data-pane]");
  return (v: number) =>
    layers.forEach((el) => {
      const offset = Number(el.dataset.pane) - 1;
      move(el, offset * (v - 40), -offset * (v - 40) * 0.65);
    });
}

export function mountDials(root: HTMLElement, signal: AbortSignal) {
  const fine = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".ie-grid article"));
  for (const card of cards) {
    const dial = card.querySelector<HTMLInputElement>(".ie-dial input");
    if (!dial) continue;
    dial.closest("label")!.hidden = false;
    const kind = card.dataset.art as Dial;
    const label = card.querySelector<HTMLElement>(".ie-dial output")!;
    const cover = card.querySelector<HTMLElement>(".ie-cover")!;
    const note = card.querySelector<HTMLElement>(".ie-note")!;
    let draw: ReturnType<typeof instrument> | undefined;
    let frame = 0;
    function progress(v: number) {
      const { min, max } = dials[kind];
      card.style.setProperty("--fill", ((v - min) / (max - min)) * 100 + "%");
    }
    function render(value: number) {
      if (!dial) return;
      draw ??= instrument(card, kind);
      const extra = draw(value) ?? "";
      const text = readout(kind, value);
      progress(value);
      dial.value = String(value);
      label.textContent = text;
      note.hidden = !extra;
      note.textContent = extra;
      dial.setAttribute("aria-valuetext", extra ? text + " · " + extra : text);
    }
    function cancel() {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    let saved = +dial.value;
    progress(saved);
    dial.setAttribute("aria-valuetext", readout(kind, saved));
    if (saved !== dials[kind].start || kind === "neural") render(saved);
    dial.addEventListener(
      "input",
      () => {
        cancel();
        saved = +dial.value;
        render(saved);
      },
      { signal },
    );
    cover.addEventListener(
      "pointermove",
      (e) => {
        if (!fine.matches || e.pointerType !== "mouse" || card.closest(".ie-list") || document.activeElement === dial)
          return;
        cancel();
        frame = requestAnimationFrame(() => {
          if (!cover.isConnected) return;
          const r = cover.getBoundingClientRect();
          if (!r.width) return;
          const { min, max } = dials[kind];
          render(Math.round(min + (max - min) * Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))));
        });
      },
      { signal },
    );
    cover.addEventListener(
      "pointerleave",
      () => {
        cancel();
        if (+dial.value !== saved) render(saved);
      },
      { signal },
    );
    signal.addEventListener("abort", cancel, { once: true });
  }
}
