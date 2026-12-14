// Original ballpark artwork, generated once on the device.
import * as T from "./assets/three.module.min.js";
let seed = 225;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function surface(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
}
function tex(g) {
  const t = new T.CanvasTexture(g.canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function glow(g, x, y, r, c, alpha = 1) {
  let fill = g.createRadialGradient(x, y, 0, x, y, r);
  fill.addColorStop(0, "rgba(" + c + "," + alpha + ")");
  fill.addColorStop(1, "rgba(" + c + ",0)");
  g.fillStyle = fill;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function grain(g, scale) {
  const d = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = (rand() + rand() - 1) * scale;
    for (let c = 0; c < 3; c++) d.data[i + c] += v;
  }
  g.putImageData(d, 0, 0);
}
export function field(near) {
  const g = surface(2048, 2048),
    size = near ? 36 : 850,
    s = 2048 / size;
  g.scale(s, s);
  g.translate(size / 2, near ? 18 : 500);
  g.fillStyle = "#12443a";
  g.fillRect(-425, -500, 850, 850);
  for (let i = -36; i < 36; i++) {
    g.fillStyle = i % 2 ? "#154e3e" : "#1c5644";
    g.fillRect(i * 12, -500, 12.05, 850);
  }
  g.save();
  g.rotate(Math.PI / 4);
  for (let i = -50; i < 50; i++) {
    g.fillStyle = i % 2 ? "#87a77617" : "#041a2120";
    g.fillRect(i * 13, -600, 13, 1200);
  }
  g.restore();
  function circle(x, y, r, col) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fillStyle = col;
    g.fill();
  }
  function line(x, y, a, b, w, c) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.stroke();
  }
  if (!near) {
    g.save();
    g.beginPath();
    g.arc(0, -60, 95, 0, 2 * Math.PI);
    g.clip();
    for (let d of [-1, 1])
      line(d * 63.64, -63.64, d * -35, -162, 30, "#824f3d");
    g.restore();
    for (let d of [-1, 1]) line(d * 7, -7, d * 64, -64, 6, "#84503f");
    for (const [x, y] of [
      [-63.64, -63.64],
      [63.64, -63.64],
      [0, -127.28],
    ]) {
      circle(x, y, 10, "#83503d");
      g.fillStyle = "#dad7c4";
      g.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
    circle(0, -60.5, 9, "#975f44");
    g.fillStyle = "#fff";
    g.fillRect(-1, -61, 2, 0.5);
  }
  circle(0, 0, 13.1, "#854d38");
  g.save();
  g.beginPath();
  g.arc(0, 0, 13.1, 0, Math.PI * 2);
  g.clip();
  for (let j = 0; j < (near ? 3500 : 90); j++)
    glow(
      g,
      rand() * 28 - 14,
      rand() * 28 - 14,
      rand() * 1.75 + 0.08,
      rand() > 0.47 ? "191,138,86" : "40,18,24",
      rand() * 0.22,
    );
  for (let j = 0; j < (near ? 26000 : 50); j++) {
    const x = (rand() - 0.5) * 27,
      y = (rand() - 0.5) * 27;
    g.fillStyle = rand() > 0.47 ? "#2013125c" : "#edb18447";
    g.fillRect(x, y, rand() * 0.055, rand() * 0.04);
  }
  for (const dir of [-1, 1]) {
    glow(g, dir * 2, 0, 3.2, "39,19,27", 0.72);
    for (let i = 0; i < 170; i++) {
      const x = dir * (0.8 + rand() * 2.9),
        y = rand() * 6 - 3.6;
      line(
        x,
        y,
        x + rand() * 0.6 - 0.3,
        y + rand() * 0.45 - 0.225,
        rand() * 0.046,
        "#f9c99222",
      );
    }
  }
  g.restore();
  for (let d of [-1, 1]) {
    if (near) line(d * 3.82, -3.82, d * 245, -245, 0.22, "#e0dac3");
    g.strokeStyle = "#e6dbc6";
    g.lineWidth = 0.16;
    g.strokeRect(d * 1.28, -3.72, d * 4, 6);
    if (near)
      for (let i = 0; i < 1900; i++) {
        let x = rand() * 4,
          y = rand() * 6,
          side = rand(),
          xx = side < 0.48 ? (rand() > 0.5 ? 0 : 4) : x,
          yy = side < 0.48 ? y : rand() > 0.5 ? 0 : 6;
        g.fillStyle = rand() > 0.46 ? "#ffe4b782" : "#4a292862";
        g.fillRect(
          d * (1.28 + xx) + (rand() - 0.5) * 0.3,
          -3.72 + yy + (rand() - 0.5) * 0.3,
          rand() * 0.08,
          rand() * 0.06,
        );
      }
  }
  g.beginPath();
  g.moveTo(0, 0);
  for (let [x, y] of [
    [-0.708, -0.708],
    [-0.708, -1.417],
    [0.708, -1.417],
    [0.708, -0.708],
  ])
    g.lineTo(x, y);
  g.closePath();
  g.strokeStyle = "#302520";
  g.lineWidth = 0.12;
  g.stroke();
  g.fillStyle = "#efe8d8";
  g.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (!near) {
    const shade = g.createRadialGradient(1024, 1570, 500, 1024, 1570, 1880);
    shade.addColorStop(0, "#03193000");
    shade.addColorStop(1, "#010c20aa");
    g.fillStyle = shade;
    g.fillRect(0, 0, 2048, 2048);
  }
  grain(g, near ? 24 : 5);
  return g;
}
function stands() {
  const g = surface(4096, 768);
  const gradient = g.createLinearGradient(0, 0, 0, 768);
  ["#040d20", "#0f2342", "#32567b", "#567595"].forEach((c, i) =>
    gradient.addColorStop(i / 3, c),
  );
  g.fillStyle = gradient;
  g.fillRect(0, 0, 4096, 768);
  for (let i = 0; i < 1650; i++) {
    g.fillStyle = "#ddebff55";
    g.fillRect(rand() * 4096, rand() * 470, rand() * 1.5, 1);
  }
  for (let i = 0; i < 300; i++) {
    const x = rand() * 4096,
      y = 510 - rand() * 130;
    g.fillStyle = "#15283e";
    g.fillRect(x, y, rand() * 55 + 10, 280);
    for (let j = 0; j < 30; j++) {
      g.fillStyle = rand() > 0.65 ? "#ffb37a88" : "#a5dfff61";
      g.fillRect(x + ~~(rand() * 4) * 3, y + ~~(rand() * 32) * 4, 1.5, 2);
    }
  }
  for (let j = 0; j < 3; j++) {
    const y = 507 + j * 80;
    g.fillStyle = "#111d2d";
    g.fillRect(0, y - 14, 4096, 90);
    for (let x = 0; x < 4096; x += 3)
      for (let r = 0; r < 14; r++) {
        const colors = [
          "#293549",
          "#485776",
          "#243a53",
          "#536780",
          "#784539",
          "#2f425f",
          "#93a3ae",
          "#315576",
          "#786c58",
        ];
        g.fillStyle = colors[~~(rand() * colors.length)];
        const yy = y + rand() * 2 + 3 * r;
        if (x % 90 > 6 && rand() > 0.14)
          g.fillRect(x + rand(), yy, 1.6 + rand(), 1 + rand() * 2.6);
        if (rand() < 0.017) glow(g, x, yy, 4, "255,255,255", 0.9);
      }
    for (let x = 0; x < 4096; x += 90) {
      g.fillStyle = "#0a1426";
      g.fillRect(x, y - 23, 91, 21);
      g.fillStyle = "#48607a";
      g.fillRect(x, y - 24, 90, 2);
      for (let k = 0; k < 12; k++) {
        g.fillStyle = rand() < 0.25 ? "#cca579" : "#466682";
        g.fillRect(x + k * 7 + 3, y - 20, 5, 5);
      }
      g.fillStyle = x % 360 === 0 ? "#36becd" : "#256785";
      g.fillRect(x, y - 10, 88, 3);
    }
  }
  g.fillStyle = "#102a38";
  g.fillRect(0, 714, 4096, 54);
  for (let x = 0; x < 4096; x += 512) {
    g.fillStyle = "#8497a0";
    g.font = "italic 800 13px sans-serif";
    g.fillText("PITCH  ILLUSION", x + 8, 745);
    g.fillStyle = "#cca461";
    g.fillRect(x, 713, 512, 2);
  }
  for (let x = 256; x < 4096; x += 1024) {
    g.fillStyle = "#0a1926";
    g.fillRect(x - 60, 590, 120, 110);
    g.fillStyle = "#41607c";
    for (let j = 0; j < 7; j++) g.fillRect(x - 52, 602 + j * 10, 104, 3);
    g.fillStyle = "#537186";
    g.fillRect(x - 60, 590, 120, 3);
    g.fillStyle = "#334956";
    g.fillRect(x - 60, 677, 120, 4);
  }
  // Repeat cool white stadium lights along the skyline.
  for (let i = 0; i < 8; i++) {
    const x = i * 512 + 212,
      y = 342 + (i % 2) * 14;
    g.fillStyle = "#112237";
    g.fillRect(x - 6, y, 12, 137);
    g.fillRect(x - 59, y - 24, 118, 51);
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 14; col++) {
        g.fillStyle = rand() > 0.3 ? "#fbfdff" : "#bceaff";
        g.fillRect(x - 54 + col * 8, y - 19 + row * 8, 6.6, 6);
      }
    glow(g, x, y, 195, "122,188,255", 0.37);
    glow(g, x, y, 94, "191,225,255", 0.65);
  }
  return g;
}
export function spriteTexture() {
  const g = surface(128, 128);
  const c = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  [
    [0, 1],
    [0.35, 0.65],
    [0.56, 0.21],
    [1, 0],
  ].forEach(([n, a]) => c.addColorStop(n, "rgba(255,255,255," + a + ")"));
  g.fillStyle = c;
  g.fillRect(0, 0, 128, 128);
  return tex(g);
}
export function park(scene) {
  function add(geometry, mat, x, y, z) {
    const mesh = new T.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  const paint = (map) => new T.MeshBasicMaterial({ map: tex(map) });
  const b = tex(stands());
  b.wrapS = T.RepeatWrapping;
  b.repeat.set(-2, 1);
  b.offset.x = 0.12;
  add(
    new T.CylinderGeometry(335, 335, 124, 160, 1, true),
    new T.MeshBasicMaterial({ map: b, side: T.BackSide, fog: false }),
    0,
    60,
    -79,
  );
  for (let near of [false, true]) {
    const size = near ? 36 : 850;
    const art = field(near);
    if (near) {
      art.globalCompositeOperation = "destination-in";
      art.beginPath();
      art.arc(1024, 1024, (13.07 * 2048) / 36, 0, Math.PI * 2);
      art.fillStyle = "white";
      art.fill();
    }
    const mat = paint(art);
    if (near) {
      mat.alphaTest = 0.42;
    }
    add(
      new T.PlaneGeometry(size, size),
      mat,
      0,
      near ? 0.005 : 0,
      near ? 0 : -75,
    ).rotation.x = -Math.PI / 2;
  }
  for (let dir of [-1, 1]) {
    const stripe = add(
      new T.PlaneGeometry(0.22, 315),
      new T.MeshBasicMaterial({ color: 0xe7ddd0 }),
      dir * 120.5,
      0.011,
      -120.5,
    );
    stripe.rotation.set(-Math.PI / 2, (-dir * Math.PI) / 4, 0, "YXZ");
  }
  add(
    new T.CylinderGeometry(3, 9, 0.82, 48),
    new T.MeshStandardMaterial({ color: 0x915337 }),
    0,
    0.41,
    -60.5,
  );
  add(
    new T.BoxGeometry(2, 0.05, 0.5),
    new T.MeshStandardMaterial({ color: 0xeee6d4 }),
    0,
    0.84,
    -60.75,
  );
}
