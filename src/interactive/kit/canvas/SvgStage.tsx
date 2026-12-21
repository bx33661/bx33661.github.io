import { useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";

export interface SvgPoint {
  x: number;
  y: number;
}

export interface SvgStageProps {
  width: number;
  height: number;
  label: string;
  className?: string;
  interactive?: boolean;
  onDragStart?: (pt: SvgPoint, e: PointerEvent<SVGSVGElement>) => void;
  onDrag?: (pt: SvgPoint, e: PointerEvent<SVGSVGElement>) => void;
  onDragEnd?: (pt: SvgPoint, e: PointerEvent<SVGSVGElement>) => void;
  onPointClick?: (pt: SvgPoint, e: MouseEvent<SVGSVGElement>) => void;
  children: ReactNode;
}

interface DragCache {
  invCtm: DOMMatrix | null;
  rect: DOMRect;
}

function mapWithCache(
  clientX: number,
  clientY: number,
  cache: DragCache,
  width: number,
  height: number,
): SvgPoint {
  if (cache.invCtm && typeof DOMPoint !== "undefined") {
    const pt = new DOMPoint(clientX, clientY).matrixTransform(cache.invCtm);
    return { x: pt.x, y: pt.y };
  }
  const { rect } = cache;
  return {
    x: rect.width ? ((clientX - rect.left) / rect.width) * width : 0,
    y: rect.height ? ((clientY - rect.top) / rect.height) * height : 0,
  };
}

function captureCache(svg: SVGSVGElement): DragCache {
  const ctm = svg.getScreenCTM();
  return {
    invCtm: ctm ? ctm.inverse() : null,
    rect: svg.getBoundingClientRect(),
  };
}

export function SvgStage({
  width,
  height,
  label,
  className,
  interactive,
  onDragStart,
  onDrag,
  onDragEnd,
  onPointClick,
  children,
}: SvgStageProps) {
  const draggable = Boolean(onDrag || onDragStart);
  const isInteractive = interactive ?? (draggable || Boolean(onPointClick));

  const cacheRef = useRef<DragCache | null>(null);
  const rafRef = useRef(0);
  const pendingRef = useRef<{ pt: SvgPoint; event: PointerEvent<SVGSVGElement> } | null>(null);
  const onDragRef = useRef(onDrag);
  onDragRef.current = onDrag;

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      pendingRef.current = null;
      cacheRef.current = null;
    };
  }, []);

  function flushPending() {
    rafRef.current = 0;
    const item = pendingRef.current;
    pendingRef.current = null;
    if (item) onDragRef.current?.(item.pt, item.event);
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role={isInteractive ? "group" : "img"}
      aria-label={label}
      className={["ik-svg-stage", isInteractive ? "ik-svg-stage--interactive" : "", className]
        .filter(Boolean)
        .join(" ")}
      onPointerDown={
        draggable
          ? (e) => {
              const svg = e.currentTarget;
              svg.setPointerCapture(e.pointerId);
              const cache = captureCache(svg);
              cacheRef.current = cache;
              const pt = mapWithCache(e.clientX, e.clientY, cache, width, height);
              onDragStart?.(pt, e);
              onDrag?.(pt, e);
            }
          : undefined
      }
      onPointerMove={
        onDrag
          ? (e) => {
              const svg = e.currentTarget;
              if (!svg.hasPointerCapture(e.pointerId)) return;
              const cache = cacheRef.current ?? captureCache(svg);
              cacheRef.current = cache;
              pendingRef.current = {
                pt: mapWithCache(e.clientX, e.clientY, cache, width, height),
                event: e,
              };
              if (!rafRef.current) {
                rafRef.current = requestAnimationFrame(flushPending);
              }
            }
          : undefined
      }
      onLostPointerCapture={
        draggable
          ? (e) => {
              if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                flushPending();
              }
              const cache = cacheRef.current ?? captureCache(e.currentTarget);
              cacheRef.current = null;
              onDragEnd?.(mapWithCache(e.clientX, e.clientY, cache, width, height), e);
            }
          : undefined
      }
      onClick={
        onPointClick
          ? (e) => {
              const cache = captureCache(e.currentTarget);
              onPointClick(mapWithCache(e.clientX, e.clientY, cache, width, height), e);
            }
          : undefined
      }
    >
      {children}
    </svg>
  );
}
