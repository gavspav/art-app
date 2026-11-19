import React from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFlowPointers } from '../useFlowPointers.js';

class TestPointerEvent extends MouseEvent {
  constructor(type, init = {}) {
    super(type, init);
    Object.defineProperties(this, {
      pointerId: { value: init.pointerId }, pointerType: { value: init.pointerType }, pressure: { value: init.pressure ?? 0.5 },
    });
  }
}

function Harness({ onEnd, restore }) {
  const { handlers, pointers } = useFlowPointers({
    settings: { hover: false, pressure: true }, onGestureEnd: onEnd,
    getSnapshot: () => [{ value: 'before' }], restoreSnapshot: restore,
  });
  return <div data-testid="surface" {...handlers}><button type="button" onClick={() => {}}>{pointers.current.size}</button></div>;
}

afterEach(cleanup);

describe('flow pointer gestures', () => {
  it('commits a two-finger gesture only after the final finger lifts', () => {
    const onEnd = vi.fn();
    const restore = vi.fn();
    const { getByTestId } = render(<Harness onEnd={onEnd} restore={restore} />);
    const surface = getByTestId('surface');
    surface.setPointerCapture = vi.fn();
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 400 });
    const send = (type, id, pointerType = 'touch') => fireEvent(surface, new TestPointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType, clientX: 100, clientY: 100 }));
    send('pointerdown', 1);
    send('pointerdown', 2);
    send('pointerup', 1);
    expect(onEnd).not.toHaveBeenCalled();
    send('pointerup', 2);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(restore).not.toHaveBeenCalled();
  });

  it('restores the start of a cancelled gesture and ignores palm touches while using a pen', () => {
    const onEnd = vi.fn();
    const restore = vi.fn();
    const { getByTestId } = render(<Harness onEnd={onEnd} restore={restore} />);
    const surface = getByTestId('surface');
    surface.setPointerCapture = vi.fn();
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 400 });
    const send = (type, id, pointerType) => fireEvent(surface, new TestPointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType, clientX: 100, clientY: 100 }));
    send('pointerdown', 1, 'pen');
    send('pointerdown', 2, 'touch');
    expect(surface.setPointerCapture).toHaveBeenCalledTimes(1);
    send('pointercancel', 1, 'pen');
    expect(restore).toHaveBeenCalledWith([{ value: 'before' }]);
    expect(onEnd).not.toHaveBeenCalled();
  });
});
