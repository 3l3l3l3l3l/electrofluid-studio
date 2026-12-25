import React, { useState } from 'react';
import { Plus, Trash2, GitBranch, ArrowDown, ArrowUp, CircleDot } from 'lucide-react';
import {
  PlcBranch,
  PlcContactKind,
  PlcOutputKind,
  PlcOutputNode,
  PlcRung,
  PlcSeriesElement,
} from '../../types';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { deepClone, makeId } from '../../utils/geometry';

const INPUT_ADDRESSES = [
  ...Array.from({ length: 8 }, (_, i) => `I0.${i}`),
  ...Array.from({ length: 8 }, (_, i) => `Q0.${i}`),
  ...Array.from({ length: 8 }, (_, i) => `M0.${i}`),
  ...Array.from({ length: 4 }, (_, i) => `T${i}`),
  ...Array.from({ length: 4 }, (_, i) => `C${i}`),
];

const OUTPUT_ADDRESSES = [
  ...Array.from({ length: 8 }, (_, i) => `Q0.${i}`),
  ...Array.from({ length: 8 }, (_, i) => `M0.${i}`),
];

const TIMER_ADDRESSES = Array.from({ length: 8 }, (_, i) => `T${i}`);
const COUNTER_ADDRESSES = Array.from({ length: 8 }, (_, i) => `C${i}`);

