import React from 'react';
import { ComponentRuntimeState, SchematicComponent } from '../../types';
import { SymbolViewMode } from '../../store/useSimulatorStore';
import { COLORS } from '../../utils/colors';

export interface SymbolProps {
  comp: SchematicComponent;
  runtime?: ComponentRuntimeState;
  simRunning: boolean;
  interactive: boolean;
  viewMode: SymbolViewMode;
  onButtonDown?: (id: string) => void;
  onButtonUp?: (id: string) => void;
  onToggleEstop?: (id: string) => void;
  onToggleSwitch?: (id: string) => void;
  onRcdTest?: (id: string) => void;
  onThermalReset?: (id: string) => void;
}

const pneuColor = (bar: number | undefined, running: boolean) => {
  if (!running || bar === undefined) return '#334155';
  return bar > 0.9 ? COLORS.pneuHigh : COLORS.pneuLow;
};

const SPOON_TRANSITION: React.CSSProperties = {
  transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
};

/** Small crisp ISO 1219 exhaust silencer/triangle */
const ExhaustTriangle: React.FC<{ x: number; y: number; active?: boolean }> = ({ x, y, active }) => (
  <g>
    <polygon
      points={`${x},${y + 10} ${x - 5.5},${y} ${x + 5.5},${y}`}
      fill={active ? '#DBEAFE' : '#FFFFFF'}
      stroke="#0F172A"
      strokeWidth={1.3}
      strokeLinejoin="round"
    />
    <line x1={x - 3} y1={y + 4} x2={x + 3} y2={y + 4} stroke="#64748B" strokeWidth={0.9} strokeDasharray="1.5 1.2" />
  </g>
);

/** ISO 1219 blocked port 'T' mark */
const BlockedT: React.FC<{ x: number; y: number; fromTop?: boolean }> = ({ x, y, fromTop = false }) => {
  const ty = fromTop ? y + 9 : y - 9;
  return (
    <g stroke="#0F172A" strokeWidth={1.6} strokeLinecap="square">
      <line x1={x} y1={y} x2={x} y2={ty} />
      <line x1={x - 4.5} y1={ty} x2={x + 4.5} y2={ty} />
    </g>
  );
};

/** ISO 1219 zigzag spring */
function buildSpringPath(x1: number, x2: number, y: number, coils: number, amp = 5.5): string {
  const step = (x2 - x1) / (coils * 2);
  let d = `M ${x1} ${y}`;
  for (let i = 0; i < coils; i++) {
    const px = x1 + step * (i * 2 + 1);
    const nx = x1 + step * (i * 2 + 2);
    d += ` L ${px.toFixed(1)} ${(y + (i % 2 === 0 ? -amp : amp)).toFixed(1)} L ${nx.toFixed(1)} ${y}`;
  }
  return d;
}

/** Realistic solenoid coil box with diagonal slash and optional pilot triangle */
const SolenoidOperator: React.FC<{
  x: number;
  y: number;
  w?: number;
  h?: number;
  active: boolean;
  label: string;
  side: 'left' | 'right';
}> = ({ x, y, w = 22, h = 18, active, label, side }) => {
  const stroke = active ? '#DC2626' : '#0F172A';
  const fill = active ? '#FEE2E2' : '#FFFFFF';
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1.5} />
      {/* Diagonal slash = solenoid winding */}
      <line x1={x + 2} y1={y + h - 2} x2={x + w - 2} y2={y + 2} stroke={stroke} strokeWidth={1.3} />
      {/* Pilot triangle */}
      {side === 'left' ? (
        <polygon points={`${x + w - 7},${y + h - 6} ${x + w - 2},${y + h - 3} ${x + w - 7},${y + h}`} fill={active ? '#DC2626' : '#0F172A'} />
      ) : (
        <polygon points={`${x + 7},${y + h - 6} ${x + 2},${y + h - 3} ${x + 7},${y + h}`} fill={active ? '#DC2626' : '#0F172A'} />
      )}
      <text
        x={x + w / 2}
        y={y - 4}
        textAnchor="middle"
        fontSize={8.5}
        fontWeight={800}
        fill={active ? '#DC2626' : '#1E293B'}
        className="font-tech"
      >
        {label}
      </text>
    </g>
  );
};

