import { PresetDefinition } from '../types';
import { comp, wire } from './presetHelpers';

/**
 * Preset 2: Układ elektropneumatyczny z samopodtrzymaniem i opóźnieniem TON
 * Press S1 (START) -> K1 latches -> Y1 extends cylinder A -> A1 starts TON T1 (3.0s)
 * -> after 3.0s T1 NC opens -> K1 drops -> Y1 drops -> spring returns 5/2 valve -> A retracts.
 */
export const preset2TonLatch: PresetDefinition = {
  id: 'preset_ton_latch',
  name: 'Układ elektropneumatyczny z samopodtrzymaniem i opóźnieniem TON',
  shortName: 'Samopodtrzymanie + TON',
  description:
    'Siłownik sterowany zaworem 5/2 monostabilnym z dławikiem 60%, manometrem, samopodtrzymaniem K1 oraz automatycznym powrotem po odliczeniu czasu T1 (3 s).',
  category: 'Pneumatyka',
  project: {
    version: '1.0.0',
    metadata: {
      name: 'Samopodtrzymanie i opóźnienie TON',
      author: 'ElectroFluid Studio',
      date: '2026-12-25',
      revision: '1.0',
      description: 'Układ 5/2 mono + dławik 60% + przekaźnik czasowy TON 3s',
    },
    components: [
      // Pneumatics (top)
      comp('z1', 'pneu_source', 'Z1', 120, 260, { sourcePressureBar: 6.0 }),
      comp('frl1', 'pneu_frl', 'FRL1', 180, 220, { frlPressureBar: 6.0 }),
      comp('m1', 'pneu_gauge', 'M1', 280, 180),
      comp('cylA', 'pneu_cyl_double', 'A', 360, 40, {
        strokeSpeed: 80,
        limitSwitches: [
          { id: 'a0', label: 'A0', position: 0, tolerance: 6 },
          { id: 'a1', label: 'A1', position: 100, tolerance: 6 },
        ],
      }),
      comp('d1', 'pneu_throttle', 'D1', 440, 140, { throttlePercent: 55, checkDirection: 'free_a_to_b' }),
      comp('v1', 'pneu_valve_52_mono', 'V1', 340, 240, { solenoidLabel1: 'Y1' }),

      // 24V DC Control (bottom)
      comp('p24', 'dc_power_24v', '+24V', 60, 380),
      comp('gnd', 'dc_gnd_0v', '0V', 60, 820),

      // Col 1: K1 self-hold = E-STOP * STOP * (START || K1) * !T1
      comp('sb1', 'dc_estop_nc', 'SB1', 140, 440),
      comp('s0', 'dc_button_nc', 'S0', 140, 520),
      comp('s1', 'dc_button_no', 'S1', 140, 600),
      comp('k1_h', 'dc_contact_no', 'K1', 240, 600, { linkedLabel: 'K1' }),
      comp('t1_nc', 'dc_contact_nc', 'T1', 140, 680, { linkedLabel: 'T1' }),
      comp('k1', 'dc_relay_coil', 'K1', 120, 740), // wait: avoid overlapping T1_nc bottom (760)! Move coils to y=760? Wait: adjust Y cleanly below!

      // Col 2: Y1 = K1
      comp('y1_k1', 'dc_contact_no', 'K1', 360, 520, { linkedLabel: 'K1' }),
      comp('y1', 'dc_solenoid_coil', 'Y1', 340, 700),

      // Col 3: Green Lamp H1 = K1
      comp('h1_k1', 'dc_contact_no', 'K1', 480, 520, { linkedLabel: 'K1' }),
      comp('h1', 'dc_lamp', 'H1', 480, 700, { lampColor: 'green' }),

      // Col 4: TON T1 = A1
      comp('a1_lim', 'dc_limit_no', 'BG1', 600, 520, { linkedLabel: 'A1' }),
      comp('t1', 'dc_timer_ton', 'T1', 580, 700, { timerDelayMs: 3000 }),

      // Col 5: Amber Lamp H2 = A1
      comp('a1_h2', 'dc_limit_no', 'BG2', 740, 520, { linkedLabel: 'A1' }),
      comp('h2', 'dc_lamp', 'H2', 740, 700, { lampColor: 'amber' }),
    ],
    wires: [
      // Pneumatics
      wire('pw1', 'PNEUMATIC', 'z1', 'P', 'frl1', 'IN', [{ x: 140, y: 240 }]),
      wire('pw2', 'PNEUMATIC', 'frl1', 'OUT', 'm1', 'P', [{ x: 300, y: 240 }]),
      wire('pw3', 'PNEUMATIC', 'frl1', 'OUT', 'v1', 'P', [{ x: 300, y: 240 }, { x: 300, y: 340 }, { x: 420, y: 340 }]),
      wire('pw4', 'PNEUMATIC', 'v1', 'A', 'cylA', 'A', [{ x: 400, y: 200 }, { x: 380, y: 200 }]),
      wire('pw5', 'PNEUMATIC', 'v1', 'B', 'd1', 'IN', [{ x: 440, y: 230 }, { x: 460, y: 230 }]),
      wire('pw6', 'PNEUMATIC', 'd1', 'OUT', 'cylA', 'B'),

      // +24V Bus (y=420)
      wire('dp0', 'DC_24V', 'p24', 'OUT', 'sb1', 'T1', [{ x: 80, y: 420 }, { x: 160, y: 420 }]),
      wire('dp1', 'DC_24V', 'sb1', 'T1', 'y1_k1', 'T1', [{ x: 160, y: 420 }, { x: 380, y: 420 }]),
      wire('dp2', 'DC_24V', 'y1_k1', 'T1', 'h1_k1', 'T1', [{ x: 380, y: 420 }, { x: 500, y: 420 }]),
      wire('dp3', 'DC_24V', 'h1_k1', 'T1', 'a1_lim', 'T1', [{ x: 500, y: 420 }, { x: 620, y: 420 }]),
      wire('dp4', 'DC_24V', 'a1_lim', 'T1', 'a1_h2', 'T1', [{ x: 620, y: 420 }, { x: 760, y: 420 }]),

      // Col 1: K1
      wire('dc1', 'DC_24V', 'sb1', 'T2', 's0', 'T1'),
      wire('dc2', 'DC_24V', 's0', 'T2', 's1', 'T1'),
      wire('dc3', 'DC_24V', 's0', 'T2', 'k1_h', 'T1', [{ x: 160, y: 600 }, { x: 260, y: 600 }]),
      wire('dc4', 'DC_24V', 's1', 'T2', 't1_nc', 'T1'),
      wire('dc5', 'DC_24V', 'k1_h', 'T2', 't1_nc', 'T1', [{ x: 260, y: 680 }, { x: 160, y: 680 }]),
      wire('dc6', 'DC_24V', 't1_nc', 'T2', 'k1', 'A1'),

      // Col 2-5
      wire('dc7', 'DC_24V', 'y1_k1', 'T2', 'y1', 'A1'),
      wire('dc8', 'DC_24V', 'h1_k1', 'T2', 'h1', 'T1'),
      wire('dc9', 'DC_24V', 'a1_lim', 'T2', 't1', 'A1'),
      wire('dc10', 'DC_24V', 'a1_h2', 'T2', 'h2', 'T1'),

      // 0V Bus (y=880)
      wire('dg0', 'DC_24V', 'gnd', 'IN', 'k1', 'A2', [{ x: 80, y: 880 }, { x: 160, y: 880 }]),
      wire('dg1', 'DC_24V', 'k1', 'A2', 'y1', 'A2', [{ x: 160, y: 880 }, { x: 380, y: 880 }]),
      wire('dg2', 'DC_24V', 'y1', 'A2', 'h1', 'T2', [{ x: 380, y: 880 }, { x: 500, y: 880 }]),
      wire('dg3', 'DC_24V', 'h1', 'T2', 't1', 'A2', [{ x: 500, y: 880 }, { x: 620, y: 880 }]),
      wire('dg4', 'DC_24V', 't1', 'A2', 'h2', 'T2', [{ x: 620, y: 880 }, { x: 760, y: 880 }]),
    ],
    plcProgram: { rungs: [] },
    faults: [],
    oscilloscopeChannels: [
      { id: 'cylA', label: 'Siłownik A', color: '#1D4ED8', kind: 'cylinder', targetId: 'cylA', unit: '%', min: 0, max: 100, enabled: true },
      { id: 'k1', label: 'Przekaźnik K1', color: '#16A34A', kind: 'coil', targetId: 'k1', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 'y1', label: 'Cewka Y1', color: '#DC2626', kind: 'coil', targetId: 'y1', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 't1', label: 'Timer TON T1', color: '#D97706', kind: 'coil', targetId: 't1', unit: '0/1', min: 0, max: 1, enabled: true },
    ],
  },
};

