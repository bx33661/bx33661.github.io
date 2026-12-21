// Pure math, coordinate & color utilities
export { stepSpring, type SpringConfig, type SpringState } from "./math/spring.js";
export {
  computeRibbonGeometry,
  type RibbonBand,
  type RibbonFlowInput,
  type RibbonLayoutConfig,
  type RibbonLayoutResult,
} from "./math/ribbons.js";
export {
  clamp,
  lerp,
  invLerp,
  snap,
  svgNumber,
  niceTicks,
  createScale,
  createPlot,
  type LinearScale,
  type PlotConfig,
  type PlotPadding,
  type PlotSystem,
} from "./math/scale.js";
export { lerpRgb, rgbCss, divergingColor, sequentialColor, type RGB } from "./math/color.js";

export {
  HISTORY_LIMIT,
  experimentKey,
  experimentUrl,
  initialNotebook,
  readExperimentUrl,
  readNotebook,
  recordFrame,
  seededRandom,
  type Notebook,
  type ParametersMap,
  type ExperimentSpec,
} from "./state/notebook.js";
