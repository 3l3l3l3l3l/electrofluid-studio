import React from 'react';
import { Activity, ChevronDown, Cpu } from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { PlcLadderStudio } from './PlcLadderStudio';
import { OscilloscopePanel } from './OscilloscopePanel';

export const BottomDock: React.FC = () => {
  const open = useSimulatorStore((s) => s.bottomPanelOpen);
  const tab = useSimulatorStore((s) => s.bottomPanelTab);
  const setBottomPanel = useSimulatorStore((s) => s.setBottomPanel);

  if (!open) return null;

  return (
    <section className="flex h-64 shrink-0 flex-col border-t-2 border-slate-300 bg-white shadow-[0_-2px_8px_rgba(15,23,42,0.06)] z-20">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-2">
        <div className="flex items-center">
          <button
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'plc'
                ? 'border-sky-600 bg-white text-sky-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            onClick={() => setBottomPanel(true, 'plc')}
          >
            <Cpu className="h-3.5 w-3.5" />
            PLC Ladder Studio
          </button>
          <button
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'oscilloscope'
                ? 'border-sky-600 bg-white text-sky-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            onClick={() => setBottomPanel(true, 'oscilloscope')}
          >
            <Activity className="h-3.5 w-3.5" />
            Diagram Czasowy / Oscyloskop
          </button>
        </div>
        <button
          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
          onClick={() => setBottomPanel(false)}
          title="Zwiń panel dolny"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 min-h-0">
        {tab === 'plc' ? <PlcLadderStudio /> : <OscilloscopePanel />}
      </div>
    </section>
  );
};
