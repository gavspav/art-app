import { useEffect, useRef } from 'react';

export function useFlowPointers({ settings, onGestureEnd, onMove, getSnapshot, restoreSnapshot }) {
  const pointers = useRef(new Map());
  const gestureStart = useRef(null);
  const latest = useRef({ settings, onGestureEnd, onMove, getSnapshot, restoreSnapshot });
  latest.current = { settings, onGestureEnd, onMove, getSnapshot, restoreSnapshot };

  useEffect(() => {
    if (!settings.hover) {
      for (const [id, pointer] of pointers.current) if (pointer.hover) pointers.current.delete(id);
    }
  }, [settings.hover]);

  useEffect(() => {
    const cancel = () => {
      if (gestureStart.current) latest.current.restoreSnapshot?.(gestureStart.current);
      gestureStart.current = null;
      const captured = [...pointers.current];
      pointers.current.clear();
      captured.forEach(([id, pointer]) => {
        if (pointer.target?.hasPointerCapture?.(id)) pointer.target.releasePointerCapture(id);
      });
    };
    const onVisibility = () => { if (document.hidden) cancel(); };
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancel();
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const update = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const previous = pointers.current.get(event.pointerId);
    const now = performance.now();
    const elapsed = Math.max(0.008, Math.min(0.1, (now - (previous?.time ?? now - 16)) / 1000));
    const next = {
      x, y, time: now, pointerType: event.pointerType, target: event.currentTarget,
      hover: previous?.hover || false,
      vx: previous ? Math.max(-2, Math.min(2, (x - previous.x) / elapsed)) : 0,
      vy: previous ? Math.max(-2, Math.min(2, (y - previous.y) / elapsed)) : 0,
      pressure: latest.current.settings.pressure && event.pointerType === 'pen' ? Math.max(0.1, event.pressure || 0.5) : 1,
    };
    pointers.current.set(event.pointerId, next);
    if (previous) latest.current.onMove?.(previous, next);
  };
  const finish = (event, cancelled = false) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (cancelled && gestureStart.current) {
      latest.current.restoreSnapshot?.(gestureStart.current);
      gestureStart.current = null;
      const captured = [...pointers.current];
      pointers.current.clear();
      captured.forEach(([id, pointer]) => {
        if (pointer.target?.hasPointerCapture?.(id)) pointer.target.releasePointerCapture(id);
      });
    } else if (![...pointers.current.values()].some(pointer => !pointer.hover)) {
      if (gestureStart.current) latest.current.onGestureEnd?.();
      gestureStart.current = null;
    }
  };
  return {
    pointers,
    handlers: {
      onPointerDown(event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (event.pointerType === 'touch' && [...pointers.current.values()].some(p => p.pointerType === 'pen')) return;
        if (event.pointerType === 'pen') {
          const captured = [...pointers.current];
          pointers.current.clear();
          captured.forEach(([id, pointer]) => {
            if (pointer.target?.hasPointerCapture?.(id)) pointer.target.releasePointerCapture(id);
          });
        }
        if (!gestureStart.current) gestureStart.current = latest.current.getSnapshot?.();
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        update(event);
        pointers.current.get(event.pointerId).hover = false;
      },
      onPointerMove(event) {
        if (pointers.current.has(event.pointerId)) update(event);
        else if (event.pointerType === 'mouse' && latest.current.settings.hover) {
          update(event);
          pointers.current.get(event.pointerId).hover = true;
        }
      },
      onPointerUp: event => finish(event),
      onPointerCancel: event => finish(event, true),
      onLostPointerCapture: event => finish(event, true),
      onPointerLeave(event) {
        if (pointers.current.get(event.pointerId)?.hover) pointers.current.delete(event.pointerId);
      },
    },
  };
}