export const PneumaticSymbol: React.FC<SymbolProps> = ({
  comp,
  runtime,
  simRunning,
  interactive,
  viewMode,
  onButtonDown,
  onButtonUp,
}) => {
  const pos = runtime?.cylinderPos ?? 0;
  const pA = runtime?.pressureA ?? 0;
  const pB = runtime?.pressureB ?? 0;
  const pIn = runtime?.pressureIn ?? 0;
  const pOut = runtime?.pressureOut ?? 0;
  const vPos = runtime?.valvePos ?? 0;
  const realistic = viewMode === 'realistic';

  switch (comp.type) {
    case 'pneu_source': {
      const bar = comp.params.sourcePressureBar ?? 6;
      const on = simRunning && bar > 0.3;
      const col = on ? COLORS.pneuHigh : '#0F172A';
      return (
        <g>
          <line x1={20} y1={0} x2={20} y2={11} stroke={col} strokeWidth={2.5} />
          <polygon
            points="20,11 7,33 33,33"
            fill={on ? '#EFF6FF' : '#FFFFFF'}
            stroke={col}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <circle cx={20} cy={25} r={2.2} fill={col} />
          <text x={20} y={44} textAnchor="middle" fontSize={8.5} fill={on ? '#1D4ED8' : '#334155'} className="font-tech font-bold">
            {bar.toFixed(1)} bar
          </text>
        </g>
      );
    }

    case 'pneu_frl': {
      const setBar = comp.params.frlPressureBar ?? 6;
      const inCol = pneuColor(pIn, simRunning);
      const outCol = pneuColor(pOut, simRunning);
      return (
        <g>
          {/* Inlet & outlet ports */}
          <line x1={0} y1={20} x2={10} y2={20} stroke={inCol} strokeWidth={2.5} />
          <line x1={70} y1={20} x2={80} y2={20} stroke={outCol} strokeWidth={2.5} />
          {/* Filter diamond (ISO 1219: horizontal dashed separator + drain dot below) */}
          <polygon points="26,4 42,20 26,36 10,20" fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.7} strokeLinejoin="round" />
          <line x1={14} y1={20} x2={38} y2={20} stroke="#0F172A" strokeWidth={1.3} strokeDasharray="3 2" />
          <line x1={26} y1={20} x2={26} y2={35} stroke="#475569" strokeWidth={0.9} />
          {/* Condensate drain dot/line */}
          <circle cx={26} cy={29} r={2} fill={simRunning && pIn > 0.5 ? '#2563EB' : '#64748B'} />
          <path d="M 22 33 L 30 33" stroke="#0F172A" strokeWidth={1} />
          {/* Regulator square */}
          <rect x={42} y={5} width={28} height={30} fill={simRunning && pOut > 0.5 ? '#EFF6FF' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.7} />
          {/* Horizontal airflow arrow inside regulator */}
          <line x1={44} y1={20} x2={68} y2={20} stroke={outCol} strokeWidth={1.6} />
          <polygon points="68,20 62,17 62,23" fill={outCol} />
          {/* Vertical spring + adjustable arrow */}
          <path d={buildSpringPath(49, 63, 12, 3, 2.5)} fill="none" stroke="#0F172A" strokeWidth={1} />
          <line x1={47} y1={28} x2={65} y2={10} stroke="#0F172A" strokeWidth={1} />
          <polygon points="66,9 61,10.5 64.5,14" fill="#0F172A" />
          {/* Pilot feedback dashed line */}
          <path d="M 66 20 L 66 32 L 56 32 L 56 27" fill="none" stroke="#475569" strokeWidth={0.9} strokeDasharray="2 1.5" />
          {/* Mini circular pressure gauge above regulator */}
          <line x1={56} y1={5} x2={56} y2={0} stroke="#0F172A" strokeWidth={1.2} />
          <circle cx={56} cy={-5} r={5.5} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.2} />
          <line x1={56} y1={-5} x2={59.5} y2={-8} stroke="#DC2626" strokeWidth={1.1} />
          <text x={40} y={47} textAnchor="middle" fontSize={8.2} fontWeight={700} fill="#334155" className="font-tech">
            FRL {setBar.toFixed(1)}b
          </text>
        </g>
      );
    }

    case 'pneu_cyl_single': {
      const limits = comp.params.limitSwitches ?? [];
      const barrelX = 12;
      const barrelW = 70;
      const barrelY = 30;
      const barrelH = 34;
      const strokePx = 40;
      const pistonW = 8;
      const pistonX = barrelX + 4 + (pos / 100) * strokePx;
      const rodLen = 68;
      const rodX = pistonX + pistonW;
      const rodEndX = rodX + rodLen;
      const fillA = simRunning && pA > 0.9 ? '#DBEAFE' : '#FFFFFF';
      const colA = pneuColor(pA, simRunning);
      const gradId = `cyl-alu-${comp.id}`;
      const rodGradId = `cyl-rod-${comp.id}`;

      return (
        <g>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="28%" stopColor="#F8FAFC" />
              <stop offset="65%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id={rodGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CBD5E1" />
              <stop offset="35%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
          </defs>

          {/* Limit switch ruler aligned to piston rod stroke */}
          <line x1={barrelX + 4} y1={14} x2={barrelX + barrelW + 30} y2={14} stroke="#94A3B8" strokeWidth={0.9} strokeDasharray="3 2" />
          {limits.map((ls) => {
            const lx = barrelX + 4 + pistonW / 2 + (ls.position / 100) * strokePx;
            const active = runtime?.activeLimits.includes(ls.label) ?? false;
            return (
              <g key={ls.id} transform={`translate(${lx}, 14)`}>
                <line x1={0} y1={0} x2={0} y2={12} stroke={active ? '#16A34A' : '#94A3B8'} strokeWidth={1} strokeDasharray="2 2" />
                <circle cx={0} cy={0} r={2.2} fill={active ? '#16A34A' : '#FFFFFF'} stroke={active ? '#15803D' : '#64748B'} strokeWidth={1.1} />
                <text x={0} y={-5} textAnchor="middle" fontSize={8} fontWeight={800} fill={active ? '#15803D' : '#334155'} className="font-tech">
                  {ls.label}
                </text>
              </g>
            );
          })}

          {realistic ? (
            <>
              {/* Realistic anodized aluminum cylinder body (single-acting) */}
              <rect x={barrelX + 5} y={barrelY + 1} width={barrelW - 10} height={barrelH - 2} fill={`url(#${gradId})`} stroke="#475569" strokeWidth={1.2} />
              {/* Longitudinal profile groove */}
              <line x1={barrelX + 8} y1={barrelY + 5} x2={barrelX + barrelW - 8} y2={barrelY + 5} stroke="#94A3B8" strokeWidth={0.9} />
              <line x1={barrelX + 8} y1={barrelY + barrelH - 5} x2={barrelX + barrelW - 8} y2={barrelY + barrelH - 5} stroke="#64748B" strokeWidth={0.9} />
              {/* Rear & front machined end-caps */}
              <rect x={barrelX} y={barrelY - 2} width={8} height={barrelH + 4} rx={1.5} fill="#64748B" stroke="#1E293B" strokeWidth={1.2} />
              <rect x={barrelX + barrelW - 8} y={barrelY - 2} width={8} height={barrelH + 4} rx={1.5} fill="#64748B" stroke="#1E293B" strokeWidth={1.2} />
              {/* Inner cutaway window showing piston + spring */}
              <rect x={barrelX + 8} y={barrelY + 8} width={barrelW - 16} height={barrelH - 16} fill="#FFFFFF" stroke="#64748B" strokeWidth={0.8} />
              <rect x={barrelX + 8} y={barrelY + 8.5} width={Math.max(0, pistonX - (barrelX + 8))} height={barrelH - 17} fill={simRunning && pA > 0.9 ? '#93C5FD' : '#F1F5F9'} opacity={0.8} />
              {/* Return spring */}
              <path d={buildSpringPath(rodX + 1, barrelX + barrelW - 9, barrelY + barrelH / 2, 7, 6.5)} fill="none" stroke="#334155" strokeWidth={1.25} strokeLinejoin="round" />
              {/* Chrome rod & clevis */}
              <rect x={rodX} y={barrelY + barrelH / 2 - 3.5} width={rodLen} height={7} fill={`url(#${rodGradId})`} stroke="#334155" strokeWidth={1.1} />
              <rect x={rodEndX - 3} y={barrelY + barrelH / 2 - 6.5} width={5} height={13} rx={1} fill="#475569" stroke="#1E293B" strokeWidth={1} />
              {/* Front brass gland bushing */}
              <rect x={barrelX + barrelW - 2} y={barrelY + barrelH / 2 - 5.5} width={4} height={11} rx={0.8} fill="#D4A373" stroke="#78350F" strokeWidth={0.8} />
              {/* Piston head */}
              <rect x={pistonX} y={barrelY + 8} width={pistonW} height={barrelH - 16} fill="#334155" stroke="#0F172A" strokeWidth={1} />
              {/* Socket cap bolts on end-caps */}
              <circle cx={barrelX + 4} cy={barrelY + 2} r={1.3} fill="#CBD5E1" stroke="#1E293B" strokeWidth={0.5} />
              <circle cx={barrelX + 4} cy={barrelY + barrelH - 2} r={1.3} fill="#CBD5E1" stroke="#1E293B" strokeWidth={0.5} />
              <circle cx={barrelX + barrelW - 4} cy={barrelY + 2} r={1.3} fill="#CBD5E1" stroke="#1E293B" strokeWidth={0.5} />
              <circle cx={barrelX + barrelW - 4} cy={barrelY + barrelH - 2} r={1.3} fill="#CBD5E1" stroke="#1E293B" strokeWidth={0.5} />
              {/* Brass push-in fitting at port A */}
              <rect x={16} y={barrelY + barrelH} width={8} height={6} rx={1} fill="#D4A373" stroke="#78350F" strokeWidth={0.8} />
              <rect x={15} y={barrelY + barrelH + 4} width={10} height={2.5} rx={0.5} fill="#2563EB" />
            </>
          ) : (
            <>
              {/* Clean crisp ISO 1219 single-acting cylinder line art */}
              <rect x={barrelX} y={barrelY} width={barrelW} height={barrelH} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.8} />
              {/* Active pressure chamber shading */}
              <rect x={barrelX + 1} y={barrelY + 1} width={Math.max(0, pistonX - (barrelX + 1))} height={barrelH - 2} fill={fillA} />
              {/* Sharp ISO zigzag return spring centered on rod */}
              <path
                d={buildSpringPath(rodX + 1, barrelX + barrelW - 2, barrelY + barrelH / 2, 7, 9.5)}
                fill="none"
                stroke="#0F172A"
                strokeWidth={1.2}
                strokeLinejoin="round"
              />
              {/* Piston head */}
              <rect x={pistonX} y={barrelY} width={pistonW} height={barrelH} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.8} />
              <line x1={pistonX + pistonW / 2} y1={barrelY} x2={pistonX + pistonW / 2} y2={barrelY + barrelH} stroke="#0F172A" strokeWidth={1.1} />
              {/* Clean white gap in front wall for rod passage */}
              <rect x={barrelX + barrelW - 2} y={barrelY + barrelH / 2 - 4} width={4} height={8} fill="#FFFFFF" />
              {/* Piston rod */}
              <rect x={rodX} y={barrelY + barrelH / 2 - 3.2} width={rodLen} height={6.4} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.6} />
              {/* Exhaust notch on front chamber */}
              <polygon points={`${barrelX + barrelW - 8},${barrelY + barrelH} ${barrelX + barrelW - 11},${barrelY + barrelH + 5} ${barrelX + barrelW - 5},${barrelY + barrelH + 5}`} fill="#FFFFFF" stroke="#475569" strokeWidth={0.9} />
            </>
          )}

          {/* Port A connection line */}
          <line x1={20} y1={barrelY + barrelH + (realistic ? 6 : 0)} x2={20} y2={80} stroke={colA} strokeWidth={2.4} />
          <text x={46} y={76} textAnchor="middle" fontSize={7.8} fontWeight={700} fill="#475569" className="font-tech">
            {Math.round(pos)}%
          </text>
        </g>
      );
    }

    case 'pneu_cyl_double': {
      const limits = comp.params.limitSwitches ?? [];
      const barrelX = 12;
      const barrelW = 96;
      const barrelY = 30;
      const barrelH = 34;
      const pistonW = 10;
      const strokePx = 68; // pistonX: 16 (0%) -> 84 (100%)
      const pistonX = barrelX + 4 + (pos / 100) * strokePx;
      const rodLen = 88; // constant physical rod length! protrudes cleanly right as piston moves
      const rodX = pistonX + pistonW;
      const rodEndX = rodX + rodLen;
      const fillA = simRunning && pA > 0.9 ? '#DBEAFE' : '#FFFFFF';
      const fillB = simRunning && pB > 0.9 ? '#DBEAFE' : '#FFFFFF';
      const colA = pneuColor(pA, simRunning);
      const colB = pneuColor(pB, simRunning);
      const gradId = `cyl2-alu-${comp.id}`;
      const rodGradId = `cyl2-rod-${comp.id}`;

      return (
        <g>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="28%" stopColor="#F8FAFC" />
              <stop offset="65%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id={rodGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CBD5E1" />
              <stop offset="35%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
          </defs>

          {/* Limit switch ruler cleanly above piston stroke range */}
          <line x1={barrelX + 4} y1={14} x2={barrelX + barrelW - 4} y2={14} stroke="#94A3B8" strokeWidth={0.9} strokeDasharray="3 2" />
          {limits.map((ls) => {
            const lx = barrelX + 4 + pistonW / 2 + (ls.position / 100) * strokePx;
            const active = runtime?.activeLimits.includes(ls.label) ?? false;
            return (
              <g key={ls.id} transform={`translate(${lx}, 14)`}>
                <line x1={0} y1={0} x2={0} y2={13} stroke={active ? '#16A34A' : '#94A3B8'} strokeWidth={1} strokeDasharray="2 2" />
                {realistic ? (
                  /* Clamped T-slot magnetic reed sensor block with LED */
                  <g transform="translate(0, 12)">
                    <rect x={-7} y={-4} width={14} height={6} rx={1.2} fill="#1E293B" stroke="#0F172A" strokeWidth={0.7} />
                    <circle cx={0} cy={-1} r={1.6} fill={active ? '#4ADE80' : '#475569'} />
                  </g>
                ) : (
                  <circle cx={0} cy={0} r={2.2} fill={active ? '#16A34A' : '#FFFFFF'} stroke={active ? '#15803D' : '#64748B'} strokeWidth={1.1} />
                )}
                <text x={0} y={-5} textAnchor="middle" fontSize={8} fontWeight={800} fill={active ? '#15803D' : '#334155'} className="font-tech">
                  {ls.label}
                </text>
              </g>
            );
          })}

          {realistic ? (
            <>
              {/* Machined anodized aluminum barrel with profile grooves */}
              <rect x={barrelX + 6} y={barrelY + 1} width={barrelW - 12} height={barrelH - 2} fill={`url(#${gradId})`} stroke="#475569" strokeWidth={1.2} />
              <line x1={barrelX + 9} y1={barrelY + 4.5} x2={barrelX + barrelW - 9} y2={barrelY + 4.5} stroke="#94A3B8" strokeWidth={0.9} />
              <line x1={barrelX + 9} y1={barrelY + barrelH - 4.5} x2={barrelX + barrelW - 9} y2={barrelY + barrelH - 4.5} stroke="#64748B" strokeWidth={0.9} />
              {/* Tie-rod caps left & right */}
              <rect x={barrelX} y={barrelY - 2} width={9} height={barrelH + 4} rx={1.5} fill="#64748B" stroke="#1E293B" strokeWidth={1.2} />
              <rect x={barrelX + barrelW - 9} y={barrelY - 2} width={9} height={barrelH + 4} rx={1.5} fill="#64748B" stroke="#1E293B" strokeWidth={1.2} />
              {/* Recessed hex cap screws */}
              <circle cx={barrelX + 4.5} cy={barrelY + 2} r={1.4} fill="#E2E8F0" stroke="#1E293B" strokeWidth={0.5} />
              <circle cx={barrelX + 4.5} cy={barrelY + barrelH - 2} r={1.4} fill="#E2E8F0" stroke="#1E293B" strokeWidth={0.5} />
              <circle cx={barrelX + barrelW - 4.5} cy={barrelY + 2} r={1.4} fill="#E2E8F0" stroke="#1E293B" strokeWidth={0.5} />
              <circle cx={barrelX + barrelW - 4.5} cy={barrelY + barrelH - 2} r={1.4} fill="#E2E8F0" stroke="#1E293B" strokeWidth={0.5} />
              {/* Cutaway inner chamber showing air flow & moving piston */}
              <rect x={barrelX + 9} y={barrelY + 8} width={barrelW - 18} height={barrelH - 16} fill="#FFFFFF" stroke="#64748B" strokeWidth={0.8} />
              <rect x={barrelX + 9} y={barrelY + 8.5} width={Math.max(0, pistonX - (barrelX + 9))} height={barrelH - 17} fill={simRunning && pA > 0.9 ? '#93C5FD' : '#F1F5F9'} opacity={0.85} />
              <rect x={rodX} y={barrelY + 8.5} width={Math.max(0, barrelX + barrelW - 9 - rodX)} height={barrelH - 17} fill={simRunning && pB > 0.9 ? '#93C5FD' : '#F1F5F9'} opacity={0.85} />
              {/* Brushed chrome piston rod */}
              <rect x={rodX} y={barrelY + barrelH / 2 - 3.6} width={rodLen} height={7.2} fill={`url(#${rodGradId})`} stroke="#334155" strokeWidth={1.1} />
              {/* Machined rod thread & clevis nut */}
              <line x1={rodEndX - 10} y1={barrelY + barrelH / 2 - 3.2} x2={rodEndX - 10} y2={barrelY + barrelH / 2 + 3.2} stroke="#64748B" strokeWidth={0.8} />
              <line x1={rodEndX - 8} y1={barrelY + barrelH / 2 - 3.2} x2={rodEndX - 8} y2={barrelY + barrelH / 2 + 3.2} stroke="#64748B" strokeWidth={0.8} />
              <rect x={rodEndX - 5} y={barrelY + barrelH / 2 - 7} width={5.5} height={14} rx={1.2} fill="#475569" stroke="#1E293B" strokeWidth={1} />
              {/* Bronze front rod gland bushing */}
              <rect x={barrelX + barrelW - 1} y={barrelY + barrelH / 2 - 6} width={4.5} height={12} rx={0.9} fill="#D4A373" stroke="#78350F" strokeWidth={0.8} />
              {/* Piston head + twin seal bands */}
              <rect x={pistonX} y={barrelY + 8} width={pistonW} height={barrelH - 16} fill="#334155" stroke="#0F172A" strokeWidth={1} />
              <rect x={pistonX + 1.5} y={barrelY + 8} width={1.8} height={barrelH - 16} fill="#0F172A" />
              <rect x={pistonX + pistonW - 3.3} y={barrelY + 8} width={1.8} height={barrelH - 16} fill="#0F172A" />
              {/* Brass Festo-style push-in fittings at A and B */}
              <rect x={16} y={barrelY + barrelH} width={8} height={6} rx={1} fill="#D4A373" stroke="#78350F" strokeWidth={0.8} />
              <rect x={15} y={barrelY + barrelH + 4} width={10} height={2.5} rx={0.5} fill="#2563EB" />
              <rect x={96} y={barrelY + barrelH} width={8} height={6} rx={1} fill="#D4A373" stroke="#78350F" strokeWidth={0.8} />
              <rect x={95} y={barrelY + barrelH + 4} width={10} height={2.5} rx={0.5} fill="#2563EB" />
            </>
          ) : (
            <>
              {/* Razor-crisp ISO 1219 / FluidSIM double-acting cylinder */}
              <rect x={barrelX} y={barrelY} width={barrelW} height={barrelH} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.8} />
              {/* Rear chamber A & rod chamber B subtle drafting fills */}
              <rect x={barrelX + 1} y={barrelY + 1} width={Math.max(0, pistonX - (barrelX + 1))} height={barrelH - 2} fill={fillA} />
              <rect x={rodX} y={barrelY + 1} width={Math.max(0, barrelX + barrelW - 1 - rodX)} height={barrelH - 2} fill={fillB} />
              {/* White opening in front end wall where rod slides through */}
              <rect x={barrelX + barrelW - 2} y={barrelY + barrelH / 2 - 4} width={4} height={8} fill="#FFFFFF" />
              {/* Piston rod with clean parallel ISO lines */}
              <rect x={rodX} y={barrelY + barrelH / 2 - 3.2} width={rodLen} height={6.4} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.6} />
              {/* Solid technical piston head (clean center line) */}
              <rect x={pistonX} y={barrelY} width={pistonW} height={barrelH} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.8} />
              <line x1={pistonX + pistonW / 2} y1={barrelY} x2={pistonX + pistonW / 2} y2={barrelY + barrelH} stroke="#0F172A" strokeWidth={1.1} />
            </>
          )}

          {/* Port A & B lines */}
          <line x1={20} y1={barrelY + barrelH + (realistic ? 6 : 0)} x2={20} y2={80} stroke={colA} strokeWidth={2.5} />
          <line x1={100} y1={barrelY + barrelH + (realistic ? 6 : 0)} x2={100} y2={80} stroke={colB} strokeWidth={2.5} />
          {/* Subtle position readout */}
          <text x={60} y={76} textAnchor="middle" fontSize={7.8} fontWeight={700} fill="#475569" className="font-tech">
            {Math.round(pos)}%
          </text>
        </g>
      );
    }

    case 'pneu_valve_32_mono': {
      const act = comp.params.actuation32 ?? 'manual';
      const isAct = vPos === 1;
      const colA = pneuColor(runtime?.pressureA, simRunning);
      const colP = pneuColor(pIn, simRunning);
      // Spool shifts +18px when active so left chamber aligns right over port manifold!
      const shiftX = isAct ? 18 : 0;
      const bodyStart = 24;
      const boxW = 36;
      const spLeft = bodyStart + shiftX; // 24 (rest) or 42 (active)
      const spRight = spLeft + boxW * 2; // 96 (rest) or 114 (active)

      return (
        <g>
          {/* Fixed outer port stubs & manifold ticks */}
          <line x1={40} y1={0} x2={40} y2={14} stroke={colA} strokeWidth={2.5} />
          <line x1={40} y1={14} x2={52} y2={20} stroke={colA} strokeWidth={2} />
          <line x1={40} y1={80} x2={40} y2={66} stroke={colP} strokeWidth={2.5} />
          <line x1={40} y1={66} x2={52} y2={60} stroke={colP} strokeWidth={2} />
          <line x1={80} y1={80} x2={80} y2={66} stroke="#64748B" strokeWidth={2} />
          <line x1={80} y1={66} x2={68} y2={60} stroke="#64748B" strokeWidth={1.8} />
          {/* ISO exhaust silencer on port 3 (R) */}
          <ExhaustTriangle x={80} y={66} />

          {/* Subtle stationary active-window guide */}
          <rect x={42} y={19} width={36} height={42} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1} strokeDasharray="2 2" />

          {/* Sliding 2-position spool */}
          <g style={{ transform: `translateX(${shiftX}px)`, ...SPOON_TRANSITION }}>
            {/* Left square (active: 1->2, 3 blocked) */}
            <rect x={24} y={20} width={boxW} height={40} fill={isAct ? '#DBEAFE' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.8} />
            <line x1={35} y1={60} x2={35} y2={23} stroke={isAct ? COLORS.pneuHigh : '#0F172A'} strokeWidth={1.8} />
            <polygon points="35,21 31.5,28 38.5,28" fill={isAct ? COLORS.pneuHigh : '#0F172A'} />
            <BlockedT x={49} y={60} />

            {/* Right square (rest: 2->3, 1 blocked) */}
            <rect x={60} y={20} width={boxW} height={40} fill={!isAct ? '#EFF6FF' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.8} />
            <line x1={71} y1={20} x2={85} y2={57} stroke={!isAct ? '#0F172A' : '#475569'} strokeWidth={1.7} />
            <polygon points="86,59 80.5,53.5 87,51" fill={!isAct ? '#0F172A' : '#475569'} />
            <BlockedT x={71} y={60} />
          </g>

          {/* Left actuator pushrod & mechanism */}
          {act === 'manual' && (
            <g
              className={interactive ? 'cursor-pointer' : ''}
              onPointerDown={(e) => { if (!interactive) return; e.stopPropagation(); onButtonDown?.(comp.id); }}
              onPointerUp={(e) => { if (!interactive) return; e.stopPropagation(); onButtonUp?.(comp.id); }}
              onPointerLeave={() => { if (interactive) onButtonUp?.(comp.id); }}
            >
              <rect x={-6} y={24} width={32} height={32} fill="transparent" />
              <line x1={6} y1={36} x2={spLeft} y2={36} stroke="#0F172A" strokeWidth={1.5} />
              <line x1={6} y1={44} x2={spLeft} y2={44} stroke="#0F172A" strokeWidth={1.5} />
              <path
                d={`M ${isAct ? 10 : 5} 28 C ${isAct ? 4 : -2} 28 ${isAct ? 4 : -2} 52 ${isAct ? 10 : 5} 52 Z`}
                fill={isAct ? '#2563EB' : '#FFFFFF'}
                stroke="#0F172A"
                strokeWidth={1.7}
              />
            </g>
          )}
          {act === 'roller' && (
            <g>
              <line x1={8} y1={40} x2={spLeft} y2={40} stroke="#0F172A" strokeWidth={1.5} />
              <circle cx={6} cy={40} r={5.5} fill={isAct ? '#DCFCE7' : '#FFFFFF'} stroke={isAct ? '#16A34A' : '#0F172A'} strokeWidth={1.6} />
              <circle cx={6} cy={40} r={1.8} fill={isAct ? '#16A34A' : '#0F172A'} />
              <text x={8} y={22} textAnchor="middle" fontSize={7.8} fontWeight={800} fill="#15803D" className="font-tech">
                {comp.params.rollerLimitLabel}
              </text>
            </g>
          )}
          {act === 'solenoid' && (
            <g>
              <line x1={22} y1={40} x2={spLeft} y2={40} stroke="#0F172A" strokeWidth={1.6} />
              <SolenoidOperator x={0} y={31} w={22} h={18} active={isAct} label={comp.params.solenoidLabel1 || comp.label} side="left" />
            </g>
          )}

          {/* Right return spring (compresses dynamically when valve shifts right!) */}
          <path d={buildSpringPath(spRight, 118, 40, 4, 5)} fill="none" stroke="#0F172A" strokeWidth={1.5} strokeLinejoin="round" />
          <line x1={118} y1={32} x2={118} y2={48} stroke="#0F172A" strokeWidth={1.8} />

          {/* Port numbers */}
          <text x={33} y={12} fontSize={7.5} fontWeight={700} fill="#475569" className="font-tech">2</text>
          <text x={33} y={77} fontSize={7.5} fontWeight={700} fill="#475569" className="font-tech">1</text>
          <text x={87} y={77} fontSize={7.5} fontWeight={700} fill="#475569" className="font-tech">3</text>
        </g>
      );
    }

    case 'pneu_valve_52_mono':
    case 'pneu_valve_52_bi': {
      const isBi = comp.type === 'pneu_valve_52_bi';
      const isPos1 = vPos === 1;
      const colA = pneuColor(runtime?.pressureA, simRunning);
      const colB = pneuColor(runtime?.pressureB, simRunning);
      const colP = pneuColor(pIn, simRunning);
      // 2 chambers of 38x40. Centered window = [61..99] (center x=80)!
      // pos=1 -> left box centered at 80: shift = +19  (left [61..99], right [99..137])
      // pos=0 -> right box centered at 80: shift = -19 (left [23..61], right [61..99])
      const shiftX = isPos1 ? 19 : -19;
      const spoolLeft = 42 + shiftX; // 23 or 61
      const spoolRight = spoolLeft + 76; // 99 or 137

      return (
        <g>
          {/* Fixed outer port stems tapering neatly to central [61..99] active port manifold */}
          <line x1={60} y1={0} x2={60} y2={11} stroke={colA} strokeWidth={2.5} />
          <line x1={60} y1={11} x2={71} y2={20} stroke={colA} strokeWidth={2.1} />
          <line x1={100} y1={0} x2={100} y2={11} stroke={colB} strokeWidth={2.5} />
          <line x1={100} y1={11} x2={89} y2={20} stroke={colB} strokeWidth={2.1} />

          <line x1={40} y1={80} x2={40} y2={68} stroke="#64748B" strokeWidth={2} />
          <line x1={40} y1={68} x2={69} y2={60} stroke="#64748B" strokeWidth={1.7} />
          <line x1={80} y1={80} x2={80} y2={60} stroke={colP} strokeWidth={2.5} />
          <line x1={120} y1={80} x2={120} y2={68} stroke="#64748B" strokeWidth={2} />
          <line x1={120} y1={68} x2={91} y2={60} stroke="#64748B" strokeWidth={1.7} />

          {/* Exhaust silencers on 5 (R) and 3 (S) */}
          <ExhaustTriangle x={40} y={66} active={simRunning && !isPos1 && pA < 0.8} />
          <ExhaustTriangle x={120} y={66} active={simRunning && isPos1 && pB < 0.8} />

          {/* Central active chamber highlight frame */}
          <rect x={60} y={18.5} width={40} height={43} rx={1} fill="none" stroke="#1D4ED8" strokeWidth={1.2} strokeDasharray="3 2" opacity={0.45} />

          {/* Physically shifting 2-position spool */}
          <g style={{ transform: `translateX(${shiftX}px)`, ...SPOON_TRANSITION }}>
            {/* LEFT BOX (pos=1: 1->4 crossed left, 2->3 right, 5 blocked) */}
            <rect x={42} y={20} width={38} height={40} fill={isPos1 ? '#DBEAFE' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.8} />
            {/* 1 (x=61) -> 4 (x=52) */}
            <line x1={61} y1={60} x2={52.5} y2={23} stroke={isPos1 ? colP : '#0F172A'} strokeWidth={1.8} />
            <polygon points="52,21 49.5,28 56.5,26.5" fill={isPos1 ? colP : '#0F172A'} />
            {/* 2 (x=70) -> 3 (x=72) */}
            <line x1={70} y1={20} x2={72} y2={57} stroke="#334155" strokeWidth={1.6} />
            <polygon points="72,59 68.5,52.5 75.5,52.5" fill="#334155" />
            {/* 5 blocked */}
            <BlockedT x={50} y={60} />

            {/* RIGHT BOX (pos=0: 1->2 right, 4->5 left, 3 blocked) */}
            <rect x={80} y={20} width={38} height={40} fill={!isPos1 ? '#DBEAFE' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.8} />
            {/* 1 (x=99) -> 2 (x=108) */}
            <line x1={99} y1={60} x2={107.5} y2={23} stroke={!isPos1 ? colP : '#0F172A'} strokeWidth={1.8} />
            <polygon points="108,21 103.5,26.5 110.5,28" fill={!isPos1 ? colP : '#0F172A'} />
            {/* 4 (x=90) -> 5 (x=88) */}
            <line x1={90} y1={20} x2={88} y2={57} stroke="#334155" strokeWidth={1.6} />
            <polygon points="88,59 84.5,52.5 91.5,52.5" fill="#334155" />
            {/* 3 blocked */}
            <BlockedT x={110} y={60} />
          </g>

          {/* Left solenoid operator 14 + pushrod connecting dynamically to spoolLeft */}
          <line x1={0} y1={40} x2={2} y2={40} stroke="#0F172A" strokeWidth={1.8} />
          <line x1={22} y1={40} x2={spoolLeft} y2={40} stroke={isPos1 ? '#DC2626' : '#0F172A'} strokeWidth={1.6} />
          <SolenoidOperator x={2} y={31} w={20} h={18} active={isPos1} label={comp.params.solenoidLabel1 || 'Y1'} side="left" />

          {/* Right side: solenoid 12 (bi) OR spring (mono) */}
          {isBi ? (
            <g>
              <line x1={spoolRight} y1={40} x2={138} y2={40} stroke={!isPos1 ? '#DC2626' : '#0F172A'} strokeWidth={1.6} />
              <SolenoidOperator x={138} y={31} w={20} h={18} active={!isPos1} label={comp.params.solenoidLabel2 || 'Y2'} side="right" />
              <line x1={158} y1={40} x2={160} y2={40} stroke="#0F172A" strokeWidth={1.8} />
            </g>
          ) : (
            <g>
              <path d={buildSpringPath(spoolRight, 156, 40, 4, 5)} fill="none" stroke="#0F172A" strokeWidth={1.5} strokeLinejoin="round" />
              <line x1={156} y1={32} x2={156} y2={48} stroke="#0F172A" strokeWidth={1.8} />
            </g>
          )}

          {/* Port labels */}
          <text x={52} y={11} fontSize={7.5} fontWeight={700} fill="#475569" className="font-tech">4</text>
          <text x={105} y={11} fontSize={7.5} fontWeight={700} fill="#475569" className="font-tech">2</text>
          <text x={31} y={78} fontSize={7.5} fontWeight={700} fill="#475569" className="font-tech">5</text>
          <text x={85} y={78} fontSize={7.5} fontWeight={700} fill="#475569" className="font-tech">1</text>
          <text x={127} y={78} fontSize={7.5} fontWeight={700} fill="#475569" className="font-tech">3</text>
        </g>
      );
    }

    case 'pneu_valve_53_closed': {
      const colA = pneuColor(runtime?.pressureA, simRunning);
      const colB = pneuColor(runtime?.pressureB, simRunning);
      const colP = pneuColor(pIn, simRunning);
      // 3 boxes of 36x40 = 108px total, center = 100 ([82..118] active window!)
      const shiftX = vPos === 1 ? 36 : vPos === -1 ? -36 : 0;
      const spoolLeft = 46 + shiftX;
      const spoolRight = spoolLeft + 108;

      return (
        <g>
          {/* Fixed outer port stems */}
          <line x1={80} y1={0} x2={80} y2={11} stroke={colA} strokeWidth={2.5} />
          <line x1={80} y1={11} x2={91} y2={20} stroke={colA} strokeWidth={2} />
          <line x1={120} y1={0} x2={120} y2={11} stroke={colB} strokeWidth={2.5} />
          <line x1={120} y1={11} x2={109} y2={20} stroke={colB} strokeWidth={2} />

          <line x1={60} y1={80} x2={60} y2={68} stroke="#64748B" strokeWidth={2} />
          <line x1={60} y1={68} x2={89} y2={60} stroke="#64748B" strokeWidth={1.6} />
          <line x1={100} y1={80} x2={100} y2={60} stroke={colP} strokeWidth={2.5} />
          <line x1={140} y1={80} x2={140} y2={68} stroke="#64748B" strokeWidth={2} />
          <line x1={140} y1={68} x2={111} y2={60} stroke="#64748B" strokeWidth={1.6} />
          <ExhaustTriangle x={60} y={66} />
          <ExhaustTriangle x={140} y={66} />

          {/* Active window guide */}
          <rect x={81.5} y={18.5} width={37} height={43} fill="none" stroke="#1D4ED8" strokeWidth={1.2} strokeDasharray="3 2" opacity={0.45} />

          {/* Sliding 3-position spool */}
          <g style={{ transform: `translateX(${shiftX}px)`, ...SPOON_TRANSITION }}>
            {/* Left box (pos=1: 1->4, 2->3) */}
            <rect x={46} y={20} width={36} height={40} fill={vPos === 1 ? '#DBEAFE' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.8} />
            <line x1={64} y1={60} x2={56} y2={23} stroke={vPos === 1 ? colP : '#0F172A'} strokeWidth={1.7} />
            <polygon points="55.5,21 53,27.5 60,26" fill={vPos === 1 ? colP : '#0F172A'} />
            <line x1={73} y1={20} x2={75} y2={57} stroke="#334155" strokeWidth={1.5} />
            <polygon points="75,59 71.5,52.5 78.5,52.5" fill="#334155" />
            <BlockedT x={53} y={60} />

            {/* Center box (pos=0: ALL PORTS CLOSED) */}
            <rect x={82} y={20} width={36} height={40} fill={vPos === 0 ? '#FEF3C7' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.8} />
            <BlockedT x={91} y={20} fromTop />
            <BlockedT x={109} y={20} fromTop />
            <BlockedT x={90} y={60} />
            <BlockedT x={100} y={60} />
            <BlockedT x={110} y={60} />

            {/* Right box (pos=-1: 1->2, 4->5) */}
            <rect x={118} y={20} width={36} height={40} fill={vPos === -1 ? '#DBEAFE' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.8} />
            <line x1={136} y1={60} x2={144} y2={23} stroke={vPos === -1 ? colP : '#0F172A'} strokeWidth={1.7} />
            <polygon points="144.5,21 140,26 147,27.5" fill={vPos === -1 ? colP : '#0F172A'} />
            <line x1={127} y1={20} x2={125} y2={57} stroke="#334155" strokeWidth={1.5} />
            <polygon points="125,59 121.5,52.5 128.5,52.5" fill="#334155" />
            <BlockedT x={147} y={60} />
          </g>

          {/* Left solenoid + centering spring */}
          <line x1={0} y1={40} x2={4} y2={40} stroke="#0F172A" strokeWidth={1.6} />
          <SolenoidOperator x={4} y={31} w={20} h={18} active={vPos === 1} label={comp.params.solenoidLabel1 || 'Y1'} side="left" />
          <path d={buildSpringPath(24, spoolLeft, 40, 3, 4.5)} fill="none" stroke="#0F172A" strokeWidth={1.3} strokeLinejoin="round" />

          {/* Right solenoid + centering spring */}
          <path d={buildSpringPath(spoolRight, 176, 40, 3, 4.5)} fill="none" stroke="#0F172A" strokeWidth={1.3} strokeLinejoin="round" />
          <SolenoidOperator x={176} y={31} w={20} h={18} active={vPos === -1} label={comp.params.solenoidLabel2 || 'Y2'} side="right" />
          <line x1={196} y1={40} x2={200} y2={40} stroke="#0F172A" strokeWidth={1.6} />
        </g>
      );
    }

    case 'pneu_logic_and': {
      const active = simRunning && pOut > 0.8;
      return (
        <g>
          <line x1={0} y1={40} x2={16} y2={40} stroke="#334155" strokeWidth={2.5} />
          <line x1={64} y1={40} x2={80} y2={40} stroke="#334155" strokeWidth={2.5} />
          <line x1={40} y1={0} x2={40} y2={20} stroke={pneuColor(pOut, simRunning)} strokeWidth={2.5} />
          <rect x={16} y={20} width={48} height={40} rx={2} fill={active ? '#DBEAFE' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.9} />
          {/* Two-pressure valve seats + H-spool */}
          <line x1={26} y1={28} x2={26} y2={52} stroke="#0F172A" strokeWidth={2.1} />
          <line x1={54} y1={28} x2={54} y2={52} stroke="#0F172A" strokeWidth={2.1} />
          <line x1={26} y1={40} x2={54} y2={40} stroke={active ? COLORS.pneuHigh : '#0F172A'} strokeWidth={2.2} />
          <line x1={40} y1={20} x2={40} y2={30} stroke={active ? COLORS.pneuHigh : '#64748B'} strokeWidth={1.4} />
          <text x={40} y={73} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#1E293B" className="font-tech">
            AND
          </text>
        </g>
      );
    }

    case 'pneu_logic_or': {
      const active = simRunning && pOut > 0.8;
      return (
        <g>
          <line x1={0} y1={40} x2={16} y2={40} stroke="#334155" strokeWidth={2.5} />
          <line x1={64} y1={40} x2={80} y2={40} stroke="#334155" strokeWidth={2.5} />
          <line x1={40} y1={0} x2={40} y2={20} stroke={pneuColor(pOut, simRunning)} strokeWidth={2.5} />
          <rect x={16} y={20} width={48} height={40} rx={2} fill={active ? '#DBEAFE' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.9} />
          {/* V-seats */}
          <polyline points="23,29 33,40 23,51" fill="none" stroke="#0F172A" strokeWidth={1.7} />
          <polyline points="57,29 47,40 57,51" fill="none" stroke="#0F172A" strokeWidth={1.7} />
          {/* Shuttle ball */}
          <circle cx={40} cy={40} r={5.5} fill={active ? COLORS.pneuHigh : '#FFFFFF'} stroke="#0F172A" strokeWidth={1.8} />
          <circle cx={38.5} cy={38.5} r={1.4} fill="#FFFFFF" opacity={0.7} />
          <text x={40} y={73} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#1E293B" className="font-tech">
            OR
          </text>
        </g>
      );
    }

    case 'pneu_throttle': {
      const pct = comp.params.throttlePercent ?? 60;
      const col = pneuColor(pIn, simRunning);
      return (
        <g>
          {/* Outer port stems */}
          <line x1={20} y1={0} x2={20} y2={16} stroke={col} strokeWidth={2.5} />
          <line x1={20} y1={64} x2={20} y2={80} stroke={col} strokeWidth={2.5} />
          {/* Housing frame */}
          <rect x={3} y={16} width={34} height={48} rx={2} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.6} />
          {/* Left bypass: ISO check valve ball in V-seat */}
          <polyline points="20,62 11,52 11,28 20,18" fill="none" stroke="#0F172A" strokeWidth={1.4} />
          <polyline points="7,42 11,47 15,42" fill="none" stroke="#0F172A" strokeWidth={1.5} />
          <circle cx={11} cy={39} r={3.8} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.5} />
          {/* Right throttle path: two curved restriction arcs */}
          <line x1={20} y1={62} x2={27} y2={52} stroke={col} strokeWidth={1.3} />
          <line x1={27} y1={52} x2={27} y2={28} stroke={col} strokeWidth={1.3} />
          <line x1={27} y1={28} x2={20} y2={18} stroke={col} strokeWidth={1.3} />
          <path d="M 22 30 Q 26 40 22 50" fill="none" stroke="#0F172A" strokeWidth={1.8} />
          <path d="M 32 30 Q 28 40 32 50" fill="none" stroke="#0F172A" strokeWidth={1.8} />
          {/* Diagonal adjustability arrow */}
          <line x1={18} y1={50} x2={34} y2={30} stroke="#0F172A" strokeWidth={1.4} />
          <polygon points="35,28.5 30,30.5 33.5,33.5" fill="#0F172A" />
          {/* Tuning knob tick */}
          <text x={42} y={43} fontSize={8.5} fontWeight={800} fill="#1D4ED8" className="font-tech">
            {pct}%
          </text>
        </g>
      );
    }

    case 'pneu_gauge': {
      const bar = simRunning ? runtime?.gaugeBar ?? 0 : 0;
      const angleDeg = -135 + Math.min(10, Math.max(0, bar)) * 27;
      const rad = ((angleDeg - 90) * Math.PI) / 180;
      const nx = 20 + Math.cos(rad) * 11.5;
      const ny = 18 + Math.sin(rad) * 11.5;
      return (
        <g>
          <line x1={20} y1={32} x2={20} y2={40} stroke={pneuColor(bar, simRunning)} strokeWidth={2.6} />
          {/* Metallic outer bezel */}
          <circle cx={20} cy={18} r={16.5} fill="#334155" stroke="#0F172A" strokeWidth={1.3} />
          <circle cx={20} cy={18} r={14} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.8} />
          {/* Scale tick marks 0..10 */}
          {[0, 2, 4, 6, 8, 10].map((val) => {
            const deg = -135 + val * 27;
            const r = ((deg - 90) * Math.PI) / 180;
            const x1 = 20 + Math.cos(r) * 10.2;
            const y1 = 18 + Math.sin(r) * 10.2;
            const x2 = 20 + Math.cos(r) * 13;
            const y2 = 18 + Math.sin(r) * 13;
            return (
              <line
                key={val}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={val >= 8 ? '#DC2626' : '#0F172A'}
                strokeWidth={val % 2 === 0 ? 1.3 : 0.8}
              />
            );
          })}
          {/* Sweeping red needle */}
          <line
            x1={20}
            y1={18}
            x2={nx}
            y2={ny}
            stroke="#DC2626"
            strokeWidth={1.7}
            strokeLinecap="round"
            style={{ transition: 'x2 90ms linear, y2 90ms linear' }}
          />
          <circle cx={20} cy={18} r={2.3} fill="#0F172A" />
          <text x={20} y={29.5} textAnchor="middle" fontSize={6.2} fontWeight={800} fill="#0F172A" className="font-tech">
            {bar.toFixed(1)}
          </text>
        </g>
      );
    }

    default:
      return null;
  }
};
