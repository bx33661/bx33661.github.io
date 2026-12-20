export interface RibbonFlowInput {
  from: number;
  to: number;
  weight: number;
}

export interface RibbonBand {
  from: number;
  to: number;
  weight: number;
  areaPath: string;
  centerPath: string;
  strandPaths: string[];
}

export interface RibbonLayoutConfig {
  sourceCount: number;
  targetCount: number;
  width?: number;
  topY?: number;
  bottomY?: number;
  padX?: number;
  activeTarget?: number;
}

export interface RibbonLayoutResult {
  sourceXs: number[];
  targetXs: number[];
  bands: RibbonBand[];
}

function lanePositions(count: number, width: number, padX: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [width / 2];
  const span = width - padX * 2;
  return Array.from({ length: count }, (_, i) => padX + (span * i) / (count - 1));
}

function fmt(n: number): string {
  return n.toFixed(1);
}

/**
 * Computes stacked, non-overlapping cubic Bézier ribbon bands from top sources to bottom targets.
 * Pure geometry helper with zero DOM dependencies so it can be unit-tested in Node.
 */
export function computeRibbonGeometry(
  flows: ReadonlyArray<RibbonFlowInput>,
  config: RibbonLayoutConfig,
): RibbonLayoutResult {
  const width = config.width ?? 640;
  const topY = config.topY ?? 86;
  const bottomY = config.bottomY ?? 276;
  const padX = config.padX ?? 68;
  const activeTarget = config.activeTarget;

  const sourceXs = lanePositions(config.sourceCount, width, padX);
  const targetXs = lanePositions(config.targetCount, width, padX);
  const midY1 = topY + (bottomY - topY) * 0.52;
  const midY2 = topY + (bottomY - topY) * 0.48;

  // Group positive flows per target so incoming bands pack cleanly without overlap
  const byTarget = Array.from({ length: config.targetCount }, () => [] as RibbonFlowInput[]);
  for (const flow of flows) {
    if (
      flow.weight > 0 &&
      flow.from >= 0 &&
      flow.from < config.sourceCount &&
      flow.to >= 0 &&
      flow.to < config.targetCount
    ) {
      byTarget[flow.to].push(flow);
    }
  }

  const bands: RibbonBand[] = [];
  const srcHalfSpan = 9;

  for (let to = 0; to < config.targetCount; to += 1) {
    const incoming = byTarget[to].sort((a, b) => a.from - b.from);
    const total = incoming.reduce((acc, f) => acc + f.weight, 0);
    if (total <= 0) continue;

    const isFocus = activeTarget === to;
    const barW = isFocus ? 92 : 68;
    let cursor = targetXs[to] - barW / 2;

    for (const flow of incoming) {
      const norm = flow.weight / total;
      const bandW = norm * barW;
      const srcOffset =
        config.targetCount > 1
          ? ((to / (config.targetCount - 1)) - 0.5) * 30
          : 0;
      const sx0 = sourceXs[flow.from] + srcOffset - srcHalfSpan;
      const sx1 = sourceXs[flow.from] + srcOffset + srcHalfSpan;
      const tx0 = cursor;
      const tx1 = cursor + bandW;
      cursor = tx1;

      const strand = (u: number) => {
        const sx = sx0 + (sx1 - sx0) * u;
        const tx = tx0 + (tx1 - tx0) * u;
        return `M${fmt(sx)} ${fmt(topY)} C${fmt(sx)} ${fmt(midY1)} ${fmt(tx)} ${fmt(midY2)} ${fmt(tx)} ${fmt(bottomY)}`;
      };

      const areaPath =
        `M${fmt(sx0)} ${fmt(topY)} ` +
        `C${fmt(sx0)} ${fmt(midY1)} ${fmt(tx0)} ${fmt(midY2)} ${fmt(tx0)} ${fmt(bottomY)} ` +
        `H${fmt(tx1)} ` +
        `C${fmt(tx1)} ${fmt(midY2)} ${fmt(sx1)} ${fmt(midY1)} ${fmt(sx1)} ${fmt(topY)} Z`;

      const strandCount = isFocus ? 7 : 3;
      const strandPaths = Array.from({ length: strandCount }, (_, k) =>
        strand(k / (strandCount - 1)),
      );

      bands.push({
        from: flow.from,
        to: flow.to,
        weight: flow.weight,
        areaPath,
        centerPath: strand(0.5),
        strandPaths,
      });
    }
  }

  return { sourceXs, targetXs, bands };
}
