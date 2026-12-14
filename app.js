import { createStudio } from "./video.js";
import data from "./data/pairs.js";
import {
  pair,
  name,
  key,
  date,
  START,
  CHECK,
  clamp,
  PLATE,
} from "./physics.js";
import { createScene } from "./scene.js";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const icons = {
  video: "M3 15v5h18v-5M12 15V3m-6 6 6-6 6 6",
  save: "M3 15v5h18v-5M12 3v12m-6-6 6 6 6-6",
  cube: "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10",
  target:
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0m-5 0h.01",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1",
  left: "m15 6-6 6 6 6",
  right: "m9 6 6 6-6 6",
  down: "m5 9 7 7 7-7",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
  expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  collapse: "M9 3v6H3m12-6v6h6m-6 12v-6h6m-12 6v-6H3",
  orbit:
    "M4 10c-5 2-2 7 8 7s13-5 8-7M9 14l3 3-3 3M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  zone: "M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18",
  path: "M3 19Q12-5 21 10M19 14l-4-2m-3 0-3 2m-3 2-3 3",
  diagonal: "M6 18 18 6M7 6h11v11",
  x: "M6 6l12 12M6 18 18 6",
  eye: "M2 12Q12-4 22 12 12 28 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hidden: "M3 3l18 18M10 5Q17 4 22 12l-2 3M5 7l-3 5Q9 23 17 17",
  play: "M6 3v18l14-9z",
  pause: "M6 4h4v16H6zM14 4h4v16h-4z",
};
const icon = (k) =>
  '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="' +
  (["play", "pause"].includes(k) ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
all("[data-i]").forEach((e) => (e.innerHTML = icon(e.dataset.i)));
const hash = new URLSearchParams(location.hash.slice(1));
let idx = Math.max(
    0,
    data.findIndex(([a]) => key(a) === hash.get("pair")),
  ),
  m,
  scene,
  run = false,
  frame,
  stamp,
  view = 0,
  rounds,
  game = null;
const s = {
  u: 1,
  mode: "depth",
  showZone: true,
  showPaths: true,
  mystery: false,
  visible: [true, true],
};
const dom = {
  tags: all(".tag"),
  slider: $("#slider"),
  gap: $("#gap"),
  where: $("#where"),
  rail: $(".rail"),
  svg: $("#graph svg"),
  field: $("#field"),
  play: $("#play"),
  dialog: $("#dialog"),
};
const fmt = (p) => p.release_speed.toFixed(1);
const title = (p) => p.away_team + " at " + p.home_team + " · " + date(p);
const pressed = (el, v) => el.setAttribute("aria-pressed", String(v));
function camera(n, apply = true) {
  view = n;
  all(".camera button").forEach((b, i) => pressed(b, i === n));
  if (apply) {
    scene?.preset(n);
    paint();
  }
}
function annotate(labels) {
  if (labels.length < 2) return dom.tags.forEach((el) => (el.hidden = true));
  const w = dom.field.clientWidth,
    h = dom.field.clientHeight;
  const apart = Math.hypot(
    (labels[0].x - labels[1].x) * w,
    (labels[0].y - labels[1].y) * h,
  );
  dom.tags.forEach((el, i) => {
    const { x, y, inside } = labels[i];
    const hide =
      !s.visible[i] ||
      s.mystery ||
      !inside ||
      x < 0 ||
      x > 1 ||
      y < 0 ||
      y > 1 ||
      (apart < 52 && s.visible.every(Boolean) && s.u < 0.985);
    el.hidden = hide;
    if (hide) return;
    const wide = w > 570;
    let dx = x * w,
      dy = y * h;
    const above = y < labels[1 - i].y || (y === labels[1 - i].y && i === 0);
    dy += (above ? -1 : 1) * (wide ? 40 : 31);
    if (dy > h - 68 || dy < 75) {
      dy = clamp(y * h, 70, h - 72);
      dx += (x > 0.64 ? -1 : 1) * (wide ? 72 : 53);
    }
    el.style.left = clamp(dx, wide ? 57 : 44, w - (wide ? 57 : 44)) + "px";
    el.style.top = clamp(dy, 64, h - 55) + "px";
  });
}
function showPair() {
  if (m?.video) {
    studio.leave();
    videoLayout(false);
  }
  const [a, b] = data[idx];
  m = pair([a, b]);
  scene?.load(m);
  $("#meta").innerHTML =
    "<b>" +
    a.p_throws +
    "HP</b><i></i>" +
    a.away_team +
    " @ " +
    a.home_team +
    "<i></i>" +
    date(a);
  $("#player").textContent = name(a);
  dom.tags.forEach((e, i) => (e.textContent = fmt(data[idx][i]) + " mph"));
  $("#pitches").innerHTML = m.paths
    .map(
      ({ p, end, origin }, i) =>
        '<div class="pitch ' +
        (i ? "b" : "a") +
        '"><div class="pitchTitle"><h3>' +
        p.pitch_name +
        '</h3><button aria-label="Show ' +
        p.pitch_name +
        '" title="Toggle pitch visibility" aria-pressed="true">' +
        icon("eye") +
        '</button></div><div class="stat">' +
        [
          [fmt(p), "mph"],
          [p.release_spin_rate.toLocaleString("en-US"), "rpm"],
          [Math.round((end - origin) * 1000), "ms"],
        ]
          .map(
            ([n, u]) => "<div><b>" + n + "</b><small>" + u + "</small></div>",
          )
          .join("") +
        "</div></div>",
    )
    .join("");
  s.visible = [true, true];
  all(".pitch button").forEach(
    (e, i) =>
      (e.onclick = () => {
        if (!s.visible[1 - i]) s.visible = [true, true];
        else s.visible[i] = !s.visible[i];
        syncEyes();
        paint();
      }),
  );
  drawGraph();
}
function syncEyes() {
  all(".pitch button").forEach((btn, i) => {
    btn.innerHTML = icon(s.visible[i] ? "eye" : "hidden");
    btn.closest(".pitch").classList.toggle("off", !s.visible[i]);
    pressed(btn, s.visible[i]);
  });
}
let values, maxGap;
function drawGraph() {
  const depth = s.mode === "depth";
  $("#sync span").textContent = depth ? "By distance" : "By time";
  $("#start").textContent = depth ? "50 ft" : "0 ms";
  $("#tunnel").textContent = depth ? "Tunnel" : "First arrival";
  $("#finish").textContent = depth ? "Plate" : "Both in";
  dom.rail.style.setProperty("--check", check() * 100 + "%");
  values = Array.from({ length: 201 }, (_, i) => m.gap(i / 200, s.mode));
  maxGap = Math.max(...values);
  const path = values
    .map(
      (v, i) =>
        (i === 0 ? "M" : "L") + i * 1.5 + " " + (74 - (v * 69) / maxGap),
    )
    .join(" ");
  dom.svg.innerHTML =
    '<defs><linearGradient id="mist" x2="0" y2="1"><stop stop-color="#56eafb" stop-opacity=".22"/><stop offset="1" stop-color="#56eafb" stop-opacity="0"/></linearGradient></defs><path d="M0 5h300M0 40h300M0 75h300" stroke="#35404b" stroke-dasharray="3 4"/><path d="' +
    path +
    'V78H0Z" fill="url(#mist)"/><path d="' +
    path +
    '" fill="none" stroke="#50e5f6" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M' +
    300 * check() +
    ' 0v78" stroke="#abb9cc" stroke-dasharray="3 3"/><line id="cursor" y1="0" y2="78" stroke="#ecffff" opacity=".5"/><circle id="point" r="4" fill="#55ebff" stroke="#e9fdff" stroke-width="1.5"/>';
  $("#compare").innerHTML = [0, check(), 1]
    .map(
      (u, i) =>
        '<button data-u="' +
        u +
        '">' +
        (depth
          ? ["50 ft", "Tunnel", "Plate"]
          : ["Start", "First in", "Both in"])[i] +
        "<b>" +
        m.gap(u, s.mode).toFixed(1) +
        " in</b></button>",
    )
    .join("");
  all("#compare button").forEach((b) => (b.onclick = () => seek(+b.dataset.u)));
}
const check = () =>
  s.mode === "depth"
    ? CHECK
    : Math.min(...m.paths.map((f) => f.end)) / m.duration;
function lens(d) {
  const el = $("#lens");
  // True-size 2.9 inch circles on a 1 inch grid make small gaps legible.
  const on =
    s.mode === "depth" && !s.mystery && s.visible.every(Boolean) && d <= 5;
  el.classList.toggle("show", on);
  if (!on) return;
  const [a, b] = m.points(s.u);
  const dx = (a.x - b.x) * 6,
    dz = (b.z - a.z) * 6;
  all("#lens g").forEach((group, i) =>
    group.setAttribute(
      "transform",
      "translate(" + (i ? -dx : dx) + " " + (i ? -dz : dz) + ")",
    ),
  );
  $("#lens b").textContent = d.toFixed(1) + " in";
}
function paint() {
  if (!m) return;
  scene?.draw(s);
  dom.slider.value = Math.round(s.u * 10000);
  dom.rail.style.setProperty("--pct", s.u * 100 + "%");
  if (m.video) {
    $("#lens").classList.remove("show");
    dom.slider.setAttribute("aria-valuetext", studio.sync(s.u));
    return;
  }
  const d = m.gap(s.u, s.mode),
    v =
      s.mode === "time"
        ? Math.round(s.u * m.duration * 1000) + " ms elapsed"
        : s.u >= 0.9999
          ? "at the plate"
          : Math.abs(s.u - CHECK) < 0.0001
            ? "at the tunnel"
            : ((1 - s.u) * START).toFixed(1) + " ft to plate";
  dom.slider.setAttribute("aria-valuetext", v);
  lens(d);
  dom.gap.textContent = d.toFixed(1);
  dom.where.textContent = v;
  const point = $("#point");
  point.style.setProperty(
    "--dot",
    (dom.svg.clientWidth * 78) / (300 * dom.svg.clientHeight) || 1,
  );
  point.setAttribute("cx", 300 * s.u);
  point.setAttribute("cy", 74 - (69 * d) / maxGap);
  const line = $("#cursor");
  line.setAttribute("x1", 300 * s.u);
  line.setAttribute("x2", 300 * s.u);
}
function setPlay(v) {
  run = v;
  cancelAnimationFrame(frame);
  stamp = null;
  dom.play.innerHTML = icon(v ? "pause" : "play");
  dom.play.setAttribute("aria-label", v ? "Pause" : "Play");
}
function seek(u) {
  setPlay(false);
  s.u = clamp(u, 0, s.mystery ? CHECK : 1);
  paint();
}
function play() {
  if (run) return setPlay(false);
  const stop = s.mystery ? CHECK : 1;
  if (s.u >= stop - 0.00001) s.u = 0;
  setPlay(true);
  function tick(t) {
    if (!run) return;
    const dt = stamp == null ? 0 : (t - stamp) / 1000;
    stamp = t;
    s.u = Math.min(stop, s.u + (dt * Number($("#speed").value)) / m.duration);
    paint();
    if (s.u >= stop) {
      setPlay(false);
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
function select(i) {
  setPlay(false);
  game = null;
  s.mystery = false;
  idx = (i + data.length) % data.length;
  if (location.protocol !== "file:")
    history.replaceState(null, "", "#pair=" + key(data[idx][0]));
  $("#stats").hidden = $(".browse").hidden = false;
  $("#test").hidden = $("#scores").hidden = true;
  pressed($("#lab"), true);
  pressed($("#quiz"), false);
  showPair();
  seek(1);
}
function popup(title, html) {
  setPlay(false);
  $("dialog h2").textContent = title;
  $("#content").innerHTML = html;
  dom.dialog.showModal();
  dom.dialog.scrollTop = 0;
}
$("#close").onclick = () => dom.dialog.close();
dom.dialog.onclick = (e) => {
  if (e.target === dom.dialog) {
    const b = dom.dialog.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      dom.dialog.close();
  }
};
$("#guide").onclick = () =>
  popup(
    "How it works",
    `<h3>Two pitches, one tunnel</h3><p>Press play. Both baseballs move along paths reconstructed from separate pitches by the same pitcher in one game. Watch how close they get before they break apart.</p>
<h3>Turn a video into a replay</h3><p>Choose Video to 3D. Check the cyan dots against the ball. Use the arrows to step through 1/30-second samples, then tap the ball to add or fix a point. Mark at least three different times across the flight. Scan next 5s starts at the current time and replaces the suggested track.</p>
<p>The replay fits a curve to the dots and stretches the visible segment over the last 48.6 feet. The starting height is set to 5.8 feet. Set the camera angle, throwing hand and final location to match your video. A single view leaves depth, speed and spin unknown. The source frames stay in this tab. Save animation records the 3D camera only, where supported.</p>
<h3>Stop at the tunnel</h3><p>Tap Tunnel to compare the paths 23.8 feet before the front of home plate. A magnified view shows the centers on a one-inch grid when they are within five inches. Each circle spans 2.9 inches. The tunnel is a <a target="_blank" href="https://www.baseballprospectus.com/news/article/31030/prospectus-feature-introducing-pitch-tunnels/">historical reference distance</a>. A batter’s decision time varies.</p>
<h3>Distance or time?</h3><p>By distance lines up the balls at the same depth, starting 50 feet from the back of the plate. Both advance evenly over the longer of the two transit times. The chart measures their horizontal and vertical separation. By time starts both clocks at that plane and measures their full 3D distance. The first ball waits at the plate. The ms in Pitch data show the full estimated release-to-plate times.</p>
<h3>Explore the flight</h3><p>Drag to orbit. Pinch or scroll to zoom. Use the eye controls to isolate one pitch. The grid uses the first pitch’s recorded zone. The batter camera is an approximate right-handed viewpoint. Space toggles playback and the arrow keys step through the flight.</p>
<h3>Behind the replay</h3><p>Using <a target="_blank" href="https://baseballsavant.mlb.com/csv-docs">MLB Statcast</a>, we solve the constant-acceleration trajectory from release position, velocity and acceleration. Stadium, lighting, ball size at distance, seams and spin orientation are illustrative. Pairs were selected for close early paths and large late differences. They can come from different at-bats.</p>`,
  );
$("#details").onclick = () => {
  const [a, b] = data[idx],
    f = m.paths;
  const rows = [
    ["Pitch", (p) => p.pitch_name],
    ["Inning", (p) => p.inning_topbot + " " + p.inning],
    ["At-bat / pitch", (p) => p.at_bat_number + " / " + p.pitch_number],
    ["Count", (p) => p.balls + "–" + p.strikes],
    ["Result", (p) => p.description.replaceAll("_", " ")],
    ["Release speed", (p) => fmt(p) + " mph"],
    ["Spin rate", (p) => p.release_spin_rate + " rpm"],
    ["Spin axis", (p) => p.spin_axis + "°"],
    ["Release height", (p) => p.release_pos_z.toFixed(2) + " ft"],
    ["Plate height", (p) => p.plate_z.toFixed(2) + " ft"],
    ["Plate offset", (p) => (p.plate_x * 12).toFixed(1) + " in"],
    [
      "Flight time",
      (_, i) => Math.round(1000 * (f[i].end - f[i].origin)) + " ms",
    ],
  ];
  popup(
    "Pitch details",
    "<h3>" +
      name(a) +
      "</h3><p>" +
      title(a) +
      "</p><table>" +
      rows
        .map(
          ([label, fn]) =>
            "<tr><th>" +
            label +
            "</th><td>" +
            fn(a, 0) +
            "</td><td>" +
            fn(b, 1) +
            "</td></tr>",
        )
        .join("") +
      '</table><p>Offset is measured from the center of the plate. Positive is to the catcher’s right. The first pitch sets the reference strike zone.</p><a href="https://baseballsavant.mlb.com/gamefeed?gamePk=' +
      a.game_pk +
      '" target="_blank">View MLB game feed ↗</a>',
  );
};
$("#library").onclick = () => {
  popup(
    "Pitch library",
    '<input id="query" placeholder="Search pitcher, pitch or team" aria-label="Search pitch library" type="search"><div id="results"></div>',
  );
  const list = () => {
    let q = $("#query").value.trim().toLowerCase();
    $("#results").innerHTML =
      data
        .map(([a, b], i) => {
          if (
            ![name(a), a.pitch_name, b.pitch_name, title(a)]
              .join(" ")
              .toLowerCase()
              .includes(q)
          )
            return "";
          return (
            '<button class="entry" data-id="' +
            i +
            '" aria-current="' +
            (i === idx) +
            '"><span><b>' +
            name(a) +
            "</b><small>" +
            title(a) +
            "</small></span><span><small>" +
            a.pitch_name +
            "</small><small>" +
            b.pitch_name +
            "</small></span></button>"
          );
        })
        .join("") || "<p>No match. Try a last name or a pitch type.</p>";
    all(".entry").forEach(
      (b) =>
        (b.onclick = () => {
          dom.dialog.close();
          select(+b.dataset.id);
        }),
    );
  };
  $("#query").oninput = list;
  list();
  $("#query").focus();
};
$("#sync").onclick = () => {
  popup(
    "Compare pitches",
    `<button class="entry method" data-method="depth"><span><b>By distance</b><small>Line up both pitches at the same depth to compare shape.</small></span></button><button class="entry method" data-method="time"><span><b>By time</b><small>Start together at 50 ft. See which ball gets there first.</small></span></button>`,
  );
  all(".method").forEach(
    (b) =>
      (b.onclick = () => {
        s.mode = b.dataset.method;
        drawGraph();
        dom.dialog.close();
        seek(0);
        play();
      }),
  );
};
$("#prev").onclick = () => select(idx - 1);
$("#next").onclick = () => select(idx + 1);
dom.play.onclick = play;
dom.slider.oninput = () => seek(+dom.slider.value / 10000);
$("#start").onclick = () => seek(0);
$("#finish").onclick = () => seek(1);
$("#tunnel").onclick = () => seek(m.video ? 0.5 : check());
$("#graph").onpointerdown = (e) => {
  const b = e.currentTarget.getBoundingClientRect();
  e.currentTarget.setPointerCapture(e.pointerId);
  const move = (e) => seek((e.clientX - b.left) / b.width);
  e.currentTarget.onpointermove = move;
  e.currentTarget.onlostpointercapture = () =>
    ($("#graph").onpointermove = null);
  move(e);
};
all(".camera button").forEach((e, i) => (e.onclick = () => camera(i)));
$("#reset").onclick = () => camera(0);
for (const [id, k] of [
  ["zone", "showZone"],
  ["trails", "showPaths"],
])
  $("#" + id).onclick = (e) => {
    s[k] = !s[k];
    pressed(e.currentTarget, s[k]);
    paint();
  };
function expand() {
  const on = document.body.classList.toggle("expanded");
  $("#expand").innerHTML = icon(on ? "collapse" : "expand");
  $("#expand").setAttribute(
    "aria-label",
    on ? "Exit expanded view" : "Expand view",
  );
}
$("#expand").onclick = expand;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) setPlay(false);
});
addEventListener("keydown", (e) => {
  if ($("dialog[open]") || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key === "Escape" && document.body.classList.contains("expanded"))
    return expand();
  if (e.target.matches("input,select,button") && e.key === " ") return;
  if (e.target.matches("input,select")) return;
  if (e.key === " ") {
    e.preventDefault();
    play();
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    seek(s.u + (e.key === "ArrowLeft" ? -0.01 : 0.01));
  }
});
$("#lab").onclick = () => select(game?.prior ?? idx);
$("#quiz").onclick = () => {
  if (game) return;
  const prior = idx;
  const pool = data.map((_, i) => i).filter((n) => n !== prior);
  rounds = Array.from(
    { length: 5 },
    () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
  );
  game = { prior, n: 0, score: 0 };
  newQuestion();
};
function newQuestion() {
  setPlay(false);
  idx = rounds[game.n];
  s.mode = "depth";
  s.mystery = true;
  showPair();
  game.pick = Math.random() < 0.5 ? 0 : 1;
  s.visible = [game.pick === 0, game.pick === 1];
  pressed($("#lab"), false);
  pressed($("#quiz"), true);
  $("#stats").hidden = $(".browse").hidden = true;
  $("#test").hidden = $("#scores").hidden = false;
  $("#scores").textContent = game.score + " / 5 correct";
  $("#test").innerHTML =
    '<div class="eyebrow">Pitch ' +
    (game.n + 1) +
    " of 5</div><h3>Read the pitch</h3><p>The ball stops at the tunnel. Which pitch is coming?</p>" +
    data[idx]
      .map(
        (p, i) =>
          '<button class="pick" data-pick="' +
          i +
          '">' +
          p.pitch_name +
          "</button>",
      )
      .join("") +
    '<p class="note">Replay as often as you like. Try the batter’s view.</p>';
  all(".pick").forEach((e) => (e.onclick = () => answer(+e.dataset.pick)));
  seek(CHECK);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) play();
}
function answer(i) {
  if (!s.mystery) return;
  const right = i === game.pick;
  if (right) game.score++;
  const p = data[idx][game.pick];
  $("#scores").textContent = game.score + " / 5 correct";
  $("#test").innerHTML =
    '<div class="eyebrow">' +
    (right ? "Correct" : "You called " + data[idx][i].pitch_name) +
    "</div><h3>" +
    p.pitch_name +
    "</h3><p>" +
    fmt(p) +
    " mph · " +
    p.release_spin_rate +
    " rpm</p><p>The two paths were " +
    m.gap(CHECK).toFixed(1) +
    " inches apart at the tunnel and " +
    m.gap(1).toFixed(1) +
    ' inches apart at the plate.</p><button class="primary" id="advance">' +
    (game.n === 4 ? "Play again" : "Next pitch →") +
    '</button><button class="pick" id="inspect">Explore this pair</button>';
  $("#advance").onclick = () => {
    if (++game.n === 5) {
      idx = game.prior;
      game = null;
      $("#quiz").click();
    } else newQuestion();
  };
  $("#inspect").onclick = () => select(idx);
  s.mystery = false;
  s.visible = [true, true];
  syncEyes();
  seek(CHECK);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) seek(1);
  else play();
}
const source = $("footer span"),
  credit = source.innerHTML;
