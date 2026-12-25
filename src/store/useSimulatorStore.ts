import { create } from 'zustand';
import {
  ActiveTool,
  ComponentParams,
  ComponentType,
  ExamState,
  FAULT_LABELS,
  FaultEntry,
  FaultType,
  MultimeterProbePoint,
  OscilloscopeChannelConfig,
  PlcProgram,
  Point,
  ProjectMetadata,
  SchematicComponent,
  SchematicProject,
  SchematicWire,
  SimulationState,
  UndoSnapshot,
} from '../types';
import { generateUniqueLabel, getComponentDefinition } from '../catalog/componentCatalog';
import { deepClone, makeId, snapToGrid } from '../utils/geometry';
import { createInitialSimulationState, stepSimulation } from '../engine/simulationLoop';
import { generateRandomExamFault } from '../engine/examGenerator';
import { buzzerAudio } from '../utils/audio';

const STORAGE_KEY = 'electrofluid_studio_project_v1';
const MAX_HISTORY = 50;

export type BottomPanelTab = 'plc' | 'oscilloscope';
export type SymbolViewMode = 'iso' | 'realistic';

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

export interface ViewportState {
  panX: number;
  panY: number;
  zoom: number;
}

interface SimulatorStore {
  // Project data
  metadata: ProjectMetadata;
  components: SchematicComponent[];
  wires: SchematicWire[];
  plcProgram: PlcProgram;
  faults: FaultEntry[];
  oscilloscopeChannels: OscilloscopeChannelConfig[];
  activePresetId: string | null;

  // Undo/Redo
  undoStack: UndoSnapshot[];
  redoStack: UndoSnapshot[];

  // Editor & UI state
  activeTool: ActiveTool;
  selectedComponentIds: string[];
  selectedWireId: string | null;
  viewport: ViewportState;
  bottomPanelOpen: boolean;
  bottomPanelTab: BottomPanelTab;
  symbolViewMode: SymbolViewMode;
  showBomModal: boolean;
  showShortcutsModal: boolean;
  showExamSummaryModal: boolean;
  toast: ToastMessage | null;

  // Multimeter probes
  probeA: MultimeterProbePoint | null;
  probeB: MultimeterProbePoint | null;

  // Simulation runtime
  sim: SimulationState;

  // Exam mode
  exam: ExamState;

  // Actions: Project / Presets
  loadProject: (project: SchematicProject, presetId?: string | null) => void;
  updateMetadata: (patch: Partial<ProjectMetadata>) => void;
  saveToLocalStorage: () => void;
  loadFromLocalStorage: () => boolean;
  newEmptyProject: () => void;

  // Actions: Editor tools & selection
  setActiveTool: (tool: ActiveTool) => void;
  setSelectedComponents: (ids: string[]) => void;
  setSelectedWire: (id: string | null) => void;
  setViewport: (patch: Partial<ViewportState>) => void;
  fitViewportToSchematic: (containerWidth: number, containerHeight: number) => void;
  setBottomPanel: (open: boolean, tab?: BottomPanelTab) => void;
  setSymbolViewMode: (mode: SymbolViewMode) => void;
  setShowBomModal: (open: boolean) => void;
  setShowShortcutsModal: (open: boolean) => void;
  setShowExamSummaryModal: (open: boolean) => void;
  showToast: (text: string, kind?: ToastMessage['kind']) => void;
  clearToast: () => void;

  // Actions: History
  pushUndoSnapshot: () => void;
  undo: () => void;
  redo: () => void;

  // Actions: Components & Wires CRUD
  addComponent: (type: ComponentType, x: number, y: number, label?: string, params?: ComponentParams) => string;
  moveComponents: (moves: Array<{ id: string; x: number; y: number }>, recordUndo?: boolean) => void;
  rotateSelected: () => void;
  duplicateSelected: () => void;
  deleteSelected: () => void;
  updateComponentLabel: (id: string, label: string) => void;
  updateComponentParams: (id: string, patch: Partial<ComponentParams>) => void;
  addWire: (
    fromCompId: string,
    fromPortId: string,
    toCompId: string,
    toPortId: string,
    domain: SchematicWire['domain'],
    waypoints?: Point[]
  ) => void;
  deleteWire: (id: string) => void;

