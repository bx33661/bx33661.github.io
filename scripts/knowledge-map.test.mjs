import { test } from "node:test";
import assert from "node:assert/strict";
import { neighbors, stations, connections, stationFor } from "../src/components/essays/network.ts";
import { paths, labs } from "../src/components/essays/routes.ts";
const keys = new Set(stations.map((s) => s.key));
test("atlas: every station appears once and matches an existing route and lab", () => {
  assert.equal(stations.length, keys.size);
  assert.deepEqual(keys, new Set(paths.flatMap((p) => p.keys)));
  for (const { key, x, y } of stations) {
    assert.ok(labs[key] && x > 0 && x < 720 && y > 0 && y < 420);
    assert.equal(stationFor(key)?.key, key);
  }
  assert.equal(stationFor("browser"), undefined);
});
test("atlas: directed reading lines agree with the route selector", () => {
  const routes = paths.flatMap(({ keys }) => keys.slice(1).map((k, i) => [keys[i], k]));
  assert.deepEqual(
    connections.filter((c) => !c.cross).map((c) => [c.a, c.b]),
    routes,
  );
  for (const [a, b] of routes) {
    assert.equal(neighbors(a, keys)[0].key, b);
    assert.ok(neighbors(b, keys).some((n) => n.key === a && n.relation === "上一站"));
  }
});
test("atlas: related concepts work both ways and missing lessons do not leave dead ends", () => {
  const seen = new Set();
  for (const { a, b, reason, cross } of connections) {
    assert.ok(a !== b && keys.has(a) && keys.has(b) && reason);
    const pair = [a, b].sort().join("/");
    assert.ok(!seen.has(pair));
    seen.add(pair);
    if (cross)
      for (const [start, end] of [
        [a, b],
        [b, a],
      ]) {
        assert.deepEqual(neighbors(start, new Set([start, end])), [{ key: end, reason, relation: "关联" }]);
        assert.deepEqual(neighbors(start, new Set([start])), []);
      }
  }
});