function videoLayout(on) {
  $("#footage").hidden = $("#newVideo").hidden = !on;
  pressed($("#videoMode"), on);
  source.innerHTML = on ? "Local video · Estimated flight" : credit;
}
const studio = createStudio({
  pause: () => setPlay(false),
  seek,
  progress: () => s.u,
  open(model, fresh) {
    setPlay(false);
    if (game) idx = game.prior;
    game = null;
    s.mystery = false;
    s.visible = [true, false];
    s.mode = "depth";
    m = model;
    videoLayout(true);
    $("#stats").hidden =
      $(".browse").hidden =
      $("#scores").hidden =
      $("#test").hidden =
        true;
    pressed($("#lab"), false);
    pressed($("#quiz"), false);
    $("#meta").innerHTML = "<b>Local video</b><i></i>Estimated 3D";
    $("#player").textContent = "My pitch";
    $("#start").textContent = "First";
    $("#tunnel").textContent = "Midpoint";
    $("#finish").textContent = "Last";
    dom.rail.style.setProperty("--check", "50%");
    scene.load(m);
    if (!fresh) return paint();
    s.showPaths = true;
    pressed($("#trails"), true);
    camera(0);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    seek(reduced ? 1 : 0);
    if (!reduced) play();
  },
});
try {
  scene = createScene($("#world"), annotate, () => camera(-1, false));
  $("#loading").hidden = true;
  if ($("#world").dataset.renderer)
    $("#tip").textContent = "Basic 3D · Drag to rotate";
} catch (e) {
  console.error(e);
  $("#loading").textContent =
    "Cannot create a drawing surface. Try reloading the page in a recent browser.";
}
select(idx);

if (hash.has("video")) $("#videoMode").click();
