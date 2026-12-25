import {
  ComponentRuntimeState,
  FaultEntry,
  OscilloscopeChannelConfig,
  PlcProgram,
  PortRuntimeState,
  SchematicComponent,
  SchematicWire,
  SimulationAlert,
  SimulationState,
  WireRuntimeState,
} from '../types';
import { getComponentDefinition } from '../catalog/componentCatalog';
import { buildNetlistIndex, portKey } from './netlistSolver';
import { solvePneumatics } from './pneumaticSolver';
import { createInitialPlcState, runPlcScan } from './plcSolver';
import { solveDcControl } from './dcControlSolver';
import { solveAcPower } from './acPowerSolver';

const MAX_OSC_SAMPLES = 400; // 20s at 50ms sample interval
const OSC_SAMPLE_INTERVAL = 0.05; // seconds

export function createInitialComponentRuntime(c: SchematicComponent): ComponentRuntimeState {
  return {
    compId: c.id,
    cylinderPos: 0,
    cylinderVel: 0,
    valvePos: 0,
    pressureIn: 0,
    pressureOut: 0,
    pressureA: 0,
    pressureB: 0,
    gaugeBar: 0,
    activeLimits: [],
    pressed: false,
    latchedOpen: c.type === 'dc_estop_nc' ? Boolean(c.params.latched) : false,
    contactClosed:
      c.type === 'dc_button_nc' ||
      c.type === 'dc_limit_nc' ||
      c.type === 'dc_contact_nc' ||
      (c.type === 'dc_estop_nc' && !c.params.latched),
    energized: false,
    coilVoltage: 0,
    timerElapsedMs: 0,
    timerOutput: false,
    counterValue: 0,
    counterDone: false,
    counterPrevIn: false,
    switchClosed: c.type === 'ac_mcb_1p' || c.type === 'ac_mcb_3p' || c.type === 'ac_rcd_4p',
    tripped: false,
    tripReason: null,
    testPressed: false,
    thermalHeat: 0,
    motorStatus: 'STOP',
    motorRpm: 0,
    motorTargetRpm: 0,
    motorAngleDeg: 0,
    motorDirection: 0,
    motorTempC: 24,
    motorCurrentPct: 0,
    motorVoltageUv: 0,
    shorted: false,
    hasPeLeak: false,
    faultVisible: false,
  };
}

export function createInitialSimulationState(
  components: SchematicComponent[],
  wires: SchematicWire[],
  speed = 1.0,
  soundEnabled = false
): SimulationState {
  const compStates: Record<string, ComponentRuntimeState> = {};
  const portStates: Record<string, PortRuntimeState> = {};
  const wireStates: Record<string, WireRuntimeState> = {};

  for (const c of components) {
    compStates[c.id] = createInitialComponentRuntime(c);
    const def = getComponentDefinition(c.type);
    for (const p of def.ports) {
      const k = portKey(c.id, p.id);
      portStates[k] = {
        key: k,
        domain: p.domain,
        pressureBar: 0,
        flowFactor: 1.0,
        exhaustFlowFactor: 1.0,
        dcPotential: 'FLOAT',
        acLabel: p.domain === 'PE' ? 'PE' : 'FLOAT',
        acPhasor: null,
        energized: false,
      };
    }
  }

  for (const w of wires) {
    wireStates[w.id] = {
      wireId: w.id,
      domain: w.domain,
      pressureBar: 0,
      dcPotential: 'FLOAT',
      acLabel: w.domain === 'PE' ? 'PE' : 'FLOAT',
      energized: false,
      isShorted: false,
      isFaultOpen: false,
      isLeakPe: false,
      currentFlow: false,
    };
  }

  return {
    running: false,
    speed,
    simTime: 0,
    stepCount: 0,
    soundEnabled,
    ports: portStates,
    wires: wireStates,
    components: compStates,
    activeLimitLabels: [],
    energizedLabels: [],
    plc: createInitialPlcState(),
    alerts: [],
    oscilloscopeSamples: [],
    oscilloscopePaused: false,
    oscilloscopeCursorA: null,
    oscilloscopeCursorB: null,
  };
}

