import {
  ComponentRuntimeState,
  DcPotential,
  PlcRuntimeState,
  PortRuntimeState,
  SchematicComponent,
  SchematicWire,
  SimulationAlert,
  WireRuntimeState,
} from '../types';
import { createDomainUnionFind, hasFault, NetlistIndex, portKey, UnionFind } from './netlistSolver';

export interface DcSolverResult {
  energizedLabels: Set<string>;
  energizedSolenoids: Set<string>;
  shortDetected: boolean;
  alerts: SimulationAlert[];
  buzzerActive: boolean;
  buzzerFreqHz: number;
}

const LOAD_TYPES = new Set([
  'dc_relay_coil',
  'dc_timer_ton',
  'dc_timer_tof',
  'dc_counter_coil',
  'dc_solenoid_coil',
  'dc_lamp',
  'dc_buzzer',
]);

function norm(s: string | undefined): string {
  return (s ?? '').trim().toUpperCase();
}

export function solveDcControl(
  components: SchematicComponent[],
  wires: SchematicWire[],
  index: NetlistIndex,
  compStates: Record<string, ComponentRuntimeState>,
  portStates: Record<string, PortRuntimeState>,
  wireStates: Record<string, WireRuntimeState>,
  activeLimits: Set<string>,
  plc: PlcRuntimeState,
  dtMs: number,
  simTime: number,
  advanceTime: boolean
): DcSolverResult {
  const alerts: SimulationAlert[] = [];

  // Seed energized labels from current state (timers/counters retain previous tick outputs)
  const energizedLabels = new Set<string>();
  const seedLabels = () => {
    energizedLabels.clear();
    for (const c of components) {
      const st = compStates[c.id];
      const lbl = norm(c.label);
      if (!lbl) continue;
      if (c.type === 'dc_relay_coil' || c.type === 'dc_solenoid_coil') {
        if (st.energized) energizedLabels.add(lbl);
      } else if (c.type === 'dc_timer_ton' || c.type === 'dc_timer_tof') {
        if (st.timerOutput) energizedLabels.add(lbl);
      } else if (c.type === 'dc_counter_coil') {
        if (st.counterDone) energizedLabels.add(lbl);
      } else if (c.type === 'ac_thermal_relay') {
        if (st.tripped) energizedLabels.add(lbl);
      } else if (c.type === 'ac_mcb_3p' || c.type === 'ac_rcd_4p') {
        if (st.switchClosed && !st.tripped) energizedLabels.add(lbl);
      }
    }
  };

  seedLabels();

  let finalUf: UnionFind = createDomainUnionFind(wires, index, ['DC_24V']);
  let finalNetPot = new Map<string, DcPotential>();
  let shortDetected = false;
  const shortedRoots = new Set<string>();

  const runCombinationalPass = (): boolean => {
    const uf = createDomainUnionFind(wires, index, ['DC_24V']);

    // Add closed conductive switches/contacts
    for (const c of components) {
      const st = compStates[c.id];
      const welded = hasFault(index, 'component', c.id, 'welded_contact');
      const shortFault = hasFault(index, 'component', c.id, 'short_dc');

      if (shortFault) {
        if (LOAD_TYPES.has(c.type)) {
          uf.union(portKey(c.id, 'A1'), portKey(c.id, 'A2'));
          uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
        } else if (c.type.startsWith('dc_')) {
          uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
        }
      }

      if (c.type === 'dc_button_no') {
        const closed = welded || st.pressed;
        st.contactClosed = closed;
        if (closed) uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
      } else if (c.type === 'dc_button_nc') {
        const closed = welded || !st.pressed;
        st.contactClosed = closed;
        if (closed) uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
      } else if (c.type === 'dc_estop_nc') {
        const closed = welded || !st.latchedOpen;
        st.contactClosed = closed;
        if (closed) uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
      } else if (c.type === 'dc_limit_no') {
        const lbl = norm(c.params.linkedLabel || c.label);
        const active = lbl.length > 0 && activeLimits.has(lbl);
        st.pressed = active;
        const closed = welded || active;
        st.contactClosed = closed;
        if (closed) uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
      } else if (c.type === 'dc_limit_nc') {
        const lbl = norm(c.params.linkedLabel || c.label);
        const active = lbl.length > 0 && activeLimits.has(lbl);
        st.pressed = active;
        const closed = welded || !active;
        st.contactClosed = closed;
        if (closed) uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
      } else if (c.type === 'dc_contact_no') {
        const lbl = norm(c.params.linkedLabel || c.label);
        const closed = welded || (lbl.length > 0 && energizedLabels.has(lbl));
        st.contactClosed = closed;
        if (closed) uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
      } else if (c.type === 'dc_contact_nc') {
        const lbl = norm(c.params.linkedLabel || c.label);
        const closed = welded || !(lbl.length > 0 && energizedLabels.has(lbl));
        st.contactClosed = closed;
        if (closed) uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
      } else if (c.type === 'ac_mcb_1p') {
        const closed = st.switchClosed && !st.tripped;
        if (closed) uf.union(portKey(c.id, 'L_IN'), portKey(c.id, 'L_OUT'));
      } else if (c.type === 'ac_thermal_relay') {
        const closed = !st.tripped;
        if (closed) uf.union(portKey(c.id, 'AUX_95'), portKey(c.id, 'AUX_96'));
      }
    }

    // Track +24V and 0V sources
    const posRoots = new Set<string>();
    const gndRoots = new Set<string>();

    for (const c of components) {
      if (c.type === 'dc_power_24v') {
        posRoots.add(uf.find(portKey(c.id, 'OUT')));
      } else if (c.type === 'dc_gnd_0v') {
        gndRoots.add(uf.find(portKey(c.id, 'IN')));
      }
    }

    // Add PLC Q0.0..Q0.7 outputs as +24V sourcing pins when PLC is powered
    for (const c of components) {
      if (c.type === 'plc_module') {
        const pPos = uf.find(portKey(c.id, 'PWR_POS'));
        const pNeg = uf.find(portKey(c.id, 'PWR_NEG'));
        const isShortedPwr = posRoots.has(pPos) && gndRoots.has(pPos);
        const plcPowered =
          !isShortedPwr &&
          ((posRoots.has(pPos) && gndRoots.has(pNeg)) || (posRoots.has(pNeg) && gndRoots.has(pPos)));
        plc.powered = plcPowered;
        compStates[c.id].energized = plcPowered;
        if (plcPowered) {
          for (let i = 0; i < 8; i++) {
            const addr = `Q0.${i}`;
            if (plc.outputs[addr]) {
              posRoots.add(uf.find(portKey(c.id, addr)));
            }
          }
        }
      }
    }

    // Wire-level short_dc fault
    shortedRoots.clear();
    shortDetected = false;
    for (const w of wires) {
      if (w.domain === 'DC_24V' && hasFault(index, 'wire', w.id, 'short_dc')) {
        const r = uf.find(portKey(w.fromCompId, w.fromPortId));
        if (posRoots.has(r) || gndRoots.has(r)) {
          shortedRoots.add(r);
          shortDetected = true;
        }
      }
    }

    const netPot = new Map<string, DcPotential>();
    for (const r of posRoots) {
      if (gndRoots.has(r)) {
        netPot.set(r, 'SHORT');
        shortedRoots.add(r);
        shortDetected = true;
      } else if (!shortedRoots.has(r)) {
        netPot.set(r, '+24V');
      } else {
        netPot.set(r, 'SHORT');
      }
    }
    for (const r of gndRoots) {
      if (!netPot.has(r)) {
        netPot.set(r, shortedRoots.has(r) ? 'SHORT' : '0V');
      }
    }

    // Check coil / load energization
    let changed = false;
    for (const c of components) {
      if (!LOAD_TYPES.has(c.type)) continue;
      const st = compStates[c.id];
      const openFault = hasFault(index, 'component', c.id, 'open_coil');
      const shortFault = hasFault(index, 'component', c.id, 'short_dc');
      const isCoil2Pin =
        c.type === 'dc_relay_coil' ||
        c.type === 'dc_timer_ton' ||
        c.type === 'dc_timer_tof' ||
        c.type === 'dc_counter_coil' ||
        c.type === 'dc_solenoid_coil';
      const p1Key = portKey(c.id, isCoil2Pin ? 'A1' : 'T1');
      const p2Key = portKey(c.id, isCoil2Pin ? 'A2' : 'T2');
      const pot1 = netPot.get(uf.find(p1Key)) ?? 'FLOAT';
      const pot2 = netPot.get(uf.find(p2Key)) ?? 'FLOAT';

      const validVoltage =
        (pot1 === '+24V' && pot2 === '0V') || (pot1 === '0V' && pot2 === '+24V');
      const nextEnergized = validVoltage && !openFault && !shortFault;
      st.coilVoltage = validVoltage && !shortFault ? 24 : 0;
      st.shorted = shortFault || pot1 === 'SHORT' || pot2 === 'SHORT';

      if (c.type === 'dc_relay_coil' || c.type === 'dc_solenoid_coil') {
        if (st.energized !== nextEnergized) {
          st.energized = nextEnergized;
          changed = true;
        }
      } else {
        st.energized = nextEnergized;
      }
    }

    finalUf = uf;
    finalNetPot = netPot;
    if (changed) seedLabels();
    return changed;
  };

  // Settle combinational relay loops (up to 10 iterations for safe feedback chains)
  for (let iter = 0; iter < 10; iter++) {
    const changed = runCombinationalPass();
    if (!changed) break;
  }

  // Advance timers (TON/TOF) and counters (CTU) once per tick
  let timingChanged = false;
  if (advanceTime) {
    for (const c of components) {
      const st = compStates[c.id];
      if (c.type === 'dc_timer_ton') {
        const delay = Math.max(50, c.params.timerDelayMs ?? 3000);
        const prevOut = st.timerOutput;
        if (st.energized) {
          st.timerElapsedMs = Math.min(delay, st.timerElapsedMs + dtMs);
          st.timerOutput = st.timerElapsedMs >= delay;
        } else {
          st.timerElapsedMs = 0;
          st.timerOutput = false;
        }
        if (prevOut !== st.timerOutput) timingChanged = true;
      } else if (c.type === 'dc_timer_tof') {
        const delay = Math.max(50, c.params.timerDelayMs ?? 3000);
        const prevOut = st.timerOutput;
        if (st.energized) {
          st.timerElapsedMs = 0;
          st.timerOutput = true;
        } else if (st.timerOutput) {
          st.timerElapsedMs = Math.min(delay, st.timerElapsedMs + dtMs);
          if (st.timerElapsedMs >= delay) {
            st.timerOutput = false;
          }
        }
        if (prevOut !== st.timerOutput) timingChanged = true;
      } else if (c.type === 'dc_counter_coil') {
        const pv = Math.max(1, c.params.counterPreset ?? 3);
        const prevDone = st.counterDone;
        if (st.energized && !st.counterPrevIn) {
          st.counterValue += 1;
        }
        st.counterPrevIn = st.energized;
        st.counterDone = st.counterValue >= pv;
        if (prevDone !== st.counterDone) timingChanged = true;
      }
    }
  }

  if (timingChanged) {
    seedLabels();
    for (let iter = 0; iter < 6; iter++) {
      if (!runCombinationalPass()) break;
    }
  }

  // Trip any MCB 1P protecting a shorted 24V DC net
  if (shortDetected) {
    let trippedAny = false;
    for (const c of components) {
      if (c.type === 'ac_mcb_1p' && compStates[c.id].switchClosed && !compStates[c.id].tripped) {
        const rIn = finalUf.find(portKey(c.id, 'L_IN'));
        const rOut = finalUf.find(portKey(c.id, 'L_OUT'));
        if (shortedRoots.has(rIn) || shortedRoots.has(rOut)) {
          compStates[c.id].tripped = true;
          compStates[c.id].switchClosed = false;
          compStates[c.id].tripReason = 'Zwarcie +24V DC do 0V';
          trippedAny = true;
        }
      }
    }
    if (trippedAny) {
      runCombinationalPass();
    }
    alerts.push({
      id: 'dc_short_alert',
      severity: 'error',
      domain: 'DC_24V',
      message: 'Zwarcie w obwodzie sterowania +24V DC do 0V!',
      timestamp: simTime,
    });
  }

  // Read PLC physical inputs I0.0..I0.7
  for (const c of components) {
    if (c.type === 'plc_module') {
      for (let i = 0; i < 8; i++) {
        const addr = `I0.${i}`;
        const pot = finalNetPot.get(finalUf.find(portKey(c.id, addr))) ?? 'FLOAT';
        plc.inputs[addr] = plc.powered && pot === '+24V';
      }
    }
  }

  // Collect energized solenoid labels and buzzer state
  const energizedSolenoids = new Set<string>();
  let buzzerActive = false;
  let buzzerFreqHz = 780;
  for (const c of components) {
    const st = compStates[c.id];
    if (c.type === 'dc_solenoid_coil' && st.energized) {
      const lbl = norm(c.label);
      if (lbl) energizedSolenoids.add(lbl);
    }
    if (c.type === 'dc_buzzer' && st.energized) {
      buzzerActive = true;
      buzzerFreqHz = c.params.buzzerFreqHz ?? 780;
    }
  }

  // Write port & wire runtime states
  for (const [k, ps] of Object.entries(portStates)) {
    if (ps.domain !== 'DC_24V') continue;
    const pot = finalNetPot.get(finalUf.find(k)) ?? 'FLOAT';
    ps.dcPotential = pot;
    ps.energized = pot === '+24V' || pot === 'SHORT';
  }

  for (const w of wires) {
    if (w.domain !== 'DC_24V') continue;
    const ws = wireStates[w.id];
    if (!ws) continue;
    const isFaultOpen = index.openWireIds.has(w.id);
    ws.isFaultOpen = isFaultOpen;
    if (isFaultOpen) {
      ws.dcPotential = 'FLOAT';
      ws.energized = false;
      ws.isShorted = false;
    } else {
      const pot = finalNetPot.get(finalUf.find(portKey(w.fromCompId, w.fromPortId))) ?? 'FLOAT';
      ws.dcPotential = pot;
      ws.energized = pot === '+24V';
      ws.isShorted = pot === 'SHORT';
    }
  }

  return {
    energizedLabels,
    energizedSolenoids,
    shortDetected,
    alerts,
    buzzerActive,
    buzzerFreqHz,
  };
}
