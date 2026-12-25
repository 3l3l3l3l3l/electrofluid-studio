import { PresetDefinition } from '../types';
import { comp, wire } from './presetHelpers';

/**
 * Preset 3: Rozruch silnika 3-fazowego Gwiazda-Trójkąt (Y/Δ) z przekaźnikiem czasowym
 * Power (left): 3~ Supply -> RCD 4P 30mA -> MCB 3P Q1 ->
 *   KM1 (main) -> F1 (thermal) -> M1 (U1, V1, W1)
 *   KM3 (delta): L1->W2, L2->U2, L3->V2  (closed triangle, CW positive sequence!)
 *   KM2 (star): bridges U2-V2-W2 together
 * Control (right): +24V -> Q2 (MCB 1P) -> E-STOP -> F1 NC -> STOP -> (START || KM1) -> KM1 + T1(4s)
 *   KM2 = KM1 * !T1 * !KM3   (Star)
 *   KM3 = KM1 * T1 * !KM2    (Delta)
 */
export const preset3StarDelta: PresetDefinition = {
  id: 'preset_star_delta',
  name: 'Rozruch silnika 3-fazowego Gwiazda-Trójkąt (Y/Δ)',
  shortName: 'Gwiazda-Trójkąt (Y/Δ)',
  description:
    'Pełny tor siłowy 400V AC z RCD 4P 30mA, MCB 3P, termikiem F1 i stycznikami KM1/KM2(Y)/KM3(Δ) oraz blokadą elektryczną i przekaźnikiem czasowym TON (4 s).',
  category: 'Elektryka',
  project: {
    version: '1.0.0',
    metadata: {
      name: 'Rozruch silnika Y/Δ (400V AC)',
      author: 'ElectroFluid Studio',
      date: '2026-12-25',
      revision: '1.0',
      description: 'Układ rozruchu Gwiazda-Trójkąt z blokadą KM2/KM3, RCD 30mA i termikiem F1',
    },
    components: [
      // ---- 400V AC POWER CIRCUIT (left) ----
      comp('sup', 'ac_supply_3p', 'X1', 80, 40),
      comp('rcd', 'ac_rcd_4p', 'RCD1', 80, 120, { rcdSensitivityMa: 30 }),
      comp('q1', 'ac_mcb_3p', 'Q1', 80, 240, { mcbRatingA: 16 }),

      comp('km1', 'ac_contactor_3p', 'KM1', 80, 380),
      comp('f1', 'ac_thermal_relay', 'F1', 80, 500, { thermalCurrentLimit: 110 }),
      comp('m1', 'ac_motor_3p', 'M1', 80, 640, {
        motorPowerKw: 7.5,
        motorRpmNominal: 1450,
        motorLoadPercent: 85,
        motorStartupMs: 2200,
      }),

      // Delta contactor KM3 & Star contactor KM2 placed cleanly to the right of main column
      comp('km3', 'ac_contactor_3p', 'KM3', 300, 380),
      comp('km2', 'ac_contactor_3p', 'KM2', 460, 380),

      // ---- 24V DC CONTROL CIRCUIT (right) ----
      comp('p24', 'dc_power_24v', '+24V', 640, 40),
      comp('q2', 'ac_mcb_1p', 'Q2', 640, 120, { mcbRatingA: 4 }),
      comp('sb1', 'dc_estop_nc', 'SB1', 640, 220),
      comp('f1_nc', 'dc_contact_nc', 'F1', 640, 320, { linkedLabel: 'F1' }),
      comp('s0', 'dc_button_nc', 'S0', 640, 420),

      // Start || KM1 self-hold
      comp('s1', 'dc_button_no', 'S1', 640, 540),
      comp('km1_h', 'dc_contact_no', 'KM1', 740, 540, { linkedLabel: 'KM1' }),
      comp('km1_c', 'dc_relay_coil', 'KM1', 620, 680),

      // Timer T1 TON (4s) + Star lamp / Main lamp
      comp('t1_c', 'dc_timer_ton', 'T1', 760, 680, { timerDelayMs: 4000 }),

      // Star KM2 = !T1 * !KM3
      comp('t1_nc', 'dc_contact_nc', 'T1', 900, 460, { linkedLabel: 'T1' }),
      comp('km3_nc', 'dc_contact_nc', 'KM3', 900, 560, { linkedLabel: 'KM3' }),
      comp('km2_c', 'dc_relay_coil', 'KM2', 880, 680),

      // Delta KM3 = T1 * !KM2
      comp('t1_no', 'dc_contact_no', 'T1', 1020, 460, { linkedLabel: 'T1' }),
      comp('km2_nc', 'dc_contact_nc', 'KM2', 1020, 560, { linkedLabel: 'KM2' }),
      comp('km3_c', 'dc_relay_coil', 'KM3', 1000, 680),

      // Lamps H1 (KM1 run green), H2 (KM2 Star amber), H3 (KM3 Delta blue)
      comp('h2_km2', 'dc_contact_no', 'KM2', 1140, 560, { linkedLabel: 'KM2' }),
      comp('h2', 'dc_lamp', 'H2', 1140, 680, { lampColor: 'amber' }),
      comp('h3_km3', 'dc_contact_no', 'KM3', 1220, 560, { linkedLabel: 'KM3' }),
      comp('h3', 'dc_lamp', 'H3', 1220, 680, { lampColor: 'blue' }),

      comp('gnd', 'dc_gnd_0v', '0V', 640, 820),
    ],
    wires: [
      // Supply -> RCD
      wire('ac1', 'AC_POWER', 'sup', 'L1', 'rcd', 'L1_IN'),
      wire('ac2', 'AC_POWER', 'sup', 'L2', 'rcd', 'L2_IN'),
      wire('ac3', 'AC_POWER', 'sup', 'L3', 'rcd', 'L3_IN'),
      wire('ac4', 'AC_POWER', 'sup', 'N', 'rcd', 'N_IN'),
      // PE directly to Motor
      wire('pe1', 'PE', 'sup', 'PE', 'm1', 'PE', [{ x: 260, y: 100 }, { x: 260, y: 620 }, { x: 220, y: 620 }]),

      // RCD -> Q1
      wire('ac5', 'AC_POWER', 'rcd', 'L1_OUT', 'q1', 'L1_IN'),
      wire('ac6', 'AC_POWER', 'rcd', 'L2_OUT', 'q1', 'L2_IN'),
      wire('ac7', 'AC_POWER', 'rcd', 'L3_OUT', 'q1', 'L3_IN'),

      // Q1 -> KM1 (main)
      wire('ac8', 'AC_POWER', 'q1', 'L1_OUT', 'km1', 'L1_IN'),
      wire('ac9', 'AC_POWER', 'q1', 'L2_OUT', 'km1', 'L2_IN'),
      wire('ac10', 'AC_POWER', 'q1', 'L3_OUT', 'km1', 'L3_IN'),

      // KM1 -> F1 -> M1 (U1, V1, W1)
      wire('ac11', 'AC_POWER', 'km1', 'L1_OUT', 'f1', 'L1_IN'),
      wire('ac12', 'AC_POWER', 'km1', 'L2_OUT', 'f1', 'L2_IN'),
      wire('ac13', 'AC_POWER', 'km1', 'L3_OUT', 'f1', 'L3_IN'),
      wire('ac14', 'AC_POWER', 'f1', 'L1_OUT', 'm1', 'U1'),
      wire('ac15', 'AC_POWER', 'f1', 'L2_OUT', 'm1', 'V1'),
      wire('ac16', 'AC_POWER', 'f1', 'L3_OUT', 'm1', 'W1'),

      // Q1 -> KM3 (Delta supply L1, L2, L3)
      wire('ac_d1', 'AC_POWER', 'q1', 'L1_OUT', 'km3', 'L1_IN', [{ x: 100, y: 340 }, { x: 320, y: 340 }]),
      wire('ac_d2', 'AC_POWER', 'q1', 'L2_OUT', 'km3', 'L2_IN', [{ x: 140, y: 350 }, { x: 360, y: 350 }]),
      wire('ac_d3', 'AC_POWER', 'q1', 'L3_OUT', 'km3', 'L3_IN', [{ x: 180, y: 360 }, { x: 400, y: 360 }]),

      // KM3 outputs -> Motor bottom terminals (Delta: L1->W2, L2->U2, L3->V2)
      wire('ac_do1', 'AC_POWER', 'km3', 'L1_OUT', 'm1', 'W2', [{ x: 320, y: 800 }, { x: 180, y: 800 }]),
      wire('ac_do2', 'AC_POWER', 'km3', 'L2_OUT', 'm1', 'U2', [{ x: 360, y: 820 }, { x: 100, y: 820 }]),
      wire('ac_do3', 'AC_POWER', 'km3', 'L3_OUT', 'm1', 'V2', [{ x: 400, y: 840 }, { x: 140, y: 840 }]),

      // KM2 Star point shorting bar on top (1-3-5 bridged together!)
      wire('ac_ytop1', 'AC_POWER', 'km2', 'L1_IN', 'km2', 'L2_IN', [{ x: 480, y: 360 }, { x: 520, y: 360 }]),
      wire('ac_ytop2', 'AC_POWER', 'km2', 'L2_IN', 'km2', 'L3_IN', [{ x: 520, y: 360 }, { x: 560, y: 360 }]),

      // KM2 outputs -> Motor bottom terminals (U2, V2, W2)
      wire('ac_yo1', 'AC_POWER', 'km2', 'L1_OUT', 'm1', 'U2', [{ x: 480, y: 820 }, { x: 100, y: 820 }]),
      wire('ac_yo2', 'AC_POWER', 'km2', 'L2_OUT', 'm1', 'V2', [{ x: 520, y: 840 }, { x: 140, y: 840 }]),
      wire('ac_yo3', 'AC_POWER', 'km2', 'L3_OUT', 'm1', 'W2', [{ x: 560, y: 800 }, { x: 180, y: 800 }]),

      // ---- 24V DC Control Wiring ----
      wire('dc0', 'DC_24V', 'p24', 'OUT', 'q2', 'L_IN'),
      wire('dc1', 'DC_24V', 'q2', 'L_OUT', 'sb1', 'T1'),
      wire('dc2', 'DC_24V', 'sb1', 'T2', 'f1_nc', 'T1'),
      wire('dc3', 'DC_24V', 'f1_nc', 'T2', 's0', 'T1'),
      wire('dc4', 'DC_24V', 's0', 'T2', 's1', 'T1'),
      wire('dc5', 'DC_24V', 's0', 'T2', 'km1_h', 'T1', [{ x: 660, y: 520 }, { x: 760, y: 520 }]),

      // Common switched control rail after Start || KM1 (y=640)
      wire('dc6', 'DC_24V', 's1', 'T2', 'km1_c', 'A1'),
      wire('dc7', 'DC_24V', 'km1_h', 'T2', 'km1_c', 'A1', [{ x: 760, y: 640 }, { x: 660, y: 640 }]),
      wire('dc8', 'DC_24V', 'km1_h', 'T2', 't1_c', 'A1', [{ x: 760, y: 640 }, { x: 800, y: 640 }]),
      wire('dc9', 'DC_24V', 't1_c', 'A1', 't1_nc', 'T1', [{ x: 800, y: 440 }, { x: 920, y: 440 }]),
      wire('dc10', 'DC_24V', 't1_nc', 'T1', 't1_no', 'T1', [{ x: 920, y: 440 }, { x: 1040, y: 440 }]),

      // Star & Delta coil branches with electrical interlocks
      wire('dc11', 'DC_24V', 't1_nc', 'T2', 'km3_nc', 'T1'),
      wire('dc12', 'DC_24V', 'km3_nc', 'T2', 'km2_c', 'A1'),
      wire('dc13', 'DC_24V', 't1_no', 'T2', 'km2_nc', 'T1'),
      wire('dc14', 'DC_24V', 'km2_nc', 'T2', 'km3_c', 'A1'),

      // Lamp feeds (live from SB1/F1/S0 rail when KM2/KM3 on)
      wire('dc15', 'DC_24V', 't1_no', 'T1', 'h2_km2', 'T1', [{ x: 1040, y: 440 }, { x: 1160, y: 440 }]),
      wire('dc16', 'DC_24V', 'h2_km2', 'T1', 'h3_km3', 'T1', [{ x: 1160, y: 440 }, { x: 1240, y: 440 }]),
      wire('dc17', 'DC_24V', 'h2_km2', 'T2', 'h2', 'T1'),
      wire('dc18', 'DC_24V', 'h3_km3', 'T2', 'h3', 'T1'),

      // 0V Return Bus (y=780)
      wire('dg0', 'DC_24V', 'gnd', 'IN', 'km1_c', 'A2', [{ x: 660, y: 780 }]),
      wire('dg1', 'DC_24V', 'km1_c', 'A2', 't1_c', 'A2', [{ x: 660, y: 780 }, { x: 800, y: 780 }]),
      wire('dg2', 'DC_24V', 't1_c', 'A2', 'km2_c', 'A2', [{ x: 800, y: 780 }, { x: 920, y: 780 }]),
      wire('dg3', 'DC_24V', 'km2_c', 'A2', 'km3_c', 'A2', [{ x: 920, y: 780 }, { x: 1040, y: 780 }]),
      wire('dg4', 'DC_24V', 'km3_c', 'A2', 'h2', 'T2', [{ x: 1040, y: 780 }, { x: 1160, y: 780 }]),
      wire('dg5', 'DC_24V', 'h2', 'T2', 'h3', 'T2', [{ x: 1160, y: 780 }, { x: 1240, y: 780 }]),
    ],
    plcProgram: { rungs: [] },
    faults: [],
    oscilloscopeChannels: [
      { id: 'rpm', label: 'Obroty M1', color: '#16A34A', kind: 'motor_rpm', targetId: 'm1', unit: 'rpm', min: 0, max: 1600, enabled: true },
      { id: 'km1', label: 'KM1 (Główny)', color: '#0F172A', kind: 'coil', targetId: 'km1_c', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 'km2', label: 'KM2 (Gwiazda)', color: '#D97706', kind: 'coil', targetId: 'km2_c', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 'km3', label: 'KM3 (Trójkąt)', color: '#2563EB', kind: 'coil', targetId: 'km3_c', unit: '0/1', min: 0, max: 1, enabled: true },
    ],
  },
};
// Fix exact 20px-snapped waypoints on ac_d2 / ac_d3
const w3 = new Map(preset3StarDelta.project.wires.map((w) => [w.id, w]));
w3.get('ac_d1')!.waypoints = [{ x: 100, y: 320 }, { x: 320, y: 320 }];
w3.get('ac_d2')!.waypoints = [{ x: 140, y: 340 }, { x: 360, y: 340 }];
w3.get('ac_d3')!.waypoints = [{ x: 180, y: 360 }, { x: 400, y: 360 }];
// Check ac_ytop bridges & km2/km3 routing: cleanly separate Star & Delta bottom lanes
w3.get('ac_do1')!.waypoints = [{ x: 320, y: 780 }, { x: 180, y: 780 }];
w3.get('ac_do2')!.waypoints = [{ x: 360, y: 800 }, { x: 100, y: 800 }];
w3.get('ac_do3')!.waypoints = [{ x: 400, y: 820 }, { x: 140, y: 820 }];
w3.get('ac_yo1')!.waypoints = [{ x: 480, y: 800 }, { x: 100, y: 800 }];
w3.get('ac_yo2')!.waypoints = [{ x: 520, y: 820 }, { x: 140, y: 820 }];
w3.get('ac_yo3')!.waypoints = [{ x: 560, y: 780 }, { x: 180, y: 780 }];
