import { describe, expect, it } from 'vitest';
import { applyPresetStyles, readPresetStyle } from '../presetCompatibility.js';

describe('flow preset styles', () => {
  it('applies saved colours to targets while retaining their geometry and cycling styles', () => {
    const preset = readPresetStyle({ version: '3.0', appState: { backgroundColor: '#111111', globalBlendMode: 'screen', layers: [
      { colors: ['#ff0000'], opacity: 0.5 }, { colors: ['#00ff00'], opacity: 0.7 },
    ] } });
    const layers = ['a', 'b', 'c'].map(id => ({ id, position: { x: 0.3, y: 0.4 }, colors: ['#000000'] }));
    const result = applyPresetStyles(layers, preset);
    expect(result.map(item => item.colors[0])).toEqual(['#ff0000', '#00ff00', '#ff0000']);
    expect(result[0].position).toEqual(layers[0].position);
    expect(applyPresetStyles(layers, preset, ['b'])[0]).toBe(layers[0]);
    expect(preset.globalBlendMode).toBe('screen');
  });

  it('rejects parameter-only or malformed styles before changing a scene', () => {
    expect(() => readPresetStyle({ parameters: [] })).toThrow(/no saved layer colours/i);
    expect(() => readPresetStyle({ appState: { layers: [{ colors: 'invalid' }] } })).toThrow(/invalid colours/i);
  });
});
