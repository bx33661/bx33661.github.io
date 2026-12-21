// One step of gradient descent on f(x) = x²/2, so f′(x) = x.
export function trajectory(start: number, rate: number, iterations: number) {
  const points = [{ x: start, y: start ** 2 / 2 }];
  let x = start;
  for (let i = 0; i < iterations; i++) {
    x -= rate * x;
    points.push({ x, y: x ** 2 / 2 });
  }
  return points;
}
export const trace = trajectory(4, 0.5, 3);
export const curve = Array.from({ length: 101 }, (_, i) => {
  const x = i / 10 - 5;
  return { x, y: x ** 2 / 2 };
});
