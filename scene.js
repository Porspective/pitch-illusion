import { software } from "./basic.js";
import * as T from "./assets/three.module.min.js";
import { park, spriteTexture } from "./park.js";
import { START, PLATE, clamp } from "./physics.js";

export const colors = ["#45efff", "#ff8245"];
const V = T.Vector3,
  xyz = (p) => new V(p.x, p.z, -p.y),
  tau = Math.PI * 2;
function leather() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#fff9ed";
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 30000; i++) {
    g.fillStyle = "rgba(133,90,50," + Math.random() * 0.14 + ")";
    g.fillRect(Math.random() * 512, Math.random() * 256, 1, 1);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function baseball() {
  const ball = new T.Group(),
    mat = new T.MeshStandardMaterial({ map: leather(), roughness: 0.83 });
  ball.add(new T.Mesh(new T.SphereGeometry(1, 48, 32), mat));
  function seam(t) {
    return new V(
      0.72 * Math.cos(t) + 0.28 * Math.cos(3 * t),
      0.72 * Math.sin(t) - 0.28 * Math.sin(3 * t),
      2 * Math.sqrt(0.72 * 0.28) * Math.sin(2 * t),
    );
  }
  const pts = Array.from({ length: 200 }, (_, i) => seam((i / 200) * tau));
  ball.add(
    new T.Mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts, true),
        240,
        0.018,
        6,
        true,
      ),
      new T.MeshStandardMaterial({ color: 0x992f24 }),
    ),
  );
  const thread = new T.InstancedMesh(
    new T.CylinderGeometry(0.015, 0.015, 1, 5),
    new T.MeshStandardMaterial({ color: 0xce1d17 }),
    216,
  );
  const matrix = new T.Object3D();
  for (let i = 0; i < 108; i++) {
    const t = (i / 108) * tau,
      a = seam(t),
      b = seam(t + 0.022),
      u = new V().crossVectors(a, b).normalize();
    for (const dir of [1, -1]) {
      const e = b
        .clone()
        .addScaledVector(u, 0.077 * dir)
        .normalize();
      matrix.position.lerpVectors(a, e, 0.5).multiplyScalar(1.005);
      matrix.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        e.clone().sub(a).normalize(),
      );
      matrix.scale.y = e.distanceTo(a);
      matrix.updateMatrix();
      thread.setMatrixAt(i * 2 + (dir + 1) / 2, matrix.matrix);
    }
  }
  ball.add(thread);
  return ball;
}
function dispose(root) {
  root.traverse((m) => {
    m.geometry?.dispose();
    m.material?.dispose();
  });
  root.clear();
}
export function createScene(canvas, overlay, onOrbit) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(43, 1, 0.04, 1100);
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    powerPreference: "low-power",
  });
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context, antialias: true })
    : software(canvas, camera);
  if (context) {
    renderer.setClearColor(0x050f22);
    scene.fog = new T.FogExp2(0x132337, 0.003);
    const light = new T.DirectionalLight(0xfff6e8, 2.15);
    light.position.set(-5, 10, 5);
    scene.add(light, new T.HemisphereLight(0xe3f7ff, 0xb4acba, 1.8));
    park(scene);
  } else {
    canvas.dataset.renderer = "software";
  }
  const dot = context ? spriteTexture() : null,
    zone = new T.Group(),
    dynamic = new T.Group();
  scene.add(zone, dynamic);
  const markers = (context ? [0, 1] : []).map((_, i) => {
    const holder = new T.Group(),
      ball = baseball();
    holder.add(ball);
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: dot,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    sprite.scale.setScalar(5);
    holder.add(sprite);
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: dot,
        transparent: true,
        opacity: 0.72,
        color: 0x120d13,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    scene.add(holder, shadow);
    return { holder, ball, sprite, shadow };
  });
  function segment(parent, a, b, r, color, opacity = 1) {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(r, r, a.distanceTo(b), 6),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    );
    mesh.position.lerpVectors(a, b, 0.5);
    mesh.quaternion.setFromUnitVectors(
      new V(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
    parent.add(mesh);
  }
  function makeZone({ sz_top: hi, sz_bot: lo }) {
    dispose(zone);
    const w = 17 / 24,
      pt = (u, v) => new V((u * 2 - 1) * w, lo + v * (hi - lo), -PLATE);
    const fill = new T.Mesh(
      new T.PlaneGeometry(w * 2, hi - lo),
      new T.MeshBasicMaterial({
        color: 0x9cdeff,
        transparent: true,
        opacity: 0.08,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    fill.position.copy(pt(0.5, 0.5));
    zone.add(fill);
    for (let k = 0; k <= 3; k++) {
      const f = k / 3,
        outer = k % 3 === 0;
      for (const [a, b] of [
        [pt(f, 0), pt(f, 1)],
        [pt(0, f), pt(1, f)],
      ]) {
        if (outer) segment(zone, a, b, 0.009, 0xffffff, 0.82);
        else
          for (let i = 0; i < 10; i++)
            segment(
              zone,
              a.clone().lerp(b, i / 10),
              a.clone().lerp(b, (i + 0.58) / 10),
              0.0055,
              0xf7fbff,
              0.55,
            );
      }
    }
    for (const u of [0, 1]) {
      const floor = pt(u, 0);
      floor.y = 0.03;
      segment(zone, pt(u, 0), floor, 0.005, 0xffffff, 0.25);
    }
  }
  let model,
    traces = [],
    aspect = 1,
    view = 0,
    yaw = 0,
    elev = 0,
    radius = 1,
    focus = new V(),
    zoom = 1,
    dirty = true,
    state;
  // The paths have real coordinates. Additional concentric tubes give the
  // thin trajectory a legible core in the distance.
  function load(m) {
    model = m;
    if (!context) return;
    dispose(dynamic);
    makeZone(m.paths[0].p);
    traces = m.paths.map((f) => {
      const group = new T.Group();
      dynamic.add(group);
      const pts = Array.from({ length: 121 }, (_, i) =>
        xyz(f.atDepth(START * (1 - i / 120))),
      );
      const curve = new T.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
      const layers = [
        [0.026, 1],
        [0.045, 0.44],
        [0.09, 0.16],
        [0.16, 0.065],
      ].map(([rad, alpha], j) => {
        const geom = new T.TubeGeometry(curve, 240, rad, 8, false);
        // Perspective compensation for the far end of the stroke.
        const attr = geom.attributes.position;
        for (let k = 0; k < attr.count; k++) {
          const v = new V().fromBufferAttribute(attr, k),
            u = Math.floor(k / 9) / 240;
          v.lerp(curve.getPointAt(u), -1.18 * (1 - u));
          attr.setXYZ(k, v.x, v.y, v.z);
        }
        const mat = new T.MeshBasicMaterial({
          transparent: true,
          opacity: alpha,
          depthWrite: false,
          blending: j ? T.AdditiveBlending : T.NormalBlending,
        });
        const tube = new T.Mesh(geom, mat);
        tube.renderOrder = 4 - j;
        group.add(tube);
        return tube;
      });
      const ticks = new T.InstancedMesh(
        new T.SphereGeometry(0.068, 10, 8),
        new T.MeshBasicMaterial(),
        10,
      );
      for (let i = 0; i < 10; i++)
        ticks.setMatrixAt(
          i,
          new T.Matrix4().makeTranslation(
            ...xyz(f.atDepth(START - i * 5)).toArray(),
          ),
        );
      group.add(ticks);
      return { group, layers, ticks };
    });
    dirty = true;
  }
  function preset(idx) {
    view = idx;
    zoom = 1;
    const narrow = aspect < 1.16;
    const presets = [
      [
        [6, 4.75, 6.2],
        [0, 1.68, -8.5],
      ],
      [
        [-1.72, 5.22, 3.25],
        [-0.4, 2.32, -4.4],
      ],
      [
        [40, 6, -25.7],
        [0, 3.4, -25.7],
      ],
      [
        [0.01, 41, -25.7],
        [0, 0, -25.7],
      ],
    ];
    const [eye, target] = presets[idx];
    focus.set(...target);
    const delta = new V(...eye).sub(focus);
    radius = delta.length();
    yaw = Math.atan2(delta.x, delta.z);
    elev = Math.asin(delta.y / radius);
    camera.fov =
      idx === 0
        ? narrow
          ? 56
          : 44
        : idx === 1
          ? narrow
            ? 76
            : 64
          : (2 * Math.atan(31 / (radius * aspect)) * 180) / Math.PI;
    dirty = true;
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    aspect = w / h;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1, 2100 / w));
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    if (view >= 0) preset(view);
    dirty = true;
  }
  const watcher = new ResizeObserver(() => {
    resize();
    if (state) draw(state);
  });
  watcher.observe(canvas);
  resize();
  function draw(next) {
    state = next;
    if (!model) return;
    const { u, mode, visible, showZone, showPaths, mystery } = state;
    if (dirty) {
      const c = Math.cos(elev);
      camera.position
        .set(c * Math.sin(yaw), Math.sin(elev), c * Math.cos(yaw))
        .multiplyScalar(radius)
        .add(focus);
      camera.zoom = zoom;
      camera.lookAt(focus);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      dirty = false;
    }
    if (!context) {
      overlay(renderer.paint(model, state, colors));
      return;
    }
    const points = model.points(u, mode),
      labels = [];
    zone.visible = showZone;
    markers.forEach(({ holder, sprite, ball, shadow }, i) => {
      if (!points[i]) {
        holder.visible = shadow.visible = false;
        return;
      }
      const f = model.paths[i],
        p = points[i],
        col = mystery ? "#fff9df" : colors[i],
        t = traces[i];
      holder.visible = shadow.visible = visible[i];
      t.group.visible = visible[i] && showPaths;
      holder.position.copy(xyz(p));
      const dist = camera.position.distanceTo(holder.position);
      const scale = Math.max(0.153, (dist * 0.0063) / camera.zoom);
      holder.scale.setScalar(scale);
      sprite.material.color.set(col);
      const a = (f.p.spin_axis * Math.PI) / 180;
      ball.quaternion.setFromAxisAngle(
        new V(Math.cos(a), Math.sin(a), 0),
        ((p.sec - f.origin) * f.p.release_spin_rate * tau) / 60,
      );
      shadow.position.set(p.x, 0.023, -p.y);
      shadow.scale.setScalar(Math.max(0.72, scale * 4));
      const progress = clamp(1 - (p.y - PLATE) / START);
      t.layers.forEach((mesh, j) => {
        mesh.material.color.set(col);
        mesh.geometry.setDrawRange(0, Math.floor(240 * progress) * 48);
      });
      t.ticks.material.color.set(col);
      t.ticks.count = Math.min(10, 1 + Math.floor((START * progress) / 5));
      const pt = holder.position.clone().project(camera);
      labels.push({
        x: (pt.x + 1) / 2,
        y: (1 - pt.y) / 2,
        inside: Math.abs(pt.z) < 1,
        scale,
      });
    });
    renderer.render(scene, camera);
    overlay(labels);
  }
  function moved() {
    view = -1;
    dirty = true;
    onOrbit();
    if (state) draw(state);
  }
  const pointers = new Map();
  canvas.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture(e.pointerId);
  });
  for (let type of ["pointercancel", "lostpointercapture", "pointerup"])
    canvas.addEventListener(type, (e) => pointers.delete(e.pointerId));
  canvas.addEventListener("pointermove", (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const other = [...pointers.entries()].find(([k]) => k !== e.pointerId)?.[1],
      p = [e.clientX, e.clientY];
    pointers.set(e.pointerId, p);
    if (other) {
      const distance = (q) => Math.hypot(q[0] - other[0], q[1] - other[1]);
      zoom = clamp((zoom * distance(p)) / Math.max(1, distance(prev)), 0.48, 3);
    } else {
      yaw -= (p[0] - prev[0]) * 0.006;
      elev = clamp(elev + (p[1] - prev[1]) * 0.005, 0.006, Math.PI * 0.4998);
    }
    moved();
  });
  function magnify(k) {
    zoom = clamp(zoom * k, 0.48, 3);
    moved();
  }
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      magnify(Math.exp(-clamp(e.deltaY, -150, 150) * 0.0015));
    },
    { passive: false },
  );
  return { draw, load, preset, magnify };
}
