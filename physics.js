// Statcast's velocity reference plane is y=50 feet from the back tip.
// In 2025 the reported plate coordinates are at the front edge.
export const PLATE = 17 / 12,
  GATE = 23.8,
  START = 50 - PLATE,
  CHECK = 1 - GATE / START;
export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
function time(p, y) {
  return (2 * (y - 50)) / (p.vy0 - Math.sqrt(p.vy0 ** 2 + 2 * p.ay * (y - 50)));
}
export function flight(p) {
  const origin = time(p, p.release_pos_y),
    end = time(p, PLATE);
  function atTime(t) {
    const dt = t - origin,
      k = (t + origin) * 0.5;
    return {
      x: p.release_pos_x + dt * (p.vx0 + p.ax * k),
      z: p.release_pos_z + dt * (p.vz0 + p.az * k),
      y: 50 + t * (p.vy0 + 0.5 * p.ay * t),
      sec: t,
    };
  }
  return { p, origin, end, atTime, atDepth: (d) => atTime(time(p, d + PLATE)) };
}
export function pair(rows) {
  const paths = rows.map(flight),
    duration = Math.max(...paths.map((p) => p.end));
  const points = (u, mode = "depth") =>
    paths.map((f) =>
      mode === "time"
        ? f.atTime(Math.min(f.end, u * duration))
        : f.atDepth((1 - u) * START),
    );
  function gap(u, mode = "depth") {
    const [a, b] = points(u, mode);
    return (
      Math.hypot(a.x - b.x, a.z - b.z, mode === "time" ? a.y - b.y : 0) * 12
    );
  }
  return { paths, points, gap, duration };
}
export const name = (p) => p.player_name.split(", ").reverse().join(" ");
export const date = (p) =>
  new Date(p.game_date + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
export const key = (p) => p.game_pk + "-" + p.pitcher;
