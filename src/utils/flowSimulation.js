export const DEFAULT_FLOW = Object.freeze({
  enabled: false,
  mode: 'push',
  strength: 1,
  radius: 0.18,
  elasticity: 0.18,
  damping: 0.22,
  joining: 1,
  ambient: 0.15,
  hover: false,
  pressure: false,
  resetKey: 0,
  snapshot: null,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const finite = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function normalizeFlow(value = {}) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    enabled: source.enabled === true,
    mode: source.mode === 'pull' ? 'pull' : 'push',
    strength: clamp(finite(source.strength, 1), 0, 3),
    radius: clamp(finite(source.radius, 0.18), 0.04, 0.5),
    elasticity: clamp(finite(source.elasticity, DEFAULT_FLOW.elasticity), 0, 1),
    damping: clamp(finite(source.damping, DEFAULT_FLOW.damping), 0, 1),
    joining: clamp(finite(source.joining, 1), 0.5, 1.6),
    ambient: clamp(finite(source.ambient, 0.15), 0, 1),
    hover: source.hover === true,
    pressure: source.pressure === true,
    resetKey: clamp(Math.floor(finite(source.resetKey, 0)), 0, 1000000000),
    snapshot: Array.isArray(source.snapshot) ? source.snapshot.slice(0, 312).filter(p =>
      p && typeof p.layerId === 'string' && ['x', 'y', 'vx', 'vy'].every(key => Number.isFinite(p[key]))
    ).map(p => ({ layerId: p.layerId, index: p.index, x: clamp(p.x, -1, 2), y: clamp(p.y, -1, 2), vx: clamp(p.vx, -2, 2), vy: clamp(p.vy, -2, 2) })) : null,
  };
}

export function isFlowLayer(layer) {
  return !!layer && layer.visible !== false && !layer.shapeDeleted && layer.layerType !== 'image'
    && !layer.image?.src && !layer.imageSrc && !(layer.pathMode === 'open' && !layer.pathClosed)
    && !layer.subpaths?.length && !layer.viewBoxMapped;
}

// Each source layer supplies a small group of particles. Coordinates are fractions
// of the viewport, while the influence radius is relative to its shorter side.
export function createFlowParticles(layers, snapshot = null, aspect = { x: 1, y: 1 }) {
  const saved = new Map((snapshot || []).map(p => [`${p.layerId}:${p.index}`, p]));
  const particles = [];
  for (const layer of (layers || []).filter(isFlowLayer).slice(0, 24)) {
    const id = String(layer.id);
    const ax = Math.max(1, finite(aspect.x, 1));
    const ay = Math.max(1, finite(aspect.y, 1));
    const fullCanvas = !layer.movementStyle || ['bounce', 'drift'].includes(layer.movementStyle);
    const px = finite(layer.position?.x, 0.5) + finite(layer.xOffset, 0);
    const py = finite(layer.position?.y, 0.5) + finite(layer.yOffset, 0);
    const x = fullCanvas ? px : 0.5 + (px - 0.5) / ax;
    const y = fullCanvas ? py : 0.5 + (py - 0.5) / ay;
    const size = clamp(finite(layer.radiusFactor, 0.125) * finite(layer.position?.scale, 1), 0.025, 0.6);
    const rx = clamp(finite(layer.radiusFactorX, finite(layer.radiusFactor, 0.125)) * finite(layer.position?.scale, 1), 0.025, 0.6);
    const ry = clamp(finite(layer.radiusFactorY, finite(layer.radiusFactor, 0.125)) * finite(layer.position?.scale, 1), 0.025, 0.6);
    const rotation = finite(layer.rotation, 0) * Math.PI / 180;
    for (let index = 0; index < 13; index += 1) {
      const inner = index > 0 && index <= 4;
      const angle = inner ? (index - 1) * Math.PI / 2 : (index - 5) * Math.PI / 4;
      const ring = index === 0 ? 0 : inner ? 0.32 : 0.65;
      const dx = Math.cos(angle) * rx * ring;
      const dy = Math.sin(angle) * ry * ring;
      const homeX = x + (dx * Math.cos(rotation) - dy * Math.sin(rotation)) / ax;
      const homeY = y + (dx * Math.sin(rotation) + dy * Math.cos(rotation)) / ay;
      const previous = saved.get(`${id}:${index}`);
      particles.push({ layerId: id, index, x: previous?.x ?? homeX, y: previous?.y ?? homeY,
        vx: previous?.vx ?? 0, vy: previous?.vy ?? 0, homeX, homeY, radius: size * 0.25 });
    }
  }
  return particles;
}

