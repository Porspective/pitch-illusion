import { gray, candidates, follow, reconstruct, FPS } from "./track.js";
import { clamp } from "./physics.js";
const $ = (id) => document.getElementById(id);
function mediaEvent(video, event, signal) {
  return new Promise((resolve, reject) => {
    const finish = (err) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      video.removeEventListener(event, ok);
      video.removeEventListener("error", fail);
      err ? reject(err) : resolve();
    };
    const timer = setTimeout(
      () => finish(Error("Timed out reading the clip. Try a shorter MP4.")),
      12000,
    );
    const ok = () => finish(),
      fail = () => finish(Error("Can’t decode this file. Try an H.264 MP4.")),
      cancel = () => finish(signal.reason);
    video.addEventListener(event, ok);
    video.addEventListener("error", fail);
    signal.addEventListener("abort", cancel);
  });
}
async function sample(c, n, signal) {
  signal.throwIfAborted();
  const time = Math.min((n + 0.25) / FPS, c.v.duration - 0.001);
  if (c.v.currentTime !== time || c.v.seeking) {
    const ready = mediaEvent(c.v, "seeked", signal);
    c.v.currentTime = time;
    await ready;
  }
  signal.throwIfAborted();
}
function release(c) {
  if (!c) return;
  c.v.removeAttribute("src");
  c.v.load();
  URL.revokeObjectURL(c.url);
}
function crop(c) {
  if (!c.marks.length) return { x: 0.25, y: 0.25, zoom: 2 };
  const xs = c.marks.map((p) => p.x / c.w),
    ys = c.marks.map((p) => p.y / c.h);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const size = clamp(Math.max(right - left, bottom - top) + 0.18, 0.4, 1);
  return {
    x: clamp((left + right - size) / 2, 0, 1 - size),
    y: clamp((top + bottom - size) / 2, 0, 1 - size),
    zoom: 1 / size,
  };
}
function trace(ctx, c, n, model) {
  const width = ctx.canvas.width;
  ctx.save();
  ctx.scale(width / c.w, ctx.canvas.height / c.h);
  const r = Math.max(c.w, c.h) / 240;
  ctx.lineWidth = r * 0.6;
  ctx.strokeStyle = "#45efff";
  ctx.shadowColor = "#07141b";
  ctx.shadowBlur = 2;
  if (model) {
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const { x, y } = model.image(i / 64);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (const p of c.marks) {
    const current = p.frame === n;
    ctx.fillStyle = current ? "#ff8245" : "#45efff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (current ? 3.1 : 0.82), 0, 2 * Math.PI);
    if (current) {
      ctx.strokeStyle = "#ff8245";
      ctx.stroke();
    } else ctx.fill();
  }
  ctx.restore();
}
const time = (n) => (n / FPS).toFixed(2) + " s";
const options = () => ({
  camera: $("angle").value,
  hand: +$("hand").value,
  x: $("offset").value / 12,
  z: $("height").value / 12,
});
const fit = (c) => reconstruct(c.marks, c.w, c.h, options());
export function createStudio(app) {
  const dialog = $("studio"),
    film = $("film"),
    g = film.getContext("2d", { willReadFrequently: true }),
    frame = $("frame"),
    msg = $("message"),
    ref = $("reference"),
    file = $("file");
  let zoom = null,
    closeUp = true,
    active,
    draft,
    task,
    busy = false,
    ready = false;
  function lock(v) {
    busy = v;
    $("working").hidden = !v;
    $("progress").value = 0;
    $("review").inert = v;
    $("commit").hidden = v || !draft?.w;
  }
  function discard() {
    task?.abort();
    busy = false;
    ready = false;
    if (draft && draft.url !== active?.url) release(draft);
    draft = null;
  }
  dialog.onclose = discard;
  $("dismiss").onclick = () => dialog.close();
  function show() {
    app.pause();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $("studioTitle").textContent = "Video to 3D";
    $("importer").hidden = false;
    $("review").hidden = true;
    lock(false);
    msg.textContent = "";
  }
  $("videoMode").onclick = $("newVideo").onclick = () => {
    if (active) file.click();
    else show();
  };
  $("replace").onclick = $("dropZone").onclick = () => file.click();
  file.onchange = () => {
    const f = file.files[0];
    file.value = "";
    if (f) load(f);
  };
  for (const ev of ["dragover", "drop", "dragleave"])
    window.addEventListener(ev, (e) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      $("dropZone").classList.toggle("over", ev === "dragover");
      if (
        ev === "drop" &&
        !busy &&
        !$("saving").open &&
        !$("dialog").open &&
        e.dataTransfer.files[0]
      )
        load(e.dataTransfer.files[0]);
    });
  function begin() {
    task?.abort();
    task = new AbortController();
    return task.signal;
  }
  function failed(e, signal) {
    if (signal.aborted) return;
    lock(false);
    if (!draft?.w) {
      discard();
      show();
    } else {
      $("build").disabled = true;
      ready = false;
    }
    msg.textContent =
      e.message || "Unable to read this clip. Choose another video.";
  }
  async function load(f) {
    discard();
    show();
    const signal = begin();
    const v = document.createElement("video");
    v.playsInline = true;
    v.muted = true;
    v.preload = "auto";
    const c = (draft = { url: URL.createObjectURL(f), v, marks: [] });
    lock(true);
    $("importer").hidden = true;
    msg.textContent = "Opening video…";
    try {
      const wait = mediaEvent(v, "loadeddata", signal);
      v.src = c.url;
      await wait;
      signal.throwIfAborted();
      if (
        !Number.isFinite(v.duration) ||
        v.duration < 0.1 ||
        !v.videoWidth ||
        !v.videoHeight
      )
        throw Error(
          "Use a saved clip with at least a tenth of a second of video.",
        );
      const scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
      c.w = Math.round(v.videoWidth * scale);
      c.h = Math.round(v.videoHeight * scale);
      c.max = Math.floor(v.duration * FPS - 0.25);
      setup();
      await scan(0);
    } catch (e) {
      failed(e, signal);
    }
  }
  function setZoom(value) {
    zoom = value;
    $("magnify").textContent = zoom ? "Zoom out" : "Zoom in";
    $("magnify").setAttribute("aria-pressed", String(!!zoom));
  }
  $("magnify").onclick = () => {
    if (!ready) return;
    setZoom(zoom ? null : crop(draft));
    paint();
  };
  function setup() {
    setZoom(null);
    film.width = draft.w;
    film.height = draft.h;
    frame.max = draft.max;
    $("studioTitle").textContent = "Check the ball track";
    $("review").hidden = false;
    $("importer").hidden = true;
  }
  function paint() {
    const c = draft,
      n = +frame.value;
    g.save();
    if (zoom) {
      g.scale(zoom.zoom, zoom.zoom);
      g.translate(-zoom.x * c.w, -zoom.y * c.h);
    }
    g.drawImage(c.v, 0, 0, c.w, c.h);
    const model = fit(c);
    trace(g, c, n, model);
    g.restore();
    const k = $("keys").getContext("2d");
    k.clearRect(0, 0, 960, 8);
    k.fillStyle = "#45efff";
    for (const p of c.marks) k.fillRect(5 + (950 * p.frame) / c.max, 0, 4, 8);
    $("clock").textContent = time(n);
    $("backFrame").disabled = n === 0;
    $("nextFrame").disabled = n === c.max;
    $("jump").disabled = $("clearMarks").disabled = !c.marks.length;
    $("removeMark").disabled = !c.marks.some((p) => p.frame === n);
    $("build").disabled = !model;
    $("scan").disabled = c.max - n < 6;
    const size = c.marks.length;
    msg.textContent = size
      ? size +
        " point" +
        (size === 1 ? "" : "s") +
        " · " +
        (model
          ? "Check the cyan path. Step through the clip and tap the ball to fix a point."
          : "Mark the moving ball at three or more times across its flight.")
      : "No clear track. Scan from just before release or tap the ball at the start, middle and end of the pitch.";
  }
  async function go(n) {
    if (busy || !draft) return;
    const signal = begin();
    ready = false;
    frame.value = clamp(n, 0, draft.max);
    $("clock").textContent = time(+frame.value);
    $("build").disabled = $("removeMark").disabled = true;
    try {
      await sample(draft, +frame.value, signal);
      ready = true;
      paint();
    } catch (e) {
      failed(e, signal);
    }
  }
  async function scan(start) {
    setZoom(null);
    ready = false;
    const signal = begin(),
      c = draft;
    const end = Math.min(c.max, start + FPS * 5 - 1);
    const frames = [[]];
    let a, b;
    lock(true);
    msg.textContent = "Looking for the ball…";
    try {
      for (let i = start; i <= end; i++) {
        await sample(c, i, signal);
        g.drawImage(c.v, 0, 0, c.w, c.h);
        const next = gray(g.getImageData(0, 0, c.w, c.h).data);
        if (a) frames.push(candidates(a, b, next, c.w, c.h, i - start - 1));
        a = b;
        b = next;
        frame.value = i;
        $("clock").textContent = time(i);
        $("progress").value = (i - start + 1) / (end - start + 1);
      }
      const found = follow(frames, c.w, c.h);
      c.marks = found
        ? found.points.map((p) => ({ ...p, frame: start + p.frame }))
        : [];
      lock(false);
      await go(c.marks[Math.floor(c.marks.length / 2)]?.frame ?? start);
    } catch (e) {
      failed(e, signal);
    }
  }
  $("scan").onclick = () => scan(+frame.value);
  frame.oninput = () => go(+frame.value);
  $("backFrame").onclick = () => go(+frame.value - 1);
  $("nextFrame").onclick = () => go(+frame.value + 1);
  $("jump").onclick = () => go(draft.marks[0].frame);
  dialog.addEventListener("keydown", (e) => {
    if (
      !draft?.w ||
      e.target === frame ||
      !["ArrowRight", "ArrowLeft"].includes(e.key)
    )
      return;
    e.preventDefault();
    go(+frame.value + (e.key === "ArrowRight" ? 1 : -1));
  });
  film.onclick = (e) => {
    if (busy || !ready) return;
    const rect = film.getBoundingClientRect();
    const n = +frame.value;
    const { x, y, zoom: scale } = zoom || { x: 0, y: 0, zoom: 1 };
    const p = {
      frame: n,
      x: draft.w * (x + (e.clientX - rect.left) / rect.width / scale),
      y: draft.h * (y + (e.clientY - rect.top) / rect.height / scale),
    };
    draft.marks = draft.marks
      .filter((p) => p.frame !== n)
      .concat(p)
      .sort((a, b) => a.frame - b.frame);
    paint();
  };
  $("clearMarks").onclick = () => {
    setZoom(null);
    draft.marks = [];
    paint();
  };
  $("removeMark").onclick = () => {
    draft.marks = draft.marks.filter((p) => p.frame !== +frame.value);
    paint();
  };
  $("editTrack").onclick = () => {
    show();
    draft = { ...active, marks: active.marks.slice(), stills: null };
    setup();
    lock(false);
    go(active.marks[0].frame);
  };
  function update(fresh) {
    $("heightVal").textContent = $("height").value + "″";
    const off = +$("offset").value;
    $("offsetVal").textContent =
      Math.abs(off) + "″" + (off === 0 ? "" : off < 0 ? " L" : " R");
    app.open(fit(active), fresh);
  }
  for (const id of ["hand", "angle", "height", "offset"])
    $(id).oninput = () => update(false);
  $("build").onclick = async () => {
    const c = draft;
    if (busy || !ready || !fit(c)) return;
    const signal = begin();
    const first = c.marks[0].frame,
      last = c.marks.at(-1).frame,
      steps = Math.min(last - first, 48);
    lock(true);
    msg.textContent = "Syncing source frames…";
    c.stills = [];
    try {
      const factor = Math.min(1, 560 / Math.max(c.w, c.h));
      for (let i = 0; i <= steps; i++) {
        const n = Math.round(first + ((last - first) * i) / steps);
        await sample(c, n, signal);
        const img = document.createElement("canvas");
        img.width = Math.round(c.w * factor);
        img.height = Math.round(c.h * factor);
        const ctx = img.getContext("2d");
        ctx.drawImage(c.v, 0, 0, img.width, img.height);
        trace(ctx, c, n, fit(c));
        c.stills.push({ img, n });
        $("progress").value = (i + 1) / (steps + 1);
      }
    } catch (e) {
      failed(e, signal);
      return;
    }
    if (active?.url !== c.url) {
      release(active);
      for (const id of ["hand", "angle"]) $(id).selectedIndex = 0;
      $("offset").value = 0;
      $("height").value = 30;
    }
    c.crop = crop(c);
    active = c;
    draft = null;
    lock(false);
    dialog.close();
    ref.width = c.stills[0].img.width;
    ref.height = c.stills[0].img.height;
    $("nMarks").textContent =
      c.marks.length + " points · " + time(last - first);
    update(true);
  };
  $("record").onclick = () => record(app);
  $("refZoom").onclick = () => {
    closeUp = !closeUp;
    $("refZoom").setAttribute("aria-pressed", String(closeUp));
    $("refZoom").querySelector("span").textContent = closeUp
      ? "Full frame"
      : "Zoom in";
    sync(app.progress());
  };
  function sync(u) {
    const { img, n } =
      active.stills[Math.round(u * (active.stills.length - 1))];
    const { x, y, zoom } = closeUp ? active.crop : { x: 0, y: 0, zoom: 1 };
    const { width: w, height: h } = img;
    ref
      .getContext("2d")
      .drawImage(img, x * w, y * h, w / zoom, h / zoom, 0, 0, w, h);
    return ($("timecode").textContent = time(n));
  }
  return {
    sync,
    leave() {
      release(active);
      ref.width = ref.width;
      film.width = film.width;
      active = null;
    },
  };
}