// Space Col 1 vertically cleanly so no contact touches another (each contact height=80)
const byId = new Map(preset2TonLatch.project.components.map((c) => [c.id, c]));
byId.get('sb1')!.y = 440;     // 440..520
byId.get('s0')!.y = 520;      // 520..600 -> wait add 20px gap:
byId.get('sb1')!.y = 440;     // 440..520
byId.get('s0')!.y = 540;      // 540..620
byId.get('s1')!.y = 640;      // 640..720
byId.get('k1_h')!.y = 640;    // 640..720
byId.get('t1_nc')!.y = 740;   // 740..820
byId.get('k1')!.y = 840;      // 840..920
byId.get('y1')!.y = 840;
byId.get('h1')!.y = 840;
byId.get('t1')!.y = 840;
byId.get('h2')!.y = 840;
byId.get('gnd')!.y = 940;
const w2 = new Map(preset2TonLatch.project.wires.map((w) => [w.id, w]));
w2.get('dc3')!.waypoints = [{ x: 160, y: 630 }, { x: 260, y: 630 }];
w2.get('dc3')!.waypoints = [{ x: 160, y: 620 }, { x: 260, y: 620 }];
w2.get('dc5')!.waypoints = [{ x: 260, y: 740 }, { x: 160, y: 740 }];
w2.get('dg0')!.waypoints = [{ x: 80, y: 940 }, { x: 160, y: 940 }];
w2.get('dg1')!.waypoints = [{ x: 160, y: 940 }, { x: 380, y: 940 }];
w2.get('dg2')!.waypoints = [{ x: 380, y: 940 }, { x: 500, y: 940 }];
w2.get('dg3')!.waypoints = [{ x: 500, y: 940 }, { x: 620, y: 940 }];
w2.get('dg4')!.waypoints = [{ x: 620, y: 940 }, { x: 760, y: 940 }];