export function snapshotFlow(particles) {
  return particles.map(({ layerId, index, x, y, vx, vy }) => ({ layerId, index, x, y, vx, vy }));
}

// Apply the movement itself immediately as well as applying a continuous force
// during animation. This retains short, fast swipes that occur between frames.
export function dragFlow(particles, previous, next, settings, aspect) {
  const ax = Math.max(1, finite(aspect?.x, 1));
  const ay = Math.max(1, finite(aspect?.y, 1));
  const mx = clamp(next.x - previous.x, -0.25, 0.25);
  const my = clamp(next.y - previous.y, -0.25, 0.25);
  for (const particle of particles) {
    const distance = Math.hypot((particle.x - previous.x) * ax, (particle.y - previous.y) * ay);
    if (distance >= settings.radius) continue;
    const weight = (1 - distance / settings.radius) ** 2 * settings.strength * (next.pressure ?? 1);
    particle.x = clamp(particle.x + mx * weight * 0.65, -0.25, 1.25);
    particle.y = clamp(particle.y + my * weight * 0.65, -0.25, 1.25);
    particle.vx = clamp(particle.vx + mx * weight * 1.5, -1.5, 1.5);
    particle.vy = clamp(particle.vy + my * weight * 1.5, -1.5, 1.5);
  }
}

export function stepFlow(particles, pointers, settings, dt, aspect, time = 0) {
  const step = clamp(finite(dt, 0), 0, 1 / 30);
  if (!step) return;
  const ax = Math.max(1, finite(aspect?.x, 1));
  const ay = Math.max(1, finite(aspect?.y, 1));
  const damping = Math.exp(-(0.25 + settings.damping * 3) * step);
  // Elasticity restores the shape around its current centre, so the whole
  // layer can keep travelling instead of being tethered to its starting point.
  const centres = new Map();
  for (const particle of particles) {
    const centre = centres.get(particle.layerId) || { x: 0, y: 0, homeX: 0, homeY: 0, count: 0 };
    centre.x += particle.x;
    centre.y += particle.y;
    centre.homeX += particle.homeX;
    centre.homeY += particle.homeY;
    centre.count += 1;
    centres.set(particle.layerId, centre);
  }
  for (const particle of particles) {
    const centre = centres.get(particle.layerId);
    const targetX = (centre.x - centre.homeX) / centre.count + particle.homeX;
    const targetY = (centre.y - centre.homeY) / centre.count + particle.homeY;
    let fx = (targetX - particle.x) * settings.elasticity * 3;
    let fy = (targetY - particle.y) * settings.elasticity * 3;
    if (settings.ambient) {
      const phase = particle.index * 1.7 + particle.homeX * 17 + particle.homeY * 11;
      fx += Math.sin(time * 0.8 + phase) * settings.ambient * 0.025 / ax;
      fy += Math.cos(time * 0.7 + phase) * settings.ambient * 0.025 / ay;
    }
    for (const pointer of pointers) {
      const dx = (particle.x - pointer.x) * ax;
      const dy = (particle.y - pointer.y) * ay;
      const distance = Math.hypot(dx, dy);
      if (distance >= settings.radius) continue;
      const falloff = (1 - distance / settings.radius) ** 2;
      const direction = settings.mode === 'pull' ? -1 : 1;
      const force = settings.strength * (pointer.pressure ?? 1) * falloff * 3.2;
      const safe = Math.max(distance, 0.001);
      fx += direction * (dx / safe) * force / ax + (pointer.vx || 0) * falloff * 1.5;
      fy += direction * (dy / safe) * force / ay + (pointer.vy || 0) * falloff * 1.5;
    }
    particle.vx = clamp((particle.vx + fx * step) * damping, -1.5, 1.5);
    particle.vy = clamp((particle.vy + fy * step) * damping, -1.5, 1.5);
    particle.x += particle.vx * step;
    particle.y += particle.vy * step;
    if (particle.x < -0.05 || particle.x > 1.05) {
      particle.x = clamp(particle.x, -0.05, 1.05);
      particle.vx *= -0.65;
    }
    if (particle.y < -0.05 || particle.y > 1.05) {
      particle.y = clamp(particle.y, -0.05, 1.05);
      particle.vy *= -0.65;
    }
  }
}
