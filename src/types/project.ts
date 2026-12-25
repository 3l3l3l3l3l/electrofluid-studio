import { SchematicComponent, SchematicWire } from './domain';
import { PlcProgram } from './plc';
import { FaultEntry } from './fault';
import { OscilloscopeChannelConfig } from './simulation';

export type ActiveTool = 'select' | 'wire' | 'multimeter' | 'manometer';

export interface ProjectMetadata {
  name: string;
  author: string;
  date: string;
  revision: string;
  description: string;
}

export interface SchematicProject {
  version: string;
  metadata: ProjectMetadata;
  components: SchematicComponent[];
  wires: SchematicWire[];
  plcProgram: PlcProgram;
  faults: FaultEntry[];
  oscilloscopeChannels: OscilloscopeChannelConfig[];
}

export interface PresetDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  category: 'Pneumatyka' | 'Elektryka' | 'PLC';
  project: SchematicProject;
}

export interface UndoSnapshot {
  components: SchematicComponent[];
  wires: SchematicWire[];
  plcProgram: PlcProgram;
  metadata: ProjectMetadata;
}

export interface MultimeterProbePoint {
  compId: string;
  portId: string;
  label: string;
  domain: 'PNEUMATIC' | 'DC_24V' | 'AC_POWER' | 'PE';
}

export interface MultimeterReading {
  mode: 'V_AC' | 'V_DC' | 'OHM_CONT' | 'NONE';
  valueText: string;
  subText: string;
  continuous: boolean;
  isDanger: boolean;
}