  // Actions: PLC & Oscilloscope config
  setPlcProgram: (program: PlcProgram, recordUndo?: boolean) => void;
  toggleOscilloscopeChannel: (channelId: string) => void;
  setOscilloscopeChannels: (channels: OscilloscopeChannelConfig[]) => void;
  setOscilloscopePaused: (paused: boolean) => void;
  setOscilloscopeCursors: (a: number | null, b: number | null) => void;
  clearOscilloscopeSamples: () => void;

  // Actions: Fault injection & Exam mode
  setComponentFault: (compId: string, faultType: FaultType | null) => void;
  setWireFault: (wireId: string, faultType: FaultType | null) => void;
  clearAllFaults: () => void;
  startExamMode: () => void;
  stopExamMode: () => void;
  requestExamHint: () => void;
  submitExamGuess: (targetKind: 'component' | 'wire', targetId: string, faultType: FaultType) => void;
  tickExamClock: () => void;

  // Actions: Multimeter
  setMultimeterProbe: (point: MultimeterProbePoint) => void;
  clearMultimeterProbes: () => void;

  // Actions: Simulation playback & live interaction
  playSim: () => void;
  pauseSim: () => void;
  togglePlayPause: () => void;
  stepSimOnce: () => void;
  resetSim: () => void;
  setSimSpeed: (speed: number) => void;
  toggleSound: () => void;
  tickSimulation: (dtSec: number) => void;
  setButtonPressed: (compId: string, pressed: boolean) => void;
  toggleEstop: (compId: string) => void;
  toggleSwitchLever: (compId: string) => void;
  pressRcdTest: (compId: string) => void;
  resetThermalRelay: (compId: string) => void;
}

const DEFAULT_METADATA: ProjectMetadata = {
  name: 'Nowy schemat automatyki',
  author: 'Inżynier Automatyk',
  date: new Date().toISOString().slice(0, 10),
  revision: '1.0',
  description: 'ISO 1219 / IEC 60617 / IEC 61131-3',
};

const INITIAL_EXAM: ExamState = {
  active: false,
  status: 'idle',
  startedAtMs: 0,
  elapsedSeconds: 0,
  targetFault: null,
  hintsUsed: 0,
  hintTexts: [],
  attempts: 0,
  maxAttempts: 3,
  lastFeedback: null,
  score: null,
};

function snapshotFrom(state: {
  components: SchematicComponent[];
  wires: SchematicWire[];
  plcProgram: PlcProgram;
  metadata: ProjectMetadata;
}): UndoSnapshot {
  return deepClone({
    components: state.components,
    wires: state.wires,
    plcProgram: state.plcProgram,
    metadata: state.metadata,
  });
}

