import assert from "node:assert/strict";
import rows from "../data/pairs.js";
import { pair, PLATE, START, CHECK, key } from "../physics.js";
assert.equal(rows.length, 36);
assert.equal(new Set(rows.map(([p]) => key(p))).size, rows.length);
let worst = 0;
for (const [a, b] of rows) {
  assert.equal(a.pitcher, b.pitcher);
  assert.equal(a.game_pk, b.game_pk);
  assert.notEqual(a.pitch_type, b.pitch_type);
  const m = pair([a, b]);
  assert(m.gap(CHECK) <= 3 && m.gap(0) <= 5 && m.gap(1) >= 11);
  for (const f of m.paths) {
    const p = f.p;
    assert(f.origin < 0 && f.end > 0);
    const end = f.atTime(f.end);
    const error = Math.hypot(end.x - p.plate_x, end.z - p.plate_z) * 12;
    worst = Math.max(error, worst);
    assert(error < 0.1);
    assert(Math.abs(end.y - PLATE) < 1e-6);
    assert(Math.abs(f.atDepth(START).sec) < 1e-6);
    for (let i = 0; i <= 100; i++) {
      const d = (i * START) / 100,
        q = f.atDepth(d);
      assert(Math.abs(q.y - d - PLATE) < 1e-6);
      assert(Number.isFinite(q.x + q.y + q.z));
    }
  }
  for (let i = 0; i <= 100; i++) {
    const u = i / 100;
    assert(Number.isFinite(m.gap(u, "time")));
    assert(Math.abs(m.points(u)[0].y - m.points(u)[1].y) < 1e-6);
  }
  assert(Math.abs(m.gap(1) - m.gap(1, "time")) < 1e-6);
}
console.log(
  rows.length,
  "matchups. Maximum endpoint error",
  worst.toFixed(4),
  "inches.",
);

import { candidates, follow, reconstruct } from "../track.js";
// A bright ball against a static background with a stationary distractor.
const w = 640,
  h = 360;
const centers = Array.from({ length: 14 }, (_, i) => ({
  x: 260 + i * 8,
  y: 145 + 0.28 * (i - 5) ** 2,
  frame: i,
}));
const film = centers.map((p) => {
  const pixels = new Uint8Array(w * h).fill(48);
  for (let y = 120; y < 180; y++)
    for (let x = 200; x < 400; x++)
      if (
        Math.hypot(p.x - x, p.y - y) < 3.7 ||
        Math.hypot(230 - x, 150 - y) < 4
      )
        pixels[y * w + x] = 232;
  return pixels;
});
const frames = film.map((image, i) =>
  i === 0 || i === film.length - 1 || i === 7
    ? []
    : candidates(film[i - 1], image, film[i + 1], w, h, i),
);
const track = follow(frames, w, h);
assert(track?.points.length >= 10);
for (const p of track.points) {
  const expected = centers[p.frame];
  assert(Math.hypot(p.x - expected.x, p.y - expected.y) < 1.6);
}
assert.equal(follow([[], [], []], w, h), null);
assert.equal(candidates(film[0], film[0], film[0], w, h, 1).length, 0);
assert.equal(reconstruct(centers.slice(0, 2), w, h), null);
assert.equal(reconstruct([centers[0], centers[0], centers[1]], w, h), null);
const estimate = reconstruct(centers, w, h, { x: 0.35, z: 2, hand: 1 });
assert.equal(estimate.duration, 13 / 30);
assert.equal(estimate.points(0)[0].x, 1.7);
assert.deepEqual(estimate.points(1)[0], {
  x: 0.35,
  y: PLATE,
  z: 2,
  sec: 13 / 30,
});
for (const p of centers)
  assert(Math.abs(estimate.image(p.frame / 13).y - p.y) < 0.01);
assert(estimate.points(0.5)[0].z > (2 + 5.8) / 2);
console.log(
  "Video detection, occlusion, rejection, fitting and calibration passed.",
);
