import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Trash2 } from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';

export const OscilloscopePanel: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const channels = useSimulatorStore((s) => s.oscilloscopeChannels);
  const samples = useSimulatorStore((s) => s.sim.oscilloscopeSamples);
  const paused = useSimulatorStore((s) => s.sim.oscilloscopePaused);
  const cursorA = useSimulatorStore((s) => s.sim.oscilloscopeCursorA);
  const cursorB = useSimulatorStore((s) => s.sim.oscilloscopeCursorB);

  const toggleChannel = useSimulatorStore((s) => s.toggleOscilloscopeChannel);
  const setPaused = useSimulatorStore((s) => s.setOscilloscopePaused);
  const clearSamples = useSimulatorStore((s) => s.clearOscilloscopeSamples);
  const setCursors = useSimulatorStore((s) => s.setOscilloscopeCursors);

  const [draggingCursor, setDraggingCursor] = useState<'A' | 'B' | null>(null);

  const activeChannels = channels.filter((c) => c.enabled);
  const minT = samples.length > 0 ? samples[0].time : 0;
  const maxT = samples.length > 1 ? Math.max(minT + 1, samples[samples.length - 1].time) : minT + 10;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    const W = rect.width;
    const H = rect.height;
    const padL = 96;
    const padR = 16;
    const padT = 12;
    const padB = 22;
    const plotW = Math.max(40, W - padL - padR);
    const plotH = Math.max(40, H - padT - padB);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Time grid
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = '#64748B';
    const ticks = 8;
    for (let i = 0; i <= ticks; i++) {
      const frac = i / ticks;
      const x = padL + frac * plotW;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      const t = minT + frac * (maxT - minT);
      ctx.fillText(`${t.toFixed(1)}s`, x - 12, H - 6);
    }

    if (activeChannels.length === 0) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '12px Inter, sans-serif';
      ctx.fillText('Wybierz co najmniej jeden kanał po lewej stronie.', padL + 20, padT + plotH / 2);
      return;
    }

    const laneH = plotH / activeChannels.length;

    activeChannels.forEach((ch, idx) => {
      const yTop = padT + idx * laneH;
      const yBot = yTop + laneH - 6;
      const innerH = Math.max(12, yBot - yTop - 6);

      // Lane separator
      ctx.fillStyle = idx % 2 === 0 ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(padL, yTop, plotW, laneH);
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(0, yTop + laneH);
      ctx.lineTo(W, yTop + laneH);
      ctx.stroke();

      // Label on left
      ctx.fillStyle = ch.color;
      ctx.fillRect(6, yTop + 6, 4, Math.max(10, laneH - 12));
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillText(ch.label.slice(0, 13), 14, yTop + laneH / 2 + 1);
      const lastVal = samples.length > 0 ? samples[samples.length - 1].values[ch.id] ?? 0 : 0;
      ctx.fillStyle = '#64748B';
      ctx.font = '9px ui-monospace, monospace';
      ctx.fillText(`${lastVal.toFixed(ch.unit === '%' || ch.unit === 'rpm' ? 0 : 0)} ${ch.unit}`, 14, yTop + laneH / 2 + 12);

      if (samples.length < 2) return;

      // Waveform
      ctx.strokeStyle = ch.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      samples.forEach((smp, sIdx) => {
        const val = smp.values[ch.id] ?? 0;
        const normX = (smp.time - minT) / Math.max(0.001, maxT - minT);
        const normY = Math.max(0, Math.min(1, (val - ch.min) / Math.max(0.001, ch.max - ch.min)));
        const x = padL + normX * plotW;
        const y = yBot - normY * innerH;
        if (sIdx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });

    // Draw measurement cursors A and B
    const drawCursor = (tVal: number | null, color: string, label: string) => {
      if (tVal === null) return;
      const frac = (tVal - minT) / Math.max(0.001, maxT - minT);
      if (frac < 0 || frac > 1) return;
      const x = padL + frac * plotW;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.fillRect(x - 8, 1, 16, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 9px ui-monospace, monospace';
      ctx.fillText(label, x - 3.5, 10);
    };

    drawCursor(cursorA, '#DC2626', 'A');
    drawCursor(cursorB, '#0284C7', 'B');
  }, [activeChannels, samples, minT, maxT, cursorA, cursorB]);

  const timeFromClientX = (clientX: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const padL = 96;
    const padR = 16;
    const plotW = Math.max(40, rect.width - padL - padR);
    const frac = Math.max(0, Math.min(1, (clientX - rect.left - padL) / plotW));
    return minT + frac * (maxT - minT);
  };

  const handleCanvasDown = (e: React.PointerEvent) => {
    const t = timeFromClientX(e.clientX);
    if (t === null) return;
    if (cursorA === null) {
      setCursors(t, cursorB);
      setDraggingCursor('A');
    } else if (cursorB === null) {
      setCursors(cursorA, t);
      setDraggingCursor('B');
    } else {
      const dA = Math.abs(t - cursorA);
      const dB = Math.abs(t - cursorB);
      if (dA <= dB) {
        setCursors(t, cursorB);
        setDraggingCursor('A');
      } else {
        setCursors(cursorA, t);
        setDraggingCursor('B');
      }
    }
  };

  const handleCanvasMove = (e: React.PointerEvent) => {
    if (!draggingCursor) return;
    const t = timeFromClientX(e.clientX);
    if (t === null) return;
    if (draggingCursor === 'A') setCursors(t, cursorB);
    else setCursors(cursorA, t);
  };

  const dt = cursorA !== null && cursorB !== null ? Math.abs(cursorB - cursorA) : null;

  return (
    <div className="flex h-full min-h-0">
      {/* Left: Channels list & controls */}
      <div className="flex w-52 shrink-0 flex-col border-r border-slate-200 bg-slate-50">
        <div className="flex items-center justify-between border-b border-slate-200 px-2.5 py-1.5">
          <div className="flex items-center gap-1">
            <button
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                paused ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {paused ? 'Wznów' : 'Pauza'}
            </button>
            <button
              className="rounded p-1 text-slate-500 hover:bg-slate-200 cursor-pointer"
              onClick={() => {
                clearSamples();
                setCursors(null, null);
              }}
              title="Wyczyść wykres"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
          {dt !== null && (
            <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-tech font-bold text-amber-300">
              Δt={dt.toFixed(2)}s
            </span>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {channels.map((ch) => (
            <label
              key={ch.id}
              className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[11px] hover:bg-white"
            >
              <input
                type="checkbox"
                checked={ch.enabled}
                onChange={() => toggleChannel(ch.id)}
                className="accent-sky-600"
              />
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: ch.color }}
              />
              <span className="truncate font-tech text-slate-800">{ch.label}</span>
            </label>
          ))}
        </div>
        <div className="border-t border-slate-200 px-2.5 py-1 text-[9.5px] font-tech text-slate-500">
          Kliknij/przeciągnij na wykresie aby ustawić kursory A/B (Δt).
        </div>
      </div>

      {/* Right: Canvas plot */}
      <div className="flex-1 min-w-0 relative bg-white">
        <canvas
          ref={canvasRef}
          className="h-full w-full block cursor-col-resize"
          onPointerDown={handleCanvasDown}
          onPointerMove={handleCanvasMove}
          onPointerUp={() => setDraggingCursor(null)}
          onPointerLeave={() => setDraggingCursor(null)}
        />
      </div>
    </div>
  );
};
