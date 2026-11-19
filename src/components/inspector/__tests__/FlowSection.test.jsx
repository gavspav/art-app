import React from 'react';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FlowSection from '../sections/FlowSection.jsx';
import { normalizeFlow } from '../../../utils/flowSimulation.js';

const mocks = vi.hoisted(() => ({ state: {} }));
vi.mock('../../../context/AppStateContext.jsx', () => ({ useAppState: () => mocks.state }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Flow preset style', () => {
  it('imports a project style as one history transaction without replacing geometry', async () => {
    let layers = [{ id: 'a', visible: true, colors: ['#000000'], position: { x: 0.2, y: 0.7 } }];
    const setLayers = vi.fn(update => { layers = update(layers); });
    const beginHistory = vi.fn();
    const commitHistory = vi.fn();
    const setBackgroundColor = vi.fn();
    mocks.state = {
      flow: normalizeFlow(), setFlow: vi.fn(), layers, setLayers, setBackgroundColor,
      setGlobalBlendMode: vi.fn(), parameterTargetMode: 'individual', getActiveTargetLayerIds: () => ['a'], noteUserInteraction: vi.fn(),
    };
    const { container, getByText } = render(<FlowSection props={{ beginHistory, commitHistory }} />);
    const file = { name: 'scene.json', text: async () => JSON.stringify({ appState: {
      layers: [{ colors: ['#ff0000'], opacity: 0.4 }], backgroundColor: '#123456', globalBlendMode: 'screen',
    } }) };
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });
    await waitFor(() => expect(getByText('Applied style from scene.json.')).toBeInTheDocument());
    expect(beginHistory).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(commitHistory).toHaveBeenCalledTimes(1));
    expect(layers[0]).toMatchObject({ colors: ['#ff0000'], opacity: 0.4, position: { x: 0.2, y: 0.7 } });
    expect(setBackgroundColor).toHaveBeenCalledWith('#123456');
  });

  it('leaves the scene untouched when a preset does not contain artwork', async () => {
    const setLayers = vi.fn();
    mocks.state = {
      flow: normalizeFlow(), setFlow: vi.fn(), layers: [], setLayers, setBackgroundColor: vi.fn(),
      setGlobalBlendMode: vi.fn(), parameterTargetMode: 'global', getActiveTargetLayerIds: () => [], noteUserInteraction: vi.fn(),
    };
    const { container, getByText } = render(<FlowSection />);
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [{ name: 'parameters.json', text: async () => '{"parameters":[]}' }] } });
    await waitFor(() => expect(getByText(/no saved layer colours/i)).toBeInTheDocument());
    expect(setLayers).not.toHaveBeenCalled();
  });
});
