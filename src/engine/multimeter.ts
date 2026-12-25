import {
  FaultEntry,
  MultimeterProbePoint,
  MultimeterReading,
  SchematicComponent,
  SchematicWire,
  SimulationState,
} from '../types';
import { buildNetlistIndex, createDomainUnionFind, portKey } from './netlistSolver';
import { phasorVoltageRms } from './acPowerSolver';

/**
 * Evaluates realistic multimeter readings between two clicked probe points.
 * Handles AC (~400V L-L, ~230V L-N / L-PE), DC (24V / 0V), and continuity (OL / ~0.2Ω).
 */
export function evaluateMultimeter(
  probeA: MultimeterProbePoint | null,
  probeB: MultimeterProbePoint | null,
  sim: SimulationState,
  components: SchematicComponent[],
  wires: SchematicWire[],
  faults: FaultEntry[]
): MultimeterReading {
  if (!probeA || !probeB) {
    return {
      mode: 'NONE',
      valueText: '---',
      subText: !probeA ? 'Kliknij 1. zacisk (czerwona sonda)' : 'Kliknij 2. zacisk (czarna sonda)',
      continuous: false,
      isDanger: false,
    };
  }

  const keyA = portKey(probeA.compId, probeA.portId);
  const keyB = portKey(probeB.compId, probeB.portId);
  const pA = sim.ports[keyA];
  const pB = sim.ports[keyB];

  if (!pA || !pB) {
    return { mode: 'NONE', valueText: 'ERR', subText: 'Brak danych portu', continuous: false, isDanger: false };
  }

  // Pneumatic ports can't be measured electrically
  if (pA.domain === 'PNEUMATIC' || pB.domain === 'PNEUMATIC') {
    return {
      mode: 'NONE',
      valueText: 'N/A',
      subText: 'Użyj manometru [P] dla pneumatyki',
      continuous: false,
      isDanger: false,
    };
  }

  // Same net / continuity check via active netlist
  const index = buildNetlistIndex(components, wires, faults);
  const uf = createDomainUnionFind(wires, index, ['DC_24V', 'AC_POWER', 'PE']);
  const compStates = sim.components;
  for (const c of components) {
    const st = compStates[c.id];
    if (!st) continue;
    if (c.type.startsWith('dc_button_') || c.type.startsWith('dc_limit_') || c.type.startsWith('dc_contact_') || c.type === 'dc_estop_nc') {
      if (st.contactClosed) uf.union(portKey(c.id, 'T1'), portKey(c.id, 'T2'));
    } else if (c.type === 'ac_mcb_1p') {
      if (st.switchClosed && !st.tripped) uf.union(portKey(c.id, 'L_IN'), portKey(c.id, 'L_OUT'));
    } else if (c.type === 'ac_mcb_3p' || c.type === 'ac_rcd_4p') {
      if (st.switchClosed && !st.tripped) {
        uf.union(portKey(c.id, 'L1_IN'), portKey(c.id, 'L1_OUT'));
        uf.union(portKey(c.id, 'L2_IN'), portKey(c.id, 'L2_OUT'));
        uf.union(portKey(c.id, 'L3_IN'), portKey(c.id, 'L3_OUT'));
        if (c.type === 'ac_rcd_4p') uf.union(portKey(c.id, 'N_IN'), portKey(c.id, 'N_OUT'));
      }
    } else if (c.type === 'ac_contactor_3p') {
      if (st.contactClosed) {
        uf.union(portKey(c.id, 'L1_IN'), portKey(c.id, 'L1_OUT'));
        uf.union(portKey(c.id, 'L2_IN'), portKey(c.id, 'L2_OUT'));
        uf.union(portKey(c.id, 'L3_IN'), portKey(c.id, 'L3_OUT'));
      }
    } else if (c.type === 'ac_thermal_relay') {
      uf.union(portKey(c.id, 'L1_IN'), portKey(c.id, 'L1_OUT'));
      uf.union(portKey(c.id, 'L2_IN'), portKey(c.id, 'L2_OUT'));
      uf.union(portKey(c.id, 'L3_IN'), portKey(c.id, 'L3_OUT'));
      if (!st.tripped) uf.union(portKey(c.id, 'AUX_95'), portKey(c.id, 'AUX_96'));
    }
  }
  const sameNet = uf.connected(keyA, keyB);

  // AC Power voltage measurement
  if (
    (pA.domain === 'AC_POWER' || pA.domain === 'PE') &&
    (pB.domain === 'AC_POWER' || pB.domain === 'PE')
  ) {
    if (pA.acLabel === 'SHORT' || pB.acLabel === 'SHORT') {
      return {
        mode: 'V_AC',
        valueText: 'ZWARCIE!',
        subText: `${probeA.label} ↔ ${probeB.label}`,
        continuous: true,
        isDanger: true,
      };
    }
    const vAc = phasorVoltageRms(pA.acPhasor, pB.acPhasor);
    if (vAc > 5) {
      return {
        mode: 'V_AC',
        valueText: `${vAc.toFixed(1)} V AC`,
        subText: `${pA.acLabel} ↔ ${pB.acLabel} (50 Hz)`,
        continuous: false,
        isDanger: vAc > 50,
      };
    }
    // Check if both de-energized -> show continuity test
    return {
      mode: 'OHM_CONT',
      valueText: sameNet ? '0.2 Ω' : 'OL',
      subText: sameNet
        ? `Ciągłość zachowana (${probeA.label} ↔ ${probeB.label})`
        : `Brak ciągłości / 0.0 V AC`,
      continuous: sameNet,
      isDanger: false,
    };
  }

  // DC 24V measurement
  if (pA.domain === 'DC_24V' || pB.domain === 'DC_24V') {
    const potVal = (pot: string): number | null => {
      if (pot === '+24V') return 24;
      if (pot === '0V') return 0;
      return null;
    };
    if (pA.dcPotential === 'SHORT' || pB.dcPotential === 'SHORT') {
      return {
        mode: 'V_DC',
        valueText: 'ZWARCIE!',
        subText: 'Zwarcie +24V ↔ 0V',
        continuous: true,
        isDanger: true,
      };
    }
    const v1 = potVal(pA.dcPotential);
    const v2 = potVal(pB.dcPotential);
    if (v1 !== null && v2 !== null) {
      const diff = v1 - v2;
      if (diff !== 0) {
        return {
          mode: 'V_DC',
          valueText: `${diff > 0 ? '+' : ''}${diff.toFixed(1)} V DC`,
          subText: `${pA.dcPotential} ↔ ${pB.dcPotential}`,
          continuous: false,
          isDanger: false,
        };
      }
    }
    return {
      mode: 'OHM_CONT',
      valueText: sameNet ? '0.1 Ω' : '0.0 V DC / OL',
      subText: sameNet
        ? `Ciągłość zachowana (${probeA.label} ↔ ${probeB.label})`
        : `Brak napięcia / przerwa w obwodzie`,
      continuous: sameNet,
      isDanger: false,
    };
  }

  return {
    mode: 'OHM_CONT',
    valueText: sameNet ? '0.2 Ω' : 'OL',
    subText: `${probeA.label} ↔ ${probeB.label}`,
    continuous: sameNet,
    isDanger: false,
  };
}
