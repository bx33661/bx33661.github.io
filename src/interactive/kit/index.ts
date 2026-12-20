import "./kit.css";

// Primitives
export { EssayHero, type EssayHeroChapter, type EssayHeroProps } from "./primitives/EssayHero";
export { FigureFrame, type FigureFrameProps } from "./primitives/FigureFrame";
export { Workspace, type WorkspaceProps } from "./primitives/Workspace";
export { Slider, type SliderMark, type SliderProps } from "./primitives/Slider";
export { Segmented, type SegmentedOption, type SegmentedProps } from "./primitives/Segmented";
export { PlayBar, type PlayBarProps } from "./primitives/PlayBar";
export { MetricStrip, type MetricItem, type MetricStripProps } from "./primitives/MetricStrip";
export { SplitStage, type SplitStageProps } from "./primitives/SplitStage";
export { ScrollyStage, type ScrollyStageProps, type ScrollyStep } from "./primitives/ScrollyStage";
export { Toggle, type ToggleProps } from "./primitives/Toggle";
export { SignedMeter, type SignedMeterProps } from "./primitives/SignedMeter";
export { Callout, type CalloutProps } from "./primitives/Callout";
export { FormulaLine, type FormulaLineProps, type FormulaToken } from "./primitives/FormulaLine";

// Canvas & SVG layer
export { SvgStage, type SvgPoint, type SvgStageProps } from "./canvas/SvgStage";
export { DragHandle, type DragHandleProps } from "./canvas/DragHandle";
export { GridAxes, type GridAxesProps } from "./canvas/GridAxes";
export { PlotCanvas, type CanvasDrawInfo, type CanvasPointerPoint, type PlotCanvasProps } from "./canvas/PlotCanvas";

// Rule-of-Three blocks
export { Sparkline, type SparklineProps, type SparklineSeries } from "./blocks/Sparkline";
export { BarChart, type BarChartItem, type BarChartProps } from "./blocks/BarChart";

// Hooks & State
export { useReadingStep } from "./hooks/useReadingStep";
export { useAnimationLoop, type AnimationLoopOptions } from "./hooks/useAnimationLoop";
export { useReducedMotion } from "./hooks/useReducedMotion";
export {
  createInteractiveStore,
  useStore,
  useStoreSelector,
  type InteractiveStore,
} from "./state/createStore";

// Pure math, coordinate & color utilities
export {
  clamp,
  lerp,
  invLerp,
  snap,
  niceTicks,
  createScale,
  createPlot,
  type LinearScale,
  type PlotConfig,
  type PlotPadding,
  type PlotSystem,
} from "./math/scale";
export {
  lerpRgb,
  rgbCss,
  divergingColor,
  sequentialColor,
  type RGB,
} from "./math/color";
