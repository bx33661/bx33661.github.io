export type Mode = "tanh" | "ReLU" | "Sigmoid" | "Linear";
export type Net = number[][][]; // layer, neuron, incoming weights followed by bias
export type Sample = [number, number, number];
export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export function activate(x: number, m: Mode) {
  return m === "tanh" ? Math.tanh(x) : m === "ReLU" ? Math.max(0, x) : m === "Linear" ? x : sigmoid(x);
}
export function slope(a: number, m: Mode) {
  return m === "tanh" ? 1 - a * a : m === "ReLU" ? Number(a > 0) : m === "Linear" ? 1 : a * (1 - a);
}
function random(seed = 126) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function init(depth: number, width: number): Net {
  const rand = random();
  return Array.from({ length: depth + 1 }, (_, l) => {
    const n = l ? width : 2;
    return Array.from({ length: l === depth ? 1 : width }, () =>
      Array.from({ length: n + 1 }, (_, k) => (rand() * 2 - 1) * (k === n ? 0.12 : Math.sqrt(6 / n))),
    );
  });
}
export function dataset(kind: string, validation = false): Sample[] {
  const rand = random(validation ? 9181 : 126);
  return Array.from({ length: 96 }, (_, i) => {
    const c = i % 2,
      t = (Math.floor(i / 2) + (validation ? 0.5 : 1)) / 48;
    if (kind === "异或") {
      const x = rand() * 1.8 - 0.9,
        y = rand() * 1.8 - 0.9;
      return [x, y, Number(x * y < 0)];
    }
    const r = kind === "双螺旋" ? 0.08 + 0.8 * t : 0.34 + 0.45 * c + 0.12 * (rand() - 0.5);
    const a = t * Math.PI * (kind === "双螺旋" ? 2.6 : 2) + c * Math.PI;
    return [r * Math.cos(a), r * Math.sin(a), c];
  });
}
export function forward(net: Net, x: number[], mode: Mode) {
  const a = [x];
  let z = 0;
  net.forEach((layer, l) => {
    a.push(
      layer.map((w) => {
        z = w[w.length - 1];
        for (let j = 0; j < a[l].length; j++) z += w[j] * a[l][j];
        return l === net.length - 1 ? sigmoid(z) : activate(z, mode);
      }),
    );
  });
  return { a, z, p: a[net.length][0] };
}
export function gradient(net: Net, data: Sample[], mode: Mode, lambda = 0) {
  const grad = net.map((layer) => layer.map((w) => w.map(() => 0)));
  let loss = 0;
  for (const [x, y, t] of data) {
    const { a, p, z } = forward(net, [x, y], mode);
    loss += (Math.max(0, z) - t * z + Math.log1p(Math.exp(-Math.abs(z)))) / data.length;
    let delta = [(p - t) / data.length];
    for (let l = net.length - 1; l >= 0; l--) {
      const prev = a[l].map(() => 0);
      net[l].forEach((w, i) => {
        for (let j = 0; j < prev.length; j++) {
          grad[l][i][j] += delta[i] * a[l][j];
          prev[j] += delta[i] * w[j];
        }
        grad[l][i][prev.length] += delta[i];
      });
      if (l) delta = prev.map((v, j) => v * slope(a[l][j], mode));
    }
  }
  net.forEach((layer, l) =>
    layer.forEach((w, i) =>
      w.slice(0, -1).forEach((v, j) => {
        loss += (lambda * v * v) / 2;
        grad[l][i][j] += lambda * v;
      }),
    ),
  );
  return { grad, loss };
}
export function update(net: Net, grad: Net, rate: number) {
  return net.map((layer, l) => layer.map((w, i) => w.map((v, j) => v - rate * grad[l][i][j])));
}

// One case throughout chapters 3–7. Rows are receivers; the last column is the bias.
export const example: Sample[] = [[1, -1, 1]];
export function toy(top = 0.5, bottom = 0.5): Net {
  return [
    [
      [top, -0.5, 0],
      [bottom, 0.5, 0],
    ],
    [[1, -1, 0]],
  ];
}

export function trace(net: Net, row: number) {
  const { a, p } = forward(net, [1, -1], "tanh");
  const { grad, loss } = gradient(net, example, "tanh");
  const all = update(net, grad, 0.2);
  const single = net.map((layer) => layer.map((weights) => [...weights]));
  single[0][row][0] = all[0][row][0];
  return { loss, grad, all, single, factors: [p - 1, net[1][0][row], 1 - a[1][row] ** 2, 1] };
}

// Perturb just one coordinate and evaluate the objective without calling backprop.
export function probe(net: Net, l: number, i: number, j: number, offset: number) {
  const copy = net.map((layer) => layer.map((weights) => [...weights]));
  copy[l][i][j] += offset;
  const { z } = forward(copy, [1, -1], "tanh");
  return Math.log1p(Math.exp(-z)); // target is always 1 in this example
}
