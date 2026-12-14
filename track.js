// Screen-space detection only. No pitch labels, names or filenames enter the fit.
import { clamp, PLATE, START } from "./physics.js";
const hypot = Math.hypot;
export function gray(data) {
  const l = new Uint8Array(data.length / 4);
  for (let j = 0, k = 0; j < l.length; j++, k += 4)
    l[j] = (data[k] + 2 * data[k + 1] + data[k + 2]) >> 2;
  return l;
}
export function candidates(prev, now, next, w, h, frame) {
  // A moving background can turn the white text on a banner into
  // a convincing false track. Ignore major scene changes and fast pans.
  let changed = 0,
    samples = 0;
  for (let j = 0; j < now.length; j += 47) {
    samples++;
    if (Math.abs(now[j] - prev[j]) > 32) changed++;
  }
  if (changed > 0.105 * samples) return [];
  const found = [],
    size = Math.max(w, h),
    r = Math.max(3, Math.round(size * 0.0065)),
    stride = r > 4 ? 2 : 1;
  const ring = [
    r,
    -r,
    w * r,
    -w * r,
    (w - 1) * r,
    (w + 1) * r,
    (-w - 1) * r,
    (1 - w) * r,
  ];
  const pad = Math.max(2 * r, Math.floor(w * 0.025));
  for (
    let y = Math.max(2 * r, Math.floor(h * 0.06));
    y < h * 0.94 - 2 * r;
    y += stride
  ) {
    for (let x = pad; x < w - pad; x += stride) {
      const j = y * w + x,
        l = now[j];
      if (l < 115 || l - prev[j] < 23 || l - next[j] < 23) continue;
      const core =
        (l * 2 + now[j - 2] + now[j + 2] + now[j - 2 * w] + now[j + 2 * w]) / 6;
      if (core < 108 || core < l - 54) continue;
      let edge = 0,
        contrast = 0,
        bright = 0;
      for (const delta of ring) {
        const v = now[j + delta];
        edge += Math.min(core - v, 120);
        if (v < core - 24) contrast++;
        if (now[j + 2 * delta] > core - 16) bright++;
      }
      if (contrast < 5 || edge < 165 || bright > 5) continue;
      let xx = 0,
        yy = 0,
        total = 0,
        count = 0;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const i = j + dy * w + dx;
          const val = Math.min(
            now[i] - Math.max(prev[i], next[i]) - 12,
            now[i] - core + 55,
          );
          if (val > 0) {
            count++;
            total += val;
            xx += val * dx;
            yy += val * dy;
          }
        }
      if (count < Math.max(4, r * r * 0.23)) continue;
      const score =
        (edge / 8 +
          0.44 * (core - Math.max(prev[j], next[j])) +
          contrast * 6 -
          5 * bright) /
        180;
      found.push({ x: x + xx / total, y: y + yy / total, frame, score });
    }
  }
  const out = [];
  for (const b of found.sort((a, b) => b.score - a.score)) {
    if (!out.some((a) => hypot(a.x - b.x, a.y - b.y) < r * 1.65)) out.push(b);
    if (out.length === 16) break;
  }
  return out;
}
const median = (a) => [...a].sort((a, b) => a - b)[Math.floor(a.length / 2)];
// Build short forward hypotheses, permit brief occlusions and
// rank them by track length, brightness, motion smoothness and net travel.
export function follow(frames, w, h) {
  const scale = Math.max(w, h) / 960;
  let best = null;
  for (let j = 0; j < frames.length - 1; j++)
    for (const a of frames[j])
      for (const b of frames[j + 1]) {
        let vx = b.x - a.x,
          vy = b.y - a.y;
        const speed = hypot(vx, vy);
        if (speed < 4 * scale || speed > 88 * scale) continue;
        let points = [a, b],
          last = b,
          error = 0;
        for (let k = j + 2; k < Math.min(j + 25, frames.length); k++) {
          const dt = k - last.frame;
          if (dt > 3) break;
          let min = Infinity,
            candidate;
          const tol = scale * (3.6 + dt * 1.4) + 0.16 * speed * dt;
          for (const c of frames[k]) {
            const d = hypot(c.x - last.x - vx * dt, c.y - last.y - vy * dt);
            if (d < tol && d < min) {
              candidate = c;
              min = d;
            }
          }
          if (!candidate) continue;
          const nx = (candidate.x - last.x) / dt,
            ny = (candidate.y - last.y) / dt;
          if (nx * (b.x - a.x) + ny * (b.y - a.y) < speed * speed * 0.25) break;
          vx = 0.78 * nx + 0.22 * vx;
          vy = 0.78 * ny + 0.22 * vy;
          points.push(candidate);
          error += min / tol;
          last = candidate;
        }
        if (points.length < 5) continue;
        const span = last.frame - a.frame,
          range = hypot(last.x - a.x, last.y - a.y) / scale;
        const coverage = points.length / (span + 1),
          quality = median(points.map((p) => p.score));
        const dx = Math.abs(last.x - a.x) / scale,
          dy = (last.y - a.y) / scale;
        if (
          span > 18 ||
          dx < 36 ||
          range / span < 4.5 ||
          range < 43 ||
          coverage < 0.56 ||
          quality < 0.48 ||
          dy < -0.24 * dx ||
          dy > dx * 1.8 ||
          Math.min(last.y, a.y) < h * 0.17
        )
          continue;
        if (
          Math.abs(last.x - w / 2) > w * 0.34 ||
          a.y > h * 0.6 ||
          a.y < h * 0.24
        )
          continue;
        // Reject screen graphics and camera movement. The path should arc
        // above its chord and move independently of surrounding highlights.
        const model = reconstruct(points, w, h);
        if (!model) continue;
        const rise = ((a.y + last.y) * 0.5 - model.image(0.5).y) / scale;
        if (rise < Math.max(1.4, span * span * 0.016)) continue;
        let shared = 0;
        for (let i = 1; i < points.length; i++) {
          const p = points[i - 1],
            q = points[i];
          const count = frames[p.frame].filter(
            (r) =>
              hypot(r.x - p.x, r.y - p.y) > 15 * scale &&
              frames[q.frame].some(
                (t) =>
                  hypot(t.x - r.x - q.x + p.x, t.y - r.y - q.y + p.y) <
                  3.3 * scale,
              ),
          ).length;
          if (count >= 3) shared++;
        }
        if (shared * 3 >= points.length) continue;
        const score =
          points.length * (0.58 + quality) * coverage ** 0.6 -
          error * 0.6 +
          Math.min(range / 125, 1) * 2;
        if (!best || score > best.score) best = { points, score };
      }
  return best;
}

