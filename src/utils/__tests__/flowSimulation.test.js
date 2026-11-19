import { describe, expect, it } from 'vitest';
import { buildFlowContours } from '../flowContours.js';
import { createFlowParticles, dragFlow, isFlowLayer, normalizeFlow, snapshotFlow, stepFlow } from '../flowSimulation.js';

const layer = { id: 'one', visible: true, layerType: 'shape', position: { x: 0.5, y: 0.5, scale: 1 }, radiusFactor: 0.15 };

describe('flow simulation', () => {
  it('uses bounded values for untrusted saved settings and snapshots', () => {
    const flow = normalizeFlow({ enabled: true, strength: 999, radius: -1, mode: 'bad', snapshot: [
      { layerId: 'one', index: 0, x: 0.5, y: 0.5, vx: 0, vy: 0 },
      { layerId: 'one', x: NaN, y: 0, vx: 0, vy: 0 },
    ] });
    expect(flow).toMatchObject({ enabled: true, strength: 3, radius: 0.04, mode: 'push' });
    expect(flow.snapshot).toHaveLength(1);
  });

  it('pushes and pulls a nearby particle in opposite directions', () => {
    const push = createFlowParticles([layer]);
    const pull = createFlowParticles([layer]);
    const pointer = [{ x: 0.45, y: 0.5, pressure: 1 }];
    const settings = normalizeFlow({ ambient: 0, elasticity: 0, damping: 0, radius: 0.3 });
    stepFlow(push, pointer, settings, 1 / 30, { x: 1, y: 1 });
    stepFlow(pull, pointer, { ...settings, mode: 'pull' }, 1 / 30, { x: 1, y: 1 });
    expect(push[0].x).toBeGreaterThan(0.5);
    expect(pull[0].x).toBeLessThan(0.5);
  });

  it('captures a fast drag between animation frames and leaves distant material alone', () => {
    const particles = createFlowParticles([layer, { ...layer, id: 'distant', position: { x: 0.95, y: 0.95, scale: 1 } }]);
    const before = snapshotFlow(particles);
    dragFlow(particles, { x: 0.5, y: 0.5 }, { x: 0.65, y: 0.5, pressure: 1 }, normalizeFlow(), { x: 1, y: 1 });
    expect(particles[0].x).toBeGreaterThan(before[0].x);
    expect(particles[13].x).toBe(before[13].x);
  });

  it('keeps moving after a gesture instead of returning to its starting position', () => {
    const particles = createFlowParticles([layer]);
    const settings = normalizeFlow({ ambient: 0 });
    particles.forEach(particle => { particle.vx = 0.08; });
    for (let i = 0; i < 120; i += 1) stepFlow(particles, [], settings, 1 / 30, { x: 1, y: 1 });
    const centreX = particles.reduce((total, particle) => total + particle.x, 0) / particles.length;
    expect(centreX).toBeGreaterThan(0.56);
    expect(particles[0].vx).toBeGreaterThan(0);
  });

  it('uses elasticity to restore shape around its new centre', () => {
    const particles = createFlowParticles([layer]);
    particles.forEach(particle => { particle.x += 0.12; });
    particles[0].x += 0.08;
    const initialOffset = particles[0].x - particles.reduce((sum, p) => sum + p.x, 0) / particles.length;
    const settings = normalizeFlow({ ambient: 0, elasticity: 0.8, damping: 0.4 });
    for (let i = 0; i < 90; i += 1) stepFlow(particles, [], settings, 1 / 30, { x: 1, y: 1 });
    const centreX = particles.reduce((sum, p) => sum + p.x, 0) / particles.length;
    expect(Math.abs(particles[0].x - centreX)).toBeLessThan(Math.abs(initialOffset));
    expect(centreX).toBeGreaterThan(0.61);
  });

  it('keeps drifting particles from travelling permanently off the canvas', () => {
    const particles = createFlowParticles([layer]);
    particles[0].x = 1.049;
    particles[0].vx = 0.5;
    stepFlow(particles, [], normalizeFlow({ ambient: 0, elasticity: 0 }), 1 / 30, { x: 1, y: 1 });
    expect(particles[0].x).toBeLessThanOrEqual(1.05);
    expect(particles[0].vx).toBeLessThan(0);
  });

  it('restores a saved particle snapshot and keeps a round source round on a wide canvas', () => {
    const original = createFlowParticles([layer], null, { x: 2, y: 1 });
    expect((original[1].x - original[0].x) * 2).toBeCloseTo(original[2].y - original[0].y);
    original[0].x = 0.7;
    expect(createFlowParticles([layer], snapshotFlow(original), { x: 2, y: 1 })[0].x).toBe(0.7);
  });

  it('keeps images and open paths outside the flow representation', () => {
    expect(isFlowLayer({ ...layer, layerType: 'image' })).toBe(false);
    expect(isFlowLayer({ ...layer, pathMode: 'open' })).toBe(false);
    expect(isFlowLayer(layer)).toBe(true);
  });

  it('produces separate closed contours for distant particles and a joined contour nearby', () => {
    const point = x => ({ x, y: 0.5, radius: 0.12 });
    expect(buildFlowContours([point(0.2), point(0.8)], 500, 500)).toHaveLength(2);
    expect(buildFlowContours([point(0.47), point(0.53)], 500, 500)).toHaveLength(1);
    expect(buildFlowContours(createFlowParticles([layer]), 500, 500)).toHaveLength(1);
  });
});
