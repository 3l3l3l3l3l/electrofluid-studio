import React from 'react';
import { COLORS } from '../../utils/colors';
import { SymbolProps } from './PneumaticSymbols';

const BrassScrew: React.FC<{ cx: number; cy: number }> = ({ cx, cy }) => (
  <g>
    <circle cx={cx} cy={cy} r={4} fill="#E2E8F0" stroke="#475569" strokeWidth={0.9} />
    <circle cx={cx} cy={cy} r={2.3} fill="#D4A373" stroke="#92400E" strokeWidth={0.6} />
    <line x1={cx - 1.8} y1={cy - 1.3} x2={cx + 1.8} y2={cy + 1.3} stroke="#451A03" strokeWidth={0.9} />
  </g>
);

export const AcPowerSymbol: React.FC<SymbolProps> = ({
  comp,
  runtime,
  simRunning,
  interactive,
  viewMode,
  onToggleSwitch,
  onRcdTest,
  onThermalReset,
}) => {
  const realistic = viewMode === 'realistic';

  switch (comp.type) {
    case 'ac_supply_3p':
      return (
        <g>
          <rect x={4} y={2} width={192} height={24} rx={3} fill={realistic ? '#1E293B' : '#F1F5F9'} stroke="#0F172A" strokeWidth={1.6} />
          <text x={100} y={17} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={realistic ? '#F8FAFC' : '#0F172A'} className="font-tech">
            3~ 400V/230V AC 50Hz TN-S
          </text>
          {[
            { x: 20, lbl: 'L1', c: COLORS.acL1 },
            { x: 60, lbl: 'L2', c: COLORS.acL2 },
            { x: 100, lbl: 'L3', c: COLORS.acL3 },
            { x: 140, lbl: 'N', c: COLORS.acN },
            { x: 180, lbl: 'PE', c: COLORS.acPeGreen },
          ].map((p) => (
            <g key={p.lbl}>
              <line x1={p.x} y1={26} x2={p.x} y2={40} stroke={p.c} strokeWidth={2.5} strokeDasharray={p.lbl === 'PE' ? '4 2' : undefined} />
              <text x={p.x} y={37} textAnchor="start" dx={4} fontSize={7.5} fontWeight={800} fill={p.c} className="font-tech">
                {p.lbl}
              </text>
            </g>
          ))}
        </g>
      );

    case 'ac_mcb_1p': {
      const closed = runtime?.switchClosed ?? true;
      const tripped = Boolean(runtime?.tripped);
      const onClick = (e: React.MouseEvent) => { if (!interactive) return; e.stopPropagation(); onToggleSwitch?.(comp.id); };

      if (realistic) {
        return (
          <g className={interactive ? 'cursor-pointer' : ''} onClick={onClick}>
            <line x1={20} y1={0} x2={20} y2={8} stroke="#0F172A" strokeWidth={2.2} />
            <line x1={20} y1={72} x2={20} y2={80} stroke="#0F172A" strokeWidth={2.2} />
            <rect x={3} y={8} width={34} height={64} rx={3} fill="#F1F5F9" stroke="#475569" strokeWidth={1.4} />
            <rect x={3} y={24} width={34} height={32} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={0.8} />
            <BrassScrew cx={20} cy={15} />
            <BrassScrew cx={20} cy={65} />
            {/* Trip indicator window */}
            <rect x={11} y={27} width={18} height={6} rx={1} fill={tripped ? '#DC2626' : closed ? '#DC2626' : '#16A34A'} stroke="#334155" strokeWidth={0.7} />
            {/* DIN toggle lever */}
            <rect
              x={8}
              y={closed && !tripped ? 36 : 45}
              width={24}
              height={9}
              rx={2}
              fill={tripped ? '#DC2626' : '#1E293B'}
            />
            <text x={20} y={23} textAnchor="middle" fontSize={6.5} fontWeight={800} fill="#1D4ED8" className="font-tech">
              B{comp.params.mcbRatingA ?? 6}
            </text>
          </g>
        );
      }

      return (
        <g className={interactive ? 'cursor-pointer' : ''} onClick={onClick}>
          <rect x={2} y={14} width={36} height={52} rx={2} fill={tripped ? '#FEE2E2' : 'transparent'} stroke={tripped ? '#DC2626' : 'transparent'} strokeWidth={1.2} />
          <line x1={20} y1={0} x2={20} y2={24} stroke="#0F172A" strokeWidth={2.2} />
          <line x1={20} y1={56} x2={20} y2={80} stroke="#0F172A" strokeWidth={2.2} />
          {/* IEC 60617 crossing X breaker symbol */}
          <line x1={16} y1={20} x2={24} y2={28} stroke="#0F172A" strokeWidth={1.9} />
          <line x1={24} y1={20} x2={16} y2={28} stroke="#0F172A" strokeWidth={1.9} />
          {/* Moving contact blade */}
          <line
            x1={20}
            y1={56}
            x2={closed && !tripped ? 20 : 8}
            y2={24}
            stroke={tripped ? '#DC2626' : closed ? '#16A34A' : '#475569'}
            strokeWidth={2.4}
          />
          {/* Magnetic hook + thermal arc on blade */}
          <polyline points="20,48 26,48 26,42 20,42" fill="none" stroke="#0F172A" strokeWidth={1.2} />
          <path d="M 20 38 A 4 4 0 0 1 20 30" fill="none" stroke="#0F172A" strokeWidth={1.2} />
          <text x={20} y={71} textAnchor="middle" fontSize={6.8} fontWeight={800} fill={tripped ? '#DC2626' : '#334155'} className="font-tech">
            {tripped ? 'TRIP' : `B${comp.params.mcbRatingA ?? 6}`}
          </text>
        </g>
      );
    }

    case 'ac_mcb_3p': {
      const closed = runtime?.switchClosed ?? true;
      const tripped = Boolean(runtime?.tripped);
      const xs = [20, 60, 100];
      const onClick = (e: React.MouseEvent) => { if (!interactive) return; e.stopPropagation(); onToggleSwitch?.(comp.id); };

      if (realistic) {
        return (
          <g className={interactive ? 'cursor-pointer' : ''} onClick={onClick}>
            {xs.map((x, idx) => (
              <g key={x}>
                <line x1={x} y1={0} x2={x} y2={8} stroke="#0F172A" strokeWidth={2.2} />
                <line x1={x} y1={72} x2={x} y2={80} stroke="#0F172A" strokeWidth={2.2} />
                <rect x={x - 18} y={8} width={36} height={64} rx={2} fill="#F1F5F9" stroke="#475569" strokeWidth={1.2} />
                <rect x={x - 18} y={24} width={36} height={32} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={0.8} />
                <BrassScrew cx={x} cy={15} />
                <BrassScrew cx={x} cy={65} />
                <rect x={x - 7} y={27} width={14} height={5} rx={1} fill={tripped ? '#DC2626' : closed ? '#DC2626' : '#16A34A'} />
                <text x={x - 13} y={13} fontSize={5.8} fontWeight={800} fill="#475569" className="font-tech">{idx * 2 + 1}</text>
                <text x={x - 13} y={71} fontSize={5.8} fontWeight={800} fill="#475569" className="font-tech">{idx * 2 + 2}</text>
              </g>
            ))}
            {/* Ganged 3-pole DIN toggle lever bar */}
            <rect
              x={10}
              y={closed && !tripped ? 36 : 45}
              width={100}
              height={9}
              rx={2}
              fill={tripped ? '#DC2626' : '#1E293B'}
              stroke="#0F172A"
              strokeWidth={0.9}
            />
            <text x={60} y={22.5} textAnchor="middle" fontSize={7} fontWeight={900} fill="#1D4ED8" className="font-tech">
              C{comp.params.mcbRatingA ?? 16} · 3P
            </text>
          </g>
        );
      }

      return (
        <g className={interactive ? 'cursor-pointer' : ''} onClick={onClick}>
          <rect
            x={2}
            y={12}
            width={116}
            height={56}
            rx={3}
            fill={tripped ? '#FEE2E2' : 'transparent'}
            stroke={tripped ? '#DC2626' : '#CBD5E1'}
            strokeWidth={tripped ? 1.8 : 1}
            strokeDasharray={tripped ? undefined : '4 2'}
          />
          {xs.map((x, idx) => (
            <g key={x}>
              <line x1={x} y1={0} x2={x} y2={24} stroke="#0F172A" strokeWidth={2.2} />
              <line x1={x} y1={56} x2={x} y2={80} stroke="#0F172A" strokeWidth={2.2} />
              {/* IEC breaker X mark */}
              <line x1={x - 4} y1={20} x2={x + 4} y2={28} stroke="#0F172A" strokeWidth={1.7} />
              <line x1={x + 4} y1={20} x2={x - 4} y2={28} stroke="#0F172A" strokeWidth={1.7} />
              {/* Blade */}
              <line
                x1={x}
                y1={56}
                x2={closed && !tripped ? x : x - 11}
                y2={24}
                stroke={tripped ? '#DC2626' : closed ? '#16A34A' : '#475569'}
                strokeWidth={2.4}
              />
              {/* Square magnetic hook */}
              <polyline points={`${x},49 ${x + 7},49 ${x + 7},43 ${x},43`} fill="none" stroke="#0F172A" strokeWidth={1.2} />
              {/* Thermal bimetal arc */}
              <path d={`M ${x} 39 A 4 4 0 0 1 ${x} 31`} fill="none" stroke="#0F172A" strokeWidth={1.2} />
              <text x={x - 10} y={12} fontSize={6.5} fontWeight={700} fill="#475569" className="font-tech">{idx * 2 + 1}</text>
              <text x={x - 10} y={73} fontSize={6.5} fontWeight={700} fill="#475569" className="font-tech">{idx * 2 + 2}</text>
            </g>
          ))}
          <line x1={12} y1={40} x2={98} y2={40} stroke="#475569" strokeWidth={1.2} strokeDasharray="3 2" />
          <rect x={39} y={56} width={42} height={11} rx={2} fill={tripped ? '#DC2626' : closed ? '#16A34A' : '#64748B'} />
          <text x={60} y={64} textAnchor="middle" fontSize={7} fontWeight={800} fill="#FFFFFF" className="font-tech">
            {tripped ? 'TRIP!' : closed ? `ON C${comp.params.mcbRatingA ?? 16}` : 'OFF'}
          </text>
        </g>
      );
    }

    case 'ac_rcd_4p': {
      const closed = runtime?.switchClosed ?? true;
      const tripped = Boolean(runtime?.tripped);
      const xs = [20, 60, 100, 140];

      if (realistic) {
        return (
          <g>
            {xs.map((x, idx) => (
              <g key={x}>
                <line x1={x} y1={0} x2={x} y2={8} stroke={idx === 3 ? COLORS.acN : '#0F172A'} strokeWidth={2.2} />
                <line x1={x} y1={72} x2={x} y2={80} stroke={idx === 3 ? COLORS.acN : '#0F172A'} strokeWidth={2.2} />
              </g>
            ))}
            <g
              className={interactive ? 'cursor-pointer' : ''}
              onClick={(e) => { if (!interactive) return; e.stopPropagation(); onToggleSwitch?.(comp.id); }}
            >
              <rect x={2} y={8} width={156} height={64} rx={3} fill="#F1F5F9" stroke={tripped ? '#DC2626' : '#334155'} strokeWidth={1.5} />
              <rect x={2} y={24} width={156} height={32} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={0.8} />
              {xs.map((x, idx) => (
                <g key={x}>
                  <BrassScrew cx={x} cy={15} />
                  <BrassScrew cx={x} cy={65} />
                  <text x={x - 13} y={13} fontSize={5.8} fontWeight={800} fill={idx === 3 ? COLORS.acN : '#475569'} className="font-tech">
                    {idx === 3 ? 'N' : idx * 2 + 1}
                  </text>
                  <text x={x - 13} y={71} fontSize={5.8} fontWeight={800} fill={idx === 3 ? COLORS.acN : '#475569'} className="font-tech">
                    {idx === 3 ? 'N' : idx * 2 + 2}
                  </text>
                </g>
              ))}
              {/* Status window */}
              <rect x={12} y={28} width={18} height={6} rx={1} fill={tripped ? '#DC2626' : closed ? '#16A34A' : '#64748B'} />
              {/* Blue/Black RCD toggle bar */}
              <rect
                x={10}
                y={closed && !tripped ? 37 : 46}
                width={94}
                height={9}
                rx={2}
                fill={tripped ? '#DC2626' : '#1D4ED8'}
              />
              <text x={58} y={22.5} textAnchor="middle" fontSize={6.8} fontWeight={900} fill="#0F172A" className="font-tech">
                RCD 40A / 30mA
              </text>
            </g>
            {/* Clickable TEST button */}
            <g
              className={interactive ? 'cursor-pointer' : ''}
              onClick={(e) => { if (!interactive) return; e.stopPropagation(); onRcdTest?.(comp.id); }}
            >
              <rect x={116} y={32} width={34} height={18} rx={3} fill="#FACC15" stroke="#A16207" strokeWidth={1.3} />
              <text x={133} y={44} textAnchor="middle" fontSize={7.8} fontWeight={900} fill="#713F12" className="font-tech">
                TEST
              </text>
            </g>
          </g>
        );
      }

      return (
        <g>
          <rect
            x={2}
            y={12}
            width={156}
            height={56}
            rx={3}
            fill={tripped ? '#FEE2E2' : 'transparent'}
            stroke={tripped ? '#DC2626' : '#CBD5E1'}
            strokeWidth={tripped ? 1.8 : 1}
            strokeDasharray={tripped ? undefined : '4 2'}
          />
          <g
            className={interactive ? 'cursor-pointer' : ''}
            onClick={(e) => { if (!interactive) return; e.stopPropagation(); onToggleSwitch?.(comp.id); }}
          >
            <rect x={4} y={12} width={110} height={56} fill="transparent" />
            {xs.map((x, idx) => (
              <g key={x}>
                <line x1={x} y1={0} x2={x} y2={24} stroke={idx === 3 ? COLORS.acN : '#0F172A'} strokeWidth={2.2} />
                <line x1={x} y1={56} x2={x} y2={80} stroke={idx === 3 ? COLORS.acN : '#0F172A'} strokeWidth={2.2} />
                <line x1={x - 3.5} y1={20.5} x2={x + 3.5} y2={27.5} stroke={idx === 3 ? COLORS.acN : '#0F172A'} strokeWidth={1.6} />
                <line x1={x + 3.5} y1={20.5} x2={x - 3.5} y2={27.5} stroke={idx === 3 ? COLORS.acN : '#0F172A'} strokeWidth={1.6} />
                <line
                  x1={x}
                  y1={56}
                  x2={closed && !tripped ? x : x - 11}
                  y2={24}
                  stroke={tripped ? '#DC2626' : closed ? '#16A34A' : '#475569'}
                  strokeWidth={2.3}
                />
                <text x={x - 10} y={11} fontSize={6.3} fontWeight={700} fill={idx === 3 ? COLORS.acN : '#475569'} className="font-tech">
                  {idx === 3 ? 'N' : idx * 2 + 1}
                </text>
              </g>
            ))}
            {/* Toroidal differential core oval */}
            <ellipse cx={80} cy={47} rx={68} ry={5.5} fill="none" stroke="#1D4ED8" strokeWidth={1.7} />
          </g>
          {/* Status badge */}
          <rect x={12} y={56} width={50} height={11} rx={2} fill={tripped ? '#DC2626' : closed ? '#16A34A' : '#64748B'} />
          <text x={37} y={64} textAnchor="middle" fontSize={6.8} fontWeight={800} fill="#FFFFFF" className="font-tech">
            {tripped ? 'TRIP 30mA' : closed ? 'ON 30mA' : 'OFF'}
          </text>
          {/* Clickable TEST button */}
          <g
            className={interactive ? 'cursor-pointer' : ''}
            onClick={(e) => { if (!interactive) return; e.stopPropagation(); onRcdTest?.(comp.id); }}
          >
            <rect x={115} y={14} width={35} height={15} rx={3} fill="#FEF08A" stroke="#CA8A04" strokeWidth={1.3} />
            <text x={132.5} y={24.5} textAnchor="middle" fontSize={7.2} fontWeight={900} fill="#854D0E" className="font-tech">
              TEST
            </text>
          </g>
        </g>
      );
    }

    case 'ac_contactor_3p': {
      const closed = simRunning ? Boolean(runtime?.contactClosed) : false;
      const xs = [20, 60, 100];

      if (realistic) {
        return (
          <g>
            {xs.map((x) => (
              <g key={x}>
                <line x1={x} y1={0} x2={x} y2={8} stroke="#0F172A" strokeWidth={2.2} />
                <line x1={x} y1={72} x2={x} y2={80} stroke="#0F172A" strokeWidth={2.2} />
              </g>
            ))}
            <rect x={4} y={8} width={112} height={64} rx={4} fill="#334155" stroke="#0F172A" strokeWidth={1.5} />
            {/* Recessed terminal lugs */}
            {xs.map((x, idx) => (
              <g key={x}>
                <BrassScrew cx={x} cy={16} />
                <BrassScrew cx={x} cy={64} />
                <text x={x - 13} y={14} fontSize={5.8} fontWeight={700} fill="#CBD5E1" className="font-tech">{idx * 2 + 1}</text>
                <text x={x - 13} y={70} fontSize={5.8} fontWeight={700} fill="#CBD5E1" className="font-tech">{idx * 2 + 2}</text>
              </g>
            ))}
            {/* Front movable contactor armature plunger */}
            <rect x={22} y={26} width={76} height={28} rx={3} fill="#1E293B" stroke="#475569" strokeWidth={1} />
            <rect
              x={38}
              y={closed ? 33 : 29}
              width={44}
              height={closed ? 14 : 18}
              rx={2}
              fill={closed ? '#22C55E' : '#F97316'}
              stroke="#0F172A"
              strokeWidth={1}
              style={{ transition: 'all 120ms ease-out' }}
            />
            <text x={60} y={42.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="#0F172A" className="font-tech">
              {comp.label} {closed ? 'ON' : 'OFF'}
            </text>
          </g>
        );
      }

      return (
        <g>
          {xs.map((x, idx) => (
            <g key={x}>
              <line x1={x} y1={0} x2={x} y2={24} stroke="#0F172A" strokeWidth={2.2} />
              <line x1={x} y1={56} x2={x} y2={80} stroke="#0F172A" strokeWidth={2.2} />
              {/* IEC 60617 contactor half-circle tip */}
              <path d={`M ${x - 4} 24 A 4 4 0 0 1 ${x + 4} 24`} fill="none" stroke="#0F172A" strokeWidth={1.6} />
              <circle cx={x} cy={56} r={2.3} fill="#0F172A" />
              <line
                x1={x}
                y1={56}
                x2={closed ? x : x - 11}
                y2={24}
                stroke={closed ? '#16A34A' : '#0F172A'}
                strokeWidth={2.4}
              />
              <text x={x - 10} y={13} fontSize={6.5} fontWeight={700} fill="#475569" className="font-tech">{idx * 2 + 1}</text>
              <text x={x - 10} y={73} fontSize={6.5} fontWeight={700} fill="#475569" className="font-tech">{idx * 2 + 2}</text>
            </g>
          ))}
          <line x1={14} y1={40} x2={96} y2={40} stroke={closed ? '#16A34A' : '#64748B'} strokeWidth={1.3} strokeDasharray="3 2" />
        </g>
      );
    }

    case 'ac_thermal_relay': {
      const heat = runtime?.thermalHeat ?? 0;
      const tripped = Boolean(runtime?.tripped);
      const xs = [20, 60, 100];
      return (
        <g>
          <rect
            x={2}
            y={12}
            width={156}
            height={56}
            rx={realistic ? 4 : 2}
            fill={tripped ? '#FEE2E2' : realistic ? '#E2E8F0' : 'transparent'}
            stroke={tripped ? '#DC2626' : realistic ? '#334155' : '#CBD5E1'}
            strokeWidth={tripped ? 1.8 : realistic ? 1.4 : 1}
            strokeDasharray={realistic || tripped ? undefined : '4 2'}
          />
          {xs.map((x, idx) => (
            <g key={x}>
              <line x1={x} y1={0} x2={x} y2={24} stroke="#0F172A" strokeWidth={2.2} />
              <line x1={x} y1={56} x2={x} y2={80} stroke="#0F172A" strokeWidth={2.2} />
              {/* IEC 60617 square-wave thermal bimetal heater element */}
              <path
                d={`M ${x} 24 L ${x} 30 L ${x - 7} 30 L ${x - 7} 50 L ${x} 50 L ${x} 56`}
                fill="none"
                stroke={heat > 50 ? '#DC2626' : heat > 20 ? '#D97706' : '#0F172A'}
                strokeWidth={2.2}
              />
              <text x={x - 10} y={10} fontSize={6.3} fontWeight={700} fill="#475569" className="font-tech">{idx * 2 + 1}</text>
              <text x={x - 10} y={75} fontSize={6.3} fontWeight={700} fill="#475569" className="font-tech">{idx * 2 + 2}</text>
            </g>
          ))}
          {/* Aux NC 95-96 */}
          <line x1={140} y1={0} x2={140} y2={24} stroke="#0F172A" strokeWidth={1.9} />
          <line x1={140} y1={56} x2={140} y2={80} stroke="#0F172A" strokeWidth={1.9} />
          <line x1={138} y1={24} x2={147} y2={24} stroke="#0F172A" strokeWidth={1.9} />
          <line
            x1={140}
            y1={56}
            x2={tripped ? 152 : 144}
            y2={24}
            stroke={tripped ? '#DC2626' : '#0F172A'}
            strokeWidth={2.1}
          />
          <text x={125} y={10} fontSize={6.5} fontWeight={700} fill="#475569" className="font-tech">95</text>
          <text x={125} y={75} fontSize={6.5} fontWeight={700} fill="#475569" className="font-tech">96</text>
          {/* Dashed mechanical linkage */}
          <line x1={13} y1={40} x2={142} y2={40} stroke="#64748B" strokeWidth={1} strokeDasharray="3 2" />
          {/* Heat progress bar */}
          <rect x={12} y={57} width={96} height={5.5} rx={2} fill="#CBD5E1" />
          <rect
            x={12}
            y={57}
            width={Math.max(0, Math.min(96, (heat / 100) * 96))}
            height={5.5}
            rx={2}
            fill={heat > 70 ? '#DC2626' : heat > 35 ? '#F59E0B' : '#22C55E'}
          />
          {/* Clickable RESET button */}
          <g
            className={interactive ? 'cursor-pointer' : ''}
            onClick={(e) => { if (!interactive) return; e.stopPropagation(); onThermalReset?.(comp.id); }}
          >
            <rect x={113} y={32} width={22} height={16} rx={2.5} fill={tripped ? '#2563EB' : '#3B82F6'} stroke="#1E3A8A" strokeWidth={1} />
            <text x={124} y={42.5} textAnchor="middle" fontSize={6.2} fontWeight={900} fill="#FFFFFF" className="font-tech">
              RST
            </text>
          </g>
        </g>
      );
    }

    case 'ac_motor_3p': {
      const status = simRunning ? runtime?.motorStatus ?? 'STOP' : 'STOP';
      const angle = runtime?.motorAngleDeg ?? 0;
      const rpm = Math.round(Math.abs(runtime?.motorRpm ?? 0));
      const dir = runtime?.motorDirection ?? 0;
      const badgeColor =
        status === 'STAR'
          ? '#D97706'
          : status === 'DELTA'
            ? '#16A34A'
            : status === 'PHASE_LOSS' || status === 'OVERLOAD' || status === 'SHORT' || status === 'LEAK_PE'
              ? '#DC2626'
              : '#64748B';
      const statusText =
        status === 'STAR'
          ? 'GWIAZDA (Y)'
          : status === 'DELTA'
            ? 'TRÓJKĄT (Δ)'
            : status === 'PHASE_LOSS'
              ? 'ZANIK FAZY!'
              : status === 'OVERLOAD'
                ? 'PRZECIĄŻENIE'
                : status === 'SHORT'
                  ? 'ZWARCIE!'
                  : status === 'LEAK_PE'
                    ? 'UPŁYW PE!'
                    : 'STOP';

      return (
        <g>
          {/* Terminal wiring stubs */}
          <line x1={20} y1={0} x2={20} y2={20} stroke="#0F172A" strokeWidth={2.2} />
          <line x1={60} y1={0} x2={60} y2={20} stroke="#0F172A" strokeWidth={2.2} />
          <line x1={100} y1={0} x2={100} y2={20} stroke="#0F172A" strokeWidth={2.2} />
          <line x1={140} y1={0} x2={140} y2={24} stroke={COLORS.acPeGreen} strokeWidth={2.2} strokeDasharray="4 2" />
          <line x1={20} y1={100} x2={20} y2={120} stroke="#0F172A" strokeWidth={2.2} />
          <line x1={60} y1={100} x2={60} y2={120} stroke="#0F172A" strokeWidth={2.2} />
          <line x1={100} y1={100} x2={100} y2={120} stroke="#0F172A" strokeWidth={2.2} />

          {/* Ribbed motor casing background */}
          <rect
            x={6}
            y={18}
            width={148}
            height={84}
            rx={10}
            fill={realistic ? '#475569' : '#F8FAFC'}
            stroke="#0F172A"
            strokeWidth={1.7}
          />
          {realistic && (
            <g stroke="#334155" strokeWidth={1.4}>
              {[26, 36, 46, 56, 66, 76].map((ry) => (
                <line key={ry} x1={10} y1={ry} x2={150} y2={ry} opacity={0.55} />
              ))}
            </g>
          )}

          {/* Terminal box studs */}
          <text x={24} y={14} fontSize={7.2} fontWeight={800} fill="#334155" className="font-tech">U1</text>
          <text x={64} y={14} fontSize={7.2} fontWeight={800} fill="#334155" className="font-tech">V1</text>
          <text x={104} y={14} fontSize={7.2} fontWeight={800} fill="#334155" className="font-tech">W1</text>
          <text x={144} y={14} fontSize={7.2} fontWeight={800} fill={COLORS.acPeGreen} className="font-tech">PE</text>
          <text x={24} y={114} fontSize={7.2} fontWeight={800} fill="#334155" className="font-tech">U2</text>
          <text x={64} y={114} fontSize={7.2} fontWeight={800} fill="#334155" className="font-tech">V2</text>
          <text x={104} y={114} fontSize={7.2} fontWeight={800} fill="#334155" className="font-tech">W2</text>
          <BrassScrew cx={20} cy={22} />
          <BrassScrew cx={60} cy={22} />
          <BrassScrew cx={100} cy={22} />
          <BrassScrew cx={20} cy={98} />
          <BrassScrew cx={60} cy={98} />
          <BrassScrew cx={100} cy={98} />

          {/* Stator outer ring */}
          <circle cx={60} cy={58} r={32} fill={realistic ? '#94A3B8' : '#FFFFFF'} stroke={badgeColor} strokeWidth={3} />
          {/* Animated spinning rotor / shaft */}
          <g transform={`translate(60, 58) rotate(${angle})`}>
            <line x1={-24} y1={0} x2={24} y2={0} stroke={realistic ? '#1E293B' : '#CBD5E1'} strokeWidth={3.5} strokeLinecap="round" />
            <line x1={0} y1={-24} x2={0} y2={24} stroke={realistic ? '#1E293B' : '#CBD5E1'} strokeWidth={3.5} strokeLinecap="round" />
            <circle cx={0} cy={-21} r={3.8} fill={rpm > 5 ? badgeColor : '#64748B'} />
          </g>
          {/* Inner M 3~ circle */}
          <circle cx={60} cy={58} r={16} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.8} />
          <text x={60} y={57} textAnchor="middle" fontSize={12} fontWeight={900} fill="#0F172A" className="font-tech">M</text>
          <text x={60} y={69} textAnchor="middle" fontSize={7.5} fontWeight={800} fill="#475569" className="font-tech">3~</text>

          {/* Curved rotation direction indicator arrow */}
          {dir !== 0 && (
            <path
              d={dir === 1 ? 'M 42 36 A 24 24 0 0 1 78 36' : 'M 78 36 A 24 24 0 0 0 42 36'}
              fill="none"
              stroke={dir === 1 ? '#16A34A' : '#2563EB'}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          )}

          {/* Nameplate / telemetry box */}
          <rect x={98} y={30} width={50} height={54} rx={4} fill="#FFFFFF" stroke="#334155" strokeWidth={1.1} />
          <text x={123} y={42} textAnchor="middle" fontSize={7} fontWeight={900} fill={badgeColor} className="font-tech">
            {status === 'STAR' ? 'Y 230V' : status === 'DELTA' ? 'Δ 400V' : status === 'STOP' ? 'OFF' : 'ALARM'}
          </text>
          <text x={123} y={56} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#0F172A" className="font-tech">
            {rpm}
          </text>
          <text x={123} y={65} textAnchor="middle" fontSize={6.2} fill="#64748B" className="font-tech">
            RPM
          </text>
          <text x={123} y={78} textAnchor="middle" fontSize={8.5} fontWeight={900} fill={dir === 1 ? '#16A34A' : dir === -1 ? '#2563EB' : '#94A3B8'} className="font-tech">
            {dir === 1 ? '↻ P' : dir === -1 ? '↺ L' : '—'}
          </text>

          {/* Status ribbon */}
          <rect x={10} y={81} width={84} height={13} rx={3} fill={badgeColor} />
          <text x={52} y={90.5} textAnchor="middle" fontSize={7.2} fontWeight={800} fill="#FFFFFF" className="font-tech">
            {statusText}
          </text>
        </g>
      );
    }

    default:
      return null;
  }
};