export interface StepResult {
  state: SimulationState;
  buzzerActive: boolean;
  buzzerFreqHz: number;
  trippedEvent: boolean;
}

/**
 * Ensures runtime maps include any components/wires added after simulation started.
 */
function syncRuntimeMaps(
  sim: SimulationState,
  components: SchematicComponent[],
  wires: SchematicWire[]
): void {
  for (const c of components) {
    if (!sim.components[c.id]) {
      sim.components[c.id] = createInitialComponentRuntime(c);
    }
    const def = getComponentDefinition(c.type);
    for (const p of def.ports) {
      const k = portKey(c.id, p.id);
      if (!sim.ports[k]) {
        sim.ports[k] = {
          key: k,
          domain: p.domain,
          pressureBar: 0,
          flowFactor: 1.0,
          exhaustFlowFactor: 1.0,
          dcPotential: 'FLOAT',
          acLabel: p.domain === 'PE' ? 'PE' : 'FLOAT',
          acPhasor: null,
          energized: false,
        };
      }
    }
  }
  for (const w of wires) {
    if (!sim.wires[w.id]) {
      sim.wires[w.id] = {
        wireId: w.id,
        domain: w.domain,
        pressureBar: 0,
        dcPotential: 'FLOAT',
        acLabel: w.domain === 'PE' ? 'PE' : 'FLOAT',
        energized: false,
        isShorted: false,
        isFaultOpen: false,
        isLeakPe: false,
        currentFlow: false,
      };
    }
  }
}

