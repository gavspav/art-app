import React, { useRef, useState } from 'react';
import { useAppState } from '../../../context/AppStateContext.jsx';
import { applyPresetStyles, readPresetStyle } from '../../../utils/presetCompatibility.js';
import { isFlowLayer } from '../../../utils/flowSimulation.js';

const CONTROLS = [
  ['strength', 'Strength', 0, 3, 0.05], ['radius', 'Reach', 0.04, 0.5, 0.01],
  ['elasticity', 'Elasticity', 0, 1, 0.05], ['damping', 'Damping', 0, 1, 0.05],
  ['joining', 'Joining', 0.5, 1.6, 0.05], ['ambient', 'Ambient motion', 0, 1, 0.05],
];
const BEHAVIOURS = {
  Gentle: { strength: 0.65, radius: 0.2, elasticity: 0.2, damping: 0.5, joining: 1, ambient: 0.12 },
  Elastic: { strength: 1.1, radius: 0.18, elasticity: 0.8, damping: 0.35, joining: 1, ambient: 0.15 },
  Liquid: { strength: 1.5, radius: 0.24, elasticity: 0.08, damping: 0.12, joining: 1.25, ambient: 0.25 },
};

export default function FlowSection({ props = {} }) {
  const { flow, setFlow, layers, setLayers, setBackgroundColor, setGlobalBlendMode,
    parameterTargetMode, getActiveTargetLayerIds, noteUserInteraction } = useAppState();
  const fileRef = useRef(null);
  const [message, setMessage] = useState('');
  const update = (key, value) => setFlow(previous => ({ ...previous, [key]: value }));
  const unsupported = (layers || []).filter(layer => layer.visible !== false && !isFlowLayer(layer)).length;
  const extra = Math.max(0, (layers || []).filter(isFlowLayer).length - 24);
  const applyStyle = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const preset = readPresetStyle(JSON.parse(await file.text()));
      const ids = parameterTargetMode === 'global' ? null : getActiveTargetLayerIds();
      props.beginHistory?.();
      noteUserInteraction?.();
      setLayers(previous => applyPresetStyles(previous, preset, ids));
      if (preset.backgroundColor) setBackgroundColor(preset.backgroundColor);
      if (preset.globalBlendMode) setGlobalBlendMode(preset.globalBlendMode);
      setTimeout(() => props.commitHistory?.(), 0);
      setMessage(`Applied style from ${file.name}.`);
    } catch (error) {
      setMessage(error.message || 'Could not read this preset.');
    } finally {
      event.target.value = '';
    }
  };
  return <section className="insp-section flow-section">
    <div className="insp-section-head"><h3>Interaction</h3></div>
    <p>Drag on the artwork to move it. Two fingers can interact independently.</p>
    <div className="flow-mode" role="group" aria-label="Flow force">
      <button type="button" className={flow.mode === 'push' ? 'active' : ''} aria-pressed={flow.mode === 'push'} onClick={() => update('mode', 'push')}>Push</button>
      <button type="button" className={flow.mode === 'pull' ? 'active' : ''} aria-pressed={flow.mode === 'pull'} onClick={() => update('mode', 'pull')}>Pull</button>
    </div>
    <div className="flow-mode" role="group" aria-label="Flow behaviour presets">
      {Object.entries(BEHAVIOURS).map(([name, values]) => <button type="button" key={name} onClick={() => setFlow(previous => ({ ...previous, ...values }))}>{name}</button>)}
    </div>
    {CONTROLS.map(([key, label, min, max, step]) => <label className="flow-control" key={key}>
      <span>{label}</span><output>{Number(flow[key]).toFixed(2)}</output>
      <input aria-label={label} type="range" min={min} max={max} step={step} value={flow[key]} onChange={event => update(key, Number(event.target.value))} />
    </label>)}
    <label className="flow-check"><input type="checkbox" checked={flow.hover} onChange={event => update('hover', event.target.checked)} /> Interact on mouse hover</label>
    <label className="flow-check"><input type="checkbox" checked={flow.pressure} onChange={event => update('pressure', event.target.checked)} /> Use Pencil pressure</label>
    <div className="flow-actions">
      <button type="button" onClick={() => setFlow(previous => ({ ...previous, snapshot: null, resetKey: previous.resetKey + 1 }))}>Reset motion</button>
      <button type="button" onClick={() => fileRef.current?.click()}>Apply preset style</button>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={applyStyle} />
    </div>
    <p>Use Open project to load a whole saved scene. Apply preset style keeps the current arrangement and uses the Global or Individual target.</p>
    {(unsupported > 0 || extra > 0) && <p role="status">{unsupported + extra} layer{unsupported + extra === 1 ? '' : 's'} remain in their original form. Flow supports up to 24 closed shape layers.</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
