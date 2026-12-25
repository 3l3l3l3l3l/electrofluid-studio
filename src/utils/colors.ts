import { Domain, WireRuntimeState } from '../types';

export const COLORS = {
  // Pneumatic
  pneuHigh: '#1D4ED8', // 6 bar dark blue
  pneuLow: '#93C5FD', // 0 bar light blue
  // 24V DC
  dcHigh: '#DC2626', // +24V live red
  dcGnd: '#1E3A8A', // 0V navy
  dcFloat: '#94A3B8', // unpowered gray
  // AC Power
  acL1: '#92400E', // brown
  acL2: '#0F172A', // black
  acL3: '#64748B', // gray
  acN: '#2563EB', // blue
  acPeGreen: '#16A34A',
  acPeYellow: '#EAB308',
  acFloat: '#94A3B8',
  // Fault / short
  short: '#EF4444',
  // UI
  symbolStroke: '#0F172A',
  symbolFill: '#FFFFFF',
  selected: '#0284C7',
};

export function getWireVisualStyle(
  domain: Domain,
  runtime: WireRuntimeState | undefined,
  simRunning: boolean
): {
  stroke: string;
  strokeWidth: number;
  dashArray?: string;
  secondaryStroke?: string;
  glow?: boolean;
} {
  if (!simRunning || !runtime) {
    if (domain === 'PE') {
      return {
        stroke: COLORS.acPeGreen,
        secondaryStroke: COLORS.acPeYellow,
        strokeWidth: 2.5,
        dashArray: '8 6',
      };
    }
    if (domain === 'PNEUMATIC') {
      return { stroke: '#60A5FA', strokeWidth: 3 };
    }
    if (domain === 'AC_POWER') {
      return { stroke: '#475569', strokeWidth: 2.6 };
    }
    return { stroke: '#64748B', strokeWidth: 2.2 };
  }

  if (runtime.isFaultOpen) {
    return { stroke: '#94A3B8', strokeWidth: 2, dashArray: '4 5' };
  }

  if (runtime.isShorted) {
    return { stroke: '#EF4444', strokeWidth: 4, glow: true };
  }

  if (runtime.isLeakPe) {
    return { stroke: '#F97316', strokeWidth: 3.5, dashArray: '6 4', glow: true };
  }

  if (domain === 'PNEUMATIC') {
    const pressurized = runtime.pressureBar > 1.0;
    return {
      stroke: pressurized ? COLORS.pneuHigh : COLORS.pneuLow,
      strokeWidth: pressurized ? 3.5 : 2.6,
    };
  }

  if (domain === 'DC_24V') {
    if (runtime.dcPotential === '+24V') {
      return { stroke: COLORS.dcHigh, strokeWidth: 2.6 };
    }
    if (runtime.dcPotential === '0V') {
      return { stroke: COLORS.dcGnd, strokeWidth: 2.4 };
    }
    if (runtime.dcPotential === 'SHORT') {
      return { stroke: COLORS.short, strokeWidth: 3.8, glow: true };
    }
    return { stroke: COLORS.dcFloat, strokeWidth: 2.0 };
  }

  if (domain === 'PE') {
    return {
      stroke: COLORS.acPeGreen,
      secondaryStroke: COLORS.acPeYellow,
      strokeWidth: 2.8,
      dashArray: '8 6',
    };
  }

  // AC_POWER
  switch (runtime.acLabel) {
    case 'L1':
      return { stroke: COLORS.acL1, strokeWidth: 2.8 };
    case 'L2':
      return { stroke: COLORS.acL2, strokeWidth: 2.8 };
    case 'L3':
      return { stroke: COLORS.acL3, strokeWidth: 2.8 };
    case 'N':
      return { stroke: COLORS.acN, strokeWidth: 2.6 };
    case 'PE':
      return {
        stroke: COLORS.acPeGreen,
        secondaryStroke: COLORS.acPeYellow,
        strokeWidth: 2.8,
        dashArray: '8 6',
      };
    case 'SHORT':
      return { stroke: COLORS.short, strokeWidth: 4, glow: true };
    case 'LEAK_PE':
      return { stroke: '#F97316', strokeWidth: 3.4, dashArray: '6 4', glow: true };
    default:
      return { stroke: COLORS.acFloat, strokeWidth: 2.2 };
  }
}

export function getLampHex(color?: string): { fill: string; glow: string } {
  switch (color) {
    case 'red':
      return { fill: '#EF4444', glow: '#FCA5A5' };
    case 'amber':
      return { fill: '#F59E0B', glow: '#FDE68A' };
    case 'blue':
      return { fill: '#3B82F6', glow: '#93C5FD' };
    case 'white':
      return { fill: '#FEF9C3', glow: '#FEF08A' };
    case 'green':
    default:
      return { fill: '#22C55E', glow: '#86EFAC' };
  }
}

export function formatBar(val: number): string {
  return `${Math.max(0, val).toFixed(2)} bar`;
}

export function formatMsToSec(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
}