export function stepSimulation(
  prevSim: SimulationState,
  components: SchematicComponent[],
  wires: SchematicWire[],
  plcProgram: PlcProgram,
  faults: FaultEntry[],
  oscChannels: OscilloscopeChannelConfig[],
  rawDtSec: number,
  examMode: boolean
): StepResult {
  // Clamp dt safely so physics stays rock-solid even after background tab switch
  const dtSec = Math.min(0.05, Math.max(0.001, rawDtSec)) * prevSim.speed;
  const dtMs = dtSec * 1000;
  const simTime = prevSim.simTime + dtSec;

  // Mutate shallow-copied runtime objects for high-FPS efficiency
  const compStates: Record<string, ComponentRuntimeState> = {};
  for (const [id, st] of Object.entries(prevSim.components)) {
    compStates[id] = { ...st };
  }
  const portStates: Record<string, PortRuntimeState> = {};
  for (const [k, ps] of Object.entries(prevSim.ports)) {
    portStates[k] = { ...ps };
  }
  const wireStates: Record<string, WireRuntimeState> = {};
  for (const [id, ws] of Object.entries(prevSim.wires)) {
    wireStates[id] = { ...ws };
  }
  const plc = {
    ...prevSim.plc,
    inputs: { ...prevSim.plc.inputs },
    outputs: { ...prevSim.plc.outputs },
    memory: { ...prevSim.plc.memory },
    timers: Object.fromEntries(Object.entries(prevSim.plc.timers).map(([k, v]) => [k, { ...v }])),
    counters: Object.fromEntries(Object.entries(prevSim.plc.counters).map(([k, v]) => [k, { ...v }])),
    nodePowerFlow: { ...prevSim.plc.nodePowerFlow },
    rungPowerFlow: { ...prevSim.plc.rungPowerFlow },
  };

  const nextSim: SimulationState = {
    ...prevSim,
    simTime,
    stepCount: prevSim.stepCount + 1,
    components: compStates,
    ports: portStates,
    wires: wireStates,
    plc,
  };

  syncRuntimeMaps(nextSim, components, wires);

  const index = buildNetlistIndex(components, wires, faults);
  const prevLimits = new Set(prevSim.activeLimitLabels);

  // 1. Update visible fault badges (hidden during exam mode)
  for (const c of components) {
    compStates[c.id].faultVisible = !examMode && (index.componentFaults.get(c.id)?.size ?? 0) > 0;
  }

  // 2. First DC pass (reads sensors/buttons + updates PLC power & inputs I0.0..I0.7)
  let dcRes = solveDcControl(
    components,
    wires,
    index,
    compStates,
    portStates,
    wireStates,
    prevLimits,
    plc,
    dtMs,
    simTime,
    true
  );

  // 3. Deterministic PLC scan cycle (reads I0.0..I0.7 -> runs LAD -> writes Q0.0..Q0.7)
  const plcOutputsChanged = runPlcScan(plcProgram, plc, dtMs);
  if (plcOutputsChanged) {
    dcRes = solveDcControl(
      components,
      wires,
      index,
      compStates,
      portStates,
      wireStates,
      prevLimits,
      plc,
      0,
      simTime,
      false
    );
  }

  // 4. Solve Pneumatics (updates pressure, valves, cylinder kinematics, limit switches)
  const pneuRes = solvePneumatics(
    components,
    wires,
    index,
    compStates,
    portStates,
    wireStates,
    dcRes.energizedSolenoids,
    prevLimits,
    dtSec,
    simTime
  );

  // 5. Solve 3-Phase AC Power (uses energizedLabels for KM1/KM2/KM3 contactors, handles Y/Δ, RCD, MCB, Thermal)
  const acRes = solveAcPower(
    components,
    wires,
    index,
    compStates,
    portStates,
    wireStates,
    dcRes.energizedLabels,
    dtSec,
    simTime
  );

  // Collect deduplicated alerts
  const mergedAlerts: SimulationAlert[] = [];
  const seenIds = new Set<string>();
  for (const a of [...dcRes.alerts, ...pneuRes.alerts, ...acRes.alerts]) {
    if (!seenIds.has(a.id)) {
      seenIds.add(a.id);
      mergedAlerts.push(a);
    }
  }

  // 6. Sample oscilloscope buffer every OSC_SAMPLE_INTERVAL
  let samples = prevSim.oscilloscopeSamples;
  if (!prevSim.oscilloscopePaused && oscChannels.length > 0) {
    const lastTime = samples.length > 0 ? samples[samples.length - 1].time : -1;
    if (lastTime < 0 || simTime - lastTime >= OSC_SAMPLE_INTERVAL) {
      const values: Record<string, number> = {};
      for (const ch of oscChannels) {
        if (ch.kind === 'cylinder') {
          values[ch.id] = compStates[ch.targetId]?.cylinderPos ?? 0;
        } else if (ch.kind === 'coil') {
          const st = compStates[ch.targetId];
          values[ch.id] = st ? (st.energized || st.timerOutput ? 1 : 0) : 0;
        } else if (ch.kind === 'plc_out') {
          values[ch.id] = plc.outputs[ch.targetId] ? 1 : 0;
        } else if (ch.kind === 'plc_in') {
          values[ch.id] = plc.inputs[ch.targetId] ? 1 : 0;
        } else if (ch.kind === 'motor_rpm') {
          values[ch.id] = compStates[ch.targetId]?.motorRpm ?? 0;
        } else if (ch.kind === 'pressure') {
          const st = compStates[ch.targetId];
          values[ch.id] = st ? st.gaugeBar || st.pressureA || st.pressureOut : 0;
        }
      }
      const nextSamples = [...samples, { time: simTime, values }];
      samples =
        nextSamples.length > MAX_OSC_SAMPLES
          ? nextSamples.slice(nextSamples.length - MAX_OSC_SAMPLES)
          : nextSamples;
    }
  }

  nextSim.activeLimitLabels = Array.from(pneuRes.activeLimitLabels);
  nextSim.energizedLabels = Array.from(dcRes.energizedLabels);
  nextSim.alerts = mergedAlerts;
  nextSim.oscilloscopeSamples = samples;

  return {
    state: nextSim,
    buzzerActive: dcRes.buzzerActive,
    buzzerFreqHz: dcRes.buzzerFreqHz,
    trippedEvent: acRes.trippedEvent,
  };
}
