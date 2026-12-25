import { PresetDefinition } from '../types';
import { preset1Sequence } from './preset1_sequence';
import { preset2TonLatch } from './preset2_ton_latch';
import { preset3StarDelta } from './preset3_star_delta';
import { preset4ReversingRcd } from './preset4_reversing_rcd';
import { preset5PlcSorting } from './preset5_plc_sorting';

export const PRESETS: PresetDefinition[] = [
  preset1Sequence,
  preset2TonLatch,
  preset3StarDelta,
  preset4ReversingRcd,
  preset5PlcSorting,
];