// Draw the stadium in the same frame as the seek, before WebGL clears its
// drawing buffer. Never mix the user's uploaded footage or audio into the file.
async function record(app) {
  const modal = $("saving"),
    link = $("download"),
    note = $("exportNote"),
    bar = $("exportBar");
  const src = $("world"),
    canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  const before = app.progress();
  app.pause();
  modal.showModal();
  link.hidden = true;
  note.textContent = "Keep this tab open. Only the 3D view is recorded.";
  bar.value = 0;
  $("stopExport").textContent = "Cancel";
  $("stopExport").onclick = () => modal.close();
  let stream, rec, url, raf;
  let closed = false;
  const stop = () => {
    cancelAnimationFrame(raf);
    if (rec?.state === "recording") rec.stop();
    stream?.getTracks().forEach((track) => track.stop());
  };
  const error = () => {
    stop();
    note.textContent =
      "Recording isn’t available here. Try a recent Chrome or Safari browser.";
    $("stopExport").textContent = "Close";
    app.seek(before);
  };
  modal.onclose = () => {
    closed = true;
    stop();
    if (url) URL.revokeObjectURL(url);
    app.seek(before);
  };
  try {
    const type = [
      "video/mp4;codecs=avc1.42E028",
      "video/webm;codecs=vp9",
      "video/webm",
      "video/mp4",
    ].find((x) => MediaRecorder.isTypeSupported(x));
    if (!type) return error();
    const scale = Math.min(1400 / src.width, 900 / src.height, 2);
    canvas.width = Math.round((src.width * scale) / 2) * 2;
    canvas.height = Math.round((src.height * scale) / 2) * 2;
    const w = canvas.width,
      h = canvas.height;
    const chunks = [];
    stream = canvas.captureStream(30);
    rec = new MediaRecorder(stream, {
      mimeType: type,
      videoBitsPerSecond: 6000000,
    });
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    rec.onerror = error;
    rec.onstop = () => {
      if (closed) return;
      if (!chunks.length) return error();
      url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
      link.href = url;
      link.download =
        "Pitch-Illusion." + (type.includes("mp4") ? "mp4" : "webm");
      link.hidden = false;
      note.textContent = "Your slow-motion 3D replay is ready.";
      $("stopExport").textContent = "Done";
    };
    let start;
    function draw(t) {
      if (closed) return;
      start ??= t;
      const elapsed = t - start;
      const u = clamp((elapsed - 240) / 3360);
      app.seek(u);
      ctx.drawImage(src, 0, 0, w, h);
      const size = Math.max(14, Math.min(w / 36, h * 0.045));
      ctx.font = "bold " + size + "px Arial";
      ctx.shadowBlur = 10;
      ctx.shadowColor = "#000";
      ctx.fillStyle = "white";
      ctx.fillText("PITCH ILLUSION", size, size * 2);
      ctx.font = "bold " + size * 0.72 + "px Arial";
      ctx.fillStyle = "#45efff";
      ctx.fillText("VIDEO TRACE   /   ESTIMATED 3D", size, size * 3.1);
      ctx.fillRect(0, h - 6, w * u, 6);
      bar.value = elapsed / 4300;
      if (elapsed >= 4300) stop();
      else raf = requestAnimationFrame(draw);
    }
    rec.start();
    raf = requestAnimationFrame(draw);
  } catch {
    error();
  }
}
