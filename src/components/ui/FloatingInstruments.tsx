import React, { useMemo } from 'react';
import { X, Lightbulb, RotateCcw } from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { evaluateMultimeter } from '../../engine/multimeter';

export const MultimeterOverlay: React.FC = () => {
  const activeTool = useSimulatorStore((s) => s.activeTool);
  const probeA = useSimulatorStore((s) => s.probeA);
  const probeB = useSimulatorStore((s) => s.probeB);
  const sim = useSimulatorStore((s) => s.sim);
  const components = useSimulatorStore((s) => s.components);
  const wires = useSimulatorStore((s) => s.wires);
  const faults = useSimulatorStore((s) => s.faults);
  const clearMultimeterProbes = useSimulatorStore((s) => s.clearMultimeterProbes);
  const setActiveTool = useSimulatorStore((s) => s.setActiveTool);

  const reading = useMemo(
    () => evaluateMultimeter(probeA, probeB, sim, components, wires, faults),
    [probeA, probeB, sim, components, wires, faults]
  );

  if (activeTool !== 'multimeter' && !probeA && !probeB) return null;

  return (
    <div className="absolute top-3 right-3 z-30 w-64 rounded-xl border-2 border-slate-700 bg-slate-900 p-3 text-white shadow-2xl">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 font-tech">
          Multimetr Cyfrowy TRMS
        </span>
        <div className="flex items-center gap-1">
          <button
            className="rounded p-0.5 text-slate-400 hover:text-white cursor-pointer"
            onClick={clearMultimeterProbes}
            title="Wyczyść sondy"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            className="rounded p-0.5 text-slate-400 hover:text-white cursor-pointer"
            onClick={() => {
              clearMultimeterProbes();
              setActiveTool('select');
            }}
            title="Zamknij"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* LCD display */}
      <div
        className={`rounded-lg border px-3 py-2.5 text-right font-tech ${
          reading.isDanger
            ? 'border-red-500 bg-red-950/80 text-red-300'
            : 'border-emerald-700 bg-[#CBD7C1] text-slate-900'
        }`}
      >
        <div className="text-[9px] font-bold opacity-70 text-left">
          {reading.mode === 'V_AC'
            ? 'AC~'
            : reading.mode === 'V_DC'
              ? 'DC='
              : reading.mode === 'OHM_CONT'
                ? 'Ω / CIĄGŁOŚĆ'
                : 'AUTO'}
        </div>
        <div className="text-2xl font-black tracking-tight leading-tight">
          {reading.valueText}
        </div>
        <div className="text-[10px] opacity-80 truncate mt-0.5">{reading.subText}</div>
      </div>

      {/* Probes legend */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10px] font-tech">
        <div className="rounded bg-slate-800 px-2 py-1 border border-red-500/40 truncate">
          <span className="text-red-400 font-bold">A+: </span>
          {probeA ? probeA.label : '—'}
        </div>
        <div className="rounded bg-slate-800 px-2 py-1 border border-slate-500/50 truncate">
          <span className="text-slate-300 font-bold">B-: </span>
          {probeB ? probeB.label : '—'}
        </div>
      </div>
    </div>
  );
};

export const ExamBanner: React.FC = () => {
  const exam = useSimulatorStore((s) => s.exam);
  const requestExamHint = useSimulatorStore((s) => s.requestExamHint);
  const stopExamMode = useSimulatorStore((s) => s.stopExamMode);

  if (!exam.active) return null;

  const mins = String(Math.floor(exam.elapsedSeconds / 60)).padStart(2, '0');
  const secs = String(exam.elapsedSeconds % 60).padStart(2, '0');

  return (
    <div className="absolute top-3 left-3 z-30 max-w-md rounded-lg border border-amber-400 bg-amber-50/95 px-3 py-2 shadow-lg backdrop-blur">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-white font-tech">
            Egzamin
          </span>
          <span className="text-xs font-tech font-bold text-slate-900">
            {mins}:{secs}
          </span>
          <span className="text-[10.5px] font-tech text-slate-600">
            Próby: {exam.attempts}/{exam.maxAttempts}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            className="inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-40 cursor-pointer"
            disabled={exam.hintsUsed >= exam.hintTexts.length || exam.status !== 'running'}
            onClick={requestExamHint}
          >
            <Lightbulb className="h-3 w-3" />
            Podpowiedź ({exam.hintTexts.length - exam.hintsUsed})
          </button>
          <button
            className="rounded p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
            onClick={stopExamMode}
            title="Wyjdź z trybu egzaminu"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {exam.lastFeedback && (
        <p className="mt-1.5 text-[11px] text-slate-800 leading-snug">{exam.lastFeedback}</p>
      )}
    </div>
  );
};
