import React, { useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  MousePointer2,
  Cable,
  Gauge,
  Activity,
  Cpu,
  ClipboardList,
  Download,
  Upload,
  HelpCircle,
  AlertTriangle,
  Undo2,
  Redo2,
  Volume2,
  VolumeX,
  FolderOpen,
  Zap,
  Maximize2,
} from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { PRESETS } from '../../presets';
import { SchematicProject } from '../../types';
import { exportFramedPng, exportFramedSvg, exportProjectJson } from '../../utils/exportUtils';
import { getComponentDefinition } from '../../catalog/componentCatalog';

interface TopToolbarProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({ svgRef }) => {
  const sim = useSimulatorStore((s) => s.sim);
  const activeTool = useSimulatorStore((s) => s.activeTool);
  const bottomPanelOpen = useSimulatorStore((s) => s.bottomPanelOpen);
  const bottomPanelTab = useSimulatorStore((s) => s.bottomPanelTab);
  const symbolViewMode = useSimulatorStore((s) => s.symbolViewMode);
  const exam = useSimulatorStore((s) => s.exam);
  const undoStack = useSimulatorStore((s) => s.undoStack);
  const redoStack = useSimulatorStore((s) => s.redoStack);
  const metadata = useSimulatorStore((s) => s.metadata);
  const components = useSimulatorStore((s) => s.components);
  const wires = useSimulatorStore((s) => s.wires);
  const plcProgram = useSimulatorStore((s) => s.plcProgram);
  const faults = useSimulatorStore((s) => s.faults);
  const oscilloscopeChannels = useSimulatorStore((s) => s.oscilloscopeChannels);
  const activePresetId = useSimulatorStore((s) => s.activePresetId);

  const togglePlayPause = useSimulatorStore((s) => s.togglePlayPause);
  const stepSimOnce = useSimulatorStore((s) => s.stepSimOnce);
  const resetSim = useSimulatorStore((s) => s.resetSim);
  const setSimSpeed = useSimulatorStore((s) => s.setSimSpeed);
  const toggleSound = useSimulatorStore((s) => s.toggleSound);
  const setActiveTool = useSimulatorStore((s) => s.setActiveTool);
  const setBottomPanel = useSimulatorStore((s) => s.setBottomPanel);
  const setSymbolViewMode = useSimulatorStore((s) => s.setSymbolViewMode);
  const setShowBomModal = useSimulatorStore((s) => s.setShowBomModal);
  const setShowShortcutsModal = useSimulatorStore((s) => s.setShowShortcutsModal);
  const loadProject = useSimulatorStore((s) => s.loadProject);
  const undo = useSimulatorStore((s) => s.undo);
  const redo = useSimulatorStore((s) => s.redo);
  const startExamMode = useSimulatorStore((s) => s.startExamMode);
  const stopExamMode = useSimulatorStore((s) => s.stopExamMode);
  const showToast = useSimulatorStore((s) => s.showToast);
  const fitViewportToSchematic = useSimulatorStore((s) => s.fitViewportToSchematic);

