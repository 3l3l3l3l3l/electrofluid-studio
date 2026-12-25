import React, { useMemo } from 'react';
import { Award, Download, X, AlertCircle } from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { exportBomCsv, generateBomRows } from '../../utils/exportUtils';
import { FAULT_LABELS } from '../../types';

export const BomModal: React.FC = () => {
  const open = useSimulatorStore((s) => s.showBomModal);
  const components = useSimulatorStore((s) => s.components);
  const metadata = useSimulatorStore((s) => s.metadata);
  const setOpen = useSimulatorStore((s) => s.setShowBomModal);

  const rows = useMemo(() => generateBomRows(components), [components]);
  if (!open) return null;

  const totalQty = rows.reduce((s, r) => s + r.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-slate-300 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Auto-BOM — Zestawienie aparatury</h2>
            <p className="text-[11px] text-slate-500">
              {metadata.name} · Łącznie elementów: {totalQty}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              onClick={() => exportBomCsv(rows, metadata.name)}
            >
              <Download className="h-3.5 w-3.5" /> Eksport CSV
            </button>
            <button
              className="rounded p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto p-4">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-slate-200 bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2 px-2">Kategoria</th>
                <th className="py-2 px-2">Etykiety</th>
                <th className="py-2 px-2">Nazwa aparatu</th>
                <th className="py-2 px-2">Norma</th>
                <th className="py-2 px-2 text-right">Ilość</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.type + r.name} className="hover:bg-slate-50">
                  <td className="py-1.5 px-2 font-medium text-slate-600">{r.category}</td>
                  <td className="py-1.5 px-2 font-tech font-bold text-slate-900">
                    {r.labels.join(', ')}
                  </td>
                  <td className="py-1.5 px-2 text-slate-800">{r.name}</td>
                  <td className="py-1.5 px-2 font-tech text-[10.5px] text-slate-500">{r.standard}</td>
                  <td className="py-1.5 px-2 text-right font-tech font-bold text-slate-900">
                    {r.quantity}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const ShortcutsModal: React.FC = () => {
  const open = useSimulatorStore((s) => s.showShortcutsModal);
  const setOpen = useSimulatorStore((s) => s.setShowShortcutsModal);
  if (!open) return null;

  const list = [
    ['Space', 'Start / Pauza symulacji'],
    ['Space + Przeciąganie / ŚPK', 'Przesuwanie płótna (Pan)'],
    ['Scroll', 'Powiększanie wokół kursora (Zoom)'],
    ['V', 'Narzędzie Zaznacz (i obsługa przycisków w Play)'],
    ['W', 'Narzędzie Przewód (orthogonal Manhattan routing)'],
    ['M', 'Wirtualny Multimetr (2 sondy A+/B-)'],
    ['P', 'Wirtualny Manometr (najedź/kliknij port pneum.)'],
    ['R', 'Obrót zaznaczonego elementu o 90°'],
    ['Delete / Backspace', 'Usuń zaznaczone elementy lub przewód'],
    ['Ctrl + D', 'Duplikuj zaznaczone elementy'],
    ['Ctrl + Z / Ctrl + Y', 'Cofnij / Ponów (historia 50 kroków)'],
    ['Ctrl + S', 'Zapisz projekt w localStorage'],
    ['?', 'Pokaż / ukryj tę ściągawkę'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">Skróty klawiszowe</h2>
          <button
            className="rounded p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
            onClick={() => setOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="divide-y divide-slate-100 p-2">
          {list.map(([k, desc]) => (
            <div key={k} className="flex items-center justify-between px-2 py-1.5 text-xs">
              <span className="text-slate-700">{desc}</span>
              <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[10px] font-tech font-bold text-slate-800">
                {k}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ExamSummaryModal: React.FC = () => {
  const open = useSimulatorStore((s) => s.showExamSummaryModal);
  const exam = useSimulatorStore((s) => s.exam);
  const components = useSimulatorStore((s) => s.components);
  const stopExamMode = useSimulatorStore((s) => s.stopExamMode);
  const startExamMode = useSimulatorStore((s) => s.startExamMode);
  const setOpen = useSimulatorStore((s) => s.setShowExamSummaryModal);

  if (!open || !exam.targetFault) return null;

  const won = exam.status === 'won';
  const targetComp =
    exam.targetFault.targetKind === 'component'
      ? components.find((c) => c.id === exam.targetFault?.targetId)
      : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white p-6 text-center shadow-2xl">
        <div
          className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full ${
            won ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
          }`}
        >
          {won ? <Award className="h-6 w-6" /> : <AlertCircle className="h-6 w-6" />}
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          {won ? 'Egzamin zaliczony!' : 'Nie udało się tym razem'}
        </h2>
        <p className="mt-1 text-xs text-slate-600">{exam.lastFeedback}</p>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 font-tech">
          <div>
            <div className="text-[9.5px] text-slate-500">WYNIK</div>
            <div className="text-base font-black text-slate-900">{exam.score ?? 0} pkt</div>
          </div>
          <div>
            <div className="text-[9.5px] text-slate-500">CZAS</div>
            <div className="text-base font-black text-slate-900">{exam.elapsedSeconds}s</div>
          </div>
          <div>
            <div className="text-[9.5px] text-slate-500">PODPOW.</div>
            <div className="text-base font-black text-slate-900">{exam.hintsUsed}</div>
          </div>
        </div>

        <div className="mt-3 rounded border border-slate-200 bg-white p-2.5 text-left text-[11px]">
          <div className="text-slate-500">Rzeczywista usterka:</div>
          <div className="font-bold text-slate-900">
            {targetComp ? `${targetComp.label} — ` : 'Przewód — '}
            {FAULT_LABELS[exam.targetFault.faultType]}
          </div>
        </div>

        <div className="mt-5 flex justify-center gap-2">
          <button
            className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            onClick={() => {
              setOpen(false);
              stopExamMode();
            }}
          >
            Zakończ
          </button>
          <button
            className="rounded bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            onClick={startExamMode}
          >
            Nowa awaria
          </button>
        </div>
      </div>
    </div>
  );
};