export const PlcLadderStudio: React.FC = () => {
  const plcProgram = useSimulatorStore((s) => s.plcProgram);
  const plc = useSimulatorStore((s) => s.sim.plc);
  const simRunning = useSimulatorStore((s) => s.sim.running || s.sim.stepCount > 0);
  const setPlcProgram = useSimulatorStore((s) => s.setPlcProgram);

  const [onlineMonitor, setOnlineMonitor] = useState(true);

  const mutateProgram = (fn: (draft: typeof plcProgram) => void) => {
    const copy = deepClone(plcProgram);
    fn(copy);
    setPlcProgram(copy, true);
  };

  const addRung = () => {
    mutateProgram((p) => {
      p.rungs.push({
        id: makeId('rung'),
        comment: `Szczebel ${p.rungs.length + 1}`,
        input: {
          id: makeId('br'),
          elements: [{ id: makeId('ct'), kind: 'NO', address: 'I0.0' }],
        },
        outputs: [{ id: makeId('out'), kind: 'COIL', address: 'Q0.0' }],
      });
    });
  };

  const removeRung = (rungId: string) => {
    mutateProgram((p) => {
      p.rungs = p.rungs.filter((r) => r.id !== rungId);
    });
  };

  const moveRung = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= plcProgram.rungs.length) return;
    mutateProgram((p) => {
      const [item] = p.rungs.splice(idx, 1);
      p.rungs.splice(target, 0, item);
    });
  };

  const findBranch = (root: PlcBranch, id: string): PlcBranch | null => {
    if (root.id === id) return root;
    for (const el of root.elements) {
      if (el.kind === 'PARALLEL') {
        for (const sub of el.branches) {
          const hit = findBranch(sub, id);
          if (hit) return hit;
        }
      }
    }
    return null;
  };

  const findAndMutateElement = (
    root: PlcBranch,
    elId: string,
    cb: (list: PlcSeriesElement[], idx: number) => void
  ): boolean => {
    const idx = root.elements.findIndex((e) => e.id === elId);
    if (idx !== -1) {
      cb(root.elements, idx);
      return true;
    }
    for (const el of root.elements) {
      if (el.kind === 'PARALLEL') {
        for (const sub of el.branches) {
          if (findAndMutateElement(sub, elId, cb)) return true;
        }
      }
    }
    return false;
  };

  const activeFlag = (id: string) => onlineMonitor && simRunning && Boolean(plc.nodePowerFlow[id]);

  const renderBranch = (rung: PlcRung, branch: PlcBranch, depth = 0): React.ReactNode => {
    const brActive = activeFlag(branch.id);
    const railCol = brActive ? '#16A34A' : '#64748B';

    return (
      <div key={branch.id} className="flex items-center gap-0">
        {branch.elements.length === 0 ? (
          <div className="flex items-center">
            <div className="h-[2px] w-6" style={{ backgroundColor: railCol }} />
            <button
              className="rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-500 hover:border-sky-500 hover:text-sky-700 cursor-pointer"
              onClick={() =>
                mutateProgram((p) => {
                  const r = p.rungs.find((x) => x.id === rung.id);
                  if (!r) return;
                  const b = findBranch(r.input, branch.id);
                  b?.elements.push({ id: makeId('ct'), kind: 'NO', address: 'I0.0' });
                })
              }
            >
              + styk
            </button>
            <div className="h-[2px] w-6" style={{ backgroundColor: railCol }} />
          </div>
        ) : (
          branch.elements.map((el) => {
            if (el.kind === 'PARALLEL') {
              const parActive = activeFlag(el.id);
              const parColor = parActive ? '#16A34A' : '#64748B';
              return (
                <div key={el.id} className="flex items-center">
                  <div className="h-[2px] w-3" style={{ backgroundColor: parColor }} />
                  <div
                    className="relative flex flex-col gap-1.5 rounded border border-dashed px-2 py-1.5"
                    style={{ borderColor: parActive ? '#86EFAC' : '#CBD5E1', backgroundColor: parActive ? '#F0FDF4' : '#F8FAFC' }}
                  >
                    {el.branches.map((sub, sIdx) => (
                      <div key={sub.id} className="flex items-center gap-1">
                        {renderBranch(rung, sub, depth + 1)}
                        {el.branches.length > 1 && (
                          <button
                            title="Usuń gałąź OR"
                            className="text-slate-400 hover:text-red-500 cursor-pointer ml-1"
                            onClick={() =>
                              mutateProgram((p) => {
                                const r = p.rungs.find((x) => x.id === rung.id);
                                if (!r) return;
                                findAndMutateElement(r.input, el.id, (list, i) => {
                                  const node = list[i];
                                  if (node.kind === 'PARALLEL') {
                                    node.branches.splice(sIdx, 1);
                                    if (node.branches.length === 1) {
                                      // unwrap cleanly
                                      list.splice(i, 1, ...node.branches[0].elements);
                                    }
                                  }
                                });
                              })
                            }
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      className="self-start inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-sky-700 hover:underline cursor-pointer"
                      onClick={() =>
                        mutateProgram((p) => {
                          const r = p.rungs.find((x) => x.id === rung.id);
                          if (!r) return;
                          findAndMutateElement(r.input, el.id, (list, i) => {
                            const node = list[i];
                            if (node.kind === 'PARALLEL') {
                              node.branches.push({
                                id: makeId('br'),
                                elements: [{ id: makeId('ct'), kind: 'NO', address: 'M0.0' }],
                              });
                            }
                          });
                        })
                      }
                    >
                      <Plus className="h-2.5 w-2.5" /> Gałąź OR
                    </button>
                  </div>
                  <div className="h-[2px] w-3" style={{ backgroundColor: parColor }} />
                </div>
              );
            }

            // Standard NO / NC contact
            const ctOn = activeFlag(el.id);
            const col = ctOn ? '#16A34A' : '#334155';
            return (
              <div key={el.id} className="group/ct flex items-center">
                <div className="h-[2px] w-4" style={{ backgroundColor: col }} />
                <div
                  className={`relative flex flex-col items-center rounded px-1.5 py-0.5 transition-colors ${
                    ctOn ? 'bg-emerald-50 ring-1 ring-emerald-400' : 'hover:bg-slate-100'
                  }`}
                >
                  <select
                    aria-label="Adres styku PLC"
                    className="mb-0.5 rounded bg-transparent text-[9.5px] font-tech font-bold text-slate-800 focus:bg-white focus:outline-none cursor-pointer"
                    value={el.address}
                    onChange={(e) =>
                      mutateProgram((p) => {
                        const r = p.rungs.find((x) => x.id === rung.id);
                        if (!r) return;
                        findAndMutateElement(r.input, el.id, (list, i) => {
                          const node = list[i];
                          if (node.kind !== 'PARALLEL') node.address = e.target.value;
                        });
                      })
                    }
                  >
                    {INPUT_ADDRESSES.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                  <button
                    title="Kliknij aby przełączyć NO / NC"
                    className="font-tech text-xs font-black tracking-tight cursor-pointer leading-none"
                    style={{ color: col }}
                    onClick={() =>
                      mutateProgram((p) => {
                        const r = p.rungs.find((x) => x.id === rung.id);
                        if (!r) return;
                        findAndMutateElement(r.input, el.id, (list, i) => {
                          const node = list[i];
                          if (node.kind !== 'PARALLEL') {
                            node.kind = (node.kind === 'NO' ? 'NC' : 'NO') as PlcContactKind;
                          }
                        });
                      })
                    }
                  >
                    {el.kind === 'NO' ? '| |' : '|/|'}
                  </button>

                  {/* Tiny hover actions: OR branch, delete */}
                  <div className="hidden group-hover/ct:flex items-center gap-0.5 absolute -bottom-4 left-1/2 -translate-x-1/2 z-10 bg-white border border-slate-300 rounded px-0.5 shadow-sm">
                    <button
                      title="Owiń w gałąź równoległą OR"
                      className="p-0.5 text-sky-600 hover:bg-sky-50 cursor-pointer"
                      onClick={() =>
                        mutateProgram((p) => {
                          const r = p.rungs.find((x) => x.id === rung.id);
                          if (!r) return;
                          findAndMutateElement(r.input, el.id, (list, i) => {
                            const orig = list[i];
                            list[i] = {
                              id: makeId('par'),
                              kind: 'PARALLEL',
                              branches: [
                                { id: makeId('br'), elements: [orig] },
                                {
                                  id: makeId('br'),
                                  elements: [{ id: makeId('ct'), kind: 'NO', address: 'M0.0' }],
                                },
                              ],
                            };
                          });
                        })
                      }
                    >
                      <GitBranch className="h-2.5 w-2.5" />
                    </button>
                    <button
                      title="Usuń styk"
                      className="p-0.5 text-red-500 hover:bg-red-50 cursor-pointer"
                      onClick={() =>
                        mutateProgram((p) => {
                          const r = p.rungs.find((x) => x.id === rung.id);
                          if (!r) return;
                          findAndMutateElement(r.input, el.id, (list, i) => {
                            list.splice(i, 1);
                          });
                        })
                      }
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
                <div className="h-[2px] w-4" style={{ backgroundColor: col }} />
              </div>
            );
          })
        )}

        {/* Append series AND contact */}
        <button
          title="Dodaj styk szeregowo (AND)"
          className="ml-0.5 flex h-5 w-5 items-center justify-center rounded border border-dashed border-slate-300 text-slate-400 hover:border-sky-500 hover:text-sky-600 cursor-pointer shrink-0"
          onClick={() =>
            mutateProgram((p) => {
              const r = p.rungs.find((x) => x.id === rung.id);
              if (!r) return;
              const b = findBranch(r.input, branch.id);
              b?.elements.push({ id: makeId('ct'), kind: 'NO', address: 'I0.0' });
            })
          }
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
    );
  };

  const renderOutput = (rung: PlcRung, out: PlcOutputNode) => {
    const outOn = activeFlag(out.id);
    const col = outOn ? '#16A34A' : '#334155';
    const isTimer = out.kind === 'TON';
    const isCounter = out.kind === 'CTU';
    const addrList = isTimer
      ? TIMER_ADDRESSES
      : isCounter
        ? COUNTER_ADDRESSES
        : out.kind === 'RESET'
          ? [...OUTPUT_ADDRESSES, ...TIMER_ADDRESSES, ...COUNTER_ADDRESSES]
          : OUTPUT_ADDRESSES;

    const tm = isTimer ? plc.timers[out.address] : undefined;
    const ct = isCounter ? plc.counters[out.address] : undefined;

    return (
      <div
        key={out.id}
        className={`flex items-center gap-1.5 rounded border px-2 py-1 ${
          outOn ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-white'
        }`}
      >
        <select
          className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[9.5px] font-tech font-bold text-slate-700 cursor-pointer"
          value={out.kind}
          onChange={(e) =>
            mutateProgram((p) => {
              const r = p.rungs.find((x) => x.id === rung.id);
              const target = r?.outputs.find((o) => o.id === out.id);
              if (!target) return;
              const nextKind = e.target.value as PlcOutputKind;
              target.kind = nextKind;
              if (nextKind === 'TON') {
                target.address = 'T0';
                target.presetMs = target.presetMs ?? 1000;
              } else if (nextKind === 'CTU') {
                target.address = 'C0';
                target.presetValue = target.presetValue ?? 5;
              } else if (!target.address.startsWith('Q') && !target.address.startsWith('M')) {
                target.address = 'Q0.0';
              }
            })
          }
        >
          <option value="COIL">( )</option>
          <option value="SET">(S)</option>
          <option value="RESET">(R)</option>
          <option value="TON">TON</option>
          <option value="CTU">CTU</option>
        </select>

        <select
          className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-tech font-bold cursor-pointer"
          style={{ color: col }}
          value={out.address}
          onChange={(e) =>
            mutateProgram((p) => {
              const r = p.rungs.find((x) => x.id === rung.id);
              const target = r?.outputs.find((o) => o.id === out.id);
              if (target) target.address = e.target.value;
            })
          }
        >
          {addrList.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>

        {isTimer && (
          <div className="flex items-center gap-1 text-[9.5px] font-tech">
            <input
              type="number"
              min={100}
              step={100}
              className="w-14 rounded border border-slate-200 px-1 py-0.5 text-[9.5px]"
              value={out.presetMs ?? 1000}
              onChange={(e) =>
                mutateProgram((p) => {
                  const r = p.rungs.find((x) => x.id === rung.id);
                  const target = r?.outputs.find((o) => o.id === out.id);
                  if (target) target.presetMs = Math.max(100, Number(e.target.value));
                })
              }
            />
            <span className="text-slate-500">ms</span>
            <span className="font-bold text-amber-700">
              {((tm?.elapsedMs ?? 0) / 1000).toFixed(1)}s
            </span>
          </div>
        )}

        {isCounter && (
          <div className="flex items-center gap-1 text-[9.5px] font-tech">
            <span className="text-slate-500">PV:</span>
            <input
              type="number"
              min={1}
              className="w-10 rounded border border-slate-200 px-1 py-0.5 text-[9.5px]"
              value={out.presetValue ?? 5}
              onChange={(e) =>
                mutateProgram((p) => {
                  const r = p.rungs.find((x) => x.id === rung.id);
                  const target = r?.outputs.find((o) => o.id === out.id);
                  if (target) target.presetValue = Math.max(1, Number(e.target.value));
                })
              }
            />
            <span className="font-bold text-sky-700">
              CV:{ct?.cv ?? 0}
            </span>
          </div>
        )}

        {rung.outputs.length > 1 && (
          <button
            className="text-slate-400 hover:text-red-500 cursor-pointer"
            onClick={() =>
              mutateProgram((p) => {
                const r = p.rungs.find((x) => x.id === rung.id);
                if (r) r.outputs = r.outputs.filter((o) => o.id !== out.id);
              })
            }
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0">
      {/* Left: Ladder Editor */}
      <div className="flex flex-1 min-w-0 flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5">
          <div className="flex items-center gap-2">
            <button
              className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
              onClick={addRung}
            >
              <Plus className="h-3 w-3" /> Dodaj szczebel
            </button>
            <button
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                onlineMonitor
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-600'
              }`}
              onClick={() => setOnlineMonitor((v) => !v)}
            >
              <CircleDot className="h-3 w-3" /> Online Monitor
            </button>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-tech text-slate-500">
            <span>
              PLC:{' '}
              <b className={simRunning && plc.powered ? 'text-emerald-700' : 'text-slate-400'}>
                {simRunning && plc.powered ? 'RUN' : 'OFF / BRAK 24V'}
              </b>
            </span>
            <span>Cykl: {plc.scanTimeUs} µs</span>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-2.5 space-y-2.5 bg-white">
          {plcProgram.rungs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
              Brak szczebli programu drabinkowego. Kliknij „Dodaj szczebel”, aby rozpocząć lub wybierz preset nr 5 („Stanowisko sortujące PLC”).
            </div>
          ) : (
            plcProgram.rungs.map((rung, idx) => {
              const rActive = onlineMonitor && simRunning && Boolean(plc.rungPowerFlow[rung.id]);
              return (
                <div
                  key={rung.id}
                  className="rounded-md border border-slate-200 bg-slate-50/40 overflow-hidden"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100/80 px-2.5 py-1 gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9.5px] font-tech font-bold text-white">
                        N{String(idx + 1).padStart(2, '0')}
                      </span>
                      <input
                        className="flex-1 min-w-0 bg-transparent text-[11px] font-medium text-slate-700 focus:bg-white focus:outline-none rounded px-1"
                        value={rung.comment}
                        onChange={(e) =>
                          mutateProgram((p) => {
                            const r = p.rungs.find((x) => x.id === rung.id);
                            if (r) r.comment = e.target.value;
                          })
                        }
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        className="rounded p-0.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
                        onClick={() => moveRung(idx, -1)}
                        title="W górę"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        className="rounded p-0.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
                        onClick={() => moveRung(idx, 1)}
                        title="W dół"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        className="rounded p-0.5 text-red-500 hover:bg-red-100 cursor-pointer"
                        onClick={() => removeRung(rung.id)}
                        title="Usuń szczebel"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Ladder rail row */}
                  <div className="flex items-center justify-between gap-2 px-2 py-2.5 overflow-x-auto">
                    <div className="flex items-center shrink-0">
                      {/* Left power rail */}
                      <div
                        className="h-9 w-1 rounded-sm mr-1"
                        style={{ backgroundColor: onlineMonitor && simRunning && plc.powered ? '#16A34A' : '#334155' }}
                      />
                      {renderBranch(rung, rung.input)}
                    </div>

                    <div className="flex items-center shrink-0 flex-1 min-w-[20px]">
                      <div
                        className="h-[2px] w-full min-w-[20px]"
                        style={{ backgroundColor: rActive ? '#16A34A' : '#94A3B8' }}
                      />
                    </div>

                    {/* Right output coils */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex flex-col gap-1">
                        {rung.outputs.map((out) => renderOutput(rung, out))}
                      </div>
                      <button
                        title="Dodaj równoległą cewkę / wyjście"
                        className="flex h-6 w-6 items-center justify-center rounded border border-dashed border-slate-300 text-slate-400 hover:border-sky-500 hover:text-sky-600 cursor-pointer"
                        onClick={() =>
                          mutateProgram((p) => {
                            const r = p.rungs.find((x) => x.id === rung.id);
                            r?.outputs.push({ id: makeId('out'), kind: 'COIL', address: 'M0.0' });
                          })
                        }
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      {/* Right rail */}
                      <div className="h-9 w-1 rounded-sm bg-slate-400 ml-1" />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Live I/O Monitor Table */}
      <div className="hidden md:flex w-52 shrink-0 flex-col border-l border-slate-200 bg-slate-50 p-2 text-[10px] font-tech overflow-y-auto space-y-2.5">
        <div>
          <div className="font-bold text-slate-500 mb-1">WEJŚCIA I0.0–I0.7</div>
          <div className="grid grid-cols-4 gap-1">
            {Array.from({ length: 8 }).map((_, i) => {
              const a = `I0.${i}`;
              const on = simRunning && plc.powered && plc.inputs[a];
              return (
                <div
                  key={a}
                  className={`rounded border px-1 py-0.5 text-center font-bold ${
                    on ? 'border-emerald-500 bg-emerald-100 text-emerald-800' : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  .{i}
                </div>
              );
            })}
          </div>
        </div>
        <div>
          <div className="font-bold text-slate-500 mb-1">WYJŚCIA Q0.0–Q0.7</div>
          <div className="grid grid-cols-4 gap-1">
            {Array.from({ length: 8 }).map((_, i) => {
              const a = `Q0.${i}`;
              const on = simRunning && plc.powered && plc.outputs[a];
              return (
                <div
                  key={a}
                  className={`rounded border px-1 py-0.5 text-center font-bold ${
                    on ? 'border-amber-500 bg-amber-100 text-amber-800' : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  .{i}
                </div>
              );
            })}
          </div>
        </div>
        <div>
          <div className="font-bold text-slate-500 mb-1">MARKERY M0.0–M0.7</div>
          <div className="grid grid-cols-4 gap-1">
            {Array.from({ length: 8 }).map((_, i) => {
              const a = `M0.${i}`;
              const on = simRunning && plc.memory[a];
              return (
                <div
                  key={a}
                  className={`rounded border px-1 py-0.5 text-center font-bold ${
                    on ? 'border-sky-500 bg-sky-100 text-sky-800' : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  .{i}
                </div>
              );
            })}
          </div>
        </div>
        {Object.keys(plc.timers).length > 0 && (
          <div>
            <div className="font-bold text-slate-500 mb-1">TIMERY (TON)</div>
            <div className="space-y-1">
              {Object.values(plc.timers).map((t) => (
                <div key={t.address} className="flex justify-between rounded bg-white border border-slate-200 px-1.5 py-0.5">
                  <span className={t.q ? 'text-emerald-700 font-bold' : 'text-slate-600'}>{t.address}</span>
                  <span>{(t.elapsedMs / 1000).toFixed(1)}/{(t.presetMs / 1000).toFixed(1)}s</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {Object.keys(plc.counters).length > 0 && (
          <div>
            <div className="font-bold text-slate-500 mb-1">LICZNIKI (CTU)</div>
            <div className="space-y-1">
              {Object.values(plc.counters).map((c) => (
                <div key={c.address} className="flex justify-between rounded bg-white border border-slate-200 px-1.5 py-0.5">
                  <span className={c.q ? 'text-emerald-700 font-bold' : 'text-slate-600'}>{c.address}</span>
                  <span>{c.cv}/{c.pv}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