export const FPS = 30;
// Keep the true, timestamped image coordinates separate from the inferred depth.
// Fit one quadratic arch through both endpoints, using all intermediate marks.
export function reconstruct(
  marks,
  w,
  h,
  { camera = "field", hand = -1, x = 0, z = 2.5 } = {},
) {
  const pts = [...marks].sort((a, b) => a.frame - b.frame);
  if (
    pts.length < 3 ||
    pts.some(
      (p, i) =>
        !(
          p.x >= 0 &&
          p.x <= w &&
          p.y >= 0 &&
          p.y <= h &&
          Number.isFinite(p.frame)
        ) || p.frame === pts[i - 1]?.frame,
    )
  )
    return null;
  const a = pts[0],
    b = pts.at(-1),
    span = b.frame - a.frame;
  if (hypot(a.x - b.x, a.y - b.y) < Math.max(w, h) * 0.008) return null;
  const duration = span / FPS;
  let sx = 0,
    sy = 0,
    div = 0;
  for (const p of pts) {
    const u = (p.frame - a.frame) / span,
      k = 4 * u * (1 - u);
    sx += k * (p.x - a.x - (b.x - a.x) * u);
    sy += k * (p.y - a.y - (b.y - a.y) * u);
    div += k * k;
  }
  const curve = { x: sx / div, y: sy / div };
  function image(u) {
    const k = 4 * u * (1 - u);
    return {
      x: a.x + (b.x - a.x) * u + k * curve.x,
      y: a.y + (b.y - a.y) * u + k * curve.y,
    };
  }
  const scale =
    camera === "side"
      ? START / Math.max(1, Math.abs(b.x - a.x))
      : 30 / Math.max(w, h);
  const dx = clamp(
    curve.x * scale * (camera === "field" ? -1 : camera === "side" ? 0 : 1),
    -1.8,
    1.8,
  );
  const dz = clamp(-curve.y * scale, -1.4, 2.4);
  function world(u) {
    const k = 4 * u * (1 - u);
    return {
      x: 1.7 * hand * (1 - u) + x * u + dx * k,
      z: 5.8 * (1 - u) + z * u + dz * k,
      y: PLATE + START * (1 - u),
      sec: duration * u,
    };
  }
  return {
    video: true,
    duration,
    image,
    points: (u) => [world(u)],
    paths: [
      {
        p: { sz_bot: 1.5, sz_top: 3.5, spin_axis: 0, release_spin_rate: 0 },
        origin: 0,
        end: duration,
        atDepth: (d) => world(1 - d / START),
      },
    ],
  };
}
