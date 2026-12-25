import React, { useCallback, useEffect, useRef } from 'react';
import { useSimulatorStore } from './store/useSimulatorStore';
import { PRESETS } from './presets';
import { TopToolbar } from './components/ui/TopToolbar';
import { ComponentLibrary } from './components/ui/ComponentLibrary';
import { InspectorPanel } from './components/ui/InspectorPanel';
import { CadCanvas } from './components/canvas/CadCanvas';
import { BottomDock } from './components/panels/BottomDock';
import { ExamBanner, MultimeterOverlay } from './components/ui/FloatingInstruments';
import { BomModal, ExamSummaryModal, ShortcutsModal } from './components/modals/AppModals';
import { buzzerAudio } from './utils/audio';

export const App: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const spacePanRef = useRef(false);
  const spaceUsedForPanRef = useRef(false);

  const loadProject = useSimulatorStore((s) => s.loadProject);
  const toast = useSimulatorStore((s) => s.toast);
  const clearToast = useSimulatorStore((s) => s.clearToast);
  const tickSimulation = useSimulatorStore((s) => s.tickSimulation);
  const tickExamClock = useSimulatorStore((s) => s.tickExamClock);
  const togglePlayPause = useSimulatorStore((s) => s.togglePlayPause);
  const setActiveTool = useSimulatorStore((s) => s.setActiveTool);
  const rotateSelected = useSimulatorStore((s) => s.rotateSelected);
  const duplicateSelected = useSimulatorStore((s) => s.duplicateSelected);
  const deleteSelected = useSimulatorStore((s) => s.deleteSelected);
  const undo = useSimulatorStore((s) => s.undo);
  const redo = useSimulatorStore((s) => s.redo);
  const saveToLocalStorage = useSimulatorStore((s) => s.saveToLocalStorage);
  const setShowShortcutsModal = useSimulatorStore((s) => s.setShowShortcutsModal);
  const showShortcutsModal = useSimulatorStore((s) => s.showShortcutsModal);

  // Load Preset 1 on initial mount
  useEffect(() => {
    const first = PRESETS[0];
    if (first) {
      loadProject(first.project, first.id);
    }
    return () => buzzerAudio.stop();
  }, [loadProject]);

  // 60 FPS deterministic simulation RAF loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dtSec = (now - lastTime) / 1000;
      lastTime = now;
      if (useSimulatorStore.getState().sim.running) {
        tickSimulation(dtSec);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [tickSimulation]);

  // Exam timer tick (1s)
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (useSimulatorStore.getState().exam.active) {
        tickExamClock();
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [tickExamClock]);

  // Global keyboard shortcuts
  useEffect(() => {
    const isInputFocused = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isInputFocused(e.target)) return;

      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          undo();
          return;
        }
        if (key === 'y' || (key === 'z' && e.shiftKey)) {
          e.preventDefault();
          redo();
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          duplicateSelected();
          return;
        }
        if (key === 's') {
          e.preventDefault();
          saveToLocalStorage();
          return;
        }
      }

      if (e.code === 'Space') {
        if (!spacePanRef.current) {
          spacePanRef.current = true;
          spaceUsedForPanRef.current = false;
        }
        e.preventDefault();
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'v') setActiveTool('select');
      else if (key === 'w') setActiveTool('wire');
      else if (key === 'm') setActiveTool('multimeter');
      else if (key === 'p') setActiveTool('manometer');
      else if (key === 'r') rotateSelected();
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
      } else if (e.key === '?') {
        setShowShortcutsModal(!showShortcutsModal);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const wasPan = spaceUsedForPanRef.current;
        spacePanRef.current = false;
        spaceUsedForPanRef.current = false;
        if (!wasPan && !isInputFocused(e.target)) {
          togglePlayPause();
        }
      }
    };

    const onPointerDownTrack = () => {
      if (spacePanRef.current) {
        spaceUsedForPanRef.current = true;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDownTrack, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDownTrack, true);
    };
  }, [
    undo,
    redo,
    duplicateSelected,
    saveToLocalStorage,
    setActiveTool,
    rotateSelected,
    deleteSelected,
    togglePlayPause,
    setShowShortcutsModal,
    showShortcutsModal,
  ]);

  const getCanvasRect = useCallback(
    () => svgRef.current?.getBoundingClientRect() ?? null,
    []
  );

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F8FAFC] text-slate-900">
      <TopToolbar svgRef={svgRef} />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <ComponentLibrary canvasRectGetter={getCanvasRect} />

        <main className="relative flex flex-1 min-w-0 flex-col overflow-hidden">
          <div className="relative flex flex-1 min-h-0 overflow-hidden">
            <CadCanvas svgRef={svgRef} spacePanRef={spacePanRef} />
            <MultimeterOverlay />
            <ExamBanner />

            {/* Toast notifications */}
            {toast && (
              <div
                onClick={clearToast}
                className={`absolute bottom-12 left-1/2 -translate-x-1/2 z-40 cursor-pointer rounded-md border px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur ${
                  toast.kind === 'error'
                    ? 'border-red-300 bg-red-50/95 text-red-800'
                    : toast.kind === 'warning'
                      ? 'border-amber-300 bg-amber-50/95 text-amber-900'
                      : toast.kind === 'success'
                        ? 'border-emerald-300 bg-emerald-50/95 text-emerald-900'
                        : 'border-slate-300 bg-white/95 text-slate-800'
                }`}
              >
                {toast.text}
              </div>
            )}
          </div>
          <BottomDock />
        </main>

        <InspectorPanel />
      </div>

      <BomModal />
      <ShortcutsModal />
      <ExamSummaryModal />
    </div>
  );
};

export default App;
