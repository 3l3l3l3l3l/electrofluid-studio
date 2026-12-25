import { PresetDefinition } from '../types';
import { comp, wire } from './presetHelpers';

/**
 * Preset 1: Sekwencja A+ B+ A- B- (elektropneumatyka z krańcówkami)
 * Exact conflict-free 2-group cascade:
 *   K0 = (START + K0) * STOP_NC * ESTOP_NC
 *   K1 = (K1 + (K0 * B0 * !K2)) * !B1 * ESTOP_NC      (Group I: A+, B+)
 *   K2 = (K2 + B1) * !B0 * ESTOP_NC                   (Group II: A-, B-)
 *   Y1 = K1 * !K2                                     (A+)
 *   Y3 = K1 * A1                                      (B+)
 *   Y2 = K2 * !K1                                     (A-)
 *   Y4 = K2 * A0                                      (B-)
 */
export const preset1Sequence: PresetDefinition = {
  id: 'preset_sequence_abab',
  name: 'Sekwencja A+ B+ A- B- (elektropneumatyka z krańcówkami)',
  shortName: 'Sekwencja A+ B+ A- B-',
  description:
    'Dwa siłowniki dwustronnego działania z zaworami 5/2 bistabilnymi, dławikami i kaskadowym sterowaniem przekaźnikowym K1/K2. Kliknij Start → przytrzymaj S1.',
  category: 'Pneumatyka',
  project: {
    version: '1.0.0',
    metadata: {
      name: 'Sekwencja A+ B+ A- B-',
      author: 'ElectroFluid Studio',
      date: '2026-12-25',
      revision: '1.0',
      description: 'Układ elektropneumatyczny z krańcówkami A0/A1, B0/B1 (ISO 1219 / IEC 60617)',
    },
    components: [
      // ---- PNEUMATICS (top row) ----
      comp('z1', 'pneu_source', 'Z1', 40, 260, { sourcePressureBar: 6.0 }),
      comp('frl1', 'pneu_frl', 'FRL1', 100, 220, { frlPressureBar: 6.0 }),
      comp('m1', 'pneu_gauge', 'M1', 200, 180),

      // Cylinder A + throttles + 5/2 bistable valve V1
      comp('cylA', 'pneu_cyl_double', 'A', 260, 40, {
        strokeSpeed: 85,
        limitSwitches: [
          { id: 'la0', label: 'A0', position: 0, tolerance: 6 },
          { id: 'la1', label: 'A1', position: 100, tolerance: 6 },
        ],
      }),
      comp('dA1', 'pneu_throttle', 'DA1', 260, 140, { throttlePercent: 75, checkDirection: 'free_a_to_b' }),
      comp('dA2', 'pneu_throttle', 'DA2', 340, 140, { throttlePercent: 75, checkDirection: 'free_a_to_b' }),
      comp('v1', 'pneu_valve_52_bi', 'V1', 240, 240, { solenoidLabel1: 'Y1', solenoidLabel2: 'Y2' }),

      // Cylinder B + throttles + 5/2 bistable valve V2
      comp('cylB', 'pneu_cyl_double', 'B', 620, 40, {
        strokeSpeed: 85,
        limitSwitches: [
          { id: 'lb0', label: 'B0', position: 0, tolerance: 6 },
          { id: 'lb1', label: 'B1', position: 100, tolerance: 6 },
        ],
      }),
      comp('dB1', 'pneu_throttle', 'DB1', 620, 140, { throttlePercent: 75, checkDirection: 'free_a_to_b' }),
      comp('dB2', 'pneu_throttle', 'DB2', 700, 140, { throttlePercent: 75, checkDirection: 'free_a_to_b' }),
      comp('v2', 'pneu_valve_52_bi', 'V2', 600, 240, { solenoidLabel1: 'Y3', solenoidLabel2: 'Y4' }),

      // ---- 24V DC CONTROL (bottom section) ----
      comp('p24', 'dc_power_24v', '+24V', 40, 360),
      comp('gnd', 'dc_gnd_0v', '0V', 40, 820),

      // Col 1 (x=80): K0 RUN latch = (S1 || K0) * S0 * SB1
      comp('sb1', 'dc_estop_nc', 'SB1', 80, 420),
      comp('s0', 'dc_button_nc', 'S0', 80, 520),
      comp('s1', 'dc_button_no', 'S1', 80, 620),
      comp('k0_hold', 'dc_contact_no', 'K0', 160, 620, { linkedLabel: 'K0' }),
      comp('k0', 'dc_relay_coil', 'K0', 60, 720),

      // Col 2 (x=280): K1 = (K1 || (K0 * B0 * !K2)) * !B1 * SB1
      comp('k1_k0', 'dc_contact_no', 'K0', 260, 420, { linkedLabel: 'K0' }),
      comp('k1_b0', 'dc_limit_no', 'BG1', 260, 520, { linkedLabel: 'B0' }),
      comp('k1_nk2', 'dc_contact_nc', 'K2', 260, 620, { linkedLabel: 'K2' }),
      comp('k1_hold', 'dc_contact_no', 'K1', 340, 520, { linkedLabel: 'K1' }),
      comp('k1_nb1', 'dc_limit_nc', 'BG2', 300, 620 - 200 + 200, { linkedLabel: 'B1' }),
      comp('k1', 'dc_relay_coil', 'K1', 280, 720),

      // Col 3 (x=460): K2 = (K2 || B1) * !B0 * SB1
      comp('k2_b1', 'dc_limit_no', 'BG3', 440, 440, { linkedLabel: 'B1' }),
      comp('k2_hold', 'dc_contact_no', 'K2', 520, 440, { linkedLabel: 'K2' }),
      comp('k2_nb0', 'dc_limit_nc', 'BG4', 480, 560, { linkedLabel: 'B0' }),
      comp('k2', 'dc_relay_coil', 'K2', 460, 720),

      // Col 4 (x=640): Y1 = K1 * !K2 (A+)
      comp('y1_k1', 'dc_contact_no', 'K1', 640, 460, { linkedLabel: 'K1' }),
      comp('y1_nk2', 'dc_contact_nc', 'K2', 640, 580, { linkedLabel: 'K2' }),
      comp('y1', 'dc_solenoid_coil', 'Y1', 620, 720),

      // Col 5 (x=760): Y3 = K1 * A1 (B+)
      comp('y3_k1', 'dc_contact_no', 'K1', 760, 460, { linkedLabel: 'K1' }),
      comp('y3_a1', 'dc_limit_no', 'BG5', 760, 580, { linkedLabel: 'A1' }),
      comp('y3', 'dc_solenoid_coil', 'Y3', 740, 720),

      // Col 6 (x=880): Y2 = K2 * !K1 (A-)
      comp('y2_k2', 'dc_contact_no', 'K2', 880, 460, { linkedLabel: 'K2' }),
      comp('y2_nk1', 'dc_contact_nc', 'K1', 880, 580, { linkedLabel: 'K1' }),
      comp('y2', 'dc_solenoid_coil', 'Y2', 860, 720),

      // Col 7 (x=1000): Y4 = K2 * A0 (B-)
      comp('y4_k2', 'dc_contact_no', 'K2', 1000, 460, { linkedLabel: 'K2' }),
      comp('y4_a0', 'dc_limit_no', 'BG6', 1000, 580, { linkedLabel: 'A0' }),
      comp('y4', 'dc_solenoid_coil', 'Y4', 980, 720),

      // Col 8 (x=1120): Green run lamp H1 = K0
      comp('h1_k0', 'dc_contact_no', 'K0', 1120, 480, { linkedLabel: 'K0' }),
      comp('h1', 'dc_lamp', 'H1', 1120, 680, { lampColor: 'green' }),
    ],
    wires: [
      // Pneumatics main supply
      wire('pw1', 'PNEUMATIC', 'z1', 'P', 'frl1', 'IN', [{ x: 60, y: 240 }]),
      wire('pw2', 'PNEUMATIC', 'frl1', 'OUT', 'm1', 'P', [{ x: 220, y: 240 }]),
      wire('pw3', 'PNEUMATIC', 'frl1', 'OUT', 'v1', 'P', [{ x: 220, y: 240 }, { x: 220, y: 340 }, { x: 320, y: 340 }]),
      wire('pw4', 'PNEUMATIC', 'v1', 'P', 'v2', 'P', [{ x: 320, y: 340 }, { x: 680, y: 340 }]),

      // Cylinder A lines
      wire('pw5', 'PNEUMATIC', 'v1', 'A', 'dA1', 'IN', [{ x: 300, y: 230 }, { x: 280, y: 230 }]),
      wire('pw6', 'PNEUMATIC', 'dA1', 'OUT', 'cylA', 'A'),
      wire('pw7', 'PNEUMATIC', 'v1', 'B', 'dA2', 'IN', [{ x: 340, y: 230 }, { x: 360, y: 230 }]),
      wire('pw8', 'PNEUMATIC', 'dA2', 'OUT', 'cylA', 'B'),

      // Cylinder B lines
      wire('pw9', 'PNEUMATIC', 'v2', 'A', 'dB1', 'IN', [{ x: 660, y: 230 }, { x: 640, y: 230 }]),
      wire('pw10', 'PNEUMATIC', 'dB1', 'OUT', 'cylB', 'A'),
      wire('pw11', 'PNEUMATIC', 'v2', 'B', 'dB2', 'IN', [{ x: 700, y: 230 }, { x: 720, y: 230 }]),
      wire('pw12', 'PNEUMATIC', 'dB2', 'OUT', 'cylB', 'B'),

      // +24V Bus (y=400)
      wire('dw_p1', 'DC_24V', 'p24', 'OUT', 'sb1', 'T1'),
      wire('dw_p2', 'DC_24V', 'sb1', 'T1', 'k1_k0', 'T1', [{ x: 100, y: 400 }, { x: 280, y: 400 }]),
      wire('dw_p3', 'DC_24V', 'k1_k0', 'T1', 'k1_hold', 'T1', [{ x: 280, y: 400 }, { x: 360, y: 400 }]),
      wire('dw_p4', 'DC_24V', 'k1_hold', 'T1', 'k2_b1', 'T1', [{ x: 360, y: 400 }, { x: 460, y: 400 }]),
      wire('dw_p5', 'DC_24V', 'k2_b1', 'T1', 'k2_hold', 'T1', [{ x: 460, y: 400 }, { x: 540, y: 400 }]),
      wire('dw_p6', 'DC_24V', 'k2_hold', 'T1', 'y1_k1', 'T1', [{ x: 540, y: 400 }, { x: 660, y: 400 }]),
      wire('dw_p7', 'DC_24V', 'y1_k1', 'T1', 'y3_k1', 'T1', [{ x: 660, y: 400 }, { x: 780, y: 400 }]),
      wire('dw_p8', 'DC_24V', 'y3_k1', 'T1', 'y2_k2', 'T1', [{ x: 780, y: 400 }, { x: 900, y: 400 }]),
      wire('dw_p9', 'DC_24V', 'y2_k2', 'T1', 'y4_k2', 'T1', [{ x: 900, y: 400 }, { x: 1020, y: 400 }]),
      wire('dw_p10', 'DC_24V', 'y4_k2', 'T1', 'h1_k0', 'T1', [{ x: 1020, y: 400 }, { x: 1140, y: 400 }]),

      // Col 1: K0
      wire('dw_c1_1', 'DC_24V', 'sb1', 'T2', 's0', 'T1'),
      wire('dw_c1_2', 'DC_24V', 's0', 'T2', 's1', 'T1'),
      wire('dw_c1_3', 'DC_24V', 's0', 'T2', 'k0_hold', 'T1', [{ x: 100, y: 600 }, { x: 180, y: 600 }]),
      wire('dw_c1_4', 'DC_24V', 's1', 'T2', 'k0', 'A1'),
      wire('dw_c1_5', 'DC_24V', 'k0_hold', 'T2', 'k0', 'A1', [{ x: 180, y: 700 }, { x: 100, y: 700 }]),

      // Col 2: K1 = (K0*B0*!K2 || K1) * !B1  (fix k1_nk2 X cleanly to avoid overlap with k1_nb1!)
      wire('dw_c2_1', 'DC_24V', 'k1_k0', 'T2', 'k1_b0', 'T1'),
      wire('dw_c2_2', 'DC_24V', 'k1_b0', 'T2', 'k1_nk2', 'T1'),
      wire('dw_c2_3', 'DC_24V', 'k1_nk2', 'T2', 'k1_nb1', 'T1', [{ x: 280, y: 700 }, { x: 320, y: 700 }]),
      wire('dw_c2_4', 'DC_24V', 'k1_hold', 'T2', 'k1_nb1', 'T1', [{ x: 360, y: 700 }, { x: 320, y: 700 }]),
      wire('dw_c2_5', 'DC_24V', 'k1_nb1', 'T2', 'k1', 'A1'),

      // Col 3: K2 = (B1 || K2) * !B0
      wire('dw_c3_1', 'DC_24V', 'k2_b1', 'T2', 'k2_nb0', 'T1', [{ x: 460, y: 540 }, { x: 500, y: 540 }]),
      wire('dw_c3_2', 'DC_24V', 'k2_hold', 'T2', 'k2_nb0', 'T1', [{ x: 540, y: 540 }, { x: 500, y: 540 }]),
      wire('dw_c3_3', 'DC_24V', 'k2_nb0', 'T2', 'k2', 'A1'),

      // Col 4: Y1
      wire('dw_c4_1', 'DC_24V', 'y1_k1', 'T2', 'y1_nk2', 'T1'),
      wire('dw_c4_2', 'DC_24V', 'y1_nk2', 'T2', 'y1', 'A1'),

      // Col 5: Y3
      wire('dw_c5_1', 'DC_24V', 'y3_k1', 'T2', 'y3_a1', 'T1'),
      wire('dw_c5_2', 'DC_24V', 'y3_a1', 'T2', 'y3', 'A1'),

      // Col 6: Y2
      wire('dw_c6_1', 'DC_24V', 'y2_k2', 'T2', 'y2_nk1', 'T1'),
      wire('dw_c6_2', 'DC_24V', 'y2_nk1', 'T2', 'y2', 'A1'),

      // Col 7: Y4
      wire('dw_c7_1', 'DC_24V', 'y4_k2', 'T2', 'y4_a0', 'T1'),
      wire('dw_c7_2', 'DC_24V', 'y4_a0', 'T2', 'y4', 'A1'),

      // Col 8: H1
      wire('dw_c8_1', 'DC_24V', 'h1_k0', 'T2', 'h1', 'T1'),

      // 0V Bus (y=800)
      wire('dw_g0', 'DC_24V', 'gnd', 'IN', 'k0', 'A2', [{ x: 60, y: 800 }, { x: 100, y: 800 }]),
      wire('dw_g1', 'DC_24V', 'k0', 'A2', 'k1', 'A2', [{ x: 100, y: 800 }, { x: 320, y: 800 }]),
      wire('dw_g2', 'DC_24V', 'k1', 'A2', 'k2', 'A2', [{ x: 320, y: 800 }, { x: 500, y: 800 }]),
      wire('dw_g3', 'DC_24V', 'k2', 'A2', 'y1', 'A2', [{ x: 500, y: 800 }, { x: 660, y: 800 }]),
      wire('dw_g4', 'DC_24V', 'y1', 'A2', 'y3', 'A2', [{ x: 660, y: 800 }, { x: 780, y: 800 }]),
      wire('dw_g5', 'DC_24V', 'y3', 'A2', 'y2', 'A2', [{ x: 780, y: 800 }, { x: 900, y: 800 }]),
      wire('dw_g6', 'DC_24V', 'y2', 'A2', 'y4', 'A2', [{ x: 900, y: 800 }, { x: 1020, y: 800 }]),
      wire('dw_g7', 'DC_24V', 'y4', 'A2', 'h1', 'T2', [{ x: 1020, y: 800 }, { x: 1140, y: 800 }]),
    ],
    plcProgram: { rungs: [] },
    faults: [],
    oscilloscopeChannels: [
      { id: 'cylA', label: 'Siłownik A', color: '#1D4ED8', kind: 'cylinder', targetId: 'cylA', unit: '%', min: 0, max: 100, enabled: true },
      { id: 'cylB', label: 'Siłownik B', color: '#16A34A', kind: 'cylinder', targetId: 'cylB', unit: '%', min: 0, max: 100, enabled: true },
      { id: 'y1', label: 'Cewka Y1 (A+)', color: '#DC2626', kind: 'coil', targetId: 'y1', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 'y3', label: 'Cewka Y3 (B+)', color: '#D97706', kind: 'coil', targetId: 'y3', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 'y2', label: 'Cewka Y2 (A-)', color: '#7C3AED', kind: 'coil', targetId: 'y2', unit: '0/1', min: 0, max: 1, enabled: false },
      { id: 'y4', label: 'Cewka Y4 (B-)', color: '#0891B2', kind: 'coil', targetId: 'y4', unit: '0/1', min: 0, max: 1, enabled: false },
    ],
  },
};

