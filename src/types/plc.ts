export type PlcAddressPrefix = 'I' | 'Q' | 'M' | 'T' | 'C';

export type PlcContactKind = 'NO' | 'NC';

export type PlcOutputKind = 'COIL' | 'SET' | 'RESET' | 'TON' | 'CTU';

export interface PlcContactNode {
  id: string;
  kind: PlcContactKind;
  address: string; // e.g. 'I0.0', 'Q0.0', 'M0.0', 'T0', 'C0'
}

export interface PlcParallelNode {
  id: string;
  kind: 'PARALLEL';
  branches: PlcBranch[];
}

export type PlcSeriesElement = PlcContactNode | PlcParallelNode;

export interface PlcBranch {
  id: string;
  elements: PlcSeriesElement[];
}

export interface PlcOutputNode {
  id: string;
  kind: PlcOutputKind;
  address: string; // e.g. 'Q0.0', 'M0.0', 'T0', 'C0'
  presetMs?: number; // TON preset
  presetValue?: number; // CTU preset
}

export interface PlcRung {
  id: string;
  comment: string;
  input: PlcBranch;
  outputs: PlcOutputNode[];
}

export interface PlcProgram {
  rungs: PlcRung[];
}

export interface PlcTimerState {
  address: string;
  elapsedMs: number;
  presetMs: number;
  q: boolean;
  inActive: boolean;
}

export interface PlcCounterState {
  address: string;
  cv: number;
  pv: number;
  q: boolean;
  prevIn: boolean;
}

export interface PlcRuntimeState {
  powered: boolean;
  inputs: Record<string, boolean>; // I0.0 .. I0.7
  outputs: Record<string, boolean>; // Q0.0 .. Q0.7
  memory: Record<string, boolean>; // M0.0 .. M0.7
  timers: Record<string, PlcTimerState>; // T0 .. T7
  counters: Record<string, PlcCounterState>; // C0 .. C7
  nodePowerFlow: Record<string, boolean>; // nodeId / rungId -> energized for Online Monitor
  rungPowerFlow: Record<string, boolean>;
  scanTimeUs: number;
}
