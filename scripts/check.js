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
