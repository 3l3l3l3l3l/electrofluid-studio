import {
  AcLabel,
  ComplexPhasor,
  ComponentRuntimeState,
  MotorStatus,
  PortRuntimeState,
  SchematicComponent,
  SchematicWire,
  SimulationAlert,
  WireRuntimeState,
} from '../types';
import { createDomainUnionFind, hasFault, NetlistIndex, portKey, UnionFind } from './netlistSolver';

const SQRT3_2 = Math.sqrt(3) / 2;

export const PHASE_PHASORS: Record<'L1' | 'L2' | 'L3' | 'N' | 'PE', ComplexPhasor> = {
  L1: { re: 1, im: 0 },
  L2: { re: -0.5, im: -SQRT3_2 },
  L3: { re: -0.5, im: SQRT3_2 },
  N: { re: 0, im: 0 },
  PE: { re: 0, im: 0 },
};

// Operator a = e^(j*120°)
const A_OP: ComplexPhasor = { re: -0.5, im: SQRT3_2 };
const A2_OP: ComplexPhasor = { re: -0.5, im: -SQRT3_2 };

function cAdd(a: ComplexPhasor, b: ComplexPhasor): ComplexPhasor {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: ComplexPhasor, b: ComplexPhasor): ComplexPhasor {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: ComplexPhasor, b: ComplexPhasor): ComplexPhasor {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function cAbs(a: ComplexPhasor): number {
  return Math.hypot(a.re, a.im);
}

export function phasorVoltageRms(a: ComplexPhasor | null, b: ComplexPhasor | null): number {
  if (!a || !b) return 0;
  return cAbs(cSub(a, b)) * 230;
}

export interface AcSolverResult {
  alerts: SimulationAlert[];
  shortDetected: boolean;
  peLeakDetected: boolean;
  trippedEvent: boolean;
}

function norm(s: string | undefined): string {
  return (s ?? '').trim().toUpperCase();
}

export function solveAcPower(
  components: SchematicComponent[],
  wires: SchematicWire[],
  index: NetlistIndex,
  compStates: Record<string, ComponentRuntimeState>,
  portStates: Record<string, PortRuntimeState>,
  wireStates: Record<string, WireRuntimeState>,
  energizedLabels: Set<string>,
  dtSec: number,
  simTime: number
): AcSolverResult {
  const alerts: SimulationAlert[] = [];
  let trippedEvent = false;
  let shortDetected = false;
  let peLeakDetected = false;

  const evaluateNet = () => {
    const uf = createDomainUnionFind(wires, index, ['AC_POWER', 'PE']);
    const phaseSets = new Map<string, Set<'L1' | 'L2' | 'L3' | 'N' | 'PE'>>();
    const addPhase = (root: string, p: 'L1' | 'L2' | 'L3' | 'N' | 'PE') => {
      let s = phaseSets.get(root);
      if (!s) {
        s = new Set();
        phaseSets.set(root, s);
      }
      s.add(p);
    };

    // Pass through closed AC switches/contactors/thermal relays (respecting phase_loss faults)
    for (const c of components) {
      const st = compStates[c.id];
      const welded = hasFault(index, 'component', c.id, 'welded_contact');
      const loss = hasFault(index, 'component', c.id, 'phase_loss');
      const lossPhase = c.params.lossPhase ?? 'L2';
      const shortFault = hasFault(index, 'component', c.id, 'short_ac');

      if (c.type === 'ac_mcb_1p') {
        const closed = welded || (st.switchClosed && !st.tripped);
        if (closed) {
          uf.union(portKey(c.id, 'L_IN'), portKey(c.id, 'L_OUT'));
        }
        if (shortFault) {
          uf.union(portKey(c.id, 'L_IN'), portKey(c.id, 'L_OUT'));
        }
      } else if (c.type === 'ac_mcb_3p') {
        const closed = welded || (st.switchClosed && !st.tripped);
        if (closed) {
          if (!loss || lossPhase !== 'L1') uf.union(portKey(c.id, 'L1_IN'), portKey(c.id, 'L1_OUT'));
          if (!loss || lossPhase !== 'L2') uf.union(portKey(c.id, 'L2_IN'), portKey(c.id, 'L2_OUT'));
          if (!loss || lossPhase !== 'L3') uf.union(portKey(c.id, 'L3_IN'), portKey(c.id, 'L3_OUT'));
        }
        if (shortFault) {
          uf.union(portKey(c.id, 'L1_OUT'), portKey(c.id, 'L2_OUT'));
        }
      } else if (c.type === 'ac_rcd_4p') {
        const closed = welded || (st.switchClosed && !st.tripped);
        if (closed) {
          if (!loss || lossPhase !== 'L1') uf.union(portKey(c.id, 'L1_IN'), portKey(c.id, 'L1_OUT'));
          if (!loss || lossPhase !== 'L2') uf.union(portKey(c.id, 'L2_IN'), portKey(c.id, 'L2_OUT'));
          if (!loss || lossPhase !== 'L3') uf.union(portKey(c.id, 'L3_IN'), portKey(c.id, 'L3_OUT'));
          uf.union(portKey(c.id, 'N_IN'), portKey(c.id, 'N_OUT'));
        }
        if (shortFault) {
          uf.union(portKey(c.id, 'L1_OUT'), portKey(c.id, 'L2_OUT'));
        }
      } else if (c.type === 'ac_contactor_3p') {
        const lbl = norm(c.label);
        const coilOn = lbl.length > 0 && energizedLabels.has(lbl);
        const closed = welded || coilOn;
        st.energized = coilOn;
        st.contactClosed = closed;
        if (closed) {
          if (!loss || lossPhase !== 'L1') uf.union(portKey(c.id, 'L1_IN'), portKey(c.id, 'L1_OUT'));
          if (!loss || lossPhase !== 'L2') uf.union(portKey(c.id, 'L2_IN'), portKey(c.id, 'L2_OUT'));
          if (!loss || lossPhase !== 'L3') uf.union(portKey(c.id, 'L3_IN'), portKey(c.id, 'L3_OUT'));
        }
        if (shortFault) {
          uf.union(portKey(c.id, 'L1_OUT'), portKey(c.id, 'L2_OUT'));
        }
      } else if (c.type === 'ac_thermal_relay') {
        // Thermal bimetal power paths remain closed even when tripped; NC 95-96 opens control coil
        if (!loss || lossPhase !== 'L1') uf.union(portKey(c.id, 'L1_IN'), portKey(c.id, 'L1_OUT'));
        if (!loss || lossPhase !== 'L2') uf.union(portKey(c.id, 'L2_IN'), portKey(c.id, 'L2_OUT'));
        if (!loss || lossPhase !== 'L3') uf.union(portKey(c.id, 'L3_IN'), portKey(c.id, 'L3_OUT'));
        if (shortFault) {
          uf.union(portKey(c.id, 'L1_OUT'), portKey(c.id, 'L2_OUT'));
        }
      }
    }

    // Seed supply phases
    for (const c of components) {
      if (c.type === 'ac_supply_3p') {
        const loss = hasFault(index, 'component', c.id, 'phase_loss');
        const lossPhase = c.params.lossPhase ?? 'L2';
        if (!loss || lossPhase !== 'L1') addPhase(uf.find(portKey(c.id, 'L1')), 'L1');
        if (!loss || lossPhase !== 'L2') addPhase(uf.find(portKey(c.id, 'L2')), 'L2');
        if (!loss || lossPhase !== 'L3') addPhase(uf.find(portKey(c.id, 'L3')), 'L3');
        addPhase(uf.find(portKey(c.id, 'N')), 'N');
        addPhase(uf.find(portKey(c.id, 'PE')), 'PE');
      }
    }

    // Classify every net
    const shortedNets = new Set<string>();
    const leakPeNets = new Set<string>();
    const netLabel = new Map<string, AcLabel>();
    const netPhasor = new Map<string, ComplexPhasor | null>();

    for (const [root, phases] of phaseSets.entries()) {
      const live: Array<'L1' | 'L2' | 'L3'> = [];
      if (phases.has('L1')) live.push('L1');
      if (phases.has('L2')) live.push('L2');
      if (phases.has('L3')) live.push('L3');
      const hasN = phases.has('N');
      const hasPE = phases.has('PE');

      if (live.length >= 2 || (live.length >= 1 && hasN)) {
        shortedNets.add(root);
        netLabel.set(root, 'SHORT');
        netPhasor.set(root, null);
      } else if (live.length === 1 && hasPE) {
        leakPeNets.add(root);
        netLabel.set(root, 'LEAK_PE');
        netPhasor.set(root, PHASE_PHASORS[live[0]]);
      } else if (live.length === 1) {
        netLabel.set(root, live[0]);
        netPhasor.set(root, PHASE_PHASORS[live[0]]);
      } else if (hasPE) {
        netLabel.set(root, 'PE');
        netPhasor.set(root, PHASE_PHASORS.PE);
      } else if (hasN) {
        netLabel.set(root, 'N');
        netPhasor.set(root, PHASE_PHASORS.N);
      }
    }

    // Detect component/wire injected pe_leakage faults on energized phases
    const leakingComponents = new Set<string>();
    for (const c of components) {
      if (hasFault(index, 'component', c.id, 'pe_leakage')) {
        const checkPorts =
          c.type === 'ac_motor_3p'
            ? ['U1', 'V1', 'W1', 'U2', 'V2', 'W2']
            : c.type === 'ac_contactor_3p' || c.type === 'ac_mcb_3p' || c.type === 'ac_thermal_relay'
              ? ['L1_OUT', 'L2_OUT', 'L3_OUT']
              : ['L_OUT'];
        const hasLive = checkPorts.some((p) => {
          const lbl = netLabel.get(uf.find(portKey(c.id, p)));
          return lbl === 'L1' || lbl === 'L2' || lbl === 'L3';
        });
        if (hasLive) {
          leakingComponents.add(c.id);
          for (const p of checkPorts) {
            const r = uf.find(portKey(c.id, p));
            const lbl = netLabel.get(r);
            if (lbl === 'L1' || lbl === 'L2' || lbl === 'L3') {
              leakPeNets.add(r);
            }
          }
        }
      }
    }

    for (const w of wires) {
      if (w.domain === 'AC_POWER' && hasFault(index, 'wire', w.id, 'pe_leakage')) {
        const r = uf.find(portKey(w.fromCompId, w.fromPortId));
        const lbl = netLabel.get(r);
        if (lbl === 'L1' || lbl === 'L2' || lbl === 'L3') {
          leakPeNets.add(r);
        }
      }
    }

    return { uf, phaseSets, shortedNets, leakPeNets, netLabel, netPhasor, leakingComponents };
  };

  let res = evaluateNet();

  // Handle RCD manual TEST button
  for (const c of components) {
    if (c.type === 'ac_rcd_4p') {
      const st = compStates[c.id];
      if (st.testPressed && st.switchClosed && !st.tripped) {
        // Test button works only if RCD receives power
        const hasPower =
          ['L1_IN', 'L2_IN', 'L3_IN'].some((p) => {
            const l = res.netLabel.get(res.uf.find(portKey(c.id, p)));
            return l === 'L1' || l === 'L2' || l === 'L3';
          });
        if (hasPower) {
          st.tripped = true;
          st.switchClosed = false;
          st.tripReason = 'Wyzwolenie przyciskiem TEST (30mA)';
          trippedEvent = true;
        }
        st.testPressed = false;
      }
    }
  }

  // Helper: trace upstream from faulted net across closed switches to find MCB / RCD feeding it
  const isUpstreamOfNet = (
    comp: SchematicComponent,
    outPorts: string[],
    targetNets: Set<string>,
    uf: UnionFind
  ): boolean => {
    // Check if any output port is directly in targetNet OR connected via closed contactor/thermal
    const visited = new Set<string>();
    const stack: string[] = [];
    for (const p of outPorts) {
      const r = uf.find(portKey(comp.id, p));
      if (targetNets.has(r)) return true;
      stack.push(r);
    }
    // Check direct downstream adjacency through closed motors (star/delta)
    while (stack.length > 0) {
      const r = stack.pop()!;
      if (visited.has(r)) continue;
      visited.add(r);
      if (targetNets.has(r)) return true;
    }
    // Also check if any component leaking PE shares phase connectivity with this RCD's outputs
    const outLabels = new Set(outPorts.map((p) => res.netLabel.get(uf.find(portKey(comp.id, p)))));
    if (outLabels.has('L1') || outLabels.has('L2') || outLabels.has('L3')) {
      return targetNets.size > 0;
    }
    return false;
  };

  if (res.leakPeNets.size > 0) {
    peLeakDetected = true;
    // Trip any closed RCD 4P supplying a live phase when PE leakage exists
    for (const c of components) {
      if (c.type === 'ac_rcd_4p') {
        const st = compStates[c.id];
        if (st.switchClosed && !st.tripped) {
          const feedsLeak = isUpstreamOfNet(
            c,
            ['L1_OUT', 'L2_OUT', 'L3_OUT'],
            res.leakPeNets,
            res.uf
          );
          if (feedsLeak) {
            st.tripped = true;
            st.switchClosed = false;
            st.tripReason = 'Upływ prądu do PE (>30mA)';
            trippedEvent = true;
          }
        }
      }
    }
    alerts.push({
      id: 'ac_pe_leak',
      severity: 'error',
      domain: 'AC_POWER',
      message: 'Wykryto upływ prądu z fazy do PE (>30 mA) — zadziałał wyłącznik RCD!',
      timestamp: simTime,
    });
  }

  if (res.shortedNets.size > 0) {
    shortDetected = true;
    for (const c of components) {
      const st = compStates[c.id];
      if (c.type === 'ac_mcb_3p' && st.switchClosed && !st.tripped) {
        const touchesShort = ['L1_OUT', 'L2_OUT', 'L3_OUT', 'L1_IN', 'L2_IN', 'L3_IN'].some((p) =>
          res.shortedNets.has(res.uf.find(portKey(c.id, p)))
        );
        if (touchesShort) {
          st.tripped = true;
          st.switchClosed = false;
          st.tripReason = 'Zwarcie międzyfazowe L-L / L-N';
          trippedEvent = true;
        }
      } else if (c.type === 'ac_mcb_1p' && st.switchClosed && !st.tripped) {
        const touchesShort = ['L_OUT', 'L_IN'].some((p) =>
          res.shortedNets.has(res.uf.find(portKey(c.id, p)))
        );
        if (touchesShort) {
          st.tripped = true;
          st.switchClosed = false;
          st.tripReason = 'Zwarcie w obwodzie 230V AC';
          trippedEvent = true;
        }
      }
    }
    alerts.push({
      id: 'ac_short',
      severity: 'error',
      domain: 'AC_POWER',
      message: 'Zwarcie międzyfazowe L-L lub L-N w obwodzie siłowym 400V AC!',
      timestamp: simTime,
    });
  }

  if (trippedEvent) {
    res = evaluateNet();
  }

  // Evaluate 3-phase induction motors (6 terminals: U1, V1, W1, U2, V2, W2 + PE)
  const overloadedMotors: Array<{ motorId: string; status: MotorStatus; heatRate: number }> = [];

  for (const c of components) {
    if (c.type !== 'ac_motor_3p') continue;
    const st = compStates[c.id];
    const hasLeak = res.leakingComponents.has(c.id);
    st.hasPeLeak = hasLeak;

    const rU1 = res.uf.find(portKey(c.id, 'U1'));
    const rV1 = res.uf.find(portKey(c.id, 'V1'));
    const rW1 = res.uf.find(portKey(c.id, 'W1'));
    const rU2 = res.uf.find(portKey(c.id, 'U2'));
    const rV2 = res.uf.find(portKey(c.id, 'V2'));
    const rW2 = res.uf.find(portKey(c.id, 'W2'));

    const lossFault = hasFault(index, 'component', c.id, 'phase_loss');
    const lossPhase = c.params.lossPhase ?? 'L2';

    const getPh = (r: string): ComplexPhasor | null => {
      const lbl = res.netLabel.get(r);
      if (lossFault && lbl === lossPhase) return null;
      return res.netPhasor.get(r) ?? null;
    };

    const pU1 = getPh(rU1);
    const pV1 = getPh(rV1);
    const pW1 = getPh(rW1);
    const lblU1 = lossFault && res.netLabel.get(rU1) === lossPhase ? 'FLOAT' : res.netLabel.get(rU1) ?? 'FLOAT';
    const lblV1 = lossFault && res.netLabel.get(rV1) === lossPhase ? 'FLOAT' : res.netLabel.get(rV1) ?? 'FLOAT';
    const lblW1 = lossFault && res.netLabel.get(rW1) === lossPhase ? 'FLOAT' : res.netLabel.get(rW1) ?? 'FLOAT';

    const isShort =
      lblU1 === 'SHORT' ||
      lblV1 === 'SHORT' ||
      lblW1 === 'SHORT' ||
      res.netLabel.get(rU2) === 'SHORT' ||
      res.netLabel.get(rV2) === 'SHORT' ||
      res.netLabel.get(rW2) === 'SHORT';

    const liveTop = [lblU1, lblV1, lblW1].filter((l) => l === 'L1' || l === 'L2' || l === 'L3');
    const distinctLiveTop = new Set(liveTop);

    // Check Star (Y) connection: U2, V2, W2 share a common net not directly tied to a live phase
    const starNet = rU2 === rV2 && rV2 === rW2;
    const starLbl = res.netLabel.get(rU2) ?? 'FLOAT';
    const starIsClean = starNet && !(starLbl === 'L1' || starLbl === 'L2' || starLbl === 'L3' || starLbl === 'SHORT');

    // Check Delta (Δ) connection: cyclic pairing between {U1,V1,W1} and {U2,V2,W2}
    const deltaForward = rU1 === rW2 && rV1 === rU2 && rW1 === rV2;
    const deltaReverse = rU1 === rV2 && rV1 === rW2 && rW1 === rU2;
    const isDeltaConn = (deltaForward || deltaReverse) && !starNet;

    let status: MotorStatus = 'STOP';
    let targetRpm = 0;
    let dir: -1 | 0 | 1 = 0;
    let windingV = 0;
    let currentPct = 0;
    const loadPct = c.params.motorLoadPercent ?? 85;
    const nomRpm = c.params.motorRpmNominal ?? 1450;

    if (isShort) {
      status = 'SHORT';
      currentPct = 400;
    } else if (hasLeak) {
      status = 'LEAK_PE';
      currentPct = 0;
    } else if (starIsClean && liveTop.length > 0) {
      if (distinctLiveTop.size === 3 && pU1 && pV1 && pW1) {
        const vs = {
          re: (pU1.re + pV1.re + pW1.re) / 3,
          im: (pU1.im + pV1.im + pW1.im) / 3,
        };
        const vu = cSub(pU1, vs);
        const vv = cSub(pV1, vs);
        const vw = cSub(pW1, vs);
        const vPos = cAdd(cAdd(vu, cMul(A_OP, vv)), cMul(A2_OP, vw));
        const vNeg = cAdd(cAdd(vu, cMul(A2_OP, vv)), cMul(A_OP, vw));
        dir = cAbs(vPos) >= cAbs(vNeg) ? 1 : -1;
        status = loadPct > 115 ? 'OVERLOAD' : 'STAR';
        targetRpm = nomRpm * 0.94;
        windingV = cAbs(vu) * 230;
        currentPct = Math.round(loadPct * 0.58);
      } else if (distinctLiveTop.size === 2) {
        status = 'PHASE_LOSS';
        targetRpm = nomRpm * 0.35;
        dir = st.motorDirection || 1;
        windingV = 200;
        currentPct = 185;
        alerts.push({
          id: `phase_loss_${c.id}`,
          severity: 'warning',
          domain: 'AC_POWER',
          message: `Zanik fazy na silniku ${c.label}! Termik nagrzewa się.`,
          timestamp: simTime,
          compId: c.id,
        });
      }
    } else if (isDeltaConn && liveTop.length > 0) {
      if (distinctLiveTop.size === 3) {
        const pU2 = getPh(rU2);
        const pV2 = getPh(rV2);
        const pW2 = getPh(rW2);
        if (pU1 && pV1 && pW1 && pU2 && pV2 && pW2) {
          const vu = cSub(pU1, pU2);
          const vv = cSub(pV1, pV2);
          const vw = cSub(pW1, pW2);
          const vPos = cAdd(cAdd(vu, cMul(A_OP, vv)), cMul(A2_OP, vw));
          const vNeg = cAdd(cAdd(vu, cMul(A2_OP, vv)), cMul(A_OP, vw));
          dir = cAbs(vPos) >= cAbs(vNeg) ? 1 : -1;
          status = loadPct > 115 ? 'OVERLOAD' : 'DELTA';
          targetRpm = nomRpm;
          windingV = cAbs(vu) * 230;
          currentPct = Math.round(loadPct);
        } else {
          status = 'PHASE_LOSS';
          targetRpm = nomRpm * 0.35;
          dir = st.motorDirection || 1;
          windingV = 230;
          currentPct = 210;
        }
      } else if (distinctLiveTop.size === 2) {
        status = 'PHASE_LOSS';
        targetRpm = nomRpm * 0.35;
        dir = st.motorDirection || 1;
        windingV = 230;
        currentPct = 210;
        alerts.push({
          id: `phase_loss_${c.id}`,
          severity: 'warning',
          domain: 'AC_POWER',
          message: `Zanik fazy na silniku ${c.label}! Grozi spalenie uzwojeń.`,
          timestamp: simTime,
          compId: c.id,
        });
      }
    } else if (distinctLiveTop.size === 2 && !starNet && rU2 !== rU1) {
      // Incomplete connection while energized
      status = 'STOP';
      currentPct = 0;
    }

    st.motorStatus = status;
    st.motorDirection = dir;
    st.motorTargetRpm = dir * targetRpm;
    st.motorVoltageUv = Math.round(windingV);
    st.motorCurrentPct = currentPct;

    // Smooth startup/coasting RPM curve
    const rampMs = Math.max(400, c.params.motorStartupMs ?? 2200);
    const maxAccel = (nomRpm / (rampMs / 1000)) * dtSec;
    const diff = st.motorTargetRpm - st.motorRpm;
    if (Math.abs(diff) <= maxAccel) {
      st.motorRpm = st.motorTargetRpm;
    } else {
      st.motorRpm += Math.sign(diff) * maxAccel * (st.motorTargetRpm === 0 ? 0.8 : 1.0);
    }

    // Visual rotation scaled gently so direction is unmistakably readable at 60 FPS
    const visualDegPerSec = (st.motorRpm / Math.max(100, nomRpm)) * 420;
    st.motorAngleDeg = (st.motorAngleDeg + visualDegPerSec * dtSec + 3600) % 360;

    // Motor temperature
    const targetTemp =
      status === 'STOP' ? 24 : status === 'PHASE_LOSS' || status === 'OVERLOAD' ? 115 : status === 'DELTA' ? 62 : 46;
    const tempRate = status === 'PHASE_LOSS' || status === 'OVERLOAD' ? 6.5 : status === 'STOP' ? 1.8 : 3.2;
    st.motorTempC += Math.sign(targetTemp - st.motorTempC) * Math.min(Math.abs(targetTemp - st.motorTempC), tempRate * dtSec);

    if (status === 'PHASE_LOSS') {
      overloadedMotors.push({ motorId: c.id, status, heatRate: 18 });
    } else if (status === 'OVERLOAD') {
      overloadedMotors.push({ motorId: c.id, status, heatRate: 15 });
    } else if (status === 'DELTA' || status === 'STAR') {
      overloadedMotors.push({ motorId: c.id, status, heatRate: -5 });
    }
  }

  // Update thermal relays (F1) — heat up on phase loss or overload, trip at 100%
  for (const c of components) {
    if (c.type !== 'ac_thermal_relay') continue;
    const st = compStates[c.id];
    const limitPct = c.params.thermalCurrentLimit ?? 110;
    // Check if any motor connected to this thermal relay is overloaded or in phase loss
    let heatRate = -8;
    const tOutRoots = new Set([
      res.uf.find(portKey(c.id, 'L1_OUT')),
      res.uf.find(portKey(c.id, 'L2_OUT')),
      res.uf.find(portKey(c.id, 'L3_OUT')),
    ]);
    for (const m of components) {
      if (m.type !== 'ac_motor_3p') continue;
      const connected =
        tOutRoots.has(res.uf.find(portKey(m.id, 'U1'))) ||
        tOutRoots.has(res.uf.find(portKey(m.id, 'V1'))) ||
        tOutRoots.has(res.uf.find(portKey(m.id, 'W1')));
      if (!connected) continue;
      const mst = compStates[m.id];
      if (mst.motorStatus === 'PHASE_LOSS') {
        heatRate = Math.max(heatRate, 20);
      } else if (mst.motorCurrentPct > limitPct) {
        heatRate = Math.max(heatRate, 16);
      } else if (mst.motorStatus === 'STAR' || mst.motorStatus === 'DELTA') {
        heatRate = Math.max(heatRate, -3);
      }
    }
    // Also detect phase loss directly passing through the thermal relay
    const phOut = ['L1_OUT', 'L2_OUT', 'L3_OUT'].map((p) => res.netLabel.get(res.uf.find(portKey(c.id, p))));
    const distinctPh = new Set(phOut.filter((l) => l === 'L1' || l === 'L2' || l === 'L3'));
    if (distinctPh.size === 2) {
      heatRate = Math.max(heatRate, 20);
    }

    if (!st.tripped) {
      st.thermalHeat = Math.max(0, Math.min(100, st.thermalHeat + heatRate * dtSec));
      if (st.thermalHeat >= 100) {
        st.tripped = true;
        st.tripReason = distinctPh.size === 2 ? 'Zadziałanie termika: zanik fazy' : 'Zadziałanie termika: przeciążenie';
        trippedEvent = true;
      }
    }
    if (st.tripped) {
      alerts.push({
        id: `thermal_trip_${c.id}`,
        severity: 'error',
        domain: 'AC_POWER',
        message: `${c.label}: ${st.tripReason ?? 'Wyzwolony przekaźnik termiczny'} — kliknij RESET na elemencie.`,
        timestamp: simTime,
        compId: c.id,
      });
    }
  }

  // Write port & wire runtime states
  for (const [k, ps] of Object.entries(portStates)) {
    if (ps.domain !== 'AC_POWER' && ps.domain !== 'PE') continue;
    const r = res.uf.find(k);
    const lbl = res.netLabel.get(r) ?? (ps.domain === 'PE' ? 'PE' : 'FLOAT');
    ps.acLabel = res.leakPeNets.has(r) ? 'LEAK_PE' : lbl;
    ps.acPhasor = res.netPhasor.get(r) ?? (ps.domain === 'PE' ? PHASE_PHASORS.PE : null);
    ps.energized = lbl === 'L1' || lbl === 'L2' || lbl === 'L3' || lbl === 'SHORT' || lbl === 'LEAK_PE';
  }

  for (const w of wires) {
    if (w.domain !== 'AC_POWER' && w.domain !== 'PE') continue;
    const ws = wireStates[w.id];
    if (!ws) continue;
    const isFaultOpen = index.openWireIds.has(w.id);
    ws.isFaultOpen = isFaultOpen;
    if (isFaultOpen) {
      ws.acLabel = 'FLOAT';
      ws.energized = false;
      ws.isShorted = false;
      ws.isLeakPe = false;
    } else {
      const r = res.uf.find(portKey(w.fromCompId, w.fromPortId));
      const lbl = res.netLabel.get(r) ?? (w.domain === 'PE' ? 'PE' : 'FLOAT');
      const isLeak = res.leakPeNets.has(r) || hasFault(index, 'wire', w.id, 'pe_leakage');
      ws.acLabel = res.shortedNets.has(r) ? 'SHORT' : isLeak ? 'LEAK_PE' : lbl;
      ws.isShorted = res.shortedNets.has(r);
      ws.isLeakPe = isLeak;
      ws.energized = lbl === 'L1' || lbl === 'L2' || lbl === 'L3';
    }
  }

  return { alerts, shortDetected, peLeakDetected, trippedEvent };
}
