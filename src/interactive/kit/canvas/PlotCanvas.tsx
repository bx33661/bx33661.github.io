import { useEffect, useRef, useState, type CSSProperties } from "react";

export interface CanvasDrawInfo {
  width: number;
  height: number;
  dpr: number;
}

export interface CanvasPointerPoint {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlotCanvasProps {
  aspectRatio?: number;
  height?: number;
  label: string;
  /** Single-layer draw callback (simple canvases). */
  draw?: (ctx: CanvasRenderingContext2D, info: CanvasDrawInfo) => void;
  deps?: readonly unknown[];
  /** Dual-layer mode: cached offscreen background, redrawn only when size or backgroundDeps change. */
  drawBackground?: (ctx: CanvasRenderingContext2D, info: CanvasDrawInfo) => void;
  backgroundDeps?: readonly unknown[];
  /** Dual-layer mode: fast foreground overlay (crosshairs, trails) blitted on top of cached background. */
  drawOverlay?: (ctx: CanvasRenderingContext2D, info: CanvasDrawInfo) => void;
  overlayDeps?: readonly unknown[];
  maxDpr?: number;
  onDragStart?: (pt: CanvasPointerPoint) => void;
  onDrag?: (pt: CanvasPointerPoint) => void;
  onDragEnd?: () => void;
  className?: string;
}

function mapWithRect(clientX: number, clientY: number, rect: DOMRect): CanvasPointerPoint {
  return {
    x: Math.max(0, Math.min(rect.width, clientX - rect.left)),
    y: Math.max(0, Math.min(rect.height, clientY - rect.top)),
    width: rect.width,
    height: rect.height,
  };
}

export function PlotCanvas({
  aspectRatio = 16 / 10,
  height,
  label,
  draw,
  deps = [],
  drawBackground,
  backgroundDeps = [],
  drawOverlay,
  overlayDeps = [],
  maxDpr = 2,
  onDragStart,
  onDrag,
  onDragEnd,
  className,
}: PlotCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const bgRef = useRef(drawBackground);
  bgRef.current = drawBackground;
  const overlayRef = useRef(drawOverlay);
  overlayRef.current = drawOverlay;
  const onDragRef = useRef(onDrag);
  onDragRef.current = onDrag;

  const dragRectRef = useRef<DOMRect | null>(null);
  const rafRef = useRef(0);
  const pendingPtRef = useRef<CanvasPointerPoint | null>(null);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [themeTick, setThemeTick] = useState(0);
  const draggable = Boolean(onDrag || onDragStart);
  const dualLayer = Boolean(drawBackground);

  useEffect(() => {
    if (typeof MutationObserver === "undefined" || typeof document === "undefined") return;
    const mo = new MutationObserver(() => setThemeTick((t) => t + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      pendingPtRef.current = null;
      dragRectRef.current = null;
    };
  }, []);

  // Dual-layer: render cached offscreen background only when size or backgroundDeps change.
  useEffect(() => {
    if (!dualLayer || size.width <= 0 || size.height <= 0) return;
    const dpr = Math.min(maxDpr, Math.max(1, window.devicePixelRatio || 1));
    const pixelW = Math.round(size.width * dpr);
    const pixelH = Math.round(size.height * dpr);

    let off = offscreenRef.current;
    if (!off) {
      off = document.createElement("canvas");
      offscreenRef.current = off;
    }
    if (off.width !== pixelW || off.height !== pixelH) {
      off.width = pixelW;
      off.height = pixelH;
    }
    const offCtx = off.getContext("2d");
    if (!offCtx) return;
    offCtx.save();
    offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    offCtx.clearRect(0, 0, size.width, size.height);
    bgRef.current?.(offCtx, { width: size.width, height: size.height, dpr });
    offCtx.restore();
  }, [dualLayer, size.width, size.height, maxDpr, themeTick, ...backgroundDeps]);

  // Composite: either blit cached offscreen + overlay, or run single-layer draw.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || size.width <= 0 || size.height <= 0) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(maxDpr, Math.max(1, window.devicePixelRatio || 1));
    const pixelW = Math.round(size.width * dpr);
    const pixelH = Math.round(size.height * dpr);
    if (el.width !== pixelW || el.height !== pixelH) {
      el.width = pixelW;
      el.height = pixelH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (dualLayer) {
      ctx.clearRect(0, 0, size.width, size.height);
      const off = offscreenRef.current;
      if (off && off.width > 0 && off.height > 0) {
        ctx.drawImage(off, 0, 0, size.width, size.height);
      }
      overlayRef.current?.(ctx, { width: size.width, height: size.height, dpr });
    } else {
      drawRef.current?.(ctx, { width: size.width, height: size.height, dpr });
    }
    ctx.restore();
  }, [dualLayer, size.width, size.height, maxDpr, themeTick, ...deps, ...backgroundDeps, ...overlayDeps]);

  function flushPending() {
    rafRef.current = 0;
    const pt = pendingPtRef.current;
    pendingPtRef.current = null;
    if (pt) onDragRef.current?.(pt);
  }

  const style: CSSProperties = height
    ? { width: "100%", height: `${height}px` }
    : { width: "100%", aspectRatio: String(aspectRatio) };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      style={style}
      className={["ik-plot-canvas", draggable ? "ik-plot-canvas--interactive" : "", className]
        .filter(Boolean)
        .join(" ")}
      onPointerDown={
        draggable
          ? (e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              dragRectRef.current = rect;
              const pt = mapWithRect(e.clientX, e.clientY, rect);
              onDragStart?.(pt);
              onDrag?.(pt);
            }
          : undefined
      }
      onPointerMove={
        onDrag
          ? (e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const rect = dragRectRef.current ?? e.currentTarget.getBoundingClientRect();
              dragRectRef.current = rect;
              pendingPtRef.current = mapWithRect(e.clientX, e.clientY, rect);
              if (!rafRef.current) {
                rafRef.current = requestAnimationFrame(flushPending);
              }
            }
          : undefined
      }
      onLostPointerCapture={
        draggable
          ? () => {
              if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                flushPending();
              }
              dragRectRef.current = null;
              onDragEnd?.();
            }
          : undefined
      }
    />
  );
}
