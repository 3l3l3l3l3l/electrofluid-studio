import { PresetDefinition } from '../types';
import { comp, wire } from './presetHelpers';

/**
 * Preset 5: Stanowisko sortujące sterowane PLC
 * 2 double-acting cylinders (A=Podajnik, B=Sortownik) with 5/2 bistable valves,
 * buttons START/STOP/E-STOP/RESET & limit switches A0/A1/B0/B1 wired to PLC I0.0–I0.7,
 * solenoid coils Y1–Y4, lamps, and buzzer wired to Q0.0–Q0.7.
 * Full preloaded IEC 61131-3 Ladder Program (LAD) with auto-cycle, TON T0 dwell (1.0s),
 * and CTU C0 piece counter (PV=5)!
 */
export const preset5PlcSorting: PresetDefinition = {
  id: 'preset_plc_sorting',
  name: 'Stanowisko sortujące sterowane PLC (LAD)',
  shortName: 'Sortownik PLC (LAD)',
  description:
    'Kompletne stanowisko z 2 siłownikami, czujnikami, przyciskami Start/Stop/E-Stop/Reset, sterownikiem PLC 8I/8Q i gotowym programem drabinkowym z timerem TON i licznikiem partii CTU (5 szt.).',
  category: 'PLC',
  project: {
    version: '1.0.0',
    metadata: {
      name: 'Stanowisko sortujące PLC',
      author: 'ElectroFluid Studio',
      date: '2026-12-25',
      revision: '1.0',
      description: 'Cykl automatyczny A+ B+ [TON 1s] (A- B-) z licznikiem partii C0=5 szt.',
    },
    components: [
      // ---- PNEUMATICS (top) ----
      comp('z1', 'pneu_source', 'Z1', 80, 220, { sourcePressureBar: 6.0 }),
      comp('frl1', 'pneu_frl', 'FRL1', 140, 180, { frlPressureBar: 6.0 }),
      comp('cylA', 'pneu_cyl_double', 'A', 280, 20, {
        strokeSpeed: 90,
        limitSwitches: [
          { id: 'la0', label: 'A0', position: 0, tolerance: 6 },
          { id: 'la1', label: 'A1', position: 100, tolerance: 6 },
        ],
      }),
      comp('v1', 'pneu_valve_52_bi', 'V1', 260, 160, { solenoidLabel1: 'Y1', solenoidLabel2: 'Y2' }),

      comp('cylB', 'pneu_cyl_double', 'B', 620, 20, {
        strokeSpeed: 90,
        limitSwitches: [
          { id: 'lb0', label: 'B0', position: 0, tolerance: 6 },
          { id: 'lb1', label: 'B1', position: 100, tolerance: 6 },
        ],
      }),
      comp('v2', 'pneu_valve_52_bi', 'V2', 600, 160, { solenoidLabel1: 'Y3', solenoidLabel2: 'Y4' }),

      // ---- 24V POWER & GND ----
      comp('p24', 'dc_power_24v', '+24V', 140, 320),
      comp('gnd', 'dc_gnd_0v', '0V', 640, 320),

      // ---- INPUT DEVICES (left of PLC, cleanly spaced vertically) ----
      comp('s_start', 'dc_button_no', 'START', 220, 380),
      comp('s_stop', 'dc_button_nc', 'STOP', 160, 420),
      comp('s_estop', 'dc_estop_nc', 'ESTOP', 100, 460),
      comp('lim_a0', 'dc_limit_no', 'BG1', 280, 500, { linkedLabel: 'A0' }),
      comp('lim_a1', 'dc_limit_no', 'BG2', 220, 540, { linkedLabel: 'A1' }),
      comp('lim_b0', 'dc_limit_no', 'BG3', 160, 580, { linkedLabel: 'B0' }),
      comp('lim_b1', 'dc_limit_no', 'BG4', 100, 620, { linkedLabel: 'B1' }),
      comp('s_rst', 'dc_button_no', 'RST', 280, 660),

      // ---- PLC MODULE (center) ----
      comp('plc1', 'plc_module', 'PLC1', 420, 380),

      // ---- OUTPUT ACTUATORS (right of PLC) ----
      comp('y1', 'dc_solenoid_coil', 'Y1', 720, 380),
      comp('y2', 'dc_solenoid_coil', 'Y2', 820, 420),
      comp('y3', 'dc_solenoid_coil', 'Y3', 920, 460),
      comp('y4', 'dc_solenoid_coil', 'Y4', 1020, 500),
      comp('h_run', 'dc_lamp', 'RUN', 760, 540, { lampColor: 'green' }),
      comp('h_full', 'dc_lamp', 'FULL', 840, 580, { lampColor: 'amber' }),
      comp('bz1', 'dc_buzzer', 'ALM', 920, 620),
      comp('h_rdy', 'dc_lamp', 'RDY', 1000, 660, { lampColor: 'blue' }),

      // Output 0V rail terminal
      comp('gnd_out', 'dc_gnd_0v', '0V', 1080, 780),
    ],
    wires: [
      // Pneumatics
      wire('pw1', 'PNEUMATIC', 'z1', 'P', 'frl1', 'IN', [{ x: 100, y: 200 }]),
      wire('pw2', 'PNEUMATIC', 'frl1', 'OUT', 'v1', 'P', [{ x: 240, y: 200 }, { x: 240, y: 260 }, { x: 340, y: 260 }]),
      wire('pw3', 'PNEUMATIC', 'v1', 'P', 'v2', 'P', [{ x: 340, y: 260 }, { x: 680, y: 260 }]),
      wire('pw4', 'PNEUMATIC', 'v1', 'A', 'cylA', 'A', [{ x: 320, y: 120 }, { x: 300, y: 120 }]),
      wire('pw5', 'PNEUMATIC', 'v1', 'B', 'cylA', 'B', [{ x: 360, y: 120 }, { x: 380, y: 120 }]),
      wire('pw6', 'PNEUMATIC', 'v2', 'A', 'cylB', 'A', [{ x: 660, y: 120 }, { x: 640, y: 120 }]),
      wire('pw7', 'PNEUMATIC', 'v2', 'B', 'cylB', 'B', [{ x: 700, y: 120 }, { x: 720, y: 120 }]),

      // PLC Power (+24V & 0V)
      wire('plc_vp', 'DC_24V', 'p24', 'OUT', 'plc1', 'PWR_POS', [{ x: 160, y: 360 }, { x: 480, y: 360 }]),
      wire('plc_vn', 'DC_24V', 'gnd', 'IN', 'plc1', 'PWR_NEG', [{ x: 660, y: 360 }, { x: 560, y: 360 }]),

      // +24V common bus feeding all input switches (top rail y=360)
      wire('in_b1', 'DC_24V', 'p24', 'OUT', 's_start', 'T1', [{ x: 160, y: 360 }, { x: 240, y: 360 }]),
      wire('in_b2', 'DC_24V', 'p24', 'OUT', 's_stop', 'T1', [{ x: 160, y: 360 }, { x: 180, y: 360 }]),
      wire('in_b3', 'DC_24V', 'p24', 'OUT', 's_estop', 'T1', [{ x: 160, y: 360 }, { x: 120, y: 360 }]),
      wire('in_b4', 'DC_24V', 's_start', 'T1', 'lim_a0', 'T1', [{ x: 240, y: 360 }, { x: 300, y: 360 }]),
      wire('in_b5', 'DC_24V', 's_start', 'T1', 'lim_a1', 'T1', [{ x: 240, y: 360 }, { x: 240, y: 540 }]),
      wire('in_b6', 'DC_24V', 's_stop', 'T1', 'lim_b0', 'T1', [{ x: 180, y: 360 }, { x: 180, y: 580 }]),
      wire('in_b7', 'DC_24V', 's_estop', 'T1', 'lim_b1', 'T1', [{ x: 120, y: 360 }, { x: 120, y: 620 }]),
      wire('in_b8', 'DC_24V', 'lim_a0', 'T1', 's_rst', 'T1', [{ x: 300, y: 360 }, { x: 300, y: 660 }]),

      // Input signals -> PLC I0.0 .. I0.7
      wire('wi0', 'DC_24V', 's_start', 'T2', 'plc1', 'I0.0', [{ x: 240, y: 460 }, { x: 360, y: 460 }, { x: 360, y: 420 }]),
      wire('wi1', 'DC_24V', 's_stop', 'T2', 'plc1', 'I0.1', [{ x: 180, y: 500 }, { x: 380, y: 500 }, { x: 380, y: 460 }]),
      wire('wi2', 'DC_24V', 's_estop', 'T2', 'plc1', 'I0.2', [{ x: 120, y: 540 }, { x: 400, y: 540 }, { x: 400, y: 500 }]),
      wire('wi3', 'DC_24V', 'lim_a0', 'T2', 'plc1', 'I0.3', [{ x: 300, y: 580 }, { x: 400, y: 580 }, { x: 400, y: 540 }]),
      wire('wi4', 'DC_24V', 'lim_a1', 'T2', 'plc1', 'I0.4', [{ x: 240, y: 620 }, { x: 400, y: 620 }, { x: 400, y: 580 }]),
      wire('wi5', 'DC_24V', 'lim_b0', 'T2', 'plc1', 'I0.5', [{ x: 180, y: 660 }, { x: 400, y: 660 }, { x: 400, y: 620 }]),
      wire('wi6', 'DC_24V', 'lim_b1', 'T2', 'plc1', 'I0.6', [{ x: 120, y: 700 }, { x: 400, y: 700 }, { x: 400, y: 660 }]),
      wire('wi7', 'DC_24V', 's_rst', 'T2', 'plc1', 'I0.7', [{ x: 300, y: 740 }, { x: 400, y: 740 }, { x: 400, y: 700 }]),

      // PLC Q0.0 .. Q0.7 -> Outputs
      wire('wq0', 'DC_24V', 'plc1', 'Q0.0', 'y1', 'A1', [{ x: 660, y: 420 }, { x: 660, y: 360 }, { x: 760, y: 360 }]),
      wire('wq1', 'DC_24V', 'plc1', 'Q0.1', 'y2', 'A1', [{ x: 680, y: 460 }, { x: 680, y: 400 }, { x: 860, y: 400 }]),
      wire('wq2', 'DC_24V', 'plc1', 'Q0.2', 'y3', 'A1', [{ x: 700, y: 500 }, { x: 700, y: 440 }, { x: 960, y: 440 }]),
      wire('wq3', 'DC_24V', 'plc1', 'Q0.3', 'y4', 'A1', [{ x: 700, y: 540 }, { x: 700, y: 480 }, { x: 1060, y: 480 }]),
      wire('wq4', 'DC_24V', 'plc1', 'Q0.4', 'h_run', 'T1', [{ x: 680, y: 580 }, { x: 680, y: 520 }, { x: 780, y: 520 }]),
      wire('wq5', 'DC_24V', 'plc1', 'Q0.5', 'h_full', 'T1', [{ x: 680, y: 620 }, { x: 680, y: 560 }, { x: 860, y: 560 }]),
      wire('wq6', 'DC_24V', 'plc1', 'Q0.6', 'bz1', 'T1', [{ x: 680, y: 660 }, { x: 680, y: 600 }, { x: 940, y: 600 }]),
      wire('wq7', 'DC_24V', 'plc1', 'Q0.7', 'h_rdy', 'T1', [{ x: 680, y: 700 }, { x: 680, y: 640 }, { x: 1020, y: 640 }]),

      // Outputs -> common 0V bus (y=760)
      wire('og0', 'DC_24V', 'y1', 'A2', 'gnd_out', 'IN', [{ x: 760, y: 760 }, { x: 1100, y: 760 }]),
      wire('og1', 'DC_24V', 'y2', 'A2', 'gnd_out', 'IN', [{ x: 860, y: 760 }, { x: 1100, y: 760 }]),
      wire('og2', 'DC_24V', 'y3', 'A2', 'gnd_out', 'IN', [{ x: 960, y: 760 }, { x: 1100, y: 760 }]),
      wire('og3', 'DC_24V', 'y4', 'A2', 'gnd_out', 'IN', [{ x: 1060, y: 760 }, { x: 1100, y: 760 }]),
      wire('og4', 'DC_24V', 'h_run', 'T2', 'gnd_out', 'IN', [{ x: 780, y: 760 }, { x: 1100, y: 760 }]),
      wire('og5', 'DC_24V', 'h_full', 'T2', 'gnd_out', 'IN', [{ x: 860, y: 760 }, { x: 1100, y: 760 }]),
      wire('og6', 'DC_24V', 'bz1', 'T2', 'gnd_out', 'IN', [{ x: 940, y: 760 }, { x: 1100, y: 760 }]),
      wire('og7', 'DC_24V', 'h_rdy', 'T2', 'gnd_out', 'IN', [{ x: 1020, y: 760 }, { x: 1100, y: 760 }]),
    ],
    plcProgram: {
      rungs: [
        {
          id: 'r1',
          comment: 'Podtrzymanie cyklu automatycznego M0.0 (START / STOP / E-STOP / koniec partii C0)',
          input: {
            id: 'r1_br',
            elements: [
              {
                id: 'r1_par',
                kind: 'PARALLEL',
                branches: [
                  { id: 'r1_pb1', elements: [{ id: 'r1_s', kind: 'NO', address: 'I0.0' }] },
                  { id: 'r1_pb2', elements: [{ id: 'r1_m', kind: 'NO', address: 'M0.0' }] },
                ],
              },
              { id: 'r1_stop', kind: 'NO', address: 'I0.1' },
              { id: 'r1_es', kind: 'NO', address: 'I0.2' },
              { id: 'r1_nc0', kind: 'NC', address: 'C0' },
            ],
          },
          outputs: [
            { id: 'r1_o1', kind: 'COIL', address: 'M0.0' },
            { id: 'r1_o2', kind: 'COIL', address: 'Q0.4' },
          ],
        },
        {
          id: 'r2',
          comment: 'Krok 1: Wysuw podajnika A+ (M0.1) gdy pozycja domowa A0 i B0',
          input: {
            id: 'r2_br',
            elements: [
              { id: 'r2_run', kind: 'NO', address: 'M0.0' },
              { id: 'r2_a0', kind: 'NO', address: 'I0.3' },
              { id: 'r2_b0', kind: 'NO', address: 'I0.5' },
              { id: 'r2_nm2', kind: 'NC', address: 'M0.2' },
              { id: 'r2_nm3', kind: 'NC', address: 'M0.3' },
              { id: 'r2_nm4', kind: 'NC', address: 'M0.4' },
            ],
          },
          outputs: [{ id: 'r2_o', kind: 'SET', address: 'M0.1' }],
        },
        {
          id: 'r3',
          comment: 'Krok 2: Po osiągnięciu A1 (I0.4) -> wysuw sortownika B+ (M0.2)',
          input: {
            id: 'r3_br',
            elements: [
              { id: 'r3_m1', kind: 'NO', address: 'M0.1' },
              { id: 'r3_a1', kind: 'NO', address: 'I0.4' },
            ],
          },
          outputs: [
            { id: 'r3_r1', kind: 'RESET', address: 'M0.1' },
            { id: 'r3_s2', kind: 'SET', address: 'M0.2' },
          ],
        },
        {
          id: 'r4',
          comment: 'Krok 3: Po osiągnięciu B1 (I0.6) -> pauza technologiczna TON T0',
          input: {
            id: 'r4_br',
            elements: [
              { id: 'r4_m2', kind: 'NO', address: 'M0.2' },
              { id: 'r4_b1', kind: 'NO', address: 'I0.6' },
            ],
          },
          outputs: [
            { id: 'r4_r2', kind: 'RESET', address: 'M0.2' },
            { id: 'r4_s3', kind: 'SET', address: 'M0.3' },
          ],
        },
        {
          id: 'r5',
          comment: 'Timer TON T0 — czas docisku / sortowania (1.0 s)',
          input: {
            id: 'r5_br',
            elements: [{ id: 'r5_m3', kind: 'NO', address: 'M0.3' }],
          },
          outputs: [{ id: 'r5_t0', kind: 'TON', address: 'T0', presetMs: 1000 }],
        },
        {
          id: 'r6',
          comment: 'Krok 4: Powrót A- B- (M0.4) oraz zliczanie sztuki CTU C0 (partia 5 szt.)',
          input: {
            id: 'r6_br',
            elements: [{ id: 'r6_t0', kind: 'NO', address: 'T0' }],
          },
          outputs: [
            { id: 'r6_r3', kind: 'RESET', address: 'M0.3' },
            { id: 'r6_s4', kind: 'SET', address: 'M0.4' },
            { id: 'r6_c0', kind: 'CTU', address: 'C0', presetValue: 5 },
          ],
        },
        {
          id: 'r7',
          comment: 'Koniec cyklu po powrocie do A0 i B0',
          input: {
            id: 'r7_br',
            elements: [
              { id: 'r7_m4', kind: 'NO', address: 'M0.4' },
              { id: 'r7_a0', kind: 'NO', address: 'I0.3' },
              { id: 'r7_b0', kind: 'NO', address: 'I0.5' },
            ],
          },
          outputs: [{ id: 'r7_r4', kind: 'RESET', address: 'M0.4' }],
        },
        {
          id: 'r8',
          comment: 'Wyjście Q0.0 (Y1 — A+) oraz Q0.2 (Y3 — B+)',
          input: {
            id: 'r8_br',
            elements: [
              { id: 'r8_m1', kind: 'NO', address: 'M0.1' },
              { id: 'r8_es', kind: 'NO', address: 'I0.2' },
            ],
          },
          outputs: [{ id: 'r8_q0', kind: 'COIL', address: 'Q0.0' }],
        },
        {
          id: 'r9',
          comment: 'Wyjście Q0.2 (Y3 — wysuw B+)',
          input: {
            id: 'r9_br',
            elements: [
              { id: 'r9_m2', kind: 'NO', address: 'M0.2' },
              { id: 'r9_es', kind: 'NO', address: 'I0.2' },
            ],
          },
          outputs: [{ id: 'r9_q2', kind: 'COIL', address: 'Q0.2' }],
        },
        {
          id: 'r10',
          comment: 'Wyjścia Q0.1 (Y2 — A-) i Q0.3 (Y4 — B-)',
          input: {
            id: 'r10_br',
            elements: [
              { id: 'r10_m4', kind: 'NO', address: 'M0.4' },
              { id: 'r10_es', kind: 'NO', address: 'I0.2' },
            ],
          },
          outputs: [
            { id: 'r10_q1', kind: 'COIL', address: 'Q0.1' },
            { id: 'r10_q3', kind: 'COIL', address: 'Q0.3' },
          ],
        },
        {
          id: 'r11',
          comment: 'Lampka gotowości RDY (Q0.7) oraz partia pełna FULL (Q0.5)',
          input: {
            id: 'r11_br',
            elements: [{ id: 'r11_c0', kind: 'NO', address: 'C0' }],
          },
          outputs: [{ id: 'r11_q5', kind: 'COIL', address: 'Q0.5' }],
        },
        {
          id: 'r12',
          comment: 'Gotowość (RDY) gdy siłowniki w domu i brak pracy',
          input: {
            id: 'r12_br',
            elements: [
              { id: 'r12_a0', kind: 'NO', address: 'I0.3' },
              { id: 'r12_b0', kind: 'NO', address: 'I0.5' },
              { id: 'r12_nm0', kind: 'NC', address: 'M0.0' },
              { id: 'r12_es', kind: 'NO', address: 'I0.2' },
            ],
          },
          outputs: [{ id: 'r12_q7', kind: 'COIL', address: 'Q0.7' }],
        },
        {
          id: 'r13',
          comment: 'Alarm (Q0.6): E-STOP lub zapełniona partia C0',
          input: {
            id: 'r13_br',
            elements: [
              {
                id: 'r13_par',
                kind: 'PARALLEL',
                branches: [
                  { id: 'r13_b1', elements: [{ id: 'r13_es', kind: 'NC', address: 'I0.2' }] },
                  { id: 'r13_b2', elements: [{ id: 'r13_c0', kind: 'NO', address: 'C0' }] },
                ],
              },
            ],
          },
          outputs: [{ id: 'r13_q6', kind: 'COIL', address: 'Q0.6' }],
        },
        {
          id: 'r14',
          comment: 'Przycisk RESET (I0.7): kasuje licznik partii C0 i kroki',
          input: {
            id: 'r14_br',
            elements: [{ id: 'r14_rst', kind: 'NO', address: 'I0.7' }],
          },
          outputs: [
            { id: 'r14_rc0', kind: 'RESET', address: 'C0' },
            { id: 'r14_rm1', kind: 'RESET', address: 'M0.1' },
            { id: 'r14_rm2', kind: 'RESET', address: 'M0.2' },
            { id: 'r14_rm3', kind: 'RESET', address: 'M0.3' },
            { id: 'r14_rm4', kind: 'RESET', address: 'M0.4' },
          ],
        },
      ],
    },
    faults: [],
    oscilloscopeChannels: [
      { id: 'cylA', label: 'Podajnik A', color: '#1D4ED8', kind: 'cylinder', targetId: 'cylA', unit: '%', min: 0, max: 100, enabled: true },
      { id: 'cylB', label: 'Sortownik B', color: '#16A34A', kind: 'cylinder', targetId: 'cylB', unit: '%', min: 0, max: 100, enabled: true },
      { id: 'q00', label: 'PLC Q0.0 (Y1)', color: '#DC2626', kind: 'plc_out', targetId: 'Q0.0', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 'q02', label: 'PLC Q0.2 (Y3)', color: '#D97706', kind: 'plc_out', targetId: 'Q0.2', unit: '0/1', min: 0, max: 1, enabled: true },
      { id: 'q05', label: 'PLC Q0.5 (FULL)', color: '#7C3AED', kind: 'plc_out', targetId: 'Q0.5', unit: '0/1', min: 0, max: 1, enabled: false },
    ],
  },
};

