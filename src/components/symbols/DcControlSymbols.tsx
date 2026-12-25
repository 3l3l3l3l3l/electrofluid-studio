import React from 'react';
import { COLORS, formatMsToSec, getLampHex } from '../../utils/colors';
import { SymbolProps } from './PneumaticSymbols';

const ScrewTerminal: React.FC<{ cx: number; cy: number }> = ({ cx, cy }) => (
  <g>
    <circle cx={cx} cy={cy} r={3.6} fill="#CBD5E1" stroke="#475569" strokeWidth={0.9} />
    <line x1={cx - 2.3} y1={cy - 1.6} x2={cx + 2.3} y2={cy + 1.6} stroke="#334155" strokeWidth={0.9} />
  </g>
);

export const DcControlSymbol: React.FC<SymbolProps> = ({
  comp,
  runtime,
  simRunning,
  interactive,
  viewMode,
  onButtonDown,
  onButtonUp,
  onToggleEstop,
}) => {
  const energized = simRunning && Boolean(runtime?.energized);
  const closed = runtime?.contactClosed ?? false;
  const activeStroke = energized ? COLORS.dcHigh : '#0F172A';
  const realistic = viewMode === 'realistic';

  switch (comp.type) {
    case 'dc_power_24v':
      if (realistic) {
        return (
          <g>
            <rect x={2} y={4} width={36} height={24} rx={3} fill="#1E293B" stroke="#0F172A" strokeWidth={1.4} />
            <rect x={5} y={7} width={30} height={10} rx={1.5} fill="#DC2626" />
            <text x={20} y={14.5} textAnchor="middle" fontSize={7.8} fontWeight={900} fill="#FFFFFF" className="font-tech">
              +24V
            </text>
            <ScrewTerminal cx={20} cy={23} />
            <line x1={20} y1={28} x2={20} y2={40} stroke={COLORS.dcHigh} strokeWidth={2.6} />
          </g>
        );
      }
      return (
        <g>
          <rect x={4} y={6} width={32} height={22} rx={2} fill="#FEF2F2" stroke={COLORS.dcHigh} strokeWidth={1.8} />
          <text x={20} y={20} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={COLORS.dcHigh} className="font-tech">
            +24V
          </text>
          <line x1={20} y1={28} x2={20} y2={40} stroke={COLORS.dcHigh} strokeWidth={2.5} />
        </g>
      );

    case 'dc_gnd_0v':
      if (realistic) {
        return (
          <g>
            <line x1={20} y1={0} x2={20} y2={14} stroke={COLORS.dcGnd} strokeWidth={2.6} />
            <rect x={4} y={13} width={32} height={23} rx={3} fill="#1E293B" stroke="#0F172A" strokeWidth={1.4} />
            <ScrewTerminal cx={20} cy={18} />
            <rect x={7} y={24} width={26} height={9} rx={1.5} fill="#1D4ED8" />
            <text x={20} y={31} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#FFFFFF" className="font-tech">
              0V M
            </text>
          </g>
        );
      }
      return (
        <g>
          <line x1={20} y1={0} x2={20} y2={16} stroke={COLORS.dcGnd} strokeWidth={2.5} />
          <rect x={6} y={16} width={28} height={18} rx={2} fill="#EFF6FF" stroke={COLORS.dcGnd} strokeWidth={1.8} />
          <text x={20} y={28} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={COLORS.dcGnd} className="font-tech">
            0V
          </text>
        </g>
      );

    case 'dc_button_no': {
      const pressed = Boolean(runtime?.pressed);
      const isClosed = simRunning ? closed : false;
      const handlers = {
        className: interactive ? 'cursor-pointer' : '',
        onPointerDown: (e: React.PointerEvent) => { if (!interactive) return; e.stopPropagation(); onButtonDown?.(comp.id); },
        onPointerUp: (e: React.PointerEvent) => { if (!interactive) return; e.stopPropagation(); onButtonUp?.(comp.id); },
        onPointerLeave: () => { if (interactive) onButtonUp?.(comp.id); },
      };

      if (realistic) {
        return (
          <g {...handlers}>
            <line x1={20} y1={0} x2={20} y2={16} stroke="#0F172A" strokeWidth={2.2} />
            <line x1={20} y1={64} x2={20} y2={80} stroke="#0F172A" strokeWidth={2.2} />
            {/* Panel pushbutton housing */}
            <rect x={4} y={14} width={32} height={52} rx={5} fill="#E2E8F0" stroke="#475569" strokeWidth={1.4} />
            <ScrewTerminal cx={20} cy={20} />
            <ScrewTerminal cx={20} cy={60} />
            {/* Metallic bezel + green START dome */}
            <circle cx={20} cy={40} r={13} fill="#94A3B8" stroke="#334155" strokeWidth={1.3} />
            <circle
              cx={20}
              cy={40}
              r={pressed ? 9.5 : 10.5}
              fill={pressed ? '#15803D' : '#22C55E'}
              stroke="#14532D"
              strokeWidth={1.2}
            />
            <ellipse cx={17} cy={36} rx={3.5} ry={2} fill="#FFFFFF" opacity={pressed ? 0.25 : 0.55} />
            <text x={37} y={22} fontSize={6.5} fill="#475569" className="font-tech">13</text>
            <text x={37} y={64} fontSize={6.5} fill="#475569" className="font-tech">14</text>
          </g>
        );
      }

      return (
        <g {...handlers}>
          <rect x={-4} y={12} width={44} height={56} fill="transparent" />
          <line x1={20} y1={0} x2={20} y2={24} stroke="#0F172A" strokeWidth={2} />
          <line x1={20} y1={56} x2={20} y2={80} stroke="#0F172A" strokeWidth={2} />
          <circle cx={20} cy={24} r={2.3} fill="#0F172A" />
          <circle cx={20} cy={56} r={2.3} fill="#0F172A" />
          <line
            x1={20}
            y1={56}
            x2={isClosed ? 20 : 9}
            y2={25}
            stroke={isClosed ? '#16A34A' : '#0F172A'}
            strokeWidth={2.2}
          />
          {/* IEC 60617 mechanical dashed link + pushbutton head */}
          <line x1={1} y1={40} x2={isClosed ? 20 : 14.5} y2={40} stroke="#475569" strokeWidth={1.3} strokeDasharray="3 2" />
          <line x1={1} y1={31} x2={1} y2={49} stroke={pressed ? '#16A34A' : '#0F172A'} strokeWidth={2} />
          <line x1={-3} y1={35} x2={1} y2={35} stroke="#0F172A" strokeWidth={1.3} />
          <line x1={-3} y1={45} x2={1} y2={45} stroke="#0F172A" strokeWidth={1.3} />
          <text x={27} y={24} fontSize={7} fontWeight={700} fill="#64748B" className="font-tech">13</text>
          <text x={27} y={62} fontSize={7} fontWeight={700} fill="#64748B" className="font-tech">14</text>
        </g>
      );
    }

    case 'dc_button_nc': {
      const pressed = Boolean(runtime?.pressed);
      const isClosed = simRunning ? closed : true;
      const handlers = {
        className: interactive ? 'cursor-pointer' : '',
        onPointerDown: (e: React.PointerEvent) => { if (!interactive) return; e.stopPropagation(); onButtonDown?.(comp.id); },
        onPointerUp: (e: React.PointerEvent) => { if (!interactive) return; e.stopPropagation(); onButtonUp?.(comp.id); },
        onPointerLeave: () => { if (interactive) onButtonUp?.(comp.id); },
      };

      if (realistic) {
        return (
          <g {...handlers}>
            <line x1={20} y1={0} x2={20} y2={16} stroke="#0F172A" strokeWidth={2.2} />
            <line x1={20} y1={64} x2={20} y2={80} stroke="#0F172A" strokeWidth={2.2} />
            <rect x={4} y={14} width={32} height={52} rx={5} fill="#E2E8F0" stroke="#475569" strokeWidth={1.4} />
            <ScrewTerminal cx={20} cy={20} />
            <ScrewTerminal cx={20} cy={60} />
            <circle cx={20} cy={40} r={13} fill="#94A3B8" stroke="#334155" strokeWidth={1.3} />
            <circle
              cx={20}
              cy={40}
              r={pressed ? 9.5 : 10.5}
              fill={pressed ? '#B91C1C' : '#EF4444'}
              stroke="#7F1D1D"
              strokeWidth={1.2}
            />
            <ellipse cx={17} cy={36} rx={3.5} ry={2} fill="#FFFFFF" opacity={pressed ? 0.2 : 0.55} />
            <text x={37} y={22} fontSize={6.5} fill="#475569" className="font-tech">11</text>
            <text x={37} y={64} fontSize={6.5} fill="#475569" className="font-tech">12</text>
          </g>
        );
      }

      return (
        <g {...handlers}>
          <rect x={-4} y={12} width={44} height={56} fill="transparent" />
          <line x1={20} y1={0} x2={20} y2={24} stroke="#0F172A" strokeWidth={2} />
          <line x1={20} y1={56} x2={20} y2={80} stroke="#0F172A" strokeWidth={2} />
          <line x1={18} y1={24} x2={29} y2={24} stroke="#0F172A" strokeWidth={2.2} />
          <circle cx={20} cy={56} r={2.3} fill="#0F172A" />
          <line
            x1={20}
            y1={56}
            x2={isClosed ? 26.5 : 35}
            y2={23}
            stroke={isClosed ? '#0F172A' : '#DC2626'}
            strokeWidth={2.2}
          />
          <line x1={1} y1={40} x2={isClosed ? 23 : 27} y2={40} stroke="#475569" strokeWidth={1.3} strokeDasharray="3 2" />
          <line x1={1} y1={31} x2={1} y2={49} stroke={pressed ? '#DC2626' : '#0F172A'} strokeWidth={2} />
          <line x1={-3} y1={35} x2={1} y2={35} stroke="#0F172A" strokeWidth={1.3} />
          <line x1={-3} y1={45} x2={1} y2={45} stroke="#0F172A" strokeWidth={1.3} />
          <text x={30} y={20} fontSize={7} fontWeight={700} fill="#64748B" className="font-tech">11</text>
          <text x={27} y={62} fontSize={7} fontWeight={700} fill="#64748B" className="font-tech">12</text>
        </g>
      );
    }

    case 'dc_estop_nc': {
      const latched = Boolean(runtime?.latchedOpen);
      const isClosed = simRunning ? closed : !latched;
      const onClick = (e: React.MouseEvent) => {
        if (!interactive) return;
        e.stopPropagation();
        onToggleEstop?.(comp.id);
      };

      if (realistic) {
        return (
          <g className={interactive ? 'cursor-pointer' : ''} onClick={onClick}>
            <line x1={20} y1={0} x2={20} y2={16} stroke="#0F172A" strokeWidth={2.2} />
            <line x1={20} y1={64} x2={20} y2={80} stroke="#0F172A" strokeWidth={2.2} />
            {/* Iconic yellow safety E-Stop enclosure */}
            <rect x={2} y={14} width={36} height={52} rx={5} fill="#FACC15" stroke="#A16207" strokeWidth={1.6} />
            <ScrewTerminal cx={20} cy={20} />
            <ScrewTerminal cx={20} cy={60} />
            {/* Red mushroom cap */}
            <circle cx={20} cy={40} r={14.5} fill="#991B1B" stroke="#7F1D1D" strokeWidth={1.2} />
            <circle cx={20} cy={40} r={latched ? 11.5 : 13} fill={latched ? '#B91C1C' : '#EF4444'} />
            <path d="M 14 38 A 6 6 0 0 1 25 36" fill="none" stroke="#FFFFFF" strokeWidth={1.2} opacity={0.8} />
            <polygon points="26,34 25,38 22,36" fill="#FFFFFF" opacity={0.8} />
            {latched && (
              <rect x={3} y={66} width={34} height={11} rx={2} fill="#DC2626" />
            )}
            {latched && (
              <text x={20} y={74} textAnchor="middle" fontSize={6.5} fontWeight={900} fill="#FFFFFF" className="font-tech">
                LOCKED
              </text>
            )}
          </g>
        );
      }

      return (
        <g className={interactive ? 'cursor-pointer' : ''} onClick={onClick}>
          <rect x={-10} y={12} width={52} height={56} fill="transparent" />
          <line x1={20} y1={0} x2={20} y2={24} stroke="#0F172A" strokeWidth={2} />
          <line x1={20} y1={56} x2={20} y2={80} stroke="#0F172A" strokeWidth={2} />
          <line x1={18} y1={24} x2={29} y2={24} stroke="#0F172A" strokeWidth={2.2} />
          <circle cx={20} cy={56} r={2.3} fill="#0F172A" />
          <line
            x1={20}
            y1={56}
            x2={isClosed ? 26.5 : 35}
            y2={23}
            stroke={latched ? '#DC2626' : '#0F172A'}
            strokeWidth={2.3}
          />
          {/* Dashed link with mechanical latching detent notch (V-notch) */}
          <polyline
            points={`4,40 9,40 12,45 15,40 ${isClosed ? 23 : 27},40`}
            fill="none"
            stroke="#DC2626"
            strokeWidth={1.4}
            strokeDasharray="3 2"
          />
          {/* Yellow collar */}
          <rect x={2} y={28} width={3} height={24} fill="#FACC15" stroke="#A16207" strokeWidth={0.8} />
          {/* Iconic red mushroom cap */}
          <path
            d="M 2 27 C -10 27 -10 53 2 53 Z"
            fill={latched ? '#B91C1C' : '#EF4444'}
            stroke="#7F1D1D"
            strokeWidth={1.6}
          />
          <text x={30} y={20} fontSize={7} fontWeight={700} fill="#64748B" className="font-tech">11</text>
          <text x={27} y={62} fontSize={7} fontWeight={700} fill="#64748B" className="font-tech">12</text>
          {latched && (
            <text x={-4} y={64} textAnchor="middle" fontSize={6.5} fontWeight={900} fill="#B91C1C" className="font-tech">
              LOCK
            </text>
          )}
        </g>
      );
    }

    case 'dc_limit_no':
    case 'dc_limit_nc': {
      const isNc = comp.type === 'dc_limit_nc';
      const isClosed = simRunning ? closed : isNc;
      const triggered = simRunning && Boolean(runtime?.pressed);
      return (
        <g>
          <line x1={20} y1={0} x2={20} y2={24} stroke="#0F172A" strokeWidth={2} />
          <line x1={20} y1={56} x2={20} y2={80} stroke="#0F172A" strokeWidth={2} />
          {isNc ? (
            <line x1={18} y1={24} x2={29} y2={24} stroke="#0F172A" strokeWidth={2.2} />
          ) : (
            <circle cx={20} cy={24} r={2.3} fill="#0F172A" />
          )}
          <circle cx={20} cy={56} r={2.3} fill="#0F172A" />
          <line
            x1={20}
            y1={56}
            x2={isClosed ? (isNc ? 26.5 : 20) : isNc ? 34 : 9}
            y2={25}
            stroke={triggered ? '#16A34A' : '#0F172A'}
            strokeWidth={2.2}
          />
          {/* IEC cam / roller triangle actuator */}
          <line x1={8} y1={40} x2={isClosed ? 20 : 15} y2={40} stroke={triggered ? '#16A34A' : '#64748B'} strokeWidth={1.3} strokeDasharray="3 2" />
          <polygon points="0,33 9,40 0,47" fill={triggered ? '#DCFCE7' : '#FFFFFF'} stroke={triggered ? '#16A34A' : '#0F172A'} strokeWidth={1.5} />
          <circle cx={3} cy={40} r={2.1} fill={triggered ? '#16A34A' : '#FFFFFF'} stroke="#0F172A" strokeWidth={1} />
          <text x={28} y={42} fontSize={7.6} fontWeight={800} fill={triggered ? '#15803D' : '#334155'} className="font-tech">
            {comp.params.linkedLabel || comp.label}
          </text>
          <text x={27} y={24} fontSize={6.5} fill="#64748B" className="font-tech">{isNc ? '11' : '13'}</text>
          <text x={27} y={62} fontSize={6.5} fill="#64748B" className="font-tech">{isNc ? '12' : '14'}</text>
        </g>
      );
    }

    case 'dc_contact_no':
    case 'dc_contact_nc': {
      const isNc = comp.type === 'dc_contact_nc';
      const isClosed = simRunning ? closed : isNc;
      return (
        <g>
          <line x1={20} y1={0} x2={20} y2={24} stroke="#0F172A" strokeWidth={2} />
          <line x1={20} y1={56} x2={20} y2={80} stroke="#0F172A" strokeWidth={2} />
          {isNc ? (
            <line x1={18} y1={24} x2={29} y2={24} stroke="#0F172A" strokeWidth={2.2} />
          ) : (
            <circle cx={20} cy={24} r={2.3} fill="#0F172A" />
          )}
          <circle cx={20} cy={56} r={2.3} fill="#0F172A" />
          <line
            x1={20}
            y1={56}
            x2={isClosed ? (isNc ? 26.5 : 20) : isNc ? 34 : 9}
            y2={25}
            stroke={simRunning && isClosed ? '#DC2626' : '#0F172A'}
            strokeWidth={2.2}
          />
          <text x={28} y={24} fontSize={6.8} fontWeight={700} fill="#64748B" className="font-tech">{isNc ? '11' : '13'}</text>
          <text x={28} y={62} fontSize={6.8} fontWeight={700} fill="#64748B" className="font-tech">{isNc ? '12' : '14'}</text>
        </g>
      );
    }

    case 'dc_relay_coil':
      if (realistic) {
        return (
          <g>
            <line x1={40} y1={0} x2={40} y2={12} stroke={activeStroke} strokeWidth={2.3} />
            <line x1={40} y1={68} x2={40} y2={80} stroke="#0F172A" strokeWidth={2.3} />
            {/* DIN-rail miniature Finder relay module */}
            <rect x={14} y={12} width={52} height={56} rx={4} fill="#E2E8F0" stroke="#334155" strokeWidth={1.5} />
            <rect x={18} y={22} width={44} height={34} rx={3} fill={energized ? '#FEF3C7' : '#DBEAFE'} stroke={energized ? '#D97706' : '#1E40AF'} strokeWidth={1.3} opacity={0.92} />
            {/* Copper coil bobbin */}
            <rect x={28} y={28} width={24} height={18} rx={2} fill={energized ? '#B45309' : '#92400E'} stroke="#451A03" strokeWidth={0.9} />
            <line x1={32} y1={28} x2={32} y2={46} stroke="#F59E0B" strokeWidth={0.7} />
            <line x1={40} y1={28} x2={40} y2={46} stroke="#F59E0B" strokeWidth={0.7} />
            <line x1={48} y1={28} x2={48} y2={46} stroke="#F59E0B" strokeWidth={0.7} />
            {/* Status LED */}
            <circle cx={56} cy={27} r={3} fill={energized ? '#22C55E' : '#94A3B8'} stroke="#1E293B" strokeWidth={0.7} />
            <text x={40} y={53} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#0F172A" className="font-tech">
              {comp.label}
            </text>
            <ScrewTerminal cx={40} cy={17} />
            <ScrewTerminal cx={40} cy={62} />
            <text x={48} y={10} fontSize={6.5} fill="#64748B" className="font-tech">A1</text>
            <text x={48} y={76} fontSize={6.5} fill="#64748B" className="font-tech">A2</text>
          </g>
        );
      }
      return (
        <g>
          <line x1={40} y1={0} x2={40} y2={22} stroke={activeStroke} strokeWidth={2.2} />
          <line x1={40} y1={58} x2={40} y2={80} stroke="#0F172A" strokeWidth={2.2} />
          <rect
            x={16}
            y={22}
            width={48}
            height={36}
            fill={energized ? '#FEE2E2' : '#FFFFFF'}
            stroke={activeStroke}
            strokeWidth={2}
          />
          <text x={40} y={44} textAnchor="middle" fontSize={10} fontWeight={800} fill={activeStroke} className="font-tech">
            {comp.label}
          </text>
          <text x={46} y={14} fontSize={7.2} fontWeight={700} fill="#64748B" className="font-tech">A1</text>
          <text x={46} y={73} fontSize={7.2} fontWeight={700} fill="#64748B" className="font-tech">A2</text>
        </g>
      );

    case 'dc_timer_ton':
    case 'dc_timer_tof': {
      const isTon = comp.type === 'dc_timer_ton';
      const delay = Math.max(50, comp.params.timerDelayMs ?? 3000);
      const elapsed = runtime?.timerElapsedMs ?? 0;
      const done = Boolean(runtime?.timerOutput);
      const pct = Math.min(1, elapsed / delay);
      const rem = isTon ? Math.max(0, delay - elapsed) : done && !energized ? Math.max(0, delay - elapsed) : delay;

      if (realistic) {
        const dialDeg = -135 + (delay / 10000) * 270;
        const rad = ((dialDeg - 90) * Math.PI) / 180;
        return (
          <g>
            <line x1={40} y1={0} x2={40} y2={12} stroke={activeStroke} strokeWidth={2.3} />
            <line x1={40} y1={68} x2={40} y2={80} stroke="#0F172A" strokeWidth={2.3} />
            <rect x={12} y={12} width={56} height={56} rx={4} fill="#F1F5F9" stroke="#334155" strokeWidth={1.6} />
            <rect x={16} y={23} width={48} height={33} rx={2} fill="#1E293B" />
            {/* Rotary timing dial */}
            <circle cx={30} cy={39} r={9.5} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1} />
            <line x1={30} y1={39} x2={30 + Math.cos(rad) * 7.5} y2={39 + Math.sin(rad) * 7.5} stroke="#DC2626" strokeWidth={1.7} strokeLinecap="round" />
            <text x={50} y={33} textAnchor="middle" fontSize={7.5} fontWeight={900} fill={isTon ? '#38BDF8' : '#FBBF24'} className="font-tech">
              {isTon ? 'TON' : 'TOF'}
            </text>
            <text x={50} y={44} textAnchor="middle" fontSize={8} fontWeight={800} fill={done ? '#4ADE80' : '#FDE047'} className="font-tech">
              {formatMsToSec(simRunning ? rem : delay)}
            </text>
            <rect x={19} y={50} width={42} height={3} rx={1} fill="#334155" />
            <rect x={19} y={50} width={42 * (done && isTon ? 1 : pct)} height={3} rx={1} fill={done ? '#22C55E' : '#F59E0B'} />
            <ScrewTerminal cx={40} cy={17} />
            <ScrewTerminal cx={40} cy={62} />
            <circle cx={59} cy={17} r={2.6} fill={done ? '#22C55E' : energized ? '#F59E0B' : '#94A3B8'} />
          </g>
        );
      }

      return (
        <g>
          <line x1={40} y1={0} x2={40} y2={20} stroke={activeStroke} strokeWidth={2.2} />
          <line x1={40} y1={60} x2={40} y2={80} stroke="#0F172A" strokeWidth={2.2} />
          <rect
            x={12}
            y={20}
            width={16}
            height={40}
            fill={done ? '#DCFCE7' : energized ? '#FEF3C7' : '#F8FAFC'}
            stroke={done ? '#16A34A' : '#0F172A'}
            strokeWidth={1.8}
          />
          {isTon ? (
            <path d="M 14 23 L 26 57 M 26 23 L 14 57" stroke="#0F172A" strokeWidth={1.4} />
          ) : (
            <rect x={15} y={24} width={10} height={32} fill="#1E293B" />
          )}
          <rect
            x={28}
            y={20}
            width={40}
            height={40}
            fill={done ? '#DCFCE7' : energized ? '#FEF3C7' : '#FFFFFF'}
            stroke={done ? '#16A34A' : energized ? '#D97706' : '#0F172A'}
            strokeWidth={2}
          />
          <text x={48} y={35} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#0F172A" className="font-tech">
            {isTon ? 'TON' : 'TOF'}
          </text>
          <text x={48} y={48} textAnchor="middle" fontSize={8.5} fontWeight={700} fill={done ? '#15803D' : '#B45309'} className="font-tech">
            {formatMsToSec(simRunning ? rem : delay)}
          </text>
          <rect x={31} y={52} width={34} height={4} rx={1} fill="#E2E8F0" />
          <rect x={31} y={52} width={34 * (done && isTon ? 1 : pct)} height={4} rx={1} fill={done ? '#16A34A' : '#D97706'} />
          <text x={46} y={13} fontSize={7} fill="#64748B" className="font-tech">A1</text>
          <text x={46} y={73} fontSize={7} fill="#64748B" className="font-tech">A2</text>
        </g>
      );
    }

    case 'dc_counter_coil': {
      const pv = comp.params.counterPreset ?? 3;
      const cv = runtime?.counterValue ?? 0;
      const done = Boolean(runtime?.counterDone);
      return (
        <g>
          <line x1={40} y1={0} x2={40} y2={20} stroke={activeStroke} strokeWidth={2.2} />
          <line x1={40} y1={60} x2={40} y2={80} stroke="#0F172A" strokeWidth={2.2} />
          <rect
            x={14}
            y={20}
            width={52}
            height={40}
            rx={realistic ? 4 : 0}
            fill={realistic ? '#1E293B' : done ? '#DCFCE7' : energized ? '#DBEAFE' : '#FFFFFF'}
            stroke={done ? '#16A34A' : '#0F172A'}
            strokeWidth={2}
          />
          <text x={40} y={35} textAnchor="middle" fontSize={8.2} fontWeight={800} fill={realistic ? '#94A3B8' : '#0F172A'} className="font-tech">
            CTU {comp.label}
          </text>
          <text x={40} y={51} textAnchor="middle" fontSize={10.5} fontWeight={900} fill={done ? '#4ADE80' : realistic ? '#38BDF8' : '#1D4ED8'} className="font-tech">
            {cv}/{pv}
          </text>
        </g>
      );
    }

    case 'dc_solenoid_coil':
      return (
        <g>
          <line x1={40} y1={0} x2={40} y2={22} stroke={activeStroke} strokeWidth={2.2} />
          <line x1={40} y1={58} x2={40} y2={80} stroke="#0F172A" strokeWidth={2.2} />
          <rect
            x={16}
            y={22}
            width={48}
            height={36}
            rx={realistic ? 4 : 0}
            fill={energized ? '#DBEAFE' : realistic ? '#334155' : '#FFFFFF'}
            stroke={energized ? '#1D4ED8' : '#0F172A'}
            strokeWidth={2}
          />
          <line x1={18} y1={56} x2={62} y2={24} stroke={energized ? '#1D4ED8' : realistic ? '#94A3B8' : '#0F172A'} strokeWidth={1.6} />
          <rect x={26} y={32} width={28} height={16} rx={2} fill={energized ? '#DBEAFE' : realistic ? '#0F172A' : '#FFFFFF'} opacity={0.95} />
          <text x={40} y={44} textAnchor="middle" fontSize={10} fontWeight={800} fill={energized ? '#1D4ED8' : realistic ? '#F8FAFC' : '#0F172A'} className="font-tech">
            {comp.label}
          </text>
          <text x={46} y={14} fontSize={7} fill="#64748B" className="font-tech">A1</text>
          <text x={46} y={73} fontSize={7} fill="#64748B" className="font-tech">A2</text>
        </g>
      );

    case 'dc_lamp': {
      const col = getLampHex(comp.params.lampColor);
      if (realistic) {
        return (
          <g>
            <line x1={20} y1={0} x2={20} y2={20} stroke={activeStroke} strokeWidth={2} />
            <line x1={20} y1={60} x2={20} y2={80} stroke="#0F172A" strokeWidth={2} />
            {energized && <circle cx={20} cy={40} r={22} fill={col.glow} opacity={0.65} />}
            <circle cx={20} cy={40} r={18} fill="#64748B" stroke="#1E293B" strokeWidth={1.5} />
            <circle cx={20} cy={40} r={14} fill={energized ? col.fill : '#E2E8F0'} stroke="#334155" strokeWidth={1.2} />
            <ellipse cx={16} cy={34} rx={5} ry={3} fill="#FFFFFF" opacity={energized ? 0.65 : 0.4} />
          </g>
        );
      }
      return (
        <g>
          <line x1={20} y1={0} x2={20} y2={24} stroke={activeStroke} strokeWidth={2} />
          <line x1={20} y1={56} x2={20} y2={80} stroke="#0F172A" strokeWidth={2} />
          {energized && <circle cx={20} cy={40} r={21} fill={col.glow} opacity={0.55} />}
          <circle
            cx={20}
            cy={40}
            r={16}
            fill={energized ? col.fill : '#FFFFFF'}
            stroke={energized ? col.fill : '#0F172A'}
            strokeWidth={2}
          />
          <line x1={9} y1={29} x2={31} y2={51} stroke={energized ? '#FFFFFF' : '#0F172A'} strokeWidth={1.6} />
          <line x1={31} y1={29} x2={9} y2={51} stroke={energized ? '#FFFFFF' : '#0F172A'} strokeWidth={1.6} />
          <text x={27} y={19} fontSize={6.5} fill="#64748B" className="font-tech">X1</text>
          <text x={27} y={66} fontSize={6.5} fill="#64748B" className="font-tech">X2</text>
        </g>
      );
    }

    case 'dc_buzzer':
      return (
        <g>
          <line x1={20} y1={0} x2={20} y2={22} stroke={activeStroke} strokeWidth={2} />
          <line x1={20} y1={58} x2={20} y2={80} stroke="#0F172A" strokeWidth={2} />
          {realistic ? (
            <>
              <circle cx={20} cy={40} r={16} fill="#1E293B" stroke="#0F172A" strokeWidth={1.6} />
              <circle cx={20} cy={40} r={9} fill="#334155" stroke="#475569" strokeWidth={1} />
              <circle cx={20} cy={40} r={3.5} fill={energized ? '#F59E0B' : '#0F172A'} />
            </>
          ) : (
            <path
              d="M 8 28 L 20 28 L 28 20 L 28 60 L 20 52 L 8 52 Z"
              fill={energized ? '#FEF3C7' : '#FFFFFF'}
              stroke={energized ? '#D97706' : '#0F172A'}
              strokeWidth={2}
            />
          )}
          {energized && (
            <g stroke="#D97706" strokeWidth={1.8} fill="none">
              <path d="M 33 32 Q 39 40 33 48" />
              <path d="M 38 26 Q 46 40 38 54" />
            </g>
          )}
        </g>
      );

    default:
      return null;
  }
};
