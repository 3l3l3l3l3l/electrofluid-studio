export type Domain = 'PNEUMATIC' | 'DC_24V' | 'AC_POWER' | 'PE';

export type PortDirection = 'top' | 'right' | 'bottom' | 'left';

export type ComponentCategory = 'pneumatic' | 'dc_control' | 'ac_power' | 'plc';

export type ComponentType =
  // Pneumatics (ISO 1219)
  | 'pneu_source'
  | 'pneu_frl'
  | 'pneu_cyl_single'
  | 'pneu_cyl_double'
  | 'pneu_valve_32_mono'
  | 'pneu_valve_52_mono'
  | 'pneu_valve_52_bi'
  | 'pneu_valve_53_closed'
  | 'pneu_logic_and'
  | 'pneu_logic_or'
  | 'pneu_throttle'
  | 'pneu_gauge'
  // 24V DC Control (IEC 60617)
  | 'dc_power_24v'
  | 'dc_gnd_0v'
  | 'dc_button_no'
  | 'dc_button_nc'
  | 'dc_estop_nc'
  | 'dc_limit_no'
  | 'dc_limit_nc'
  | 'dc_relay_coil'
  | 'dc_contact_no'
  | 'dc_contact_nc'
  | 'dc_timer_ton'
  | 'dc_timer_tof'
  | 'dc_counter_coil'
  | 'dc_solenoid_coil'
  | 'dc_lamp'
  | 'dc_buzzer'
  // 230V/400V AC Power (IEC 60617)
  | 'ac_supply_3p'
  | 'ac_mcb_1p'
  | 'ac_mcb_3p'
  | 'ac_rcd_4p'
  | 'ac_contactor_3p'
  | 'ac_thermal_relay'
  | 'ac_motor_3p'
  // PLC
  | 'plc_module';

export type PortSubRole =
  | 'P'
  | 'A'
  | 'B'
  | 'R'
  | 'S'
  | 'PILOT_14'
  | 'PILOT_12'
  | 'IN1'
  | 'IN2'
  | 'OUT'
  | 'IN'
  | '+24V'
  | '0V'
  | 'COIL_A1'
  | 'COIL_A2'
  | 'TERM_1'
  | 'TERM_2'
  | 'L1_IN'
  | 'L2_IN'
  | 'L3_IN'
  | 'N_IN'
  | 'PE_IN'
  | 'L1_OUT'
  | 'L2_OUT'
  | 'L3_OUT'
  | 'N_OUT'
  | 'PE_OUT'
  | 'AUX_95'
  | 'AUX_96'
  | 'AUX_97'
  | 'AUX_98'
  | 'U1'
  | 'V1'
  | 'W1'
  | 'U2'
  | 'V2'
  | 'W2'
  | 'PLC_PWR_POS'
  | 'PLC_PWR_NEG'
  | 'PLC_I0'
  | 'PLC_I1'
  | 'PLC_I2'
  | 'PLC_I3'
  | 'PLC_I4'
  | 'PLC_I5'
  | 'PLC_I6'
  | 'PLC_I7'
  | 'PLC_Q0'
  | 'PLC_Q1'
  | 'PLC_Q2'
  | 'PLC_Q3'
  | 'PLC_Q4'
  | 'PLC_Q5'
  | 'PLC_Q6'
  | 'PLC_Q7';

export interface PortDefinition {
  id: string;
  label: string;
  domain: Domain;
  x: number; // local offset relative to component top-left, multiple of 20
  y: number; // local offset relative to component top-left, multiple of 20
  direction: PortDirection;
  subRole: PortSubRole;
}

export interface LimitSwitchSpec {
  id: string;
  label: string; // e.g. 'A0', 'A1'
  position: number; // 0..100 center position
  tolerance: number; // e.g. 5 => active within [pos-tol, pos+tol]
}

export type Valve32Actuation = 'manual' | 'roller' | 'solenoid';
export type Valve52Actuation = 'solenoid' | 'pneumatic';
export type LampColor = 'red' | 'green' | 'amber' | 'blue' | 'white';
export type PhaseId = 'L1' | 'L2' | 'L3';
export type ThrottleCheckDirection = 'free_a_to_b' | 'free_b_to_a' | 'both';

export interface ComponentParams {
  // Pneumatics
  sourcePressureBar?: number; // 0..8, default 6
  frlPressureBar?: number; // 0..8, default 6
  strokeSpeed?: number; // %/s at 6 bar, default 70
  limitSwitches?: LimitSwitchSpec[];
  actuation32?: Valve32Actuation;
  actuation52?: Valve52Actuation;
  solenoidLabel1?: string; // e.g. 'Y1' (extends / 14)
  solenoidLabel2?: string; // e.g. 'Y2' (retracts / 12)
  rollerLimitLabel?: string; // e.g. 'A0'
  throttlePercent?: number; // 5..100
  checkDirection?: ThrottleCheckDirection;
  // DC Control
  linkedLabel?: string; // e.g. 'K1', 'KM1', 'T1', 'F1', 'A0'
  timerDelayMs?: number; // TON/TOF ms
  counterPreset?: number; // CTU preset PV
  lampColor?: LampColor;
  latched?: boolean; // for E-Stop initial state or latching button
  buttonLatchable?: boolean;
  // AC Power
  mcbRatingA?: number; // e.g. 16
  rcdSensitivityMa?: number; // e.g. 30
  motorLoadPercent?: number; // 0..200, default 85
  motorPowerKw?: number; // e.g. 4.0
  motorRpmNominal?: number; // e.g. 1450
  motorStartupMs?: number; // ramp time ms, default 2200
  thermalCurrentLimit?: number; // % threshold, default 110
  lossPhase?: PhaseId; // phase affected by phase_loss fault
  buzzerFreqHz?: number;
  // General visual hint
  note?: string;
}

export interface SchematicComponent {
  id: string;
  type: ComponentType;
  label: string;
  x: number; // grid-aligned (multiple of 20)
  y: number; // grid-aligned (multiple of 20)
  rotation: 0 | 90 | 180 | 270;
  params: ComponentParams;
}

export interface Point {
  x: number;
  y: number;
}

export interface SchematicWire {
  id: string;
  domain: Domain;
  fromCompId: string;
  fromPortId: string;
  toCompId: string;
  toPortId: string;
  waypoints: Point[]; // optional intermediate orthogonal vertices
}

export interface ComponentDefinition {
  type: ComponentType;
  name: string;
  shortName: string;
  category: ComponentCategory;
  description: string;
  defaultLabelPrefix: string;
  width: number; // multiple of 40 so center (w/2, h/2) stays on 20px grid
  height: number; // multiple of 40
  standard: 'ISO 1219' | 'IEC 60617' | 'IEC 61131-3';
  ports: PortDefinition[];
  defaultParams: ComponentParams;
  searchTags: string[];
}

export const GRID_SIZE = 20;
