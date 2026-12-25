import {
  ComponentRuntimeState,
  PortRuntimeState,
  SchematicComponent,
  SchematicWire,
  SimulationAlert,
  WireRuntimeState,
} from '../types';
import { createDomainUnionFind, hasFault, NetlistIndex, portKey } from './netlistSolver';

export interface PneumaticSolverResult {
  activeLimitLabels: Set<string>;
  alerts: SimulationAlert[];
}

function getNetPressure(
  ufRoot: string,
  netPressure: Map<string, number>
): number {
  return netPressure.get(ufRoot) ?? 0;
}

export function solvePneumatics(
  components: SchematicComponent[],
  wires: SchematicWire[],
  index: NetlistIndex,
  compStates: Record<string, ComponentRuntimeState>,
  portStates: Record<string, PortRuntimeState>,
  wireStates: Record<string, WireRuntimeState>,
  energizedSolenoids: Set<string>,
  prevActiveLimits: Set<string>,
  dtSec: number,
  simTime: number
): PneumaticSolverResult {
  const alerts: SimulationAlert[] = [];
  const activeLimitLabels = new Set<string>();

  // Pre-compute active limits from current cylinder positions so roller valves react cleanly
  const currentLimits = new Set<string>(prevActiveLimits);
  for (const c of components) {
    if (c.type === 'pneu_cyl_double' || c.type === 'pneu_cyl_single') {
      const st = compStates[c.id];
      const limits = c.params.limitSwitches ?? [];
      for (const ls of limits) {
        if (Math.abs(st.cylinderPos - ls.position) <= ls.tolerance) {
          currentLimits.add(ls.label.trim().toUpperCase());
        } else {
          currentLimits.delete(ls.label.trim().toUpperCase());
        }
      }
    }
  }

  // Remember trapped pressures for 5/3 closed center valves and cylinders
  const prevCylPressA: Record<string, number> = {};
  const prevCylPressB: Record<string, number> = {};
  for (const c of components) {
    if (c.type === 'pneu_cyl_double' || c.type === 'pneu_cyl_single') {
      prevCylPressA[c.id] = compStates[c.id].pressureA;
      prevCylPressB[c.id] = compStates[c.id].pressureB;
    }
  }

  // Iterative fixed-point propagation (up to 6 passes handles cascaded pilot valves, FRL, AND/OR, throttles)
  let finalUf = createDomainUnionFind(wires, index, ['PNEUMATIC']);
  let finalNetPressure = new Map<string, number>();
  let finalNetFlow = new Map<string, number>();
  let finalExhaustFlow = new Map<string, number>();

  // Directed sources from FRL / Logic AND / Logic OR / Throttle updated across iterations
  const directedOutPressure = new Map<string, number>();
  const directedOutFlow = new Map<string, number>();
  const directedExhaustFlow = new Map<string, number>();

  for (let pass = 0; pass < 6; pass++) {
    const uf = createDomainUnionFind(wires, index, ['PNEUMATIC']);
    const netPressure = new Map<string, number>();
    const netFlow = new Map<string, number>();
    const exhaustFlow = new Map<string, number>();

    // Determine valve states and add conductive internal passages for this pass
    for (const c of components) {
      const st = compStates[c.id];
      const stuck = hasFault(index, 'component', c.id, 'stuck_valve');

      if (c.type === 'pneu_valve_32_mono') {
        if (!stuck) {
          const act = c.params.actuation32 ?? 'manual';
          let active = false;
          if (act === 'manual') {
            active = st.pressed;
          } else if (act === 'roller') {
            const lbl = (c.params.rollerLimitLabel ?? '').trim().toUpperCase();
            active = lbl.length > 0 && currentLimits.has(lbl);
            st.pressed = active;
          } else if (act === 'solenoid') {
            const sol = (c.params.solenoidLabel1 ?? c.label).trim().toUpperCase();
            active = energizedSolenoids.has(sol);
          }
          st.valvePos = active ? 1 : 0;
        }
        if (st.valvePos === 1) {
          uf.union(portKey(c.id, 'P'), portKey(c.id, 'A'));
        } else {
          uf.union(portKey(c.id, 'A'), portKey(c.id, 'R'));
        }
      } else if (c.type === 'pneu_valve_52_mono') {
        if (!stuck) {
          const sol = (c.params.solenoidLabel1 ?? '').trim().toUpperCase();
          const solOn = sol.length > 0 && energizedSolenoids.has(sol);
          const pilot14 = getNetPressure(finalUf.find(portKey(c.id, 'PILOT_14')), finalNetPressure);
          st.valvePos = solOn || pilot14 >= 2.0 ? 1 : 0;
        }
        if (st.valvePos === 1) {
          uf.union(portKey(c.id, 'P'), portKey(c.id, 'A'));
          uf.union(portKey(c.id, 'B'), portKey(c.id, 'S'));
        } else {
          uf.union(portKey(c.id, 'P'), portKey(c.id, 'B'));
          uf.union(portKey(c.id, 'A'), portKey(c.id, 'R'));
        }
      } else if (c.type === 'pneu_valve_52_bi') {
        if (!stuck) {
          const s1 = (c.params.solenoidLabel1 ?? '').trim().toUpperCase();
          const s2 = (c.params.solenoidLabel2 ?? '').trim().toUpperCase();
          const sig1 =
            (s1.length > 0 && energizedSolenoids.has(s1)) ||
            getNetPressure(finalUf.find(portKey(c.id, 'PILOT_14')), finalNetPressure) >= 2.0;
          const sig2 =
            (s2.length > 0 && energizedSolenoids.has(s2)) ||
            getNetPressure(finalUf.find(portKey(c.id, 'PILOT_12')), finalNetPressure) >= 2.0;
          if (sig1 && !sig2) {
            st.valvePos = 1;
          } else if (sig2 && !sig1) {
            st.valvePos = 0;
          }
          // if both or neither, bistable holds memory
        }
        if (st.valvePos === 1) {
          uf.union(portKey(c.id, 'P'), portKey(c.id, 'A'));
          uf.union(portKey(c.id, 'B'), portKey(c.id, 'S'));
        } else {
          uf.union(portKey(c.id, 'P'), portKey(c.id, 'B'));
          uf.union(portKey(c.id, 'A'), portKey(c.id, 'R'));
        }
      } else if (c.type === 'pneu_valve_53_closed') {
        if (!stuck) {
          const s1 = (c.params.solenoidLabel1 ?? '').trim().toUpperCase();
          const s2 = (c.params.solenoidLabel2 ?? '').trim().toUpperCase();
          const sig1 =
            (s1.length > 0 && energizedSolenoids.has(s1)) ||
            getNetPressure(finalUf.find(portKey(c.id, 'PILOT_14')), finalNetPressure) >= 2.0;
          const sig2 =
            (s2.length > 0 && energizedSolenoids.has(s2)) ||
            getNetPressure(finalUf.find(portKey(c.id, 'PILOT_12')), finalNetPressure) >= 2.0;
          if (sig1 && !sig2) {
            st.valvePos = 1;
          } else if (sig2 && !sig1) {
            st.valvePos = -1;
          } else {
            st.valvePos = 0;
          }
        }
        if (st.valvePos === 1) {
          uf.union(portKey(c.id, 'P'), portKey(c.id, 'A'));
          uf.union(portKey(c.id, 'B'), portKey(c.id, 'S'));
        } else if (st.valvePos === -1) {
          uf.union(portKey(c.id, 'P'), portKey(c.id, 'B'));
          uf.union(portKey(c.id, 'A'), portKey(c.id, 'R'));
        }
        // pos === 0: all ports closed / isolated
      }
    }

    // Seed pressure sources and directed outputs
    const setNetP = (key: string, bar: number, flow: number) => {
      const r = uf.find(key);
      const cur = netPressure.get(r) ?? 0;
      if (bar > cur) {
        netPressure.set(r, bar);
        netFlow.set(r, Math.min(netFlow.get(r) ?? 1, flow));
      } else if (bar === cur && bar > 0) {
        netFlow.set(r, Math.max(netFlow.get(r) ?? 0, flow));
      }
    };

    const setExhFlow = (key: string, flow: number) => {
      const r = uf.find(key);
      const cur = exhaustFlow.get(r);
      if (cur === undefined || flow < cur) {
        exhaustFlow.set(r, flow);
      }
    };

    for (const c of components) {
      if (c.type === 'pneu_source') {
        const p = Math.max(0, Math.min(8, c.params.sourcePressureBar ?? 6.0));
        setNetP(portKey(c.id, 'P'), p, 1.0);
      } else if (c.type === 'pneu_frl') {
        const outBar = directedOutPressure.get(portKey(c.id, 'OUT')) ?? 0;
        if (outBar > 0) setNetP(portKey(c.id, 'OUT'), outBar, 1.0);
      } else if (c.type === 'pneu_logic_and' || c.type === 'pneu_logic_or') {
        const outBar = directedOutPressure.get(portKey(c.id, 'OUT')) ?? 0;
        const outFl = directedOutFlow.get(portKey(c.id, 'OUT')) ?? 1.0;
        if (outBar > 0) setNetP(portKey(c.id, 'OUT'), outBar, outFl);
      } else if (c.type === 'pneu_throttle') {
        const kIn = portKey(c.id, 'IN');
        const kOut = portKey(c.id, 'OUT');
        const pOut = directedOutPressure.get(kOut) ?? 0;
        const fOut = directedOutFlow.get(kOut) ?? 1.0;
        const pIn = directedOutPressure.get(kIn) ?? 0;
        const fIn = directedOutFlow.get(kIn) ?? 1.0;
        if (pOut > 0) setNetP(kOut, pOut, fOut);
        if (pIn > 0) setNetP(kIn, pIn, fIn);
        const eOut = directedExhaustFlow.get(kOut);
        const eIn = directedExhaustFlow.get(kIn);
        if (eOut !== undefined) setExhFlow(kOut, eOut);
        if (eIn !== undefined) setExhFlow(kIn, eIn);
      } else if (
        c.type === 'pneu_valve_32_mono' ||
        c.type === 'pneu_valve_52_mono' ||
        c.type === 'pneu_valve_52_bi' ||
        c.type === 'pneu_valve_53_closed'
      ) {
        // Exhaust ports are vented to atmosphere (flow factor 1.0)
        setExhFlow(portKey(c.id, 'R'), 1.0);
        if (c.type !== 'pneu_valve_32_mono') {
          setExhFlow(portKey(c.id, 'S'), 1.0);
        }
      }
    }

    // Check if any cylinder port is sealed (e.g. behind 5/3 closed center)
    for (const c of components) {
      if (c.type === 'pneu_cyl_double') {
        const rA = uf.find(portKey(c.id, 'A'));
        const rB = uf.find(portKey(c.id, 'B'));
        // If port has no supply and no exhaust connection, retain trapped air
        if (!netPressure.has(rA) && !exhaustFlow.has(rA) && prevCylPressA[c.id] > 0.1) {
          netPressure.set(rA, prevCylPressA[c.id]);
        }
        if (!netPressure.has(rB) && !exhaustFlow.has(rB) && prevCylPressB[c.id] > 0.1) {
          netPressure.set(rB, prevCylPressB[c.id]);
        }
      }
    }

    // Compute directed component outputs for next pass
    for (const c of components) {
      if (c.type === 'pneu_frl') {
        const pIn = netPressure.get(uf.find(portKey(c.id, 'IN'))) ?? 0;
        const limit = Math.max(0, Math.min(8, c.params.frlPressureBar ?? 6.0));
        const pOut = Math.min(pIn, limit);
        directedOutPressure.set(portKey(c.id, 'OUT'), pOut);
        compStates[c.id].pressureIn = pIn;
        compStates[c.id].pressureOut = pOut;
      } else if (c.type === 'pneu_logic_and') {
        const p1 = netPressure.get(uf.find(portKey(c.id, 'IN1'))) ?? 0;
        const p2 = netPressure.get(uf.find(portKey(c.id, 'IN2'))) ?? 0;
        const f1 = netFlow.get(uf.find(portKey(c.id, 'IN1'))) ?? 1.0;
        const f2 = netFlow.get(uf.find(portKey(c.id, 'IN2'))) ?? 1.0;
        const out = p1 > 0.5 && p2 > 0.5 ? Math.min(p1, p2) : 0;
        directedOutPressure.set(portKey(c.id, 'OUT'), out);
        directedOutFlow.set(portKey(c.id, 'OUT'), Math.min(f1, f2));
        compStates[c.id].pressureIn = Math.max(p1, p2);
        compStates[c.id].pressureOut = out;
      } else if (c.type === 'pneu_logic_or') {
        const p1 = netPressure.get(uf.find(portKey(c.id, 'IN1'))) ?? 0;
        const p2 = netPressure.get(uf.find(portKey(c.id, 'IN2'))) ?? 0;
        const f1 = netFlow.get(uf.find(portKey(c.id, 'IN1'))) ?? 1.0;
        const f2 = netFlow.get(uf.find(portKey(c.id, 'IN2'))) ?? 1.0;
        const out = Math.max(p1, p2);
        directedOutPressure.set(portKey(c.id, 'OUT'), out);
        directedOutFlow.set(portKey(c.id, 'OUT'), p1 >= p2 ? f1 : f2);
        compStates[c.id].pressureIn = out;
        compStates[c.id].pressureOut = out;
      } else if (c.type === 'pneu_throttle') {
        const kIn = portKey(c.id, 'IN');
        const kOut = portKey(c.id, 'OUT');
        const pIn = netPressure.get(uf.find(kIn)) ?? 0;
        const pOut = netPressure.get(uf.find(kOut)) ?? 0;
        const fIn = netFlow.get(uf.find(kIn)) ?? 1.0;
        const fOut = netFlow.get(uf.find(kOut)) ?? 1.0;
        const eIn = exhaustFlow.get(uf.find(kIn));
        const eOut = exhaustFlow.get(uf.find(kOut));
        const tf = Math.max(0.05, Math.min(1.0, (c.params.throttlePercent ?? 60) / 100));
        const dir = c.params.checkDirection ?? 'free_a_to_b';
        // free_a_to_b: IN -> OUT is free (1.0), OUT -> IN (exhaust) is throttled (tf)
        const supplyAtoB = dir === 'both' ? tf : dir === 'free_a_to_b' ? 1.0 : tf;
        const supplyBtoA = dir === 'both' ? tf : dir === 'free_b_to_a' ? 1.0 : tf;
        directedOutPressure.set(kOut, pIn);
        directedOutFlow.set(kOut, Math.min(fIn, supplyAtoB));
        directedOutPressure.set(kIn, pOut);
        directedOutFlow.set(kIn, Math.min(fOut, supplyBtoA));
        if (eIn !== undefined) {
          directedExhaustFlow.set(kOut, Math.min(eIn, supplyBtoA));
        }
        if (eOut !== undefined) {
          directedExhaustFlow.set(kIn, Math.min(eOut, supplyAtoB));
        }
        compStates[c.id].pressureIn = Math.max(pIn, pOut);
        compStates[c.id].pressureOut = Math.max(pIn, pOut);
      }
    }

    finalUf = uf;
    finalNetPressure = netPressure;
    finalNetFlow = netFlow;
    finalExhaustFlow = exhaustFlow;
  }

  // Update port runtime states
  for (const c of components) {
    const st = compStates[c.id];
    const stuck = hasFault(index, 'component', c.id, 'stuck_valve');
    if (stuck && (c.type.startsWith('pneu_valve_'))) {
      alerts.push({
        id: `stuck_${c.id}`,
        severity: 'warning',
        domain: 'PNEUMATIC',
        message: `Zawór ${c.label} nie reaguje (zablokowany suwak)`,
        timestamp: simTime,
        compId: c.id,
      });
    }
    if (c.type === 'pneu_gauge') {
      const p = finalNetPressure.get(finalUf.find(portKey(c.id, 'P'))) ?? 0;
      st.gaugeBar = p;
      st.pressureIn = p;
    } else if (c.type === 'pneu_source') {
      st.pressureOut = Math.max(0, Math.min(8, c.params.sourcePressureBar ?? 6.0));
    } else if (c.type === 'pneu_cyl_double') {
      const rA = finalUf.find(portKey(c.id, 'A'));
      const rB = finalUf.find(portKey(c.id, 'B'));
      const pA = finalNetPressure.get(rA) ?? 0;
      const pB = finalNetPressure.get(rB) ?? 0;
      const fA = finalNetFlow.get(rA) ?? 1.0;
      const fB = finalNetFlow.get(rB) ?? 1.0;
      const eA = finalExhaustFlow.get(rA) ?? 1.0;
      const eB = finalExhaustFlow.get(rB) ?? 1.0;

      st.pressureA = pA;
      st.pressureB = pB;

      const baseSpeed = c.params.strokeSpeed ?? 70; // %/s at 6 bar
      const diff = pA - pB;
      let vel = 0;
      if (diff > 0.4) {
        // Extending: air enters A (fA) and exhausts from B (eB)
        const flowLimit = Math.min(fA, eB);
        vel = (diff / 6.0) * baseSpeed * flowLimit;
      } else if (diff < -0.4) {
        // Retracting: air enters B (fB) and exhausts from A (eA)
        const flowLimit = Math.min(fB, eA);
        vel = (diff / 6.0) * baseSpeed * flowLimit;
      }
      st.cylinderVel = vel;
      const nextPos = Math.max(0, Math.min(100, st.cylinderPos + vel * dtSec));
      st.cylinderPos = nextPos;

      const active: string[] = [];
      for (const ls of c.params.limitSwitches ?? []) {
        if (Math.abs(nextPos - ls.position) <= ls.tolerance) {
          active.push(ls.label);
          activeLimitLabels.add(ls.label.trim().toUpperCase());
        }
      }
      st.activeLimits = active;
    } else if (c.type === 'pneu_cyl_single') {
      const rA = finalUf.find(portKey(c.id, 'A'));
      const pA = finalNetPressure.get(rA) ?? 0;
      const fA = finalNetFlow.get(rA) ?? 1.0;
      const eA = finalExhaustFlow.get(rA) ?? 1.0;
      st.pressureA = pA;
      st.pressureB = 0;

      const baseSpeed = c.params.strokeSpeed ?? 75;
      let vel = 0;
      if (pA > 2.0) {
        vel = ((pA - 1.6) / 4.4) * baseSpeed * fA;
      } else if (pA < 1.5) {
        vel = -0.65 * baseSpeed * eA;
      }
      st.cylinderVel = vel;
      const nextPos = Math.max(0, Math.min(100, st.cylinderPos + vel * dtSec));
      st.cylinderPos = nextPos;

      const active: string[] = [];
      for (const ls of c.params.limitSwitches ?? []) {
        if (Math.abs(nextPos - ls.position) <= ls.tolerance) {
          active.push(ls.label);
          activeLimitLabels.add(ls.label.trim().toUpperCase());
        }
      }
      st.activeLimits = active;
    } else if (c.type.startsWith('pneu_valve_')) {
      st.pressureIn = finalNetPressure.get(finalUf.find(portKey(c.id, 'P'))) ?? 0;
      st.pressureA = finalNetPressure.get(finalUf.find(portKey(c.id, 'A'))) ?? 0;
      if (c.type !== 'pneu_valve_32_mono') {
        st.pressureB = finalNetPressure.get(finalUf.find(portKey(c.id, 'B'))) ?? 0;
      }
    }
  }

  // Write pneumatic port states & wire states
  for (const [k, ps] of Object.entries(portStates)) {
    if (ps.domain !== 'PNEUMATIC') continue;
    const r = finalUf.find(k);
    ps.pressureBar = finalNetPressure.get(r) ?? 0;
    ps.flowFactor = finalNetFlow.get(r) ?? 1.0;
    ps.exhaustFlowFactor = finalExhaustFlow.get(r) ?? 1.0;
    ps.energized = ps.pressureBar > 0.8;
  }

  for (const w of wires) {
    if (w.domain !== 'PNEUMATIC') continue;
    const ws = wireStates[w.id];
    if (!ws) continue;
    const isFaultOpen = index.openWireIds.has(w.id);
    ws.isFaultOpen = isFaultOpen;
    if (isFaultOpen) {
      ws.pressureBar = 0;
      ws.energized = false;
    } else {
      const rA = finalUf.find(portKey(w.fromCompId, w.fromPortId));
      const p = finalNetPressure.get(rA) ?? 0;
      ws.pressureBar = p;
      ws.energized = p > 0.8;
    }
  }

  return { activeLimitLabels, alerts };
}
