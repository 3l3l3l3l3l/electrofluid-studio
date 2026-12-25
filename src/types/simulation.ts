import { PlcRuntimeState } from './plc';

export interface ComplexPhasor {
  re: number; // per unit where 1.0 = 230V AC RMS line-to-neutral
  im: number;
}

export type DcPotential = '+24V' | '0V' | 'FLOAT' | 'SHORT';

export type AcLabel = 'L1' | 'L2' | 'L3' | 'N' | 'PE' | 'FLOAT' | 'SHORT' | 'LEAK_PE';

export type MotorStatus =
  | 'STOP'
  | 'STAR'
  | 'DELTA'
  | 'PHASE_LOSS'
  | 'OVERLOAD'
  | 'SHORT'
  | 'LEAK_PE';

export interface PortRuntimeState {
  key: string; // `${compId}:${portId}`
  domain: 'PNEUMATIC' | 'DC_24V' | 'AC_POWER' | 'PE';
  pressureBar: number;
  flowFactor: number; // 0..1 effective supply flow
  exhaustFlowFactor: number; // 0..1 effective exhaust flow
  dcPotential: DcPotential;
  acLabel: AcLabel;
  acPhasor: ComplexPhasor | null;
  energized: boolean;
}

export interface WireRuntimeState {
  wireId: string;
  domain: 'PNEUMATIC' | 'DC_24V' | 'AC_POWER' | 'PE';
  pressureBar: number;
  dcPotential: DcPotential;
  acLabel: AcLabel;
  energized: boolean;
  isShorted: boolean;
  isFaultOpen: boolean;
  isLeakPe: boolean;
  currentFlow: boolean;
}

export interface ComponentRuntimeState {
  compId: string;
  // Pneumatics
  cylinderPos: number; // 0..100
  cylinderVel: number; // %/s
  valvePos: -1 | 0 | 1; // 5/2: 0|1, 5/3: -1|0|1
  pressureIn: number;
  pressureOut: number;
  pressureA: number;
  pressureB: number;
  gaugeBar: number;
  activeLimits: string[]; // labels currently triggered by this cylinder
  // Controls & Switches
  pressed: boolean; // momentary button held / roller triggered
  latchedOpen: boolean; // E-Stop pushed/latched open
  contactClosed: boolean; // effective closed state (NO/NC/Button/Limit)
  energized: boolean; // coil/lamp/buzzer/contactor powered
  coilVoltage: number; // 0 or 24
  timerElapsedMs: number;
  timerOutput: boolean;
  counterValue: number;
  counterDone: boolean;
  counterPrevIn: boolean;
  // AC Power & Protection
  switchClosed: boolean; // MCB/RCD lever closed (true = ON)
  tripped: boolean;
  tripReason: string | null;
  testPressed: boolean;
  thermalHeat: number; // 0..100 %
  // Motor 3-phase
  motorStatus: MotorStatus;
  motorRpm: number;
  motorTargetRpm: number;
  motorAngleDeg: number;
  motorDirection: -1 | 0 | 1; // 1 = CW (Prawo), -1 = CCW (Lewo)
  motorTempC: number;
  motorCurrentPct: number;
  motorVoltageUv: number;
  // General flags
  shorted: boolean;
  hasPeLeak: boolean;
  faultVisible: boolean;
}

export interface SimulationAlert {
  id: string;
  severity: 'info' | 'warning' | 'error';
  domain: 'PNEUMATIC' | 'DC_24V' | 'AC_POWER' | 'PLC' | 'SYSTEM';
  message: string;
  timestamp: number;
  compId?: string;
}

export interface OscilloscopeChannelConfig {
  id: string; // unique channel id
  label: string;
  color: string;
  kind: 'cylinder' | 'coil' | 'plc_out' | 'plc_in' | 'motor_rpm' | 'pressure';
  targetId: string; // compId or PLC address like 'Q0.0'
  unit: string;
  min: number;
  max: number;
  enabled: boolean;
}

export interface OscilloscopeSample {
  time: number; // seconds
  values: Record<string, number>;
}

export interface SimulationState {
  running: boolean;
  speed: number; // 0.25 .. 2.0
  simTime: number; // seconds
  stepCount: number;
  soundEnabled: boolean;
  ports: Record<string, PortRuntimeState>;
  wires: Record<string, WireRuntimeState>;
  components: Record<string, ComponentRuntimeState>;
  activeLimitLabels: string[];
  energizedLabels: string[];
  plc: PlcRuntimeState;
  alerts: SimulationAlert[];
  oscilloscopeSamples: OscilloscopeSample[];
  oscilloscopePaused: boolean;
  oscilloscopeCursorA: number | null; // time in s
  oscilloscopeCursorB: number | null; // time in s
}
