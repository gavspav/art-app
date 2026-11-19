import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines, CirclePause, CirclePlay, Download, Dices, FolderOpen, Fullscreen,
  Hand, Menu, MousePointer2, Palette, Pentagon, Play, Radio, Redo2,
  Save, Search, Settings2, Share2, Sparkles, Square, Undo2, Waypoints, X,
  SlidersHorizontal, Waves,
} from 'lucide-react';
import Canvas from '../Canvas';
import FlowCanvas from '../FlowCanvas.jsx';
import ImportAdjustPanel from '../global/ImportAdjustPanel.jsx';
import StudioCommandPalette from './StudioCommandPalette.jsx';
import StudioInspector from './StudioInspector.jsx';
import KeyboardShortcutsOverlay from '../global/KeyboardShortcutsOverlay.jsx';
import { buildStudioCommands, matchesStudioShortcut } from '../../commands/studioCommands.js';
import { shouldIgnoreGlobalKey } from '../../utils/domUtils.js';
import { useUiPreferences } from '../../context/UiPreferencesContext.jsx';
import { useAppState } from '../../context/AppStateContext.jsx';
import './StudioWorkspace.css';

const inspectorItems = [
  ['Global', SlidersHorizontal], ['Shape', Pentagon], ['Colour', Palette],
  ['Motion', Play], ['Audio', AudioLines], ['Settings', Settings2],
];
const editorTools = [
  ['select', MousePointer2, 'Select', 'Select'], ['nodes', Waypoints, 'Edit nodes', 'Nodes'],
  ['newLine', Share2, 'Draw line', 'Line'], ['polygon', Pentagon, 'Draw polygon', 'Polygon'],
  ['pull', Sparkles, 'Pull nodes', 'Pull'], ['view', Hand, 'Pan and zoom', 'Pan'],
  ['flow', Waves, 'Flow interaction', 'Flow'],
];
const fireNodeTool = tool => window.dispatchEvent(new CustomEvent('artapp:node-tool', { detail: { tool } }));

