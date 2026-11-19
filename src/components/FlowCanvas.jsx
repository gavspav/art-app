import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { drawImage, drawLayerWithWrap, drawShape } from './Canvas.jsx';
import { useFlowPointers } from '../hooks/useFlowPointers.js';
import { createFlowParticles, dragFlow, isFlowLayer, snapshotFlow, stepFlow } from '../utils/flowSimulation.js';
import { drawFlow, flowMaterialKey } from '../utils/drawFlow.js';

const FlowCanvas = forwardRef(function FlowCanvas({ layers, layersRef, backgroundColor, backgroundImage, globalBlendMode,
  globalSeed, isFrozen, flow, setFlow }, ref) {
  const canvasRef = useRef(null);
  const particles = useRef([]);
  const latest = useRef({ layers, layersRef, backgroundColor, backgroundImage, globalBlendMode, globalSeed, isFrozen, flow });
  latest.current = { layers, layersRef, backgroundColor, backgroundImage, globalBlendMode, globalSeed, isFrozen, flow };
  const time = useRef(0);
  const background = useRef({ src: null, image: null });
  const signature = useMemo(() => JSON.stringify((layers || []).map(layer => [layer.id, layer.visible,
    layer.layerType, layer.imageSrc, layer.pathMode, layer.pathClosed, layer.viewBoxMapped,
    layer.position, layer.radiusFactor, layer.radiusFactorX, layer.radiusFactorY, layer.rotation,
    layer.movementStyle, layer.xOffset, layer.yOffset, layer.shapeDeleted])), [layers]);

  const aspect = () => {
    const rect = canvasRef.current?.parentElement?.getBoundingClientRect();
    const w = rect?.width || 1;
    const h = rect?.height || 1;
    return { x: w / Math.min(w, h), y: h / Math.min(w, h) };
  };

  useEffect(() => {
    particles.current = createFlowParticles(layers, flow.snapshot, aspect());
    // Styles can change without disturbing the simulation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, flow.snapshot, flow.resetKey]);

  const getSnapshot = () => snapshotFlow(particles.current);
  const { pointers, handlers } = useFlowPointers({
    settings: flow,
    getSnapshot,
    onMove: (previous, next) => {
      if (!latest.current.isFrozen) dragFlow(particles.current, previous, next, latest.current.flow, aspect());
    },
    restoreSnapshot: snapshot => { particles.current = createFlowParticles(latest.current.layers, snapshot, aspect()); },
    onGestureEnd: () => setFlow(current => ({ ...current, snapshot: getSnapshot() })),
  });

  useImperativeHandle(ref, () => ({
    get canvas() { return canvasRef.current; },
    getAnimationTime: () => time.current,
    getFlowSnapshot: getSnapshot,
  }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return undefined;
    const resize = () => {
      const rect = container.getBoundingClientRect();
      const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(rect.height * ratio));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      canvas.dataset.pixelRatio = String(ratio);
      if (particles.current.length) {
        particles.current = createFlowParticles(latest.current.layers, snapshotFlow(particles.current), aspect());
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let frame;
    let previous = null;
    let quality = 1;
    let cost = 0;
    let measuredFrames = 0;
    const render = (now) => {
      const started = performance.now();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const ratio = Number(canvas.dataset.pixelRatio) || 1;
      const width = canvas.width / ratio;
      const height = canvas.height / ratio;
      const current = latest.current;
      const dt = previous == null ? 0 : Math.min((now - previous) / 1000, 1 / 20);
      previous = now;
      if (!current.isFrozen) {
        time.current += dt;
        const active = [...pointers.current.values()].map(pointer => ({ ...pointer,
          vx: now - pointer.time < 100 ? pointer.vx : 0, vy: now - pointer.time < 100 ? pointer.vy : 0 }));
        const aspect = { x: width / Math.min(width, height), y: height / Math.min(width, height) };
        stepFlow(particles.current, active, current.flow, dt / 2, aspect, time.current);
        stepFlow(particles.current, active, current.flow, dt / 2, aspect, time.current);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = current.backgroundColor || '#111111';
      ctx.fillRect(0, 0, width, height);
      const bg = current.backgroundImage;
      if (bg?.enabled && bg.src) {
        if (background.current.src !== bg.src) {
          const image = new Image();
          image.src = bg.src;
          background.current = { src: bg.src, image };
        }
        const image = background.current.image;
        if (image?.complete && image.naturalWidth) {
          const iw = image.naturalWidth;
          const ih = image.naturalHeight;
          const s = bg.fit === 'contain' ? Math.min(width / iw, height / ih) : Math.max(width / iw, height / ih);
          const dw = bg.fit === 'stretch' ? width : bg.fit === 'center' ? iw : iw * s;
          const dh = bg.fit === 'stretch' ? height : bg.fit === 'center' ? ih : ih * s;
          ctx.save(); ctx.globalAlpha = Number.isFinite(Number(bg.opacity)) ? Number(bg.opacity) : 1;
          ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh); ctx.restore();
        }
      }
      const available = new Set(particles.current.map(p => p.layerId));
      const animatedById = new Map((current.layersRef?.current || []).map(layer => [layer.id, layer]));
      const sourceById = new Map((current.layers || []).map(layer => [layer.id, layer]));
      const list = (current.layers || []).map(layer => {
        const animated = animatedById.get(layer.id);
        return animated ? { ...layer, ...animated, position: layer.position } : layer;
      });
      const resolution = Math.round((list.length > 12 ? 55 : list.length > 5 ? 75 : 110) * quality);
      for (let index = 0; index < list.length; index += 1) {
        const layer = list[index];
        if (!layer || layer.visible === false || layer.shapeDeleted) continue;
        const id = String(layer.id);
        if (!isFlowLayer(layer) || !available.has(id)) {
          const draw = layer.image?.src
            ? (c, l, cv) => drawImage(c, l, cv, current.globalBlendMode)
            : (c, l, cv) => drawShape(c, l, cv, current.globalSeed, time.current, false, current.globalBlendMode);
          drawLayerWithWrap(ctx, layer, canvas, draw, [], {});
          continue;
        }
        const key = flowMaterialKey(layer);
        const ids = new Set([id]);
        while (index + 1 < list.length && isFlowLayer(list[index + 1])
          && available.has(String(list[index + 1].id)) && flowMaterialKey(list[index + 1]) === key) {
          index += 1;
          ids.add(String(list[index].id));
        }
        const materialParticles = particles.current.filter(p => ids.has(p.layerId)).map(p => {
          const source = sourceById.get(p.layerId);
          const animated = animatedById.get(p.layerId);
          const baseRadius = Number(source?.radiusFactor) || 0.125;
          const radius = Number(animated?.radiusFactor) || baseRadius;
          return { ...p, radius: p.radius * Math.max(0.1, Math.min(4, radius / baseRadius)) };
        });
        drawFlow(ctx, materialParticles, layer, width, height,
          current.flow, current.globalBlendMode, time.current, resolution);
      }
      cost += performance.now() - started;
      measuredFrames += 1;
      if (measuredFrames >= 30) {
        const average = cost / measuredFrames;
        if (average > 18) quality = Math.max(0.55, quality - 0.1);
        else if (average < 9) quality = Math.min(1, quality + 0.05);
        cost = 0;
        measuredFrames = 0;
      }
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [pointers]);

  return <canvas ref={canvasRef} aria-label="Flow interaction canvas" style={{ display: 'block', touchAction: 'none', userSelect: 'none' }} {...handlers} />;
});

export default FlowCanvas;