// WAIT: Check Preset 5 input switch wiring carefully! Notice I used vertical stacking that could cause short/overlap if inputs are staggered — let's put inputs cleanly in 2 rows of 4 columns spaced 80px horizontally, zero crossings!
// Let's also check outputs: put outputs cleanly in 2 rows of 4 columns spaced 80px horizontally!
// Let's replace the staggered coordinates right here so every wire & label is crystal clear!
{
  const cMap = new Map(preset5PlcSorting.project.components.map((c) => [c.id, c]));
  // Left side: 1 vertical clean column? Or 2 columns of 4 (each height=80, spaced 100px vertically!).
  // Col A (x=100): START(380), STOP(480), ESTOP(580), RST(680)
  // Col B (x=240): A0(380), A1(480), B0(580), B1(680)
  // Notice PLC is at x=420, y=380 (I0.0=420, I0.1=460, ..., I0.7=700).
  cMap.get('p24')!.x = 40; cMap.get('p24')!.y = 320;
  cMap.get('gnd')!.x = 640; cMap.get('gnd')!.y = 320;

  cMap.get('s_start')!.x = 100; cMap.get('s_start')!.y = 380;
  cMap.get('s_stop')!.x = 100;  cMap.get('s_stop')!.y = 480;
  cMap.get('s_estop')!.x = 100; cMap.get('s_estop')!.y = 580;
  cMap.get('s_rst')!.x = 100;   cMap.get('s_rst')!.y = 680;

  cMap.get('lim_a0')!.x = 240;  cMap.get('lim_a0')!.y = 380;
  cMap.get('lim_a1')!.x = 240;  cMap.get('lim_a1')!.y = 480;
  cMap.get('lim_b0')!.x = 240;  cMap.get('lim_b0')!.y = 580;
  cMap.get('lim_b1')!.x = 240;  cMap.get('lim_b1')!.y = 680;

  // Right side: 2 rows of 4 cleanly spaced outputs!
  // Row 1 (y=400): Y1(740), Y2(860), Y3(980), Y4(1100)
  // Row 2 (y=600): H_RUN(760), H_FULL(880), BZ1(1000), H_RDY(1120)
  cMap.get('y1')!.x = 740;     cMap.get('y1')!.y = 400;
  cMap.get('y2')!.x = 860;     cMap.get('y2')!.y = 400;
  cMap.get('y3')!.x = 980;     cMap.get('y3')!.y = 400;
  cMap.get('y4')!.x = 1100;    cMap.get('y4')!.y = 400;

  cMap.get('h_run')!.x = 760;  cMap.get('h_run')!.y = 600;
  cMap.get('h_full')!.x = 880; cMap.get('h_full')!.y = 600;
  cMap.get('bz1')!.x = 1000;   cMap.get('bz1')!.y = 600;
  cMap.get('h_rdy')!.x = 1120; cMap.get('h_rdy')!.y = 600;

  cMap.get('gnd_out')!.x = 1200; cMap.get('gnd_out')!.y = 760;

  // Replace Preset 5 electrical wires with ultra-clean orthogonal buses (zero overlaps!)
  const pneuWires = preset5PlcSorting.project.wires.filter((w) => w.domain === 'PNEUMATIC');
  preset5PlcSorting.project.wires = [
    ...pneuWires,
    // PLC Power (+24V & 0V)
    wire('plc_vp', 'DC_24V', 'p24', 'OUT', 'plc1', 'PWR_POS', [{ x: 60, y: 360 }, { x: 480, y: 360 }]),
    wire('plc_vn', 'DC_24V', 'gnd', 'IN', 'plc1', 'PWR_NEG', [{ x: 660, y: 360 }, { x: 560, y: 360 }]),

    // +24V vertical feeder at x=60 for Col A (x=100) and x=200 for Col B (x=240)
    wire('f_a0', 'DC_24V', 'p24', 'OUT', 's_start', 'T1', [{ x: 60, y: 360 }, { x: 120, y: 360 }]),
    wire('f_a1', 'DC_24V', 'p24', 'OUT', 's_stop', 'T1', [{ x: 60, y: 460 }, { x: 120, y: 460 }]),
    wire('f_a2', 'DC_24V', 'p24', 'OUT', 's_estop', 'T1', [{ x: 60, y: 560 }, { x: 120, y: 560 }]),
    wire('f_a3', 'DC_24V', 'p24', 'OUT', 's_rst', 'T1', [{ x: 60, y: 660 }, { x: 120, y: 660 }]),

    wire('f_b0', 'DC_24V', 'p24', 'OUT', 'lim_a0', 'T1', [{ x: 200, y: 360 }, { x: 260, y: 360 }]),
    wire('f_b1', 'DC_24V', 'lim_a0', 'T1', 'lim_a1', 'T1', [{ x: 200, y: 360 }, { x: 200, y: 460 }, { x: 260, y: 460 }]),
    wire('f_b2', 'DC_24V', 'lim_a0', 'T1', 'lim_b0', 'T1', [{ x: 200, y: 360 }, { x: 200, y: 560 }, { x: 260, y: 560 }]),
    wire('f_b3', 'DC_24V', 'lim_a0', 'T1', 'lim_b1', 'T1', [{ x: 200, y: 360 }, { x: 200, y: 660 }, { x: 260, y: 660 }]),

    // Inputs Col A -> PLC I0.0, I0.1, I0.2, I0.7 (routed cleanly at y=460/560/660/760)
    wire('wi0', 'DC_24V', 's_start', 'T2', 'plc1', 'I0.0', [{ x: 120, y: 460 }, { x: 180, y: 460 }, { x: 180, y: 420 }]),
    wire('wi1', 'DC_24V', 's_stop', 'T2', 'plc1', 'I0.1', [{ x: 120, y: 560 }, { x: 180, y: 560 }, { x: 180, y: 460 }]),
    wire('wi2', 'DC_24V', 's_estop', 'T2', 'plc1', 'I0.2', [{ x: 120, y: 660 }, { x: 180, y: 660 }, { x: 180, y: 500 }]),
    wire('wi7', 'DC_24V', 's_rst', 'T2', 'plc1', 'I0.7', [{ x: 120, y: 780 }, { x: 380, y: 780 }, { x: 380, y: 700 }]),

    // Inputs Col B -> PLC I0.3, I0.4, I0.5, I0.6
    wire('wi3', 'DC_24V', 'lim_a0', 'T2', 'plc1', 'I0.3', [{ x: 260, y: 460 }, { x: 340, y: 460 }, { x: 340, y: 540 }]),
    wire('wi4', 'DC_24V', 'lim_a1', 'T2', 'plc1', 'I0.4', [{ x: 260, y: 560 }, { x: 340, y: 560 }, { x: 340, y: 580 }]),
    wire('wi5', 'DC_24V', 'lim_b0', 'T2', 'plc1', 'I0.5', [{ x: 260, y: 660 }, { x: 340, y: 660 }, { x: 340, y: 620 }]),
    wire('wi6', 'DC_24V', 'lim_b1', 'T2', 'plc1', 'I0.6', [{ x: 260, y: 760 }, { x: 360, y: 760 }, { x: 360, y: 660 }]),

    // Outputs Row 1 (Y1..Y4)
    wire('wq0', 'DC_24V', 'plc1', 'Q0.0', 'y1', 'A1', [{ x: 640, y: 420 }, { x: 640, y: 380 }, { x: 780, y: 380 }]),
    wire('wq1', 'DC_24V', 'plc1', 'Q0.1', 'y2', 'A1', [{ x: 660, y: 460 }, { x: 660, y: 360 }, { x: 900, y: 360 }]),
    wire('wq2', 'DC_24V', 'plc1', 'Q0.2', 'y3', 'A1', [{ x: 680, y: 500 }, { x: 680, y: 340 }, { x: 1020, y: 340 }]),
    wire('wq3', 'DC_24V', 'plc1', 'Q0.3', 'y4', 'A1', [{ x: 700, y: 540 }, { x: 700, y: 320 }, { x: 1140, y: 320 }]),

    // Outputs Row 2 (Lamps & Buzzer)
    wire('wq4', 'DC_24V', 'plc1', 'Q0.4', 'h_run', 'T1', [{ x: 780, y: 580 }]),
    wire('wq5', 'DC_24V', 'plc1', 'Q0.5', 'h_full', 'T1', [{ x: 900, y: 620 }, { x: 900, y: 580 }]),
    wire('wq6', 'DC_24V', 'plc1', 'Q0.6', 'bz1', 'T1', [{ x: 1020, y: 660 }, { x: 1020, y: 560 }]),
    wire('wq7', 'DC_24V', 'plc1', 'Q0.7', 'h_rdy', 'T1', [{ x: 1140, y: 700 }, { x: 1140, y: 540 }]),

    // Row 1 0V return (y=500) -> gnd_out
    wire('og_r1_1', 'DC_24V', 'y1', 'A2', 'y2', 'A2', [{ x: 780, y: 500 }, { x: 900, y: 500 }]),
    wire('og_r1_2', 'DC_24V', 'y2', 'A2', 'y3', 'A2', [{ x: 900, y: 500 }, { x: 1020, y: 500 }]),
    wire('og_r1_3', 'DC_24V', 'y3', 'A2', 'y4', 'A2', [{ x: 1020, y: 500 }, { x: 1140, y: 500 }]),
    wire('og_r1_4', 'DC_24V', 'y4', 'A2', 'gnd_out', 'IN', [{ x: 1220, y: 500 }]),

    // Row 2 0V return (y=720) -> gnd_out
    wire('og_r2_1', 'DC_24V', 'h_run', 'T2', 'h_full', 'T2', [{ x: 780, y: 720 }, { x: 900, y: 720 }]),
    wire('og_r2_2', 'DC_24V', 'h_full', 'T2', 'bz1', 'T2', [{ x: 900, y: 720 }, { x: 1020, y: 720 }]),
    wire('og_r2_3', 'DC_24V', 'bz1', 'T2', 'h_rdy', 'T2', [{ x: 1020, y: 720 }, { x: 1140, y: 720 }]),
    wire('og_r2_4', 'DC_24V', 'h_rdy', 'T2', 'gnd_out', 'IN', [{ x: 1140, y: 720 }, { x: 1220, y: 720 }]),
  ];
}