  const [exportOpen, setExportOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const contentBounds = useMemo(() => {
    if (components.length === 0) return { minX: 0, minY: 0, maxX: 800, maxY: 600 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of components) {
      const def = getComponentDefinition(c.type);
      minX = Math.min(minX, c.x - 40);
      minY = Math.min(minY, c.y - 30);
      maxX = Math.max(maxX, c.x + def.width + 40);
      maxY = Math.max(maxY, c.y + def.height + 30);
    }
    return { minX, minY, maxX, maxY };
  }, [components]);

  const currentProject: SchematicProject = {
    version: '1.0.0',
    metadata,
    components,
    wires,
    plcProgram,
    faults: exam.active ? [] : faults,
    oscilloscopeChannels,
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as SchematicProject;
        if (Array.isArray(parsed.components) && Array.isArray(parsed.wires)) {
          loadProject(parsed, null);
          showToast(`Zaimportowano projekt: ${parsed.metadata?.name ?? file.name}`, 'success');
        } else {
          showToast('Nieprawidłowy plik JSON schematu.', 'error');
        }
      } catch {
        showToast('Błąd odczytu pliku JSON.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    exportFramedSvg(svgRef.current, metadata, contentBounds);
    setExportOpen(false);
    showToast('Wyeksportowano schemat SVG z tabliczką rysunkową.', 'success');
  };

  const handleExportPng = async () => {
    if (!svgRef.current) return;
    try {
      await exportFramedPng(svgRef.current, metadata, contentBounds, 2);
      showToast('Wyeksportowano schemat PNG (2× HiDPI).', 'success');
    } catch {
      showToast('Błąd generowania obrazu PNG.', 'error');
    }
    setExportOpen(false);
  };

  const btnBase =
    'inline-flex items-center gap-1 rounded px-1.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <header className="relative z-30 flex h-12 items-center justify-between border-b border-slate-300 bg-white px-2 gap-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-visible">
      {/* Brand + Playback */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-slate-900 text-white">
            <Zap className="h-4 w-4 text-amber-400" />
          </div>
          <div className="leading-none hidden sm:block">
            <div className="text-xs font-bold tracking-tight text-slate-900">ElectroFluid</div>
            <div className="text-[9px] font-tech text-slate-500">STUDIO CAD+PLC</div>
          </div>
        </div>

        {/* Play / Pause / Step / Reset */}
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-200">
          <button
            className={`${btnBase} py-1 px-2.5 ${
              sim.running
                ? 'bg-amber-500 text-white hover:bg-amber-600'
                : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
            onClick={togglePlayPause}
            title="Start / Pauza symulacji (Space)"
          >
            {sim.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span className="hidden 2xl:inline">{sim.running ? 'Pauza' : 'Start'}</span>
          </button>
          <button
            className={`${btnBase} py-1 text-slate-700 hover:bg-white`}
            onClick={stepSimOnce}
            title="Krok symulacji (+50 ms)"
          >
            <StepForward className="h-3.5 w-3.5" />
          </button>
          <button
            className={`${btnBase} py-1 text-slate-700 hover:bg-white`}
            onClick={resetSim}
            title="Reset symulacji"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Speed */}
        <select
          aria-label="Prędkość symulacji"
          className="h-7 rounded border border-slate-300 bg-white px-1.5 text-[11px] font-tech text-slate-700 cursor-pointer"
          value={sim.speed}
          onChange={(e) => setSimSpeed(parseFloat(e.target.value))}
        >
          <option value={0.25}>0.25×</option>
          <option value={0.5}>0.5×</option>
          <option value={1}>1.0×</option>
          <option value={1.5}>1.5×</option>
          <option value={2}>2.0×</option>
        </select>

        {/* Sound toggle */}
        <button
          className={`${btnBase} border ${
            sim.soundEnabled ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
          }`}
          onClick={toggleSound}
          title={sim.soundEnabled ? 'Wycisz brzęczyk' : 'Włącz dźwięk brzęczyka (Web Audio)'}
        >
          {sim.soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>

        {/* Undo/Redo */}
        <div className="hidden lg:flex items-center gap-0.5 pl-1 border-l border-slate-200">
          <button
            className={`${btnBase} text-slate-600 hover:bg-slate-100 disabled:opacity-35`}
            disabled={undoStack.length === 0}
            onClick={undo}
            title="Cofnij (Ctrl+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            className={`${btnBase} text-slate-600 hover:bg-slate-100 disabled:opacity-35`}
            disabled={redoStack.length === 0}
            onClick={redo}
            title="Ponów (Ctrl+Y)"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tools */}
      <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-200 shrink-0">
        {[
          { id: 'select' as const, label: 'Zaznacz', key: 'V', icon: MousePointer2 },
          { id: 'wire' as const, label: 'Przewód', key: 'W', icon: Cable },
          { id: 'multimeter' as const, label: 'Multimetr', key: 'M', icon: Zap },
          { id: 'manometer' as const, label: 'Manometr', key: 'P', icon: Gauge },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTool === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTool(t.id)}
              title={`${t.label} [${t.key}]`}
              className={`${btnBase} py-1 ${
                active ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{t.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => {
            const rect = svgRef.current?.getBoundingClientRect();
            if (rect) fitViewportToSchematic(rect.width, rect.height);
          }}
          title="Dopasuj widok do schematu"
          className={`${btnBase} py-1 text-slate-600 hover:bg-white`}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* View mode toggle: ISO/IEC vs Realistyczne */}
      <div className="flex items-center rounded border border-slate-200 bg-slate-100 p-0.5 shrink-0" title="Styl wyświetlania aparatury elektrycznej i PLC">
        <button
          onClick={() => setSymbolViewMode('iso')}
          className={`rounded px-2 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            symbolViewMode === 'iso'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
          title="ISO/IEC (Schemat)"
        >
          ISO/IEC
        </button>
        <button
          onClick={() => setSymbolViewMode('realistic')}
          className={`rounded px-2 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            symbolViewMode === 'realistic'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
          title="Realistyczne (Panel/Aparatura)"
        >
          Panel 2D
        </button>
      </div>

      {/* Right actions: PLC, Osc, Exam, Presets, BOM, Export, Help */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          className={`${btnBase} border ${
            bottomPanelOpen && bottomPanelTab === 'plc'
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
          onClick={() =>
            setBottomPanel(!(bottomPanelOpen && bottomPanelTab === 'plc'), 'plc')
          }
          title="PLC Ladder Studio (LAD)"
        >
          <Cpu className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">PLC</span>
        </button>

        <button
          className={`${btnBase} border ${
            bottomPanelOpen && bottomPanelTab === 'oscilloscope'
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
          onClick={() =>
            setBottomPanel(!(bottomPanelOpen && bottomPanelTab === 'oscilloscope'), 'oscilloscope')
          }
          title="Diagram Czasowy / Oscyloskop"
        >
          <Activity className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Oscyloskop</span>
        </button>

        <button
          className={`${btnBase} border ${
            exam.active
              ? 'border-red-500 bg-red-600 text-white hover:bg-red-700'
              : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
          }`}
          onClick={() => (exam.active ? stopExamMode() : startExamMode())}
          title="Tryb Egzaminu — diagnostyka ukrytej awarii"
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">{exam.active ? 'Zakończ Egzamin' : 'Awaria'}</span>
        </button>

        {/* Presets dropdown */}
        <div className="relative">
          <button
            className={`${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
            onClick={() => {
              setPresetsOpen((v) => !v);
              setExportOpen(false);
            }}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Presety</span>
          </button>
          {presetsOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setPresetsOpen(false)} />
              <div className="absolute right-0 top-9 z-50 w-80 rounded-lg border border-slate-300 bg-white p-1.5 shadow-xl">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Gotowe układy (5)
                </div>
                {PRESETS.map((p, idx) => (
                  <button
                    key={p.id}
                    className={`w-full rounded-md px-2.5 py-2 text-left transition-colors ${
                      activePresetId === p.id ? 'bg-sky-50 border border-sky-200' : 'hover:bg-slate-50'
                    }`}
                    onClick={() => {
                      loadProject(p.project, p.id);
                      setPresetsOpen(false);
                      showToast(`Załadowano preset: ${p.shortName}`, 'info');
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {idx + 1}. {p.shortName}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-tech text-slate-600">
                        {p.category}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-slate-500 leading-snug">{p.description}</p>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          className={`${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
          onClick={() => setShowBomModal(true)}
          title="Auto-BOM (Zestawienie aparatury)"
        >
          <ClipboardList className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">BOM</span>
        </button>

        {/* Export dropdown */}
        <div className="relative">
          <button
            className={`${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
            onClick={() => {
              setExportOpen((v) => !v);
              setPresetsOpen(false);
            }}
            title="Eksport SVG / PNG / JSON"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Eksport</span>
          </button>
          {exportOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setExportOpen(false)} />
              <div className="absolute right-0 top-9 z-50 w-52 rounded-lg border border-slate-300 bg-white p-1 shadow-xl text-xs">
                <button
                  className="w-full rounded px-3 py-1.5 text-left text-slate-700 hover:bg-slate-100"
                  onClick={handleExportSvg}
                >
                  Eksport SVG (ramka ISO)
                </button>
                <button
                  className="w-full rounded px-3 py-1.5 text-left text-slate-700 hover:bg-slate-100"
                  onClick={handleExportPng}
                >
                  Eksport PNG (2× HiDPI)
                </button>
                <button
                  className="w-full rounded px-3 py-1.5 text-left text-slate-700 hover:bg-slate-100"
                  onClick={() => {
                    exportProjectJson(currentProject);
                    setExportOpen(false);
                    showToast('Zapisano plik JSON projektu.', 'success');
                  }}
                >
                  Eksport JSON (projekt)
                </button>
              </div>
            </>
          )}
        </div>

        <button
          className={`${btnBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
          onClick={() => fileInputRef.current?.click()}
          title="Import projektu JSON"
        >
          <Upload className="h-3.5 w-3.5" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImportJson}
        />

        <button
          className={`${btnBase} border border-slate-300 bg-white text-slate-600 hover:bg-slate-50`}
          onClick={() => setShowShortcutsModal(true)}
          title="Skróty klawiszowe [?]"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
};
