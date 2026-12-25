import React from 'react';
import { ComponentRuntimeState, PlcRuntimeState, SchematicComponent } from '../../types';
import { getComponentDefinition } from '../../catalog/componentCatalog';
import { SymbolViewMode } from '../../store/useSimulatorStore';
import { PneumaticSymbol } from './PneumaticSymbols';
import { DcControlSymbol } from './DcControlSymbols';
import { AcPowerSymbol } from './AcPowerSymbols';
import { PlcSymbol } from './PlcSymbol';

interface ComponentSymbolProps {
  comp: SchematicComponent;
  runtime?: ComponentRuntimeState;
  plc: PlcRuntimeState;
  simRunning: boolean;
  simActive?: boolean;
  selected: boolean;
  interactive: boolean;
  faultVisible: boolean;
  viewMode: SymbolViewMode;
  hasActiveAlarm?: boolean;
  onButtonDown?: (id: string) => void;
  onButtonUp?: (id: string) => void;
  onToggleEstop?: (id: string) => void;
  onToggleSwitch?: (id: string) => void;
  onRcdTest?: (id: string) => void;
  onThermalReset?: (id: string) => void;
}

export const ComponentSymbol: React.FC<ComponentSymbolProps> = ({
  comp,
  runtime,
  plc,
  simRunning,
  simActive,
  selected,
  interactive,
  faultVisible,
  viewMode,
  hasActiveAlarm = false,
  onButtonDown,
  onButtonUp,
  onToggleEstop,
  onToggleSwitch,
  onRcdTest,
  onThermalReset,
}) => {
  const def = getComponentDefinition(comp.type);
  const cx = def.width / 2;
  const cy = def.height / 2;

  const commonProps = {
    comp,
    runtime,
    simRunning,
    interactive,
    viewMode,
    onButtonDown,
    onButtonUp,
    onToggleEstop,
    onToggleSwitch,
    onRcdTest,
    onThermalReset,
  };

  // Hide redundant label on components that already draw label prominently inside
  const hideOuterLabel =
    comp.type === 'dc_power_24v' ||
    comp.type === 'dc_gnd_0v' ||
    comp.type === 'dc_relay_coil' ||
    comp.type === 'dc_solenoid_coil' ||
    comp.type === 'dc_counter_coil' ||
    comp.type === 'ac_supply_3p' ||
    comp.type === 'plc_module';

  const labelPos =
    comp.type === 'pneu_cyl_double' || comp.type === 'pneu_cyl_single'
      ? { x: -10, y: 48, anchor: 'end' as const }
      : comp.type === 'dc_contact_no' ||
          comp.type === 'dc_contact_nc' ||
          comp.type === 'dc_button_no' ||
          comp.type === 'dc_button_nc' ||
          comp.type === 'dc_estop_nc' ||
          comp.type === 'dc_lamp' ||
          comp.type === 'dc_buzzer' ||
          comp.type === 'ac_mcb_1p' ||
          comp.type === 'dc_limit_no' ||
          comp.type === 'dc_limit_nc'
        ? { x: -8, y: 20, anchor: 'end' as const }
        : comp.type === 'ac_motor_3p'
          ? { x: -8, y: 60, anchor: 'end' as const }
          : comp.type === 'pneu_gauge'
            ? { x: 20, y: -4, anchor: 'middle' as const }
            : { x: -6, y: 12, anchor: 'end' as const };

  return (
    <g
      transform={`translate(${comp.x}, ${comp.y}) rotate(${comp.rotation}, ${cx}, ${cy})`}
    >
      {/* Selection box */}
      {selected && (
        <rect
          x={-6}
          y={-6}
          width={def.width + 12}
          height={def.height + 12}
          rx={6}
          fill="#0284C7"
          fillOpacity={0.07}
          stroke="#0284C7"
          strokeWidth={1.6}
          strokeDasharray="4 3"
        />
      )}

      {/* Actual domain SVG */}
      {def.category === 'pneumatic' && <PneumaticSymbol {...commonProps} />}
      {def.category === 'dc_control' && <DcControlSymbol {...commonProps} />}
      {def.category === 'ac_power' && <AcPowerSymbol {...commonProps} />}
      {def.category === 'plc' && (
        <PlcSymbol
          comp={comp}
          plc={plc}
          simRunning={simRunning}
          simActive={simActive}
          viewMode={viewMode}
          hasActiveAlarm={hasActiveAlarm}
        />
      )}

      {/* Component label */}
      {!hideOuterLabel && comp.label && (
        <text
          x={labelPos.x}
          y={labelPos.y}
          textAnchor={labelPos.anchor}
          fontSize={9.5}
          fontWeight={800}
          fill="#0F172A"
          className="font-tech"
        >
          {comp.type === 'dc_contact_no' || comp.type === 'dc_contact_nc'
            ? comp.params.linkedLabel || comp.label
            : comp.label}
        </text>
      )}

      {/* Visible fault badge (hidden in Exam mode!) */}
      {faultVisible && (
        <g transform={`translate(${def.width - 6}, -6)`}>
          <circle cx={0} cy={0} r={9} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.6} />
          <text x={0} y={3.5} textAnchor="middle" fontSize={10} fontWeight={900} fill="#FFFFFF">
            !
          </text>
        </g>
      )}
    </g>
  );
};
