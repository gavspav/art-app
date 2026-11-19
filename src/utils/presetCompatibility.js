const STYLE_FIELDS = ['colors', 'numColors', 'selectedColor', 'opacity', 'blendMode', 'colorFadeEnabled', 'colorFadeSpeed'];

export function readPresetStyle(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Choose an Art Studio project JSON file.');
  const appState = data.appState;
  if (!appState || typeof appState !== 'object' || !Array.isArray(appState.layers) || !appState.layers.length) {
    throw new Error('This configuration has no saved layer colours. Load a full Art Studio project to apply its style.');
  }
  const layers = appState.layers.map(layer => {
    if (!layer || typeof layer !== 'object') throw new Error('The preset contains an invalid layer.');
    const style = {};
    for (const field of STYLE_FIELDS) {
      if (field === 'colors') {
        if (layer.colors !== undefined && (!Array.isArray(layer.colors) || !layer.colors.every(color => typeof color === 'string'))) throw new Error('The preset contains invalid colours.');
        if (Array.isArray(layer.colors)) style.colors = [...layer.colors];
      } else if (Object.hasOwn(layer, field)) style[field] = layer[field];
    }
    return style;
  });
  return { layers, backgroundColor: typeof appState.backgroundColor === 'string' ? appState.backgroundColor : null,
    globalBlendMode: typeof appState.globalBlendMode === 'string' ? appState.globalBlendMode : null };
}

export function applyPresetStyles(layers, preset, targetIds = null) {
  const selected = targetIds ? new Set(targetIds) : null;
  let index = 0;
  return layers.map(layer => {
    if (selected && !selected.has(layer.id)) return layer;
    const style = preset.layers[index % preset.layers.length];
    index += 1;
    return { ...layer, ...style, ...(style.colors ? { colors: [...style.colors] } : {}) };
  });
}
