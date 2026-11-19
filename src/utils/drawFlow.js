import { buildFlowContours } from './flowContours.js';
import { hexToRgb, rgbToHex } from './colorUtils.js';

export function flowMaterialKey(layer) {
  return JSON.stringify([layer.colors, layer.numColors, layer.selectedColor, layer.opacity,
    layer.colorFadeEnabled, layer.colorFadeSpeed, layer.blendMode]);
}

export function drawFlow(ctx, particles, layer, width, height, settings, blendMode, time, resolution) {
  const contours = buildFlowContours(particles, width, height, settings.joining, resolution);
  if (!contours.length) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, Number(layer.opacity ?? 1)));
  ctx.globalCompositeOperation = blendMode || 'source-over';
  ctx.beginPath();
  for (const path of contours) {
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i += 1) ctx.lineTo(path[i].x, path[i].y);
    ctx.closePath();
  }
  const colors = Array.isArray(layer.colors) && layer.colors.length ? layer.colors : ['#ffffff'];
  const count = Math.max(1, Math.min(colors.length, Number(layer.numColors) || colors.length));
  if (layer.colorFadeEnabled && colors.length > 1 && Number(layer.colorFadeSpeed) > 0) {
    const value = time * Number(layer.colorFadeSpeed);
    const i = Math.floor(value) % colors.length;
    const a = hexToRgb(colors[i]);
    const b = hexToRgb(colors[(i + 1) % colors.length]);
    const t = value - Math.floor(value);
    ctx.fillStyle = rgbToHex({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t });
  } else if (count === 1) {
    ctx.fillStyle = colors[Math.max(0, Math.min(colors.length - 1, Number(layer.selectedColor) || 0))];
  } else {
    const center = particles.reduce((sum, p) => ({ x: sum.x + p.x * width, y: sum.y + p.y * height }), { x: 0, y: 0 });
    center.x /= particles.length;
    center.y /= particles.length;
    const radius = Math.max(1, ...particles.map(p => Math.hypot(p.x * width - center.x, p.y * height - center.y) + p.radius * Math.min(width, height) * 2));
    const gradient = ctx.createRadialGradient(center.x, center.y, 0, center.x, center.y, radius);
    try {
      colors.slice(0, count).forEach((color, i) => gradient.addColorStop(i / (count - 1), color));
      ctx.fillStyle = gradient;
    } catch {
      ctx.fillStyle = '#ffffff';
    }
  }
  ctx.fill('evenodd');
  ctx.restore();
}