const FreeWorkspace = ({ canvasRef, canvasProps, importAdjustProps, floatingActionProps, bottomPanelProps }) => {
  const [activeSection, setActiveSection] = useState('Global');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [activeTool, setActiveTool] = useState('select');
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);
  const [toolToast, setToolToast] = useState(null);
  const toastTimerRef = useRef(null);
  const { showLabels } = useUiPreferences();
  const { flow, setFlow } = useAppState();

  const openSection = useCallback(section => { setActiveSection(section); setInspectorOpen(true); }, []);
  const focusControl = useCallback((id, section = 'Global') => {
    openSection(section);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }, [openSection]);
  const chooseTool = useCallback(tool => {
    if (floatingActionProps.isRecording && ((tool === 'flow') !== flow.enabled)) {
      setToolToast('Stop recording before switching canvas modes');
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToolToast(null), 2200);
      return;
    }
    setActiveTool(tool);
    const label = editorTools.find(item => item[0] === tool)?.[2];
    if (label) {
      setToolToast(label);
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToolToast(null), 1200);
    }
    if (tool === 'flow') {
      bottomPanelProps.setIsNodeEditMode?.(false);
      setFlow(previous => ({ ...previous, enabled: true }));
      openSection('Flow');
      return;
    }
    if (flow.enabled) {
      const snapshot = canvasRef.current?.getFlowSnapshot?.();
      setFlow(previous => ({ ...previous, enabled: false, snapshot: snapshot || previous.snapshot }));
    }
    if (tool === 'select') {
      bottomPanelProps.setIsNodeEditMode?.(false);
      return;
    }
    bottomPanelProps.setIsNodeEditMode?.(true);
    fireNodeTool(tool === 'nodes' ? 'select' : tool);
  }, [bottomPanelProps, canvasRef, floatingActionProps.isRecording, flow.enabled, openSection, setFlow]);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  // Keep the rail highlight in sync when node-edit mode changes elsewhere
  // (N shortcut, layer menu "Edit nodes", inspector controls).
  useEffect(() => {
    const nodeEdit = !!bottomPanelProps.isNodeEditMode;
    if (nodeEdit && flow.enabled) setFlow(previous => ({ ...previous, enabled: false }));
    setActiveTool(current => {
      if (flow.enabled && !nodeEdit) return 'flow';
      if (!nodeEdit && current !== 'select') return 'select';
      if (nodeEdit && current === 'select') return 'nodes';
      return current;
    });
  }, [bottomPanelProps.isNodeEditMode, flow.enabled, setFlow]);

  const commands = useMemo(() => buildStudioCommands({
    save: bottomPanelProps.onQuickSave, open: bottomPanelProps.onQuickLoad,
    exportImage: floatingActionProps.onDownload, undo: bottomPanelProps.undo, redo: bottomPanelProps.redo,
    canUndo: bottomPanelProps.canUndo, canRedo: bottomPanelProps.canRedo,
    toggleAnimation: () => bottomPanelProps.setIsFrozen?.(value => !value), randomize: floatingActionProps.onRandomize,
    presentation: floatingActionProps.onToggleFullscreen,
    record: floatingActionProps.isRecording ? floatingActionProps.onStopRecording : floatingActionProps.onStartRecording,
    isRecording: floatingActionProps.isRecording, tool: chooseTool, openSection,
    toggleTarget: bottomPanelProps.toggleParameterTargetMode,
    focusControl,
    toggleOutlines: bottomPanelProps.toggleOutlines,
    toggleIsolate: bottomPanelProps.toggleIsolate,
    toggleZIgnore: bottomPanelProps.toggleZIgnore,
    toggleBPM: bottomPanelProps.toggleBPM,
    toggleAudio: bottomPanelProps.toggleAudio,
    previousLayer: bottomPanelProps.previousLayer,
    nextLayer: bottomPanelProps.nextLayer,
    selectLayerNumber: bottomPanelProps.selectLayerNumber,
    deleteSelection: bottomPanelProps.deleteSelection,
    toggleInspector: () => setInspectorOpen(value => !value),
    shortcutHelp: () => setShortcutHelpOpen(value => !value),
  }), [bottomPanelProps, chooseTool, floatingActionProps, focusControl, openSection]);

  useEffect(() => {
    const onKeyDown = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setCommandOpen(true); return;
      }
      if (commandOpen || shouldIgnoreGlobalKey(event)) return;
      const command = commands.find(item => matchesStudioShortcut(event, item.id));
      if (!command || command.enabled === false) return;
      event.preventDefault(); command.run?.(event);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [commandOpen, commands]);

  const { showImportAdjust, importAdjust, applyImportAdjust, importFitEnabled, setImportFitEnabled, importDebug, setImportDebug, setShowImportAdjust } = importAdjustProps;
  const presentation = !!floatingActionProps.isFullscreen;

  return (
    <div className={`studio-workspace${presentation ? ' presentation' : ''}${showLabels ? ' show-labels' : ''}`}>
      <div className="studio-canvas">{flow.enabled && !canvasProps.isNodeEditMode
        ? <FlowCanvas ref={canvasRef} {...canvasProps} backgroundImage={bottomPanelProps.backgroundImage} flow={flow} setFlow={setFlow} />
        : <Canvas ref={canvasRef} {...canvasProps} />}</div>
      {!presentation && <>
        <header className="studio-topbar">
          <div className="studio-project-wrap">
            <button type="button" className="studio-brand" onClick={() => setProjectMenuOpen(value => !value)} aria-expanded={projectMenuOpen}><Menu size={18} /><span>Art Studio</span></button>
            {projectMenuOpen && <div className="studio-project-menu">
              <button type="button" onClick={() => { bottomPanelProps.onQuickSave?.(); setProjectMenuOpen(false); }}><Save size={16} /> Save project <kbd>⌘S</kbd></button>
              <button type="button" onClick={() => { bottomPanelProps.onQuickLoad?.(); setProjectMenuOpen(false); }}><FolderOpen size={16} /> Open project <kbd>⌘O</kbd></button>
              <button type="button" onClick={() => { floatingActionProps.onDownload?.(); setProjectMenuOpen(false); }}><Download size={16} /> Export image</button>
              <label className="studio-menu-toggle"><input type="checkbox" checked={!!floatingActionProps.includeRecordingAudio} onChange={event => floatingActionProps.setIncludeRecordingAudio?.(event.target.checked)} /> Include source audio in recordings</label>
            </div>}
          </div>
          <div className="studio-top-actions">
            <button type="button" onClick={bottomPanelProps.undo} disabled={!bottomPanelProps.canUndo} title="Undo (Cmd/Ctrl+Z)"><Undo2 size={18} /><span className="studio-top-label">Undo</span></button>
            <button type="button" onClick={bottomPanelProps.redo} disabled={!bottomPanelProps.canRedo} title="Redo (Cmd/Ctrl+Shift+Z)"><Redo2 size={18} /><span className="studio-top-label">Redo</span></button>
            <span className="studio-divider" />
            <button type="button" onClick={() => bottomPanelProps.setIsFrozen?.(value => !value)} title={bottomPanelProps.isFrozen ? 'Play animation' : 'Pause animation'}>{bottomPanelProps.isFrozen ? <CirclePlay size={19} /> : <CirclePause size={19} />}<span className="studio-top-label">{bottomPanelProps.isFrozen ? 'Play' : 'Pause'}</span></button>
            <button type="button" onClick={floatingActionProps.onRandomize} title="Randomise scene (R)"><Dices size={19} /><span className="studio-top-label">Random</span></button>
            <button type="button" className={floatingActionProps.isRecording ? 'active recording' : ''} onClick={floatingActionProps.isRecording ? floatingActionProps.onStopRecording : floatingActionProps.onStartRecording} title={floatingActionProps.isRecording ? 'Stop recording' : `Record${floatingActionProps.includeRecordingAudio ? ' with source audio' : ' silent video'}`}>{floatingActionProps.isRecording ? <Square size={17} /> : <Radio size={18} />}<span className="studio-top-label">{floatingActionProps.isRecording ? 'Stop' : 'Record'}</span></button>
            <button type="button" onClick={floatingActionProps.onToggleFullscreen} title="Presentation view (F)"><Fullscreen size={18} /><span className="studio-top-label">Present</span></button>
          </div>
          <button type="button" className="studio-command-button" onClick={() => setCommandOpen(true)}><Search size={17} /><span>Commands</span><kbd>⌘K</kbd></button>
        </header>
        <nav className="studio-toolrail" aria-label="Studio tools">
          {editorTools.map(([id, Icon, label, short]) => <button key={id} type="button" className={activeTool === id ? 'active' : ''} onClick={() => chooseTool(id)} title={label} aria-label={label}>{React.createElement(Icon, { size: 21 })}<span className="studio-rail-label">{short}</span></button>)}
          <span className="studio-rail-divider" />
          {inspectorItems.map(([label, Icon]) => <button key={label} type="button" className={inspectorOpen && activeSection === label ? 'active' : ''} onClick={() => openSection(label)} title={label} aria-label={`Open ${label}`}>{React.createElement(Icon, { size: 20 })}<span className="studio-rail-label">{label}</span></button>)}
        </nav>
        {toolToast && <div className="studio-tool-toast" role="status">{toolToast}</div>}
        {inspectorOpen && <StudioInspector activeSection={activeSection} onClose={() => setInspectorOpen(false)} props={bottomPanelProps} />}
      </>}
      {presentation && <button type="button" className="studio-exit-presentation" onClick={floatingActionProps.onToggleFullscreen}><X size={18} /> Exit presentation</button>}
      {showImportAdjust && <div className="studio-import-adjust"><ImportAdjustPanel
        importAdjust={importAdjust} onChange={applyImportAdjust} fitEnabled={importFitEnabled}
        onToggleFit={() => setImportFitEnabled(value => !value)} debug={importDebug}
        onToggleDebug={() => { const value = !importDebug; setImportDebug(value); window.__artapp_debug_import = value; }}
        onReset={() => applyImportAdjust({ dx: 0, dy: 0, s: 1 })} onClose={() => setShowImportAdjust(false)}
      /></div>}
      <StudioCommandPalette open={commandOpen} commands={commands} onClose={() => setCommandOpen(false)} />
      <KeyboardShortcutsOverlay visible={shortcutHelpOpen} commands={commands} onClose={() => setShortcutHelpOpen(false)} />
    </div>
  );
};

export default FreeWorkspace;
