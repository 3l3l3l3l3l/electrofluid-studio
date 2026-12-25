export type FaultType =
  | 'open_coil'
  | 'open_wire'
  | 'stuck_valve'
  | 'pe_leakage'
  | 'phase_loss'
  | 'welded_contact'
  | 'short_dc'
  | 'short_ac';

export interface FaultEntry {
  id: string;
  targetKind: 'component' | 'wire';
  targetId: string;
  faultType: FaultType;
  hidden: boolean;
  hint?: string;
}

export interface ExamState {
  active: boolean;
  status: 'idle' | 'running' | 'won' | 'failed';
  startedAtMs: number;
  elapsedSeconds: number;
  targetFault: FaultEntry | null;
  hintsUsed: number;
  hintTexts: string[];
  attempts: number;
  maxAttempts: number;
  lastFeedback: string | null;
  score: number | null;
}

export const FAULT_LABELS: Record<FaultType, string> = {
  open_coil: 'Przepalona cewka / odbiornik',
  open_wire: 'Przerwany przewód / brak ciągłości',
  stuck_valve: 'Zablokowany zawór pneumatyczny',
  pe_leakage: 'Zwarcie / upływ prądu do PE (wyzwala RCD)',
  phase_loss: 'Zanik jednej fazy',
  welded_contact: 'Sklejony styk (zwarty na stałe)',
  short_dc: 'Zwarcie +24V DC do 0V',
  short_ac: 'Zwarcie międzyfazowe L-L / L-N',
};
