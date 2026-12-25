import {
  PlcBranch,
  PlcOutputNode,
  PlcProgram,
  PlcRuntimeState,
  PlcSeriesElement,
} from '../types';

export function createInitialPlcState(): PlcRuntimeState {
  const inputs: Record<string, boolean> = {};
  const outputs: Record<string, boolean> = {};
  const memory: Record<string, boolean> = {};
  for (let i = 0; i < 8; i++) {
    inputs[`I0.${i}`] = false;
    outputs[`Q0.${i}`] = false;
    memory[`M0.${i}`] = false;
  }
  return {
    powered: false,
    inputs,
    outputs,
    memory,
    timers: {},
    counters: {},
    nodePowerFlow: {},
    rungPowerFlow: {},
    scanTimeUs: 0,
  };
}

export function readPlcBit(plc: PlcRuntimeState, address: string): boolean {
  const addr = address.trim().toUpperCase();
  if (addr.startsWith('I')) return Boolean(plc.inputs[addr]);
  if (addr.startsWith('Q')) return Boolean(plc.outputs[addr]);
  if (addr.startsWith('M')) return Boolean(plc.memory[addr]);
  if (addr.startsWith('T')) return Boolean(plc.timers[addr]?.q);
  if (addr.startsWith('C')) return Boolean(plc.counters[addr]?.q);
  return false;
}

function writePlcBit(plc: PlcRuntimeState, address: string, value: boolean): void {
  const addr = address.trim().toUpperCase();
  if (addr.startsWith('Q')) {
    plc.outputs[addr] = value;
  } else if (addr.startsWith('M')) {
    plc.memory[addr] = value;
  }
}

function evalElement(
  el: PlcSeriesElement,
  incomingPower: boolean,
  plc: PlcRuntimeState,
  nodePowerFlow: Record<string, boolean>
): boolean {
  if (el.kind === 'NO' || el.kind === 'NC') {
    const bit = readPlcBit(plc, el.address);
    const passes = el.kind === 'NO' ? bit : !bit;
    const out = incomingPower && passes;
    nodePowerFlow[el.id] = out;
    return out;
  }

  // Parallel OR block: evaluates every branch from incomingPower
  if (el.kind === 'PARALLEL') {
    let anyTrue = false;
    for (const br of el.branches) {
      const brOut = evalBranch(br, incomingPower, plc, nodePowerFlow);
      if (brOut) anyTrue = true;
    }
    nodePowerFlow[el.id] = anyTrue;
    return anyTrue;
  }
  return incomingPower;
}

function evalBranch(
  branch: PlcBranch,
  incomingPower: boolean,
  plc: PlcRuntimeState,
  nodePowerFlow: Record<string, boolean>
): boolean {
  let power = incomingPower;
  for (const el of branch.elements) {
    power = evalElement(el, power, plc, nodePowerFlow);
  }
  nodePowerFlow[branch.id] = power;
  return power;
}

function execOutput(
  out: PlcOutputNode,
  power: boolean,
  plc: PlcRuntimeState,
  dtMs: number,
  nodePowerFlow: Record<string, boolean>
): void {
  const addr = out.address.trim().toUpperCase();
  if (out.kind === 'COIL') {
    writePlcBit(plc, addr, power);
    nodePowerFlow[out.id] = power;
  } else if (out.kind === 'SET') {
    if (power) writePlcBit(plc, addr, true);
    nodePowerFlow[out.id] = power && readPlcBit(plc, addr);
  } else if (out.kind === 'RESET') {
    if (power) {
      if (addr.startsWith('T')) {
        const tm = plc.timers[addr] ?? {
          address: addr,
          elapsedMs: 0,
          presetMs: 1000,
          q: false,
          inActive: false,
        };
        tm.elapsedMs = 0;
        tm.q = false;
        tm.inActive = false;
        plc.timers[addr] = tm;
      } else if (addr.startsWith('C')) {
        const ct = plc.counters[addr] ?? {
          address: addr,
          cv: 0,
          pv: 1,
          q: false,
          prevIn: false,
        };
        ct.cv = 0;
        ct.q = false;
        ct.prevIn = false;
        plc.counters[addr] = ct;
      } else {
        writePlcBit(plc, addr, false);
      }
    }
    nodePowerFlow[out.id] = power;
  } else if (out.kind === 'TON') {
    const pt = Math.max(50, out.presetMs ?? 1000);
    const tm = plc.timers[addr] ?? {
      address: addr,
      elapsedMs: 0,
      presetMs: pt,
      q: false,
      inActive: false,
    };
    tm.presetMs = pt;
    tm.inActive = power;
    if (power) {
      tm.elapsedMs = Math.min(pt, tm.elapsedMs + dtMs);
      tm.q = tm.elapsedMs >= pt;
    } else {
      tm.elapsedMs = 0;
      tm.q = false;
    }
    plc.timers[addr] = tm;
    nodePowerFlow[out.id] = tm.q;
  } else if (out.kind === 'CTU') {
    const pv = Math.max(1, out.presetValue ?? 1);
    const ct = plc.counters[addr] ?? {
      address: addr,
      cv: 0,
      pv,
      q: false,
      prevIn: false,
    };
    ct.pv = pv;
    if (power && !ct.prevIn) {
      ct.cv += 1;
    }
    ct.prevIn = power;
    ct.q = ct.cv >= pv;
    plc.counters[addr] = ct;
    nodePowerFlow[out.id] = ct.q;
  }
}

export function runPlcScan(
  program: PlcProgram,
  plc: PlcRuntimeState,
  dtMs: number
): boolean {
  const t0 = performance.now();
  const prevOutputs = { ...plc.outputs };

  const nodePowerFlow: Record<string, boolean> = {};
  const rungPowerFlow: Record<string, boolean> = {};

  if (!plc.powered) {
    for (let i = 0; i < 8; i++) {
      plc.outputs[`Q0.${i}`] = false;
    }
    plc.nodePowerFlow = nodePowerFlow;
    plc.rungPowerFlow = rungPowerFlow;
    plc.scanTimeUs = 0;
    return Object.keys(prevOutputs).some((k) => prevOutputs[k] !== plc.outputs[k]);
  }

  for (const rung of program.rungs) {
    const result = evalBranch(rung.input, true, plc, nodePowerFlow);
    rungPowerFlow[rung.id] = result;
    for (const out of rung.outputs) {
      execOutput(out, result, plc, dtMs, nodePowerFlow);
    }
  }

  plc.nodePowerFlow = nodePowerFlow;
  plc.rungPowerFlow = rungPowerFlow;
  plc.scanTimeUs = Math.max(1, Math.round((performance.now() - t0) * 1000));

  return Object.keys(prevOutputs).some((k) => prevOutputs[k] !== plc.outputs[k]);
}
