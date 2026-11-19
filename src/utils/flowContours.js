// Marching squares on a compact field. Edge IDs let adjacent cells share the
// same vertex, so the resulting loops stay closed when blobs split or join.
const CASES = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 2], [0, 1]],
  [[0, 2]], [[3, 2]], [[2, 3]], [[0, 2]], [[0, 3], [1, 2]], [[1, 2]],
  [[1, 3]], [[0, 1]], [[3, 0]], []];

export function buildFlowContours(particles, width, height, joining = 1, resolution = 100) {
  if (!particles.length || width <= 0 || height <= 0) return [];
  const longest = Math.max(width, height);
  const cols = Math.max(12, Math.round(resolution * width / longest));
  const rows = Math.max(12, Math.round(resolution * height / longest));
  const scale = Math.min(width, height);
  const values = new Float32Array((cols + 1) * (rows + 1));
  const threshold = Math.min(0.98, 0.9 / Math.sqrt(joining));
  for (let y = 1; y < rows; y += 1) {
    for (let x = 1; x < cols; x += 1) {
      let value = 0;
      for (const p of particles) {
        const dx = (x / cols - p.x) * width / scale;
        const dy = (y / rows - p.y) * height / scale;
        const r2 = p.radius * p.radius;
        value += r2 / (dx * dx + dy * dy + r2);
      }
      values[y * (cols + 1) + x] = value;
    }
  }
  const vertices = new Map();
  const links = new Map();
  const edge = (x, y, number, corners) => {
    const data = [
      [`h:${x}:${y}`, x, y, x + 1, y, corners[0], corners[1]],
      [`v:${x + 1}:${y}`, x + 1, y, x + 1, y + 1, corners[1], corners[2]],
      [`h:${x}:${y + 1}`, x, y + 1, x + 1, y + 1, corners[3], corners[2]],
      [`v:${x}:${y}`, x, y, x, y + 1, corners[0], corners[3]],
    ][number];
    const [id, x1, y1, x2, y2, a, b] = data;
    if (!vertices.has(id)) {
      const t = a === b ? 0.5 : Math.max(0, Math.min(1, (threshold - a) / (b - a)));
      vertices.set(id, { x: (x1 + (x2 - x1) * t) * width / cols, y: (y1 + (y2 - y1) * t) * height / rows });
    }
    return id;
  };
  const connect = (a, b) => {
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    links.get(a).push(b);
    links.get(b).push(a);
  };
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = y * (cols + 1) + x;
      const corners = [values[i], values[i + 1], values[i + cols + 2], values[i + cols + 1]];
      const code = corners.reduce((bits, value, index) => bits | (value >= threshold ? 1 << index : 0), 0);
      for (const [a, b] of CASES[code]) connect(edge(x, y, a, corners), edge(x, y, b, corners));
    }
  }
  const paths = [];
  while (links.size) {
    const start = links.keys().next().value;
    let current = start;
    const path = [];
    do {
      path.push(vertices.get(current));
      const neighbors = links.get(current);
      if (!neighbors?.length) break;
      const next = neighbors.pop();
      if (!neighbors.length) links.delete(current);
      const reverse = links.get(next);
      if (reverse) {
        const index = reverse.indexOf(current);
        if (index >= 0) reverse.splice(index, 1);
        if (!reverse.length) links.delete(next);
      }
      current = next;
    } while (current !== start && path.length <= vertices.size + 1);
    if (current === start && path.length >= 3) paths.push(path);
  }
  return paths;
}
