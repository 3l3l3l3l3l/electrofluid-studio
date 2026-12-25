import { PresetDefinition } from '../types';
import { comp, wire } from './presetHelpers';

/**
 * Preset 4: Układ nawrotny silnika 3-fazowego (Lewo/Prawo) z blokadą elektryczną i RCD
 * Swaps L1 and L3 in KM2 to reverse phase sequence (and therefore motor rotation!).
 * Includes RCD 4P 30mA (clickable TEST button), thermal relay F1 with NO fault lamp + buzzer,
 * and KM1/KM2 electrical NC interlock.
 */
export const preset4ReversingRcd: PresetDefinition = {
  id: 'preset_reversing_rcd',
  name: 'Układ nawrotny silnika 3-fazowego (Lewo/Prawo) z blokadą i RCD',
  shortName: 'Nawrotny L/P + RCD',
  description:
    'Zmiana kierunku obrotów (zamiana faz L1 ↔ L3 na styczniku KM2) z blokadą elektryczną NC, wyłącznikiem różnicowoprądowym RCD 30mA, termikiem F1 i sygnalizacją awarii.',
  category: 'Elektryka',
  project: {
    version: '1.0.0',
    metadata: {
      name: 'Układ nawrotny L/P z RCD',
      author: 'ElectroFluid Studio',
      date: '2026-12-25',
      revision: '1.0',
      description: 'Styczniki KM1 (Prawo) i KM2 (Lewo) z blokadą elektryczną i RCD 30mA',
    },
    components: [
      // ---- 400V AC POWER (left) ----
      comp('sup', 'ac_supply_3p', 'X1', 120, 40),
      comp('rcd', 'ac_rcd_4p', 'RCD1', 120, 120, { rcdSensitivityMa: 30 }),
      comp('q1', 'ac_mcb_3p', 'Q1', 120, 240, { mcbRatingA: 16 }),

      comp('km1', 'ac_contactor_3p', 'KM1', 100, 380),
      comp('km2', 'ac_contactor_3p', 'KM2', 280, 380),

      comp('f1', 'ac_thermal_relay', 'F1', 120, 520, { thermalCurrentLimit: 110 }),
      comp('m1', 'ac_motor_3p', 'M1', 120, 660, {
        motorPowerKw: 4.0,
        motorRpmNominal: 1450,
        motorLoadPercent: 85,
        motorStartupMs: 1800,
      }),

      // ---- 24V DC CONTROL (right) ----
      comp('p24', 'dc_power_24v', '+24V', 580, 40),
      comp('sb1', 'dc_estop_nc', 'SB1', 580, 120),
      comp('f1_nc', 'dc_contact_nc', 'F1', 580, 220, { linkedLabel: 'F1' }),
      comp('s0', 'dc_button_nc', 'S0', 580, 320),

      // Branch Prawo (KM1)
      comp('s1_p', 'dc_button_no', 'S1', 580, 440),
      comp('km1_h', 'dc_contact_no', 'KM1', 660, 440, { linkedLabel: 'KM1' }),
      comp('km2_nc', 'dc_contact_nc', 'KM2', 580, 540, { linkedLabel: 'KM2' }),
      comp('km1_c', 'dc_relay_coil', 'KM1', 560, 660),
      comp('h1', 'dc_lamp', 'H1', 680, 660, { lampColor: 'green' }),

      // Branch Lewo (KM2)
      comp('s2_l', 'dc_button_no', 'S2', 800, 440),
      comp('km2_h', 'dc_contact_no', 'KM2', 880, 440, { linkedLabel: 'KM2' }),
      comp('km1_nc', 'dc_contact_nc', 'KM1', 800, 540, { linkedLabel: 'KM1' }),
      comp('km2_c', 'dc_relay_coil', 'KM2', 780, 660),
      comp('h2', 'dc_lamp', 'H2', 900, 660, { lampColor: 'blue' }),

      // Thermal fault branch (F1 NO -> Red Lamp H3 + Buzzer BZ1)
      comp('f1_no', 'dc_contact_no', 'F1', 1020, 440, { linkedLabel: 'F1' }),
      comp('h3', 'dc_lamp', 'H3', 1020, 660, { lampColor: 'red' }),
      comp('bz1', 'dc_buzzer', 'BZ1', 1100, 660),

      comp('gnd', 'dc_gnd_0v', '0V', 580, 800),
    ],
    wires: [
      // Power Supply -> RCD -> Q1
      wire('ac1', 'AC_POWER', 'sup', 'L1', 'rcd', 'L1_IN'),
      wire('ac2', 'AC_POWER', 'sup', 'L2', 'rcd', 'L2_IN'),
      wire('ac3', 'AC_POWER', 'sup', 'L3', 'rcd', 'L3_IN'),
      wire('ac4', 'AC_POWER', 'sup', 'N', 'rcd', 'N_IN'),
      wire('pe1', 'PE', 'sup', 'PE', 'm1', 'PE', [{ x: 440, y: 100 }, { x: 440, y: 640 }, { x: 260, y: 640 }]),

      wire('ac5', 'AC_POWER', 'rcd', 'L1_OUT', 'q1', 'L1_IN'),
      wire('ac6', 'AC_POWER', 'rcd', 'L2_OUT', 'q1', 'L2_IN'),
      wire('ac7', 'AC_POWER', 'rcd', 'L3_OUT', 'q1', 'L3_IN'),

      // Q1 -> KM1 (straight L1-L2-L3)
      wire('ac8', 'AC_POWER', 'q1', 'L1_OUT', 'km1', 'L1_IN'),
      wire('ac9', 'AC_POWER', 'q1', 'L2_OUT', 'km1', 'L2_IN'),
      wire('ac10', 'AC_POWER', 'q1', 'L3_OUT', 'km1', 'L3_IN'),

      // Q1 -> KM2 (SWAPPED L1 <-> L3!)
      wire('ac11', 'AC_POWER', 'q1', 'L1_OUT', 'km2', 'L3_IN', [{ x: 140, y: 340 }, { x: 380, y: 340 }]),
      wire('ac12', 'AC_POWER', 'q1', 'L2_OUT', 'km2', 'L2_IN', [{ x: 180, y: 350 }, { x: 340, y: 350 }]),
      wire('ac13', 'AC_POWER', 'q1', 'L3_OUT', 'km2', 'L1_IN', [{ x: 220, y: 360 }, { x: 300, y: 360 }]),

      // KM1 & KM2 outputs -> F1 -> M1
      wire('ac14', 'AC_POWER', 'km1', 'L1_OUT', 'f1', 'L1_IN'),
      wire('ac15', 'AC_POWER', 'km1', 'L2_OUT', 'f1', 'L2_IN'),
      wire('ac16', 'AC_POWER', 'km1', 'L3_OUT', 'f1', 'L3_IN'),

      wire('ac17', 'AC_POWER', 'km2', 'L1_OUT', 'f1', 'L1_IN', [{ x: 300, y: 480 }, { x: 140, y: 480 }]),
      wire('ac18', 'AC_POWER', 'km2', 'L2_OUT', 'f1', 'L2_IN', [{ x: 340, y: 490 }, { x: 180, y: 490 }]),
      wire('ac19', 'AC_POWER', 'km2', 'L3_OUT', 'f1', 'L3_IN', [{ x: 380, y: 500 }, { x: 220, y: 500 }]),

      wire('ac20', 'AC_POWER', 'f1', 'L1_OUT', 'm1', 'U1'),
      wire('ac21', 'AC_POWER', 'f1', 'L2_OUT', 'm1', 'V1'),
      wire('ac22', 'AC_POWER', 'f1', 'L3_OUT', 'm1', 'W1'),

      // Motor Star jumper U2 - V2 - W2
      wire('ac_st1', 'AC_POWER', 'm1', 'U2', 'm1', 'V2', [{ x: 140, y: 800 }, { x: 180, y: 800 }]),
      wire('ac_st2', 'AC_POWER', 'm1', 'V2', 'm1', 'W2', [{ x: 180, y: 800 }, { x: 220, y: 800 }]),

      // ---- 24V DC Control Wiring ----
      wire('dc0', 'DC_24V', 'p24', 'OUT', 'sb1', 'T1'),
      wire('dc_fault', 'DC_24V', 'p24', 'OUT', 'f1_no', 'T1', [{ x: 600, y: 100 }, { x: 1040, y: 100 }]),
      wire('dc1', 'DC_24V', 'sb1', 'T2', 'f1_nc', 'T1'),
      wire('dc2', 'DC_24V', 'f1_nc', 'T2', 's0', 'T1'),

      // Rail after STOP (y=420)
      wire('dc3', 'DC_24V', 's0', 'T2', 's1_p', 'T1'),
      wire('dc4', 'DC_24V', 's0', 'T2', 'km1_h', 'T1', [{ x: 600, y: 420 }, { x: 680, y: 420 }]),
      wire('dc5', 'DC_24V', 'km1_h', 'T1', 's2_l', 'T1', [{ x: 680, y: 420 }, { x: 820, y: 420 }]),
      wire('dc6', 'DC_24V', 's2_l', 'T1', 'km2_h', 'T1', [{ x: 820, y: 420 }, { x: 900, y: 420 }]),

      // Prawo (KM1)
      wire('dc7', 'DC_24V', 's1_p', 'T2', 'km2_nc', 'T1'),
      wire('dc8', 'DC_24V', 'km1_h', 'T2', 'km2_nc', 'T1', [{ x: 680, y: 540 }, { x: 600, y: 540 }]),
      wire('dc9', 'DC_24V', 'km2_nc', 'T2', 'km1_c', 'A1'),
      wire('dc10', 'DC_24V', 'km2_nc', 'T2', 'h1', 'T1', [{ x: 600, y: 640 }, { x: 700, y: 640 }]),

      // Lewo (KM2)
      wire('dc11', 'DC_24V', 's2_l', 'T2', 'km1_nc', 'T1'),
      wire('dc12', 'DC_24V', 'km2_h', 'T2', 'km1_nc', 'T1', [{ x: 900, y: 540 }, { x: 820, y: 540 }]),
      wire('dc13', 'DC_24V', 'km1_nc', 'T2', 'km2_c', 'A1'),
      wire('dc14', 'DC_24V', 'km1_nc', 'T2', 'h2', 'T1', [{ x: 820, y: 640 }, { x: 920, y: 640 }]),

      // Fault Alarm
      wire('dc15', 'DC_24V', 'f1_no', 'T2', 'h3', 'T1'),
      wire('dc16', 'DC_24V', 'f1_no', 'T2', 'bz1', 'T1', [{ x: 1040, y: 640 }, { x: 1120, y: 640 }]),

      // 0V Return Bus (y=780)
      wire('dg0', 'DC_24V', 'gnd', 'IN', 'km1_c', 'A2', [{ x: 600, y: 780 }]),
      wire('dg1', 'DC_24V', 'km1_c', 'A2', 'h1', 'T2', [{ x: 600, y: 780 }, { x: 700, y: 780 }]),
      wire('dg2', 'DC_24V', 'h1', 'T2', 'km2_c', 'A2', [{ x: 700, y: 780 }, { x: 820, y: 780 }]),
      wire('dg3', 'DC_24V', 'km2_c', 'A2', 'h2', 'T2', [{ x: 820, y: 780 }, { x: 920, y: 780 }]),
      wire('dg4', 'DC_24V', 'h2', 'T2', 'h3', 'T2', [{ x: 920, y: 780 }, { x: 1040, y: 780 }]),
      wire('dg5', 'DC_24V', 'h3', 'T2', 'bz1', 'T2', [{ x: 1040, y: 780 }, { x: 1120, y: 780 }]),
    ],
    plcProgram: { rungs: [] },
    faults: [],
    oscilloscopeChannels: [
      { id: 'rpm', label: 'Obroty M1 (L/P)', color: '#16A34A', kind: 'motor_rpm', targetId: 'm1', unit: 'rpm', min: -1600, max: 1600, enabled: true },
      { id: 'km1', label: 'KM1 (Prawo)', color: '#059669', kind: 'coil', targetId: 'km1_c', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 'km2', label: 'KM2 (Lewo)', color: '#2563EB', kind: 'coil', targetId: 'km2_c', unit: '0/1', min: 0, max: 1, enabled: true },
    ],
  },
};

// Keep ac12 & ac18 on clean 20px multiples (avoid y=350 / y=490)
const w4 = new Map(preset4ReversingRcd.project.wires.map((w) => [w.id, w]));
w4.get('ac11')!.waypoints = [{ x: 140, y: 320 }, { x: 380, y: 320 }];
w4.get('ac12')!.waypoints = [{ x: 180, y: 340 }, { x: 340, y: 340 }];
w4.get('ac13')!.waypoints = [{ x: 220, y: 360 }, { x: 300, y: 360 }];
w4.get('ac17')!.waypoints = [{ x: 300, y: 460 }, { x: 140, y: 460 }];
w4.get('ac18')!.waypoints = [{ x: 340, y: 480 }, { x: 180, y: 480 }];
w4.get('ac19')!.waypoints = [{ x: 380, y: 500 }, { x: 220, y: 500 }];
