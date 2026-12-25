import React, { useMemo, useState } from 'react';
import { Search, Wind, ToggleRight, Zap, Cpu, Plus } from 'lucide-react';
import { ComponentCategory, ComponentType } from '../../types';
import { CATALOG_LIST } from '../../catalog/componentCatalog';
import { useSimulatorStore } from '../../store/useSimulatorStore';

const TABS: Array<{ id: ComponentCategory; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'pneumatic', label: 'Pneum.', icon: Wind },
  { id: 'dc_control', label: '24V DC', icon: ToggleRight },
  { id: 'ac_power', label: '400V AC', icon: Zap },
  { id: 'plc', label: 'PLC', icon: Cpu },
];

export const ComponentLibrary: React.FC<{ canvasRectGetter: () => DOMRect | null }> = ({
  canvasRectGetter,
}) => {
  const [activeTab, setActiveTab] = useState<ComponentCategory>('pneumatic');
  const [query, setQuery] = useState('');

  const addComponent = useSimulatorStore((s) => s.addComponent);
  const viewport = useSimulatorStore((s) => s.viewport);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG_LIST.filter((item) => {
      if (!q && item.category !== activeTab) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.searchTags.some((t) => t.includes(q))
      );
    });
  }, [activeTab, query]);

  const handleInsertCenter = (type: ComponentType) => {
    const rect = canvasRectGetter();
    const w = rect?.width ?? 800;
    const h = rect?.height ?? 600;
    const worldX = (w / 2 - viewport.panX) / viewport.zoom - 40;
    const worldY = (h / 2 - viewport.panY) / viewport.zoom - 40;
    addComponent(type, worldX, worldY);
  };

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-slate-300 bg-white">
      <div className="border-b border-slate-200 px-3 py-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Biblioteka Aparatów
        </div>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Szukaj symbolu…"
            className="w-full rounded border border-slate-300 bg-slate-50 py-1.5 pl-7 pr-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Category tabs */}
      {!query.trim() && (
        <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition-colors cursor-pointer border-b-2 ${
                  active
                    ? 'border-sky-600 bg-white text-sky-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">Brak pasujących symboli.</div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.type}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/electrofluid-type', item.type);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => handleInsertCenter(item.type)}
              className="group flex cursor-grab items-start justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 p-2 transition-colors hover:border-sky-400 hover:bg-sky-50 active:cursor-grabbing"
              title="Przeciągnij na płótno lub kliknij, aby wstawić na środek"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-slate-900">
                    {item.shortName}
                  </span>
                  <span className="shrink-0 rounded bg-slate-200/70 px-1 py-0.2 text-[8.5px] font-tech text-slate-600">
                    {item.standard.replace('IEC ', '').replace('ISO ', '')}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] leading-snug text-slate-500 line-clamp-2">
                  {item.description}
                </div>
              </div>
              <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-sky-600" />
            </div>
          ))
        )}
      </div>

      <div className="border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500">
        Przeciągnij na płótno lub kliknij.
      </div>
    </aside>
  );
};
