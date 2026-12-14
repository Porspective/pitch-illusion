// Software projection for browsers without WebGL 2. Uses the same 3D
// camera and coordinates, with a simpler field and screen-space strokes.
import { Vector3 } from "./assets/three.module.min.js";
import { PLATE, START } from "./physics.js";
export function software(canvas, camera) {
  const g = canvas.getContext("2d");
  if (!g) throw Error("Canvas unavailable");
  let w, h, ratio;
  function project(x, y, z) {
    const p = new Vector3(x, y, z).project(camera);
    return [((1 + p.x) * w) / 2, ((1 - p.y) * h) / 2, p.z];
  }
  const point = (p) => project(p.x, p.z, -p.y);
  function path(pts, color, width = 1) {
    g.beginPath();
    let drawing = false;
    for (const [x, y, z] of pts) {
      if (z >= 1 || z < -1) {
        drawing = false;
        continue;
      }
      if (!drawing) g.moveTo(x, y);
      else g.lineTo(x, y);
      drawing = true;
    }
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function polyline(pts, color, width = 1) {
    path(
      pts.map((a) => project(...a)),
      color,
      width,
    );
  }
  function strip(x, z, X, Z, c, t = 1) {
    const points = Array.from({ length: 240 }, (_, i) => [
      x + ((X - x) * i) / 239,
      0,
      z + ((Z - z) * i) / 239,
    ]);
    polyline(points, c, t);
  }
  function fill(pts, c) {
    const projected = pts.map((a) => project(...a));
    if (projected.some((p) => p[2] >= 1)) return;
    g.beginPath();
    for (const [x, y] of projected) g.lineTo(x, y);
    g.fillStyle = c;
    g.closePath();
    g.fill();
  }
  function paint(m, s, colors) {
    const b = camera.getWorldDirection(new Vector3()),
      q = project(
        camera.position.x + b.x * 300,
        0,
        camera.position.z + b.z * 300,
      );
    const horizon = b.y < -0.999 ? -h : Math.min(h, q[1]);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#11233a");
    sky.addColorStop(1, "#4f6d8b");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#113d36";
    g.fillRect(0, horizon, w, h - horizon);
    for (let k = 0; k < 3; k++) {
      g.fillStyle = "#0d1d2c";
      g.fillRect(0, horizon - 24 * k - 23, w, 22);
      for (let x = 0; x < w; x += 4) {
        g.fillStyle = x % 12 ? "#64728c" : "#edc08e";
        g.fillRect(x, horizon - 24 * k - 16 + ((x * 381) % 11), 1, 1);
      }
    }
    for (let i = -240; i <= 240; i += 12) {
      strip(i, -240, i, 240, "#a9ffe21a");
      strip(-240, i, 240, i, "#a9ffe21a");
    }
    for (let k = 0; k < 90; k++) {
      const edge = (t) => [13 * Math.sin(t), 0, 13 * Math.cos(t)];
      fill([[0, 0, 0], edge(k * 0.07), edge((k + 1.1) * 0.07)], "#794939");
    }
    fill(
      [
        [0, 0, 0],
        [0.708, 0, -0.708],
        [0.708, 0, -PLATE],
        [-0.708, 0, -PLATE],
        [-0.708, 0, -0.708],
      ],
      "#f3e7cc",
    );
    for (const d of [-1, 1]) {
      strip(3.9 * d, -3.9, 140 * d, -140, "#eddfc5", 2);
      polyline(
        [
          [1.28 * d, 0, -3.72],
          [5.28 * d, 0, -3.72],
          [5.28 * d, 0, 2.28],
          [1.28 * d, 0, 2.28],
          [1.28 * d, 0, -3.72],
        ],
        "#d4c6b2",
        2,
      );
    }
    if (s.showZone) {
      const a = m.paths[0].p;
      for (let i = 0; i < 4; i++) {
        const x = PLATE * (i / 3 - 0.5),
          y = a.sz_bot + ((a.sz_top - a.sz_bot) * i) / 3;
        const col = i % 3 ? "#ffffff60" : "#ffffffdd";
        polyline(
          [
            [x, a.sz_bot, -PLATE],
            [x, a.sz_top, -PLATE],
          ],
          col,
        );
        polyline(
          [
            [-0.708, y, -PLATE],
            [0.708, y, -PLATE],
          ],
          col,
        );
      }
    }
    const labels = [];
    m.points(s.u, s.mode).forEach((p, i) => {
      const [x, y, z] = point(p);
      labels.push({ x: x / w, y: y / h, inside: Math.abs(z) < 1 });
      if (!s.visible[i]) return;
      const color = s.mystery ? "#fffaf2" : colors[i];
      g.shadowBlur = 13;
      g.shadowColor = color;
      if (s.showPaths)
        path(
          Array.from({ length: 101 }, (_, j) =>
            point(m.paths[i].atDepth(START - ((50 - p.y) * j) / 100)),
          ),
          color,
          3,
        );
      if (Math.abs(z) < 1) {
        const r = Math.max(
          4,
          (h * camera.zoom * 0.14) /
            camera.position.distanceTo(new Vector3(p.x, p.z, -p.y)),
        );
        const ball = g.createRadialGradient(
          x - r * 0.36,
          y - r * 0.35,
          r * 0.24,
          x,
          y,
          r,
        );
        ball.addColorStop(0, "#fff");
        ball.addColorStop(1, "#adbac1");
        g.fillStyle = ball;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
      g.shadowBlur = 0;
    });
    return labels;
  }
  return {
    paint,
    setPixelRatio(d) {
      ratio = d;
    },
    setSize(a, b) {
      w = a;
      h = b;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      g.scale(ratio, ratio);
    },
  };
}
