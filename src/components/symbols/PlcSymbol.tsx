import React from 'react';
import { PlcRuntimeState, SchematicComponent } from '../../types';
import { SymbolViewMode } from '../../store/useSimulatorStore';

interface PlcSymbolProps {
  comp: SchematicComponent;
  plc: PlcRuntimeState;
  simRunning: boolean;
  simActive?: boolean;
  viewMode: SymbolViewMode;
  hasActiveAlarm?: boolean;
}

const TerminalScrew: React.FC<{ cx: number; cy: number }> = ({ cx, cy }) => (
  <g>
    <circle cx={cx} cy={cy} r={3.6} fill="#CBD5E1" stroke="#475569" strokeWidth={0.8} />
    <line x1={cx - 2.3} y1={cy - 1.5} x2={cx + 2.3} y2={cy + 1.5} stroke="#1E293B" strokeWidth={0.9} />
  </g>
);

export const PlcSymbol: React.FC<PlcSymbolProps> = ({
  comp,
  plc,
  simRunning,
  simActive = simRunning,
  viewMode,
  hasActiveAlarm = false,
}) => {
  const powered = simRunning && plc.powered;
  const realistic = viewMode === 'realistic';
  const isRun = powered && simActive;
  const isStop = powered && !simActive;

  if (realistic) {
    // Siemens S7-1200 inspired industrial PLC front housing
    return (
      <g>
        {/* Top power connections */}
        <line x1={60} y1={0} x2={60} y2={12} stroke={powered ? '#DC2626' : '#475569'} strokeWidth={2.4} />
        <line x1={140} y1={0} x2={140} y2={12} stroke={powered ? '#1E3A8A' : '#475569'} strokeWidth={2.4} />

        {/* DIN-rail tabs top/bottom */}
        <rect x={82} y={4} width={36} height={8} rx={1.5} fill="#475569" stroke="#1E293B" strokeWidth={1} />
        <rect x={82} y={348} width={36} height={8} rx={1.5} fill="#475569" stroke="#1E293B" strokeWidth={1} />

        {/* Dark charcoal S7-1200 main body */}
        <rect x={8} y={10} width={184} height={340} rx={5} fill="#374151" stroke="#111827" strokeWidth={2} />
        {/* Beveled front face */}
        <rect x={14} y={18} width={172} height={324} rx={3} fill="#4B5563" stroke="#1F2937" strokeWidth={1.2} />

        {/* Top dark terminal door strip (L+ / M / DI) */}
        <rect x={18} y={20} width={164} height={24} rx={2} fill="#1F2937" />
        <TerminalScrew cx={60} cy={30} />
        <TerminalScrew cx={140} cy={30} />
        <text x={60} y={42} textAnchor="middle" fontSize={6.3} fontWeight={800} fill="#FCA5A5" className="font-tech">L+ 24V</text>
        <text x={140} y={42} textAnchor="middle" fontSize={6.3} fontWeight={800} fill="#93C5FD" className="font-tech">M 0V</text>

        {/* Iconic S7-1200 brand & CPU banner strip */}
        <rect x={18} y={48} width={164} height={24} fill="#0F172A" />
        <text x={24} y={62} fontSize={8.5} fontWeight={900} fill="#14B8A6" className="font-tech">
          SIMATIC S7-1200
        </text>
        <text x={176} y={62} textAnchor="end" fontSize={7.2} fontWeight={700} fill="#CBD5E1" className="font-tech">
          {comp.label || 'PLC1'}
        </text>

        {/* Center status LED panel: RUN/STOP (green/amber), ERROR (red), MAINT */}
        <rect x={76} y={82} width={48} height={92} rx={3} fill="#1F2937" stroke="#111827" strokeWidth={1} />
        {/* RUN/STOP rectangular LED */}
        <rect
          x={84}
          y={94}
          width={10}
          height={6}
          rx={1}
          fill={isRun ? '#22C55E' : isStop ? '#FACC15' : '#374151'}
          stroke="#0F172A"
          strokeWidth={0.6}
        />
        <text x={98} y={99.5} fontSize={5.8} fontWeight={700} fill={isRun ? '#4ADE80' : isStop ? '#FACC15' : '#E5E7EB'} className="font-tech">
          {isStop ? 'STOP' : 'RUN'}
        </text>
        {/* ERROR rectangular LED */}
        <rect
          x={84}
          y={108}
          width={10}
          height={6}
          rx={1}
          fill={hasActiveAlarm ? '#EF4444' : '#374151'}
          stroke="#0F172A"
          strokeWidth={0.6}
        />
        <text x={98} y={113.5} fontSize={5.8} fontWeight={700} fill="#E5E7EB" className="font-tech">ERR</text>
        {/* MAINT LED */}
        <rect
          x={84}
          y={122}
          width={10}
          height={6}
          rx={1}
          fill="#374151"
          stroke="#0F172A"
          strokeWidth={0.6}
        />
        <text x={98} y={127.5} fontSize={5.8} fontWeight={700} fill="#9CA3AF" className="font-tech">MNT</text>
        {/* RJ45 PROFINET port */}
        <rect x={85} y={138} width={30} height={24} rx={2} fill="#0F172A" stroke="#64748B" strokeWidth={0.9} />
        <rect x={90} y={143} width={20} height={14} rx={1} fill="#1E293B" />
        <text x={100} y={168} textAnchor="middle" fontSize={5.2} fontWeight={700} fill="#94A3B8" className="font-tech">PROFINET</text>

        {/* Left recessed terminal block: DI I0.0–I0.7 */}
        <rect x={16} y={32} width={54} height={304} rx={2} fill="transparent" />
        {Array.from({ length: 8 }).map((_, i) => {
          const y = 40 + i * 40;
          const addr = `I0.${i}`;
          const on = powered && Boolean(plc.inputs[addr]);
          return (
            <g key={addr}>
              <line x1={0} y1={y} x2={16} y2={y} stroke={on ? '#DC2626' : '#475569'} strokeWidth={2.2} />
              <TerminalScrew cx={20} cy={y} />
              {/* Rectangular green S7-1200 LED */}
              <rect
                x={28}
                y={y - 3.5}
                width={9}
                height={7}
                rx={1}
                fill={on ? '#4ADE80' : '#1F2937'}
                stroke={on ? '#16A34A' : '#0F172A'}
                strokeWidth={0.7}
              />
              <text x={41} y={y + 3} fontSize={7.8} fontWeight={800} fill={on ? '#BBF7D0' : '#E5E7EB'} className="font-tech">
                {addr}
              </text>
            </g>
          );
        })}

        {/* Right recessed terminal block: DO Q0.0–Q0.7 */}
        {Array.from({ length: 8 }).map((_, i) => {
          const y = 40 + i * 40;
          const addr = `Q0.${i}`;
          const on = powered && Boolean(plc.outputs[addr]);
          return (
            <g key={addr}>
              <line x1={184} y1={y} x2={200} y2={y} stroke={on ? '#DC2626' : '#475569'} strokeWidth={2.2} />
              <text x={159} y={y + 3} textAnchor="end" fontSize={7.8} fontWeight={800} fill={on ? '#FDE68A' : '#E5E7EB'} className="font-tech">
                {addr}
              </text>
              {/* Rectangular amber/green LED */}
              <rect
                x={163}
                y={y - 3.5}
                width={9}
                height={7}
                rx={1}
                fill={on ? '#4ADE80' : '#1F2937'}
                stroke={on ? '#16A34A' : '#0F172A'}
                strokeWidth={0.7}
              />
              <TerminalScrew cx={180} cy={y} />
            </g>
          );
        })}
      </g>
    );
  }

  // Clean IEC 61131-3 Schematic PLC Block
  return (
    <g>
      <line x1={60} y1={0} x2={60} y2={10} stroke={powered ? '#DC2626' : '#475569'} strokeWidth={2.2} />
      <line x1={140} y1={0} x2={140} y2={10} stroke={powered ? '#1E3A8A' : '#475569'} strokeWidth={2.2} />

      <rect x={6} y={10} width={188} height={340} rx={5} fill="#F1F5F9" stroke="#334155" strokeWidth={2} />
      <rect x={6} y={10} width={188} height={28} rx={4} fill="#0F172A" />
      <rect x={6} y={30} width={188} height={8} fill="#0F172A" />
      <text x={16} y={28} fontSize={10} fontWeight={800} fill="#FFFFFF" className="font-tech">
        {comp.label || 'PLC1'} CPU 1212C
      </text>
      {/* Compact rectangular LEDs */}
      <rect x={128} y={20} width={8} height={6} rx={1} fill={isRun ? '#22C55E' : isStop ? '#FACC15' : '#475569'} />
      <text x={138} y={25.5} fontSize={6.5} fontWeight={700} fill={isRun ? '#4ADE80' : isStop ? '#FACC15' : '#E2E8F0'} className="font-tech">
        {isStop ? 'STOP' : 'RUN'}
      </text>
      <rect x={160} y={20} width={8} height={6} rx={1} fill={hasActiveAlarm ? '#EF4444' : '#475569'} />
      <text x={170} y={25.5} fontSize={6.5} fontWeight={700} fill="#E2E8F0" className="font-tech">ERR</text>

      <text x={60} y={48} textAnchor="middle" fontSize={7} fontWeight={800} fill="#DC2626" className="font-tech">L+ (+24V)</text>
      <text x={140} y={48} textAnchor="middle" fontSize={7} fontWeight={800} fill="#1E3A8A" className="font-tech">M (0V)</text>

      <rect x={14} y={56} width={172} height={284} rx={3} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1} />
      <line x1={100} y1={56} x2={100} y2={340} stroke="#E2E8F0" strokeWidth={1} />
      <text x={56} y={70} textAnchor="middle" fontSize={7.5} fontWeight={800} fill="#475569" className="font-tech">
        WEJŚCIA DI
      </text>
      <text x={144} y={70} textAnchor="middle" fontSize={7.5} fontWeight={800} fill="#475569" className="font-tech">
        WYJŚCIA DO
      </text>

      {Array.from({ length: 8 }).map((_, i) => {
        const y = 40 + i * 40;
        const addr = `I0.${i}`;
        const on = powered && Boolean(plc.inputs[addr]);
        return (
          <g key={addr}>
            <line x1={0} y1={y} x2={14} y2={y} stroke={on ? '#DC2626' : '#475569'} strokeWidth={2} />
            <rect x={18} y={y - 3.5} width={9} height={7} rx={1} fill={on ? '#22C55E' : '#E2E8F0'} stroke={on ? '#15803D' : '#94A3B8'} strokeWidth={1} />
            <text x={32} y={y + 3.5} fontSize={9.2} fontWeight={700} fill={on ? '#15803D' : '#334155'} className="font-tech">
              {addr}
            </text>
          </g>
        );
      })}

      {Array.from({ length: 8 }).map((_, i) => {
        const y = 40 + i * 40;
        const addr = `Q0.${i}`;
        const on = powered && Boolean(plc.outputs[addr]);
        return (
          <g key={addr}>
            <line x1={186} y1={y} x2={200} y2={y} stroke={on ? '#DC2626' : '#475569'} strokeWidth={2} />
            <text x={168} y={y + 3.5} textAnchor="end" fontSize={9.2} fontWeight={700} fill={on ? '#B45309' : '#334155'} className="font-tech">
              {addr}
            </text>
            <rect x={173} y={y - 3.5} width={9} height={7} rx={1} fill={on ? '#F59E0B' : '#E2E8F0'} stroke={on ? '#B45309' : '#94A3B8'} strokeWidth={1} />
          </g>
        );
      })}
    </g>
  );
};