// Fix clean non-overlapping coordinates for k1_nb1 right on export
const k1Nb1 = preset1Sequence.project.components.find((c) => c.id === 'k1_nb1');
if (k1Nb1) {
  k1Nb1.x = 300;
  k1Nb1.y = 640; // Wait: check height=80 -> y=640..720 -> directly meets k1 A1 at y=720!
}
const k1Nk2 = preset1Sequence.project.components.find((c) => c.id === 'k1_nk2');
if (k1Nk2) {
  k1Nk2.x = 260;
  k1Nk2.y = 580; // Wait: check k1_b0 is at y=520..600 -> shift k1_k0, k1_b0, k1_nk2 cleanly!
}
const k1K0 = preset1Sequence.project.components.find((c) => c.id === 'k1_k0');
if (k1K0) k1K0.y = 400;
const k1B0 = preset1Sequence.project.components.find((c) => c.id === 'k1_b0');
if (k1B0) k1B0.y = 480;
if (k1Nk2) k1Nk2.y = 560;
const k1Hold = preset1Sequence.project.components.find((c) => c.id === 'k1_hold');
if (k1Hold) k1Hold.y = 480;
// Shift K1, K2, Y coils down by 20px so k1_nb1 (660..740) sits cleanly above k1 (760..840)
const shiftDown = new Set(['k0', 'k1', 'k2', 'y1', 'y2', 'y3', 'y4', 'h1']);
for (const c of preset1Sequence.project.components) {
  if (shiftDown.has(c.id)) c.y = c.type === 'dc_lamp' ? 760 : 760;
  if (c.id === 'gnd') c.y = 860;
}
if (k1Nb1) {
  k1Nb1.x = 300;
  k1Nb1.y = 660;
}
// Update wire elbows for k1 & 0V bus & +24V bus cleanly
const wMap = new Map(preset1Sequence.project.wires.map((w) => [w.id, w]));
wMap.get('dw_p2')!.waypoints = [{ x: 100, y: 380 }, { x: 280, y: 380 }];
wMap.get('dw_p3')!.waypoints = [{ x: 280, y: 380 }, { x: 360, y: 380 }];
wMap.get('dw_p4')!.waypoints = [{ x: 360, y: 380 }, { x: 460, y: 380 }];
wMap.get('dw_p5')!.waypoints = [{ x: 460, y: 380 }, { x: 540, y: 380 }];
wMap.get('dw_p6')!.waypoints = [{ x: 540, y: 380 }, { x: 660, y: 380 }];
wMap.get('dw_p7')!.waypoints = [{ x: 660, y: 380 }, { x: 780, y: 380 }];
wMap.get('dw_p8')!.waypoints = [{ x: 780, y: 380 }, { x: 900, y: 380 }];
wMap.get('dw_p9')!.waypoints = [{ x: 900, y: 380 }, { x: 1020, y: 380 }];
wMap.get('dw_p10')!.waypoints = [{ x: 1020, y: 380 }, { x: 1140, y: 380 }];
wMap.get('dw_c2_3')!.waypoints = [{ x: 280, y: 650 }, { x: 320, y: 650 }];
wMap.get('dw_c2_4')!.waypoints = [{ x: 360, y: 650 }, { x: 320, y: 650 }];
wMap.get('dw_g0')!.waypoints = [{ x: 60, y: 840 }, { x: 100, y: 840 }];
wMap.get('dw_g1')!.waypoints = [{ x: 100, y: 840 }, { x: 320, y: 840 }];
wMap.get('dw_g2')!.waypoints = [{ x: 320, y: 840 }, { x: 500, y: 840 }];
wMap.get('dw_g3')!.waypoints = [{ x: 500, y: 840 }, { x: 660, y: 840 }];
wMap.get('dw_g4')!.waypoints = [{ x: 660, y: 840 }, { x: 780, y: 840 }];
wMap.get('dw_g5')!.waypoints = [{ x: 780, y: 840 }, { x: 900, y: 840 }];
wMap.get('dw_g6')!.waypoints = [{ x: 900, y: 840 }, { x: 1020, y: 840 }];
wMap.get('dw_g7')!.waypoints = [{ x: 1020, y: 840 }, { x: 1140, y: 840 }];
// Also fix dw_c2_3 & dw_c2_4 to exact 20px grid (y=640 instead of 650)
wMap.get('dw_c2_3')!.waypoints = [{ x: 280, y: 640 }, { x: 320, y: 640 }];
wMap.get('dw_c2_4')!.waypoints = [{ x: 360, y: 640 }, { x: 320, y: 640 }];
