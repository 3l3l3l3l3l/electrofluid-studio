import { FaultEntry, FaultType, SchematicComponent, SchematicWire } from '../types';
import { makeId } from '../utils/geometry';

interface CandidateFault {
  targetKind: 'component' | 'wire';
  targetId: string;
  faultType: FaultType;
  label: string;
  hint: string;
}

export function generateRandomExamFault(
  components: SchematicComponent[],
  wires: SchematicWire[]
): { fault: FaultEntry; hintTexts: string[] } | null {
  const candidates: CandidateFault[] = [];

  const hasRcd = components.some((c) => c.type === 'ac_rcd_4p');

  for (const c of components) {
    if (
      c.type === 'dc_relay_coil' ||
      c.type === 'dc_solenoid_coil' ||
      c.type === 'dc_timer_ton' ||
      c.type === 'dc_timer_tof'
    ) {
      candidates.push({
        targetKind: 'component',
        targetId: c.id,
        faultType: 'open_coil',
        label: c.label,
        hint: `Sprawdź napięcie na zaciskach A1–A2 cewki ${c.label} oraz ciągłość jej uzwojenia.`,
      });
    }
    if (c.type.startsWith('pneu_valve_')) {
      candidates.push({
        targetKind: 'component',
        targetId: c.id,
        faultType: 'stuck_valve',
        label: c.label,
        hint: `Zmierz ciśnienie manometrem na wyjściach zaworu ${c.label} przy aktywnej cewce/pilocie.`,
      });
    }
    if (c.type === 'ac_motor_3p' && hasRcd) {
      candidates.push({
        targetKind: 'component',
        targetId: c.id,
        faultType: 'pe_leakage',
        label: c.label,
        hint: `Zwróć uwagę na wyłącznik różnicowoprądowy RCD — po załączeniu napędu ${c.label} wykrywa upływ do PE.`,
      });
    }
    if (c.type === 'ac_contactor_3p' || c.type === 'ac_mcb_3p' || c.type === 'ac_thermal_relay') {
      candidates.push({
        targetKind: 'component',
        targetId: c.id,
        faultType: 'phase_loss',
        label: c.label,
        hint: `Zmierz napięcia międzyfazowe L1–L2–L3 multimetrem za aparatem ${c.label}. Jednej fazy może brakować!`,
      });
    }
    if (c.type === 'dc_contact_no' || c.type === 'dc_button_no' || c.type === 'dc_limit_no') {
      candidates.push({
        targetKind: 'component',
        targetId: c.id,
        faultType: 'welded_contact',
        label: c.label,
        hint: `Jeden ze styków sterowania (${c.label}) przewodzi napięcie mimo braku wysterowania.`,
      });
    }
  }

  const controlOrPowerWires = wires.filter(
    (w) => w.domain === 'DC_24V' || w.domain === 'AC_POWER'
  );
  if (controlOrPowerWires.length > 0) {
    const pick = controlOrPowerWires[Math.floor(Math.random() * controlOrPowerWires.length)];
    const fromC = components.find((c) => c.id === pick.fromCompId);
    const toC = components.find((c) => c.id === pick.toCompId);
    candidates.push({
      targetKind: 'wire',
      targetId: pick.id,
      faultType: 'open_wire',
      label: `${fromC?.label ?? '?'} → ${toC?.label ?? '?'}`,
      hint: `Przeprowadź test ciągłości multimetrem na połączeniu pomiędzy ${fromC?.label ?? 'elementem'} a ${toC?.label ?? 'odbiornikiem'}.`,
    });
  }

  if (candidates.length === 0) return null;

  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const fault: FaultEntry = {
    id: makeId('exam_fault'),
    targetKind: chosen.targetKind,
    targetId: chosen.targetId,
    faultType: chosen.faultType,
    hidden: true,
    hint: chosen.hint,
  };

  const hint1 =
    chosen.targetKind === 'wire'
      ? 'Usterka dotyczy połączenia przewodowego (brak ciągłości w jednej z gałęzi).'
      : `Usterka dotyczy aparatu typu: ${
          chosen.faultType === 'open_coil'
            ? 'cewka / element wykonawczy'
            : chosen.faultType === 'stuck_valve'
              ? 'zawór pneumatyczny'
              : chosen.faultType === 'pe_leakage'
                ? 'silnik / obwód siłowy AC (izolacja)'
                : chosen.faultType === 'phase_loss'
                  ? 'tor siłowy 3-fazowy AC'
                  : 'styk lub przycisk sterowania 24V'
        }.`;

  const hint2 = chosen.hint;

  const hint3 = `Podejrzany obiekt: ${chosen.label}.`;

  return { fault, hintTexts: [hint1, hint2, hint3] };
}
