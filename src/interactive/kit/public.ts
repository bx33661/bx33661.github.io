// Primitives
export { EssayHero, type EssayHeroChapter, type EssayHeroProps } from "./primitives/EssayHero.js";
export { FigureFrame, type FigureFrameProps, type FigureFrameVariant } from "./primitives/FigureFrame.js";
export { Workspace, type WorkspaceProps } from "./primitives/Workspace.js";
export { FocalStat, type FocalStatProps } from "./primitives/FocalStat.js";
export { ReadoutList, type ReadoutItem, type ReadoutListProps } from "./primitives/ReadoutList.js";
export { QuizCheck, type QuizCheckProps } from "./primitives/QuizCheck.js";
export { Slider, type SliderMark, type SliderProps } from "./primitives/Slider.js";
export { Segmented, type SegmentedOption, type SegmentedProps } from "./primitives/Segmented.js";
export { PlayBar, type PlayBarProps } from "./primitives/PlayBar.js";
export { TimelineScrubber, type TimelineMilestone, type TimelineScrubberProps } from "./primitives/TimelineScrubber.js";
export { MetricStrip, type MetricItem, type MetricStripProps } from "./primitives/MetricStrip.js";
export { SplitStage, type SplitStageProps } from "./primitives/SplitStage.js";
export { ScrollyStage, type ScrollyStageProps, type ScrollyStep } from "./primitives/ScrollyStage.js";
export { Toggle, type ToggleProps } from "./primitives/Toggle.js";
export { SignedMeter, type SignedMeterProps } from "./primitives/SignedMeter.js";
export { Callout, type CalloutProps } from "./primitives/Callout.js";
export { FormulaLine, type FormulaLineProps, type FormulaToken } from "./primitives/FormulaLine.js";

// Canvas & SVG layer
export { SvgStage, type SvgPoint, type SvgStageProps } from "./canvas/SvgStage.js";
export { DragHandle, type DragHandleProps } from "./canvas/DragHandle.js";
export { GridAxes, type GridAxesProps } from "./canvas/GridAxes.js";
export { PlotCanvas, type CanvasDrawInfo, type CanvasPointerPoint, type PlotCanvasProps } from "./canvas/PlotCanvas.js";

// Rule-of-Three blocks
export { Sparkline, type SparklineProps, type SparklineSeries } from "./blocks/Sparkline.js";
export { BarChart, type BarChartItem, type BarChartProps } from "./blocks/BarChart.js";
export { WeightBars, type WeightBarItem, type WeightBarsProps } from "./blocks/WeightBars.js";
export { MatrixGrid, type MatrixGridProps } from "./blocks/MatrixGrid.js";
export { CompareCurtain, type CompareCurtainProps } from "./blocks/CompareCurtain.js";
export { FlowRibbons, type FlowRibbonsProps, type RibbonNode } from "./blocks/FlowRibbons.js";

// Hooks & State
export { useReadingStep } from "./hooks/useReadingStep.js";
export { useAnimationLoop, type AnimationLoopOptions } from "./hooks/useAnimationLoop.js";
export { useReducedMotion } from "./hooks/useReducedMotion.js";
export { useSpring } from "./hooks/useSpring.js";
export { useThemeMode } from "./hooks/useThemeMode.js";
export { createInteractiveStore, useStore, useStoreSelector, type InteractiveStore } from "./state/createStore.js";
export {
  encodeUrlParams,
  decodeUrlParams,
  useUrlState,
  type UrlStateRecord,
  type UrlStateValue,
  type UseUrlStateResult,
} from "./state/urlState.js";

// V2: annotated graphics, explorable prose, learning loops and reproducible experiments
export {
  Annotation,
  MathLabel,
  FocusRegion,
  ZoomLens,
  ColorScale,
  type AnnotationProps,
  type MathLabelProps,
  type FocusRegionProps,
  type ZoomLensProps,
  type ColorScaleProps,
} from "./canvas/Marks.js";
export {
  InlineSlider,
  LinkedHighlight,
  SceneTransition,
  Transition,
  type InlineSliderProps,
  type LinkedHighlightProps,
} from "./primitives/Narrative.js";
export {
  PredictFirst,
  Observation,
  Challenge,
  Derivation,
  type PredictFirstProps,
  type ChallengeProps,
  type DerivationProps,
} from "./primitives/Learning.js";
export { Experiment, type ExperimentProps, type ExperimentMetric } from "./primitives/Experiment.js";
export { useExperiment, type ExperimentSession } from "./hooks/useExperiment.js";
export * from "./core.js";
