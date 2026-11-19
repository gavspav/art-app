import React from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppStateProvider, useAppState } from '../AppStateContext.jsx';

function Harness() {
  const { flow, setFlow, loadAppState, getCurrentAppState } = useAppState();
  const load = (value) => loadAppState({ layers: [{ id: 'source', layerType: 'shape', visible: true, position: { x: 0.5, y: 0.5, scale: 1 }, colors: ['#ff0000'] }], ...value });
  return <>
    <output data-testid="flow">{JSON.stringify(getCurrentAppState().flow)}</output>
    <button type="button" onClick={() => setFlow(current => ({ ...current, enabled: true, mode: 'pull', snapshot: [{ layerId: 'source', index: 0, x: 0.7, y: 0.5, vx: 0, vy: 0 }] }))}>Set flow</button>
    <button type="button" onClick={() => load({})}>Load old project</button>
    <button type="button" onClick={() => load({ flow: { enabled: true, mode: 'pull', strength: 2, snapshot: [{ layerId: 'source', index: 0, x: 0.7, y: 0.5, vx: 0, vy: 0 }] } })}>Load flow project</button>
    <span>{flow.mode}</span>
  </>;
}

afterEach(cleanup);

describe('Flow project persistence', () => {
  it('restores flow settings and snapshot, and loads an older scene without reusing stale particles', () => {
    const view = render(<AppStateProvider><Harness /></AppStateProvider>);
    const state = () => JSON.parse(view.getByTestId('flow').textContent);
    fireEvent.click(view.getByText('Load flow project'));
    expect(state()).toMatchObject({ enabled: true, mode: 'pull', strength: 2, snapshot: [{ x: 0.7 }] });
    fireEvent.click(view.getByText('Load old project'));
    expect(state()).toMatchObject({ enabled: true, mode: 'pull', snapshot: null });
    fireEvent.click(view.getByText('Set flow'));
    expect(state().snapshot[0].x).toBe(0.7);
  });
});