function autoBuildOscChannels(components: SchematicComponent[]): OscilloscopeChannelConfig[] {
  const palette = ['#1D4ED8', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#0891B2', '#DB2777', '#0F172A'];
  const channels: OscilloscopeChannelConfig[] = [];
  let idx = 0;
  for (const c of components) {
    if (c.type === 'pneu_cyl_double' || c.type === 'pneu_cyl_single') {
      channels.push({
        id: `cyl_${c.id}`,
        label: `Siłownik ${c.label}`,
        color: palette[idx++ % palette.length],
        kind: 'cylinder',
        targetId: c.id,
        unit: '%',
        min: 0,
        max: 100,
        enabled: true,
      });
    } else if (c.type === 'ac_motor_3p') {
      channels.push({
        id: `mot_${c.id}`,
        label: `Silnik ${c.label} [RPM]`,
        color: palette[idx++ % palette.length],
        kind: 'motor_rpm',
        targetId: c.id,
        unit: 'rpm',
        min: -(c.params.motorRpmNominal ?? 1450) - 100,
        max: (c.params.motorRpmNominal ?? 1450) + 100,
        enabled: true,
      });
    }
  }
  for (const c of components) {
    if (channels.length >= 6) break;
    if (c.type === 'dc_solenoid_coil' || c.type === 'dc_relay_coil' || c.type === 'dc_timer_ton') {
      channels.push({
        id: `coil_${c.id}`,
        label: `${c.label}`,
        color: palette[idx++ % palette.length],
        kind: 'coil',
        targetId: c.id,
        unit: '0/1',
        min: 0,
        max: 1,
        enabled: channels.length < 5,
      });
    }
  }
  return channels;
}

export const useSimulatorStore = create<SimulatorStore>((set, get) => ({
  metadata: DEFAULT_METADATA,
  components: [],
  wires: [],
  plcProgram: { rungs: [] },
  faults: [],
  oscilloscopeChannels: [],
  activePresetId: null,

  undoStack: [],
  redoStack: [],

  activeTool: 'select',
  selectedComponentIds: [],
  selectedWireId: null,
  viewport: { panX: 40, panY: 40, zoom: 0.9 },
  bottomPanelOpen: false,
  bottomPanelTab: 'plc',
  symbolViewMode: 'iso',
  showBomModal: false,
  showShortcutsModal: false,
  showExamSummaryModal: false,
  toast: null,

  probeA: null,
  probeB: null,

  sim: createInitialSimulationState([], [], 1.0, false),
  exam: { ...INITIAL_EXAM },

  loadProject: (project, presetId = null) => {
    buzzerAudio.stop();
    const comps = deepClone(project.components);
    const wires = deepClone(project.wires);
    const plc = deepClone(project.plcProgram);
    const faults = deepClone(project.faults ?? []);
    const channels =
      project.oscilloscopeChannels?.length > 0
        ? deepClone(project.oscilloscopeChannels)
        : autoBuildOscChannels(comps);
    const sim = createInitialSimulationState(comps, wires, get().sim.speed, get().sim.soundEnabled);
    set({
      metadata: deepClone(project.metadata),
      components: comps,
      wires,
      plcProgram: plc,
      faults,
      oscilloscopeChannels: channels,
      activePresetId: presetId,
      undoStack: [],
      redoStack: [],
      selectedComponentIds: [],
      selectedWireId: null,
      probeA: null,
      probeB: null,
      sim,
      exam: { ...INITIAL_EXAM },
      showExamSummaryModal: false,
    });
  },

  updateMetadata: (patch) =>
    set((s) => ({ metadata: { ...s.metadata, ...patch } })),

  saveToLocalStorage: () => {
    const s = get();
    const project: SchematicProject = {
      version: '1.0.0',
      metadata: s.metadata,
      components: s.components,
      wires: s.wires,
      plcProgram: s.plcProgram,
      faults: s.exam.active ? [] : s.faults,
      oscilloscopeChannels: s.oscilloscopeChannels,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      get().showToast('Projekt zapisany w localStorage (Ctrl+S).', 'success');
    } catch {
      get().showToast('Nie udało się zapisać projektu w pamięci przeglądarki.', 'error');
    }
  },

  loadFromLocalStorage: () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as SchematicProject;
      if (Array.isArray(parsed.components) && Array.isArray(parsed.wires)) {
        get().loadProject(parsed, null);
        get().showToast('Wczytano zapisany projekt z localStorage.', 'info');
        return true;
      }
    } catch {
      return false;
    }
    return false;
  },

  newEmptyProject: () => {
    buzzerAudio.stop();
    const fresh: SchematicProject = {
      version: '1.0.0',
      metadata: {
        ...DEFAULT_METADATA,
        name: 'Nowy pusty projekt',
        date: new Date().toISOString().slice(0, 10),
      },
      components: [],
      wires: [],
      plcProgram: { rungs: [] },
      faults: [],
      oscilloscopeChannels: [],
    };
    get().loadProject(fresh, null);
  },

  setActiveTool: (tool) =>
    set((s) => ({
      activeTool: tool,
      probeA: tool === 'multimeter' ? s.probeA : null,
      probeB: tool === 'multimeter' ? s.probeB : null,
    })),

  setSelectedComponents: (ids) =>
    set({ selectedComponentIds: ids, selectedWireId: ids.length > 0 ? null : get().selectedWireId }),

  setSelectedWire: (id) =>
    set({ selectedWireId: id, selectedComponentIds: id ? [] : get().selectedComponentIds }),

  setViewport: (patch) =>
    set((s) => ({ viewport: { ...s.viewport, ...patch } })),

  fitViewportToSchematic: (containerWidth, containerHeight) => {
    const { components } = get();
    if (components.length === 0 || containerWidth <= 0 || containerHeight <= 0) {
      set({ viewport: { panX: 80, panY: 80, zoom: 1 } });
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of components) {
      const def = getComponentDefinition(c.type);
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + def.width);
      maxY = Math.max(maxY, c.y + def.height);
    }
    const pad = 64;
    const w = Math.max(100, maxX - minX + pad * 2);
    const h = Math.max(100, maxY - minY + pad * 2);
    const zoom = Math.max(0.35, Math.min(1.25, Math.min(containerWidth / w, containerHeight / h)));
    const panX = (containerWidth - (maxX - minX) * zoom) / 2 - minX * zoom;
    const panY = (containerHeight - (maxY - minY) * zoom) / 2 - minY * zoom;
    set({ viewport: { panX, panY, zoom } });
  },

  setBottomPanel: (open, tab) =>
    set((s) => ({
      bottomPanelOpen: open,
      bottomPanelTab: tab ?? s.bottomPanelTab,
    })),

  setSymbolViewMode: (mode) => set({ symbolViewMode: mode }),

  setShowBomModal: (open) => set({ showBomModal: open }),
  setShowShortcutsModal: (open) => set({ showShortcutsModal: open }),
  setShowExamSummaryModal: (open) => set({ showExamSummaryModal: open }),

  showToast: (text, kind = 'info') => {
    const id = makeId('toast');
    set({ toast: { id, kind, text } });
    setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3400);
  },

  clearToast: () => set({ toast: null }),

  pushUndoSnapshot: () =>
    set((s) => {
      const next = [...s.undoStack, snapshotFrom(s)];
      return {
        undoStack: next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next,
        redoStack: [],
      };
    }),

  undo: () => {
    const s = get();
    if (s.undoStack.length === 0) return;
    const prev = s.undoStack[s.undoStack.length - 1];
    const currentSnap = snapshotFrom(s);
    const sim = createInitialSimulationState(prev.components, prev.wires, s.sim.speed, s.sim.soundEnabled);
    sim.running = s.sim.running;
    set({
      components: prev.components,
      wires: prev.wires,
      plcProgram: prev.plcProgram,
      metadata: prev.metadata,
      undoStack: s.undoStack.slice(0, -1),
      redoStack: [...s.redoStack, currentSnap],
      selectedComponentIds: [],
      selectedWireId: null,
      sim,
    });
  },

  redo: () => {
    const s = get();
    if (s.redoStack.length === 0) return;
    const next = s.redoStack[s.redoStack.length - 1];
    const currentSnap = snapshotFrom(s);
    const sim = createInitialSimulationState(next.components, next.wires, s.sim.speed, s.sim.soundEnabled);
    sim.running = s.sim.running;
    set({
      components: next.components,
      wires: next.wires,
      plcProgram: next.plcProgram,
      metadata: next.metadata,
      undoStack: [...s.undoStack, currentSnap],
      redoStack: s.redoStack.slice(0, -1),
      selectedComponentIds: [],
      selectedWireId: null,
      sim,
    });
  },

  addComponent: (type, x, y, label, params) => {
    const s = get();
    s.pushUndoSnapshot();
    const def = getComponentDefinition(type);
    const id = makeId('c');
    const comp: SchematicComponent = {
      id,
      type,
      label: label ?? generateUniqueLabel(type, s.components),
      x: snapToGrid(x),
      y: snapToGrid(y),
      rotation: 0,
      params: { ...deepClone(def.defaultParams), ...(params ? deepClone(params) : {}) },
    };
    const nextComps = [...s.components, comp];
    const nextOsc =
      type === 'pneu_cyl_double' || type === 'pneu_cyl_single' || type === 'ac_motor_3p'
        ? autoBuildOscChannels(nextComps)
        : s.oscilloscopeChannels;
    set({
      components: nextComps,
      selectedComponentIds: [id],
      selectedWireId: null,
      oscilloscopeChannels: nextOsc,
    });
    return id;
  },

  moveComponents: (moves, recordUndo = false) => {
    if (moves.length === 0) return;
    if (recordUndo) get().pushUndoSnapshot();
    const moveMap = new Map(moves.map((m) => [m.id, m]));
    set((s) => ({
      components: s.components.map((c) => {
        const m = moveMap.get(c.id);
        return m ? { ...c, x: snapToGrid(m.x), y: snapToGrid(m.y) } : c;
      }),
    }));
  },

  rotateSelected: () => {
    const s = get();
    if (s.selectedComponentIds.length === 0) return;
    s.pushUndoSnapshot();
    const idSet = new Set(s.selectedComponentIds);
    set({
      components: s.components.map((c) =>
        idSet.has(c.id) ? { ...c, rotation: (((c.rotation + 90) % 360) as 0 | 90 | 180 | 270) } : c
      ),
    });
  },

  duplicateSelected: () => {
    const s = get();
    if (s.selectedComponentIds.length === 0) return;
    s.pushUndoSnapshot();
    const idSet = new Set(s.selectedComponentIds);
    const created: SchematicComponent[] = [];
    const workingList = [...s.components];
    for (const c of s.components) {
      if (!idSet.has(c.id)) continue;
      const copy: SchematicComponent = {
        ...deepClone(c),
        id: makeId('c'),
        label: generateUniqueLabel(c.type, workingList),
        x: c.x + 40,
        y: c.y + 40,
      };
      workingList.push(copy);
      created.push(copy);
    }
    set({
      components: workingList,
      selectedComponentIds: created.map((c) => c.id),
      selectedWireId: null,
    });
  },

  deleteSelected: () => {
    const s = get();
    if (s.selectedWireId) {
      s.deleteWire(s.selectedWireId);
      return;
    }
    if (s.selectedComponentIds.length === 0) return;
    s.pushUndoSnapshot();
    const idSet = new Set(s.selectedComponentIds);
    const nextComps = s.components.filter((c) => !idSet.has(c.id));
    const nextWires = s.wires.filter((w) => !idSet.has(w.fromCompId) && !idSet.has(w.toCompId));
    const nextFaults = s.faults.filter((f) => !(f.targetKind === 'component' && idSet.has(f.targetId)));
    set({
      components: nextComps,
      wires: nextWires,
      faults: nextFaults,
      selectedComponentIds: [],
    });
  },

  updateComponentLabel: (id, label) => {
    get().pushUndoSnapshot();
    set((s) => ({
      components: s.components.map((c) => (c.id === id ? { ...c, label } : c)),
    }));
  },

  updateComponentParams: (id, patch) => {
    get().pushUndoSnapshot();
    set((s) => ({
      components: s.components.map((c) =>
        c.id === id ? { ...c, params: { ...c.params, ...patch } } : c
      ),
    }));
  },

  addWire: (fromCompId, fromPortId, toCompId, toPortId, domain, waypoints = []) => {
    const s = get();
    // Prevent duplicate exact wire
    const dup = s.wires.some(
      (w) =>
        (w.fromCompId === fromCompId && w.fromPortId === fromPortId && w.toCompId === toCompId && w.toPortId === toPortId) ||
        (w.fromCompId === toCompId && w.fromPortId === toPortId && w.toCompId === fromCompId && w.toPortId === fromPortId)
    );
    if (dup) return;
    s.pushUndoSnapshot();
    const wire: SchematicWire = {
      id: makeId('w'),
      domain,
      fromCompId,
      fromPortId,
      toCompId,
      toPortId,
      waypoints,
    };
    set({ wires: [...s.wires, wire] });
  },

  deleteWire: (id) => {
    get().pushUndoSnapshot();
    set((s) => ({
      wires: s.wires.filter((w) => w.id !== id),
      faults: s.faults.filter((f) => !(f.targetKind === 'wire' && f.targetId === id)),
      selectedWireId: s.selectedWireId === id ? null : s.selectedWireId,
    }));
  },

  setPlcProgram: (program, recordUndo = true) => {
    if (recordUndo) get().pushUndoSnapshot();
    set({ plcProgram: deepClone(program) });
  },

  toggleOscilloscopeChannel: (channelId) =>
    set((s) => ({
      oscilloscopeChannels: s.oscilloscopeChannels.map((ch) =>
        ch.id === channelId ? { ...ch, enabled: !ch.enabled } : ch
      ),
    })),

  setOscilloscopeChannels: (channels) => set({ oscilloscopeChannels: channels }),

  setOscilloscopePaused: (paused) =>
    set((s) => ({ sim: { ...s.sim, oscilloscopePaused: paused } })),

  setOscilloscopeCursors: (a, b) =>
    set((s) => ({ sim: { ...s.sim, oscilloscopeCursorA: a, oscilloscopeCursorB: b } })),

  clearOscilloscopeSamples: () =>
    set((s) => ({ sim: { ...s.sim, oscilloscopeSamples: [] } })),

  setComponentFault: (compId, faultType) => {
    if (get().exam.active) return;
    set((s) => {
      const rest = s.faults.filter((f) => !(f.targetKind === 'component' && f.targetId === compId));
      if (!faultType) return { faults: rest };
      return {
        faults: [
          ...rest,
          { id: makeId('flt'), targetKind: 'component', targetId: compId, faultType, hidden: false },
        ],
      };
    });
  },

  setWireFault: (wireId, faultType) => {
    if (get().exam.active) return;
    set((s) => {
      const rest = s.faults.filter((f) => !(f.targetKind === 'wire' && f.targetId === wireId));
      if (!faultType) return { faults: rest };
      return {
        faults: [
          ...rest,
          { id: makeId('flt'), targetKind: 'wire', targetId: wireId, faultType, hidden: false },
        ],
      };
    });
  },

  clearAllFaults: () => set({ faults: [] }),

  startExamMode: () => {
    const s = get();
    const generated = generateRandomExamFault(s.components, s.wires);
    if (!generated) {
      s.showToast('Schemat jest zbyt prosty, aby wylosować usterkę.', 'warning');
      return;
    }
    const sim = createInitialSimulationState(s.components, s.wires, s.sim.speed, s.sim.soundEnabled);
    sim.running = true;
    // Immediately run 1 step so indicators/RCD respond
    const stepped = stepSimulation(
      sim,
      s.components,
      s.wires,
      s.plcProgram,
      [generated.fault],
      s.oscilloscopeChannels,
      0.016,
      true
    );
    set({
      faults: [generated.fault],
      sim: { ...stepped.state, running: true },
      exam: {
        active: true,
        status: 'running',
        startedAtMs: Date.now(),
        elapsedSeconds: 0,
        targetFault: generated.fault,
        hintsUsed: 0,
        hintTexts: generated.hintTexts,
        attempts: 0,
        maxAttempts: 3,
        lastFeedback: 'Wstrzyknięto ukrytą awarię! Użyj Multimetru [M] / Manometru [P], a potem kliknij PPM na podejrzanym elemencie → „Zgłoś usterkę”.',
        score: null,
      },
      showExamSummaryModal: false,
    });
    s.showToast('Tryb Egzaminu aktywny! Wykryj ukrytą usterkę.', 'warning');
  },

  stopExamMode: () => {
    buzzerAudio.stop();
    set({
      faults: [],
      exam: { ...INITIAL_EXAM },
      showExamSummaryModal: false,
    });
  },

  requestExamHint: () =>
    set((s) => {
      if (!s.exam.active || s.exam.hintsUsed >= s.exam.hintTexts.length) return s;
      return {
        exam: {
          ...s.exam,
          hintsUsed: s.exam.hintsUsed + 1,
          lastFeedback: `Podpowiedź ${s.exam.hintsUsed + 1}: ${s.exam.hintTexts[s.exam.hintsUsed]}`,
        },
      };
    }),

  submitExamGuess: (targetKind, targetId, faultType) => {
    const s = get();
    const target = s.exam.targetFault;
    if (!s.exam.active || !target || s.exam.status !== 'running') return;
    const isExactMatch =
      target.targetKind === targetKind &&
      target.targetId === targetId &&
      target.faultType === faultType;
    const nextAttempts = s.exam.attempts + 1;

    if (isExactMatch) {
      const timePenalty = Math.min(40, Math.floor(s.exam.elapsedSeconds / 10));
      const hintPenalty = s.exam.hintsUsed * 15;
      const attemptPenalty = (nextAttempts - 1) * 15;
      const score = Math.max(10, 100 - timePenalty - hintPenalty - attemptPenalty);
      set({
        exam: {
          ...s.exam,
          attempts: nextAttempts,
          status: 'won',
          score,
          lastFeedback: `Brawo! Poprawnie zdiagnozowano: ${FAULT_LABELS[faultType]}.`,
        },
        showExamSummaryModal: true,
      });
    } else if (nextAttempts >= s.exam.maxAttempts) {
      set({
        exam: {
          ...s.exam,
          attempts: nextAttempts,
          status: 'failed',
          score: 0,
          lastFeedback: `Wykorzystano wszystkie próby. Prawdziwa usterka to: ${FAULT_LABELS[target.faultType]}.`,
        },
        showExamSummaryModal: true,
      });
    } else {
      const rightElement = target.targetKind === targetKind && target.targetId === targetId;
      set({
        exam: {
          ...s.exam,
          attempts: nextAttempts,
          lastFeedback: rightElement
            ? 'Dobry element, ale zły typ awarii! Sprawdź dokładnie objawy.'
            : 'To nie ten element. Wykonaj kolejne pomiary multimetrem/manometrem.',
        },
      });
    }
  },

  tickExamClock: () =>
    set((s) => {
      if (!s.exam.active || s.exam.status !== 'running') return s;
      return {
        exam: {
          ...s.exam,
          elapsedSeconds: Math.floor((Date.now() - s.exam.startedAtMs) / 1000),
        },
      };
    }),

  setMultimeterProbe: (point) =>
    set((s) => {
      if (!s.probeA) return { probeA: point, probeB: null };
      if (!s.probeB) return { probeB: point };
      return { probeA: point, probeB: null };
    }),

  clearMultimeterProbes: () => set({ probeA: null, probeB: null }),

  playSim: () =>
    set((s) => ({
      sim: { ...s.sim, running: true },
    })),

  pauseSim: () => {
    buzzerAudio.stop();
    set((s) => ({
      sim: { ...s.sim, running: false },
    }));
  },

  togglePlayPause: () => {
    if (get().sim.running) get().pauseSim();
    else get().playSim();
  },

  stepSimOnce: () => {
    const s = get();
    const res = stepSimulation(
      s.sim,
      s.components,
      s.wires,
      s.plcProgram,
      s.faults,
      s.oscilloscopeChannels,
      0.05,
      s.exam.active
    );
    if (res.trippedEvent) buzzerAudio.playTripClick();
    set({ sim: { ...res.state, running: false } });
  },

  resetSim: () => {
    buzzerAudio.stop();
    const s = get();
    const fresh = createInitialSimulationState(s.components, s.wires, s.sim.speed, s.sim.soundEnabled);
    set({ sim: fresh });
  },

  setSimSpeed: (speed) =>
    set((s) => ({ sim: { ...s.sim, speed: Math.max(0.25, Math.min(2.0, speed)) } })),

  toggleSound: () =>
    set((s) => {
      const next = !s.sim.soundEnabled;
      if (!next) buzzerAudio.stop();
      return { sim: { ...s.sim, soundEnabled: next } };
    }),

  tickSimulation: (dtSec) => {
    const s = get();
    if (!s.sim.running) return;
    const res = stepSimulation(
      s.sim,
      s.components,
      s.wires,
      s.plcProgram,
      s.faults,
      s.oscilloscopeChannels,
      dtSec,
      s.exam.active
    );
    buzzerAudio.update(res.buzzerActive, s.sim.soundEnabled, res.buzzerFreqHz);
    if (res.trippedEvent) buzzerAudio.playTripClick();
    set({ sim: { ...res.state, running: true } });
  },

  setButtonPressed: (compId, pressed) =>
    set((s) => {
      const cur = s.sim.components[compId];
      if (!cur) return s;
      return {
        sim: {
          ...s.sim,
          components: {
            ...s.sim.components,
            [compId]: { ...cur, pressed },
          },
        },
      };
    }),

  toggleEstop: (compId) =>
    set((s) => {
      const cur = s.sim.components[compId];
      if (!cur) return s;
      return {
        sim: {
          ...s.sim,
          components: {
            ...s.sim.components,
            [compId]: { ...cur, latchedOpen: !cur.latchedOpen },
          },
        },
      };
    }),

  toggleSwitchLever: (compId) =>
    set((s) => {
      const cur = s.sim.components[compId];
      if (!cur) return s;
      const nextClosed = cur.tripped ? false : !cur.switchClosed;
      const tripped = cur.tripped ? false : cur.tripped;
      return {
        sim: {
          ...s.sim,
          components: {
            ...s.sim.components,
            [compId]: {
              ...cur,
              switchClosed: cur.tripped ? true : nextClosed,
              tripped,
              tripReason: null,
            },
          },
        },
      };
    }),

  pressRcdTest: (compId) =>
    set((s) => {
      const cur = s.sim.components[compId];
      if (!cur) return s;
      return {
        sim: {
          ...s.sim,
          components: {
            ...s.sim.components,
            [compId]: { ...cur, testPressed: true },
          },
        },
      };
    }),

  resetThermalRelay: (compId) =>
    set((s) => {
      const cur = s.sim.components[compId];
      if (!cur) return s;
      return {
        sim: {
          ...s.sim,
          components: {
            ...s.sim.components,
            [compId]: { ...cur, tripped: false, tripReason: null, thermalHeat: 0 },
          },
        },
      };
    }),
}));
