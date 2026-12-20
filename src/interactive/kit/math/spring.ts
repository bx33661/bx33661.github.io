export interface SpringConfig {
  /** Spring stiffness k (higher = snappier). Default 190. */
  stiffness?: number;
  /** Damping coefficient c (near critical damping ≈ 2√k). Default 24. */
  damping?: number;
  /** Settling threshold for both position error and velocity. Default 0.001. */
  precision?: number;
}

export interface SpringState {
  value: number;
  velocity: number;
  settled: boolean;
}

/**
 * Pure semi-implicit Euler spring-damper step.
 * Clamps dt to [0, 0.05]s so background-tab pauses never blow up integration.
 */
export function stepSpring(
  current: number,
  velocity: number,
  target: number,
  dt: number,
  config: SpringConfig = {},
): SpringState {
  const k = config.stiffness ?? 190;
  const c = config.damping ?? 24;
  const precision = config.precision ?? 0.001;
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);

  if (clampedDt === 0) {
    const settled = Math.abs(target - current) < precision && Math.abs(velocity) < precision;
    return settled ? { value: target, velocity: 0, settled: true } : { value: current, velocity, settled: false };
  }

  const displacement = current - target;
  const acceleration = -k * displacement - c * velocity;
  const nextVelocity = velocity + acceleration * clampedDt;
  const nextValue = current + nextVelocity * clampedDt;

  if (Math.abs(target - nextValue) < precision && Math.abs(nextVelocity) < precision) {
    return { value: target, velocity: 0, settled: true };
  }

  return {
    value: nextValue,
    velocity: nextVelocity,
    settled: false,
  };
}
