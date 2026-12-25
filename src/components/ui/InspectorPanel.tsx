import React from 'react';
import { RotateCw, Trash2, Copy, AlertTriangle, Plus, X, ShieldCheck } from 'lucide-react';
import {
  FAULT_LABELS,
  FaultType,
  LampColor,
  LimitSwitchSpec,
  PhaseId,
  Valve32Actuation,
} from '../../types';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { getComponentDefinition } from '../../catalog/componentCatalog';
import { makeId } from '../../utils/geometry';

export const InspectorPanel: React.FC = () => {
  const components = useSimulatorStore((s) => s.components);
  const wires = useSimulatorStore((s) => s.wires);
  const selectedComponentIds = useSimulatorStore((s) => s.selectedComponentIds);
  const selectedWireId = useSimulatorStore((s) => s.selectedWireId);
  const faults = useSimulatorStore((s) => s.faults);
  const sim = useSimulatorStore((s) => s.sim);
  const exam = useSimulatorStore((s) => s.exam);
  const metadata = useSimulatorStore((s) => s.metadata);

  const updateComponentLabel = useSimulatorStore((s) => s.updateComponentLabel);
  const updateComponentParams = useSimulatorStore((s) => s.updateComponentParams);
  const updateMetadata = useSimulatorStore((s) => s.updateMetadata);
  const rotateSelected = useSimulatorStore((s) => s.rotateSelected);
  const duplicateSelected = useSimulatorStore((s) => s.duplicateSelected);
  const deleteSelected = useSimulatorStore((s) => s.deleteSelected);
  const setComponentFault = useSimulatorStore((s) => s.setComponentFault);
  const setWireFault = useSimulatorStore((s) => s.setWireFault);
  const resetThermalRelay = useSimulatorStore((s) => s.resetThermalRelay);

  const selectedComp =
    selectedComponentIds.length === 1
      ? components.find((c) => c.id === selectedComponentIds[0]) ?? null
      : null;

  const selectedWire = selectedWireId
    ? wires.find((w) => w.id === selectedWireId) ?? null
    : null;

  const currentCompFault = selectedComp
    ? faults.find((f) => f.targetKind === 'component' && f.targetId === selectedComp.id)
    : undefined;

  const currentWireFault = selectedWire
    ? faults.find((f) => f.targetKind === 'wire' && f.targetId === selectedWire.id)
    : undefined;

  const fieldCls =
    'w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-tech text-slate-900 focus:border-sky-500 focus:outline-none';
  const labelCls = 'block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1';

  return (
    <aside className="flex w-64 shrink-0 flex-col border-l border-slate-300 bg-white">
      <div className="border-b border-slate-200 px-3 py-2 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Inspektor
        </span>
        {sim.alerts.length > 0 && (
          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-tech font-bold text-red-700 animate-pulse-alarm">
            {sim.alerts.length} ALARM
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Live simulation alerts */}
        {sim.alerts.length > 0 && (
          <div className="space-y-1.5">
            {sim.alerts.map((a) => (
              <div
                key={a.id}
                className={`rounded border px-2 py-1.5 text-[11px] leading-snug flex gap-1.5 ${
                  a.severity === 'error'
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : 'border-amber-300 bg-amber-50 text-amber-800'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{a.message}</span>
              </div>
            ))}
          </div>
        )}

        {/* Nothing selected -> Project properties */}
        {!selectedComp && !selectedWire && selectedComponentIds.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-md bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-600">
              Zaznacz element lub przewód na płótnie, aby edytować etykietę, parametry i usterki.
            </div>
            <div>
              <label className={labelCls}>Nazwa projektu</label>
              <input
                className={fieldCls}
                value={metadata.name}
                onChange={(e) => updateMetadata({ name: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Autor</label>
              <input
                className={fieldCls}
                value={metadata.author}
                onChange={(e) => updateMetadata({ author: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Data</label>
                <input
                  className={fieldCls}
                  value={metadata.date}
                  onChange={(e) => updateMetadata({ date: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Rewizja</label>
                <input
                  className={fieldCls}
                  value={metadata.revision}
                  onChange={(e) => updateMetadata({ revision: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Multi-selection */}
        {selectedComponentIds.length > 1 && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              Zaznaczono elementów: {selectedComponentIds.length}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                className="flex flex-col items-center gap-1 rounded border border-slate-300 py-2 text-[10px] hover:bg-slate-50 cursor-pointer"
                onClick={rotateSelected}
              >
                <RotateCw className="h-3.5 w-3.5" /> Obróć
              </button>
              <button
                className="flex flex-col items-center gap-1 rounded border border-slate-300 py-2 text-[10px] hover:bg-slate-50 cursor-pointer"
                onClick={duplicateSelected}
              >
                <Copy className="h-3.5 w-3.5" /> Duplikuj
              </button>
              <button
                className="flex flex-col items-center gap-1 rounded border border-red-200 py-2 text-[10px] text-red-600 hover:bg-red-50 cursor-pointer"
                onClick={deleteSelected}
              >
                <Trash2 className="h-3.5 w-3.5" /> Usuń
              </button>
            </div>
          </div>
        )}

        {/* Wire Inspector */}
        {selectedWire && (
          <div className="space-y-3">
            <div>
              <div className="text-xs font-bold text-slate-900">Przewód / Połączenie</div>
              <div className="text-[10.5px] font-tech text-slate-500">
                Domena: {selectedWire.domain}
              </div>
            </div>
            {sim.wires[selectedWire.id] && (
              <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[11px] font-tech space-y-0.5">
                {selectedWire.domain === 'PNEUMATIC' && (
                  <div>Ciśnienie: <b>{sim.wires[selectedWire.id].pressureBar.toFixed(2)} bar</b></div>
                )}
                {selectedWire.domain === 'DC_24V' && (
                  <div>Potencjał: <b>{sim.wires[selectedWire.id].dcPotential}</b></div>
                )}
                {(selectedWire.domain === 'AC_POWER' || selectedWire.domain === 'PE') && (
                  <div>Faza / stan: <b>{sim.wires[selectedWire.id].acLabel}</b></div>
                )}
              </div>
            )}
            <button
              className="w-full inline-flex items-center justify-center gap-1.5 rounded border border-red-200 bg-red-50 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
              onClick={deleteSelected}
            >
              <Trash2 className="h-3.5 w-3.5" /> Usuń przewód
            </button>

            {!exam.active ? (
              <div className="border-t border-slate-200 pt-3">
                <label className={labelCls}>Wstrzyknij usterkę przewodu</label>
                <select
                  className={fieldCls}
                  value={currentWireFault?.faultType ?? ''}
                  onChange={(e) =>
                    setWireFault(selectedWire.id, (e.target.value || null) as FaultType | null)
                  }
                >
                  <option value="">Brak (sprawny)</option>
                  <option value="open_wire">Przerwany przewód</option>
                  {selectedWire.domain === 'DC_24V' && (
                    <option value="short_dc">Zwarcie +24V do 0V</option>
                  )}
                  {selectedWire.domain === 'AC_POWER' && (
                    <option value="pe_leakage">Upływ do PE (wyzwala RCD)</option>
                  )}
                </select>
              </div>
            ) : (
              <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[10.5px] text-amber-800 flex gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Tryb Egzaminu — stan usterek jest ukryty.
              </div>
            )}
          </div>
        )}

        {/* Single Component Inspector */}
        {selectedComp && (() => {
          const def = getComponentDefinition(selectedComp.type);
          const rt = sim.components[selectedComp.id];
          return (
            <div className="space-y-3">
              <div>
                <div className="text-xs font-bold text-slate-900">{def.name}</div>
                <div className="text-[10px] font-tech text-slate-500">
                  {def.standard} · {selectedComp.rotation}°
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1">
                <button
                  className="inline-flex items-center justify-center gap-1 rounded border border-slate-300 py-1 text-[10.5px] hover:bg-slate-50 cursor-pointer"
                  onClick={rotateSelected}
                >
                  <RotateCw className="h-3 w-3" /> 90°
                </button>
                <button
                  className="inline-flex items-center justify-center gap-1 rounded border border-slate-300 py-1 text-[10.5px] hover:bg-slate-50 cursor-pointer"
                  onClick={duplicateSelected}
                >
                  <Copy className="h-3 w-3" /> Kopia
                </button>
                <button
                  className="inline-flex items-center justify-center gap-1 rounded border border-red-200 py-1 text-[10.5px] text-red-600 hover:bg-red-50 cursor-pointer"
                  onClick={deleteSelected}
                >
                  <Trash2 className="h-3 w-3" /> Usuń
                </button>
              </div>

              <div>
                <label className={labelCls}>Etykieta (oznaczenie)</label>
                <input
                  className={fieldCls}
                  value={selectedComp.label}
                  onChange={(e) => updateComponentLabel(selectedComp.id, e.target.value)}
                />
              </div>

              {/* Dynamic parameters by component type */}
              {selectedComp.type === 'pneu_source' && (
                <div>
                  <label className={labelCls}>
                    Ciśnienie zasilania: {(selectedComp.params.sourcePressureBar ?? 6).toFixed(1)} bar
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.5}
                    className="w-full accent-sky-600"
                    value={selectedComp.params.sourcePressureBar ?? 6}
                    onChange={(e) =>
                      updateComponentParams(selectedComp.id, {
                        sourcePressureBar: parseFloat(e.target.value),
                      })
                    }
                  />
                </div>
              )}

              {selectedComp.type === 'pneu_frl' && (
                <div>
                  <label className={labelCls}>
                    Nastawa reduktora: {(selectedComp.params.frlPressureBar ?? 6).toFixed(1)} bar
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.5}
                    className="w-full accent-sky-600"
                    value={selectedComp.params.frlPressureBar ?? 6}
                    onChange={(e) =>
                      updateComponentParams(selectedComp.id, {
                        frlPressureBar: parseFloat(e.target.value),
                      })
                    }
                  />
                </div>
              )}

              {selectedComp.type === 'pneu_throttle' && (
                <>
                  <div>
                    <label className={labelCls}>
                      Otwarcie dławika: {selectedComp.params.throttlePercent ?? 60}%
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      step={5}
                      className="w-full accent-sky-600"
                      value={selectedComp.params.throttlePercent ?? 60}
                      onChange={(e) =>
                        updateComponentParams(selectedComp.id, {
                          throttlePercent: parseInt(e.target.value, 10),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Kierunek dławienia</label>
                    <select
                      className={fieldCls}
                      value={selectedComp.params.checkDirection ?? 'free_a_to_b'}
                      onChange={(e) =>
                        updateComponentParams(selectedComp.id, {
                          checkDirection: e.target.value as 'free_a_to_b' | 'free_b_to_a' | 'both',
                        })
                      }
                    >
                      <option value="free_a_to_b">Wylot (1→2 wolny, 2→1 dławiony)</option>
                      <option value="free_b_to_a">Wlot (2→1 wolny, 1→2 dławiony)</option>
                      <option value="both">Obustronne dławienie</option>
                    </select>
                  </div>
                </>
              )}

              {(selectedComp.type === 'pneu_cyl_double' || selectedComp.type === 'pneu_cyl_single') && (
                <div className="space-y-2.5">
                  <div>
                    <label className={labelCls}>
                      Prędkość tłoka: {selectedComp.params.strokeSpeed ?? 70}%/s
                    </label>
                    <input
                      type="range"
                      min={15}
                      max={160}
                      step={5}
                      className="w-full accent-sky-600"
                      value={selectedComp.params.strokeSpeed ?? 70}
                      onChange={(e) =>
                        updateComponentParams(selectedComp.id, {
                          strokeSpeed: parseInt(e.target.value, 10),
                        })
                      }
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className={labelCls + ' mb-0'}>Krańcówki na linijce</span>
                      <button
                        className="text-[10px] font-semibold text-sky-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                        onClick={() => {
                          const list = selectedComp.params.limitSwitches ?? [];
                          const next: LimitSwitchSpec[] = [
                            ...list,
                            { id: makeId('lim'), label: `${selectedComp.label}${list.length}`, position: 50, tolerance: 6 },
                          ];
                          updateComponentParams(selectedComp.id, { limitSwitches: next });
                        }}
                      >
                        <Plus className="h-3 w-3" /> Dodaj
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {(selectedComp.params.limitSwitches ?? []).map((ls) => (
                        <div key={ls.id} className="flex items-center gap-1">
                          <input
                            className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-[11px] font-tech"
                            value={ls.label}
                            onChange={(e) => {
                              const next = (selectedComp.params.limitSwitches ?? []).map((x) =>
                                x.id === ls.id ? { ...x, label: e.target.value } : x
                              );
                              updateComponentParams(selectedComp.id, { limitSwitches: next });
                            }}
                          />
                          <input
                            type="number"
                            min={0}
                            max={100}
                            className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-[11px] font-tech"
                            value={ls.position}
                            onChange={(e) => {
                              const next = (selectedComp.params.limitSwitches ?? []).map((x) =>
                                x.id === ls.id
                                  ? { ...x, position: Math.max(0, Math.min(100, Number(e.target.value))) }
                                  : x
                              );
                              updateComponentParams(selectedComp.id, { limitSwitches: next });
                            }}
                          />
                          <span className="text-[10px] text-slate-400">%</span>
                          <button
                            className="ml-auto text-slate-400 hover:text-red-600 cursor-pointer"
                            onClick={() => {
                              const next = (selectedComp.params.limitSwitches ?? []).filter(
                                (x) => x.id !== ls.id
                              );
                              updateComponentParams(selectedComp.id, { limitSwitches: next });
                            }}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {selectedComp.type === 'pneu_valve_32_mono' && (
                <div className="space-y-2">
                  <div>
                    <label className={labelCls}>Napęd zaworu 3/2</label>
                    <select
                      className={fieldCls}
                      value={selectedComp.params.actuation32 ?? 'manual'}
                      onChange={(e) =>
                        updateComponentParams(selectedComp.id, {
                          actuation32: e.target.value as Valve32Actuation,
                        })
                      }
                    >
                      <option value="manual">Przycisk ręczny</option>
                      <option value="roller">Krańcówka mechaniczna (rolka)</option>
                      <option value="solenoid">Cewka elektrozaworu (Y)</option>
                    </select>
                  </div>
                  {selectedComp.params.actuation32 === 'roller' && (
                    <div>
                      <label className={labelCls}>Powiązana krańcówka</label>
                      <input
                        className={fieldCls}
                        value={selectedComp.params.rollerLimitLabel ?? ''}
                        onChange={(e) =>
                          updateComponentParams(selectedComp.id, { rollerLimitLabel: e.target.value })
                        }
                      />
                    </div>
                  )}
                  {selectedComp.params.actuation32 === 'solenoid' && (
                    <div>
                      <label className={labelCls}>Etykieta cewki (Y)</label>
                      <input
                        className={fieldCls}
                        value={selectedComp.params.solenoidLabel1 ?? ''}
                        onChange={(e) =>
                          updateComponentParams(selectedComp.id, { solenoidLabel1: e.target.value })
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {(selectedComp.type === 'pneu_valve_52_mono' ||
                selectedComp.type === 'pneu_valve_52_bi' ||
                selectedComp.type === 'pneu_valve_53_closed') && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Cewka 14</label>
                    <input
                      className={fieldCls}
                      value={selectedComp.params.solenoidLabel1 ?? ''}
                      onChange={(e) =>
                        updateComponentParams(selectedComp.id, { solenoidLabel1: e.target.value })
                      }
                    />
                  </div>
                  {selectedComp.type !== 'pneu_valve_52_mono' && (
                    <div>
                      <label className={labelCls}>Cewka 12</label>
                      <input
                        className={fieldCls}
                        value={selectedComp.params.solenoidLabel2 ?? ''}
                        onChange={(e) =>
                          updateComponentParams(selectedComp.id, { solenoidLabel2: e.target.value })
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {(selectedComp.type === 'dc_contact_no' ||
                selectedComp.type === 'dc_contact_nc' ||
                selectedComp.type === 'dc_limit_no' ||
                selectedComp.type === 'dc_limit_nc') && (
                <div>
                  <label className={labelCls}>Powiązana etykieta (cewka / krańcówka)</label>
                  <input
                    className={fieldCls}
                    value={selectedComp.params.linkedLabel ?? ''}
                    onChange={(e) =>
                      updateComponentParams(selectedComp.id, { linkedLabel: e.target.value })
                    }
                  />
                </div>
              )}

              {(selectedComp.type === 'dc_timer_ton' || selectedComp.type === 'dc_timer_tof') && (
                <div>
                  <label className={labelCls}>
                    Czas opóźnienia (ms): {selectedComp.params.timerDelayMs ?? 3000} ms
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={30000}
                    step={100}
                    className={fieldCls}
                    value={selectedComp.params.timerDelayMs ?? 3000}
                    onChange={(e) =>
                      updateComponentParams(selectedComp.id, {
                        timerDelayMs: Math.max(100, Number(e.target.value)),
                      })
                    }
                  />
                </div>
              )}

              {selectedComp.type === 'dc_counter_coil' && (
                <div>
                  <label className={labelCls}>Wartość zadana (PV)</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    className={fieldCls}
                    value={selectedComp.params.counterPreset ?? 3}
                    onChange={(e) =>
                      updateComponentParams(selectedComp.id, {
                        counterPreset: Math.max(1, Number(e.target.value)),
                      })
                    }
                  />
                </div>
              )}

              {selectedComp.type === 'dc_lamp' && (
                <div>
                  <label className={labelCls}>Kolor lampki</label>
                  <select
                    className={fieldCls}
                    value={selectedComp.params.lampColor ?? 'green'}
                    onChange={(e) =>
                      updateComponentParams(selectedComp.id, {
                        lampColor: e.target.value as LampColor,
                      })
                    }
                  >
                    <option value="green">Zielona</option>
                    <option value="red">Czerwona</option>
                    <option value="amber">Żółta / Pomarańczowa</option>
                    <option value="blue">Niebieska</option>
                    <option value="white">Biała</option>
                  </select>
                </div>
              )}

              {selectedComp.type === 'ac_motor_3p' && (
                <div className="space-y-2.5">
                  <div>
                    <label className={labelCls}>
                      Obciążenie silnika: {selectedComp.params.motorLoadPercent ?? 85}%
                    </label>
                    <input
                      type="range"
                      min={20}
                      max={180}
                      step={5}
                      className="w-full accent-sky-600"
                      value={selectedComp.params.motorLoadPercent ?? 85}
                      onChange={(e) =>
                        updateComponentParams(selectedComp.id, {
                          motorLoadPercent: parseInt(e.target.value, 10),
                        })
                      }
                    />
                    <div className="text-[10px] text-slate-500">
                      Powyżej 115% wywoła przeciążenie i zadziałanie termika F1.
                    </div>
                  </div>
                  {rt && (
                    <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[10.5px] font-tech space-y-0.5">
                      <div>Status: <b>{rt.motorStatus}</b></div>
                      <div>Obroty: <b>{Math.round(rt.motorRpm)} RPM</b></div>
                      <div>Napięcie uzw.: <b>{rt.motorVoltageUv} V</b></div>
                      <div>Prąd: <b>{rt.motorCurrentPct}% In</b></div>
                      <div>Temp.: <b>{rt.motorTempC.toFixed(0)} °C</b></div>
                    </div>
                  )}
                </div>
              )}

              {selectedComp.type === 'ac_thermal_relay' && rt && (
                <div className="space-y-2">
                  <div className="rounded border border-slate-200 bg-slate-50 p-2 text-[10.5px] font-tech">
                    <div>Nagrzanie bimetalu: <b>{rt.thermalHeat.toFixed(0)}%</b></div>
                    <div>Stan: <b>{rt.tripped ? 'WYZWOLONY' : 'GOTOWY'}</b></div>
                  </div>
                  {rt.tripped && (
                    <button
                      className="w-full rounded bg-sky-600 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer"
                      onClick={() => resetThermalRelay(selectedComp.id)}
                    >
                      Ręczny RESET termika
                    </button>
                  )}
                </div>
              )}

              {/* Phase loss selector when fault is phase_loss */}
              {!exam.active && currentCompFault?.faultType === 'phase_loss' && (
                <div>
                  <label className={labelCls}>Brakująca faza</label>
                  <select
                    className={fieldCls}
                    value={selectedComp.params.lossPhase ?? 'L2'}
                    onChange={(e) =>
                      updateComponentParams(selectedComp.id, {
                        lossPhase: e.target.value as PhaseId,
                      })
                    }
                  >
                    <option value="L1">L1</option>
                    <option value="L2">L2</option>
                    <option value="L3">L3</option>
                  </select>
                </div>
              )}

              {/* Fault Injection (hidden during exam!) */}
              <div className="border-t border-slate-200 pt-3">
                {exam.active ? (
                  <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[10.5px] text-amber-800 flex gap-1.5">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>
                      W trybie egzaminu etykiety usterek są ukryte. Kliknij PPM na elemencie → „Zgłoś usterkę”.
                    </span>
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>Symulacja usterki elementu</label>
                    <select
                      className={fieldCls}
                      value={currentCompFault?.faultType ?? ''}
                      onChange={(e) =>
                        setComponentFault(selectedComp.id, (e.target.value || null) as FaultType | null)
                      }
                    >
                      <option value="">Brak (element sprawny)</option>
                      {(Object.keys(FAULT_LABELS) as FaultType[]).map((ft) => (
                        <option key={ft} value={ft}>
                          {FAULT_LABELS[ft]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </aside>
  );
};
