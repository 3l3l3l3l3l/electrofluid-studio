import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ComponentType,
  FAULT_LABELS,
  FaultType,
  GRID_SIZE,
  Point,
  PortDefinition,
  SchematicComponent,
} from '../../types';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { getComponentDefinition } from '../../catalog/componentCatalog';
import {
  arePortsWireable,
  buildManhattanPath,
  getComponentBounds,
  getPortWorldPosition,
  getWirePoints,
  pointsToSvgPath,
  rectIntersects,
  snapToGrid,
} from '../../utils/geometry';
import { getWireVisualStyle } from '../../utils/colors';
import { ComponentSymbol } from '../symbols/ComponentSymbol';
import { portKey } from '../../engine/netlistSolver';

interface CadCanvasProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  spacePanRef: React.MutableRefObject<boolean>;
}

interface PendingWire {
  fromCompId: string;
  fromPortId: string;
  fromWorld: { x: number; y: number; direction: PortDefinition['direction'] };
  domain: PortDefinition['domain'];
  waypoints: Point[];
}

interface ContextMenuState {
  x: number;
  y: number;
  targetKind: 'component' | 'wire';
  targetId: string;
  label: string;
}

export const CadCanvas: React.FC<CadCanvasProps> = ({ svgRef, spacePanRef }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const components = useSimulatorStore((s) => s.components);
  const wires = useSimulatorStore((s) => s.wires);
  const sim = useSimulatorStore((s) => s.sim);
  const viewport = useSimulatorStore((s) => s.viewport);
  const activeTool = useSimulatorStore((s) => s.activeTool);
  const selectedComponentIds = useSimulatorStore((s) => s.selectedComponentIds);
  const selectedWireId = useSimulatorStore((s) => s.selectedWireId);
  const probeA = useSimulatorStore((s) => s.probeA);
  const probeB = useSimulatorStore((s) => s.probeB);
  const symbolViewMode = useSimulatorStore((s) => s.symbolViewMode);
  const exam = useSimulatorStore((s) => s.exam);
  const faults = useSimulatorStore((s) => s.faults);

  const setViewport = useSimulatorStore((s) => s.setViewport);
  const setSelectedComponents = useSimulatorStore((s) => s.setSelectedComponents);
  const setSelectedWire = useSimulatorStore((s) => s.setSelectedWire);
  const moveComponents = useSimulatorStore((s) => s.moveComponents);
  const pushUndoSnapshot = useSimulatorStore((s) => s.pushUndoSnapshot);
  const addComponent = useSimulatorStore((s) => s.addComponent);
  const addWire = useSimulatorStore((s) => s.addWire);
  const rotateSelected = useSimulatorStore((s) => s.rotateSelected);
  const duplicateSelected = useSimulatorStore((s) => s.duplicateSelected);
  const deleteSelected = useSimulatorStore((s) => s.deleteSelected);
  const setMultimeterProbe = useSimulatorStore((s) => s.setMultimeterProbe);
  const setButtonPressed = useSimulatorStore((s) => s.setButtonPressed);
  const toggleEstop = useSimulatorStore((s) => s.toggleEstop);
  const toggleSwitchLever = useSimulatorStore((s) => s.toggleSwitchLever);
  const pressRcdTest = useSimulatorStore((s) => s.pressRcdTest);
  const resetThermalRelay = useSimulatorStore((s) => s.resetThermalRelay);
  const showToast = useSimulatorStore((s) => s.showToast);
  const submitExamGuess = useSimulatorStore((s) => s.submitExamGuess);
  const fitViewportToSchematic = useSimulatorStore((s) => s.fitViewportToSchematic);

  const [cursorWorld, setCursorWorld] = useState<Point>({ x: 0, y: 0 });
  const [hoveredPort, setHoveredPort] = useState<{ compId: string; portId: string; label: string; domain: string } | null>(null);
  const [manometerReadout, setManometerReadout] = useState<{ x: number; y: number; bar: number; label: string } | null>(null);
  const [pendingWire, setPendingWire] = useState<PendingWire | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [showFaultSubmenu, setShowFaultSubmenu] = useState(false);

  // Drag states
  const panDragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  const compDragRef = useRef<{
    startWorld: Point;
    initialPositions: Array<{ id: string; x: number; y: number }>;
    moved: boolean;
  } | null>(null);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  const compMap = useMemo(() => {
    const m = new Map<string, SchematicComponent>();
    for (const c of components) m.set(c.id, c);
    return m;
  }, [components]);

  const activePresetId = useSimulatorStore((s) => s.activePresetId);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    fitViewportToSchematic(el.clientWidth, el.clientHeight);
  }, [activePresetId, fitViewportToSchematic]);

  // Cancel pending wire with Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingWire(null);
        setContextMenu(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - viewport.panX) / viewport.zoom,
        y: (clientY - rect.top - viewport.panY) / viewport.zoom,
      };
    },
    [viewport]
  );

  // Non-passive wheel zoom centered at cursor (prevents React passive event listener warning)
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const vp = viewportRef.current;
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      const nextZoom = Math.max(0.25, Math.min(2.6, vp.zoom * factor));
      const worldX = (mx - vp.panX) / vp.zoom;
      const worldY = (my - vp.panY) / vp.zoom;
      setViewport({
        zoom: nextZoom,
        panX: mx - worldX * nextZoom,
        panY: my - worldY * nextZoom,
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setViewport]);

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    setContextMenu(null);
    setShowFaultSubmenu(false);

    // Middle click OR Space+left click pans canvas
    if (e.button === 1 || (e.button === 0 && spacePanRef.current)) {
      e.preventDefault();
      panDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        panX: viewport.panX,
        panY: viewport.panY,
      };
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      return;
    }

    if (e.button === 2) {
      if (pendingWire) {
        setPendingWire(null);
      }
      return;
    }

    if (e.button !== 0) return;

    const world = clientToWorld(e.clientX, e.clientY);

    if (activeTool === 'wire' && pendingWire) {
      // Add snapped orthogonal waypoint
      setPendingWire({
        ...pendingWire,
        waypoints: [...pendingWire.waypoints, { x: snapToGrid(world.x), y: snapToGrid(world.y) }],
      });
      return;
    }

    if (activeTool === 'select') {
      setSelectedComponents([]);
      setSelectedWire(null);
      setMarquee({ x1: world.x, y1: world.y, x2: world.x, y2: world.y });
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const world = clientToWorld(e.clientX, e.clientY);
    setCursorWorld(world);

    if (panDragRef.current) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      setViewport({
        panX: panDragRef.current.panX + dx,
        panY: panDragRef.current.panY + dy,
      });
      return;
    }

    if (compDragRef.current) {
      const dx = world.x - compDragRef.current.startWorld.x;
      const dy = world.y - compDragRef.current.startWorld.y;
      if (!compDragRef.current.moved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
        pushUndoSnapshot();
        compDragRef.current.moved = true;
      }
      if (compDragRef.current.moved) {
        moveComponents(
          compDragRef.current.initialPositions.map((p) => ({
            id: p.id,
            x: snapToGrid(p.x + dx),
            y: snapToGrid(p.y + dy),
          })),
          false
        );
      }
      return;
    }

    if (marquee) {
      setMarquee({ ...marquee, x2: world.x, y2: world.y });
    }
  };

  const handlePointerUp = () => {
    if (panDragRef.current) {
      panDragRef.current = null;
    }
    if (compDragRef.current) {
      compDragRef.current = null;
    }
    if (marquee) {
      const minX = Math.min(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const w = Math.abs(marquee.x2 - marquee.x1);
      const h = Math.abs(marquee.y2 - marquee.y1);
      if (w > 6 || h > 6) {
        const hits = components
          .filter((c) => rectIntersects({ x: minX, y: minY, width: w, height: h }, getComponentBounds(c)))
          .map((c) => c.id);
        setSelectedComponents(hits);
      }
      setMarquee(null);
    }
  };

  const handleComponentPointerDown = (e: React.PointerEvent, comp: SchematicComponent) => {
    if (e.button === 1 || spacePanRef.current) return;
    if (e.button === 2) {
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    setContextMenu(null);

    if (activeTool === 'wire' || activeTool === 'multimeter' || activeTool === 'manometer') {
      return;
    }

    let nextSel = selectedComponentIds;
    if (e.shiftKey) {
      nextSel = selectedComponentIds.includes(comp.id)
        ? selectedComponentIds.filter((id) => id !== comp.id)
        : [...selectedComponentIds, comp.id];
      setSelectedComponents(nextSel);
    } else if (!selectedComponentIds.includes(comp.id)) {
      nextSel = [comp.id];
      setSelectedComponents(nextSel);
    }

    const world = clientToWorld(e.clientX, e.clientY);
    compDragRef.current = {
      startWorld: world,
      initialPositions: components
        .filter((c) => nextSel.includes(c.id))
        .map((c) => ({ id: c.id, x: c.x, y: c.y })),
      moved: false,
    };
  };

  const handlePortClick = (e: React.MouseEvent, comp: SchematicComponent, port: PortDefinition) => {
    e.stopPropagation();
    const worldPos = getPortWorldPosition(comp, port);

    if (activeTool === 'multimeter') {
      setMultimeterProbe({
        compId: comp.id,
        portId: port.id,
        label: `${comp.label}:${port.label}`,
        domain: port.domain,
      });
      return;
    }

    if (activeTool === 'manometer') {
      if (port.domain === 'PNEUMATIC') {
        const bar = sim.ports[portKey(comp.id, port.id)]?.pressureBar ?? 0;
        setManometerReadout({ x: worldPos.x, y: worldPos.y, bar, label: `${comp.label}:${port.label}` });
      } else {
        showToast('Manometr mierzy wyłącznie obwody pneumatyczne.', 'info');
      }
      return;
    }

    if (activeTool === 'wire' || (activeTool === 'select' && e.shiftKey)) {
      if (!pendingWire) {
        setPendingWire({
          fromCompId: comp.id,
          fromPortId: port.id,
          fromWorld: worldPos,
          domain: port.domain,
          waypoints: [],
        });
      } else {
        const fromComp = compMap.get(pendingWire.fromCompId);
        const fromPort = fromComp
          ? getComponentDefinition(fromComp.type).ports.find((p) => p.id === pendingWire.fromPortId)
          : undefined;
        if (fromComp && fromPort) {
          const check = arePortsWireable(fromComp, fromPort, comp, port);
          if (!check.ok) {
            showToast(check.reason ?? 'Nie można połączyć portów.', 'warning');
          } else {
            addWire(
              pendingWire.fromCompId,
              pendingWire.fromPortId,
              comp.id,
              port.id,
              check.domain,
              pendingWire.waypoints
            );
          }
        }
        setPendingWire(null);
      }
    }
  };

  // Drag-and-drop from ComponentLibrary
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/electrofluid-type') as ComponentType;
    if (!type) return;
    const def = getComponentDefinition(type);
    const world = clientToWorld(e.clientX, e.clientY);
    addComponent(type, world.x - def.width / 2, world.y - def.height / 2);
  };

  // Live wire preview
  const previewPath = useMemo(() => {
    if (!pendingWire) return '';
    const snappedCursor = { x: snapToGrid(cursorWorld.x), y: snapToGrid(cursorWorld.y) };
    const pts = buildManhattanPath(pendingWire.fromWorld, snappedCursor, pendingWire.waypoints);
    return pointsToSvgPath(pts);
  }, [pendingWire, cursorWorld]);

  const faultedWireSet = useMemo(() => {
    const s = new Set<string>();
    if (!exam.active) {
      for (const f of faults) {
        if (f.targetKind === 'wire') s.add(f.targetId);
      }
    }
    return s;
  }, [faults, exam.active]);

  const cursorClass = spacePanRef.current || panDragRef.current
    ? 'cursor-grab active:cursor-grabbing'
    : activeTool === 'wire'
      ? 'cursor-crosshair'
      : activeTool === 'multimeter' || activeTool === 'manometer'
        ? 'cursor-crosshair'
        : 'cursor-default';

  const probeCoords = (probe: typeof probeA) => {
    if (!probe) return null;
    const c = compMap.get(probe.compId);
    if (!c) return null;
    const p = getComponentDefinition(c.type).ports.find((pt) => pt.id === probe.portId);
    if (!p) return null;
    return getPortWorldPosition(c, p);
  };

  const pACoords = probeCoords(probeA);
  const pBCoords = probeCoords(probeB);

  return (
    <div
      ref={containerRef}
      className={`cad-canvas-root relative flex-1 h-full w-full overflow-hidden select-none ${cursorClass}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg
        ref={svgRef}
        className="w-full h-full block"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <defs>
          <pattern
            id="cad-grid-minor"
            width={GRID_SIZE}
            height={GRID_SIZE}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${viewport.panX % (GRID_SIZE * viewport.zoom)}, ${viewport.panY % (GRID_SIZE * viewport.zoom)}) scale(${viewport.zoom})`}
          >
            <path d={`M ${GRID_SIZE} 0 L 0 0 0 ${GRID_SIZE}`} fill="none" stroke="#E2E8F0" strokeWidth={0.7} />
          </pattern>
          <pattern
            id="cad-grid-major"
            width={GRID_SIZE * 5}
            height={GRID_SIZE * 5}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${viewport.panX % (GRID_SIZE * 5 * viewport.zoom)}, ${viewport.panY % (GRID_SIZE * 5 * viewport.zoom)}) scale(${viewport.zoom})`}
          >
            <rect width={GRID_SIZE * 5} height={GRID_SIZE * 5} fill="url(#cad-grid-minor)" />
            <path
              d={`M ${GRID_SIZE * 5} 0 L 0 0 0 ${GRID_SIZE * 5}`}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth={0.9}
            />
          </pattern>
        </defs>

        {/* Infinite engineering grid background */}
        <rect x={0} y={0} width="100%" height="100%" fill="url(#cad-grid-major)" />

        <g transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}>
          {/* Exportable schematic root */}
          <g data-export-root="true">
            {/* Wires layer */}
            {wires.map((w) => {
              const pts = getWirePoints(w, compMap);
              if (pts.length < 2) return null;
              const d = pointsToSvgPath(pts);
              const wr = sim.wires[w.id];
              const style = getWireVisualStyle(w.domain, wr, sim.running || sim.stepCount > 0);
              const isSelected = selectedWireId === w.id;
              const isFaultBadge = faultedWireSet.has(w.id);
              const midIdx = Math.floor(pts.length / 2);
              const midPt = pts[midIdx];

              return (
                <g
                  key={w.id}
                  className={activeTool === 'manometer' && w.domain === 'PNEUMATIC' ? 'cursor-crosshair' : 'cursor-pointer'}
                  onPointerDown={(e) => {
                    if (e.button === 2) {
                      e.stopPropagation();
                      const rect = containerRef.current?.getBoundingClientRect();
                      setContextMenu({
                        x: e.clientX - (rect?.left ?? 0),
                        y: e.clientY - (rect?.top ?? 0),
                        targetKind: 'wire',
                        targetId: w.id,
                        label: `Przewód (${w.domain})`,
                      });
                      setSelectedWire(w.id);
                      return;
                    }
                    if (activeTool === 'select' && e.button === 0) {
                      e.stopPropagation();
                      setSelectedWire(w.id);
                    }
                    if (activeTool === 'manometer' && w.domain === 'PNEUMATIC') {
                      e.stopPropagation();
                      const world = clientToWorld(e.clientX, e.clientY);
                      setManometerReadout({
                        x: world.x,
                        y: world.y,
                        bar: wr?.pressureBar ?? 0,
                        label: 'Wąż pneumatyczny',
                      });
                    }
                  }}
                  onPointerEnter={() => {
                    if (activeTool === 'manometer' && w.domain === 'PNEUMATIC') {
                      setManometerReadout({
                        x: midPt.x,
                        y: midPt.y,
                        bar: wr?.pressureBar ?? 0,
                        label: 'Wąż pneumatyczny',
                      });
                    }
                  }}
                  onPointerLeave={() => {
                    if (activeTool === 'manometer') setManometerReadout(null);
                  }}
                >
                  {/* Fat invisible hit target */}
                  <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
                  {isSelected && (
                    <path d={d} fill="none" stroke="#0284C7" strokeWidth={style.strokeWidth + 5} strokeOpacity={0.35} strokeLinecap="round" strokeLinejoin="round" />
                  )}
                  {style.glow && (
                    <path d={d} fill="none" stroke={style.stroke} strokeWidth={style.strokeWidth + 5} strokeOpacity={0.28} className="animate-pulse-alarm" />
                  )}
                  {style.secondaryStroke ? (
                    <>
                      <path d={d} fill="none" stroke={style.stroke} strokeWidth={style.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
                      <path d={d} fill="none" stroke={style.secondaryStroke} strokeWidth={style.strokeWidth} strokeDasharray={style.dashArray} strokeLinecap="round" strokeLinejoin="round" />
                    </>
                  ) : (
                    <path
                      d={d}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth={style.strokeWidth}
                      strokeDasharray={style.dashArray}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {/* Junction dot on start/end */}
                  <circle cx={pts[0].x} cy={pts[0].y} r={2.8} fill={style.stroke} />
                  <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r={2.8} fill={style.stroke} />
                  {isFaultBadge && (
                    <g transform={`translate(${midPt.x}, ${midPt.y})`}>
                      <circle cx={0} cy={0} r={8} fill="#DC2626" stroke="#FFFFFF" strokeWidth={1.4} />
                      <text x={0} y={3} textAnchor="middle" fontSize={9} fontWeight={900} fill="#FFFFFF">!</text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Components layer */}
            {components.map((comp) => {
              const rt = sim.components[comp.id];
              const isSelected = selectedComponentIds.includes(comp.id);
              return (
                <g
                  key={comp.id}
                  onPointerDown={(e) => {
                    if (e.button === 2) {
                      e.stopPropagation();
                      const rect = containerRef.current?.getBoundingClientRect();
                      setSelectedComponents([comp.id]);
                      setContextMenu({
                        x: e.clientX - (rect?.left ?? 0),
                        y: e.clientY - (rect?.top ?? 0),
                        targetKind: 'component',
                        targetId: comp.id,
                        label: comp.label,
                      });
                      return;
                    }
                    handleComponentPointerDown(e, comp);
                  }}
                >
                  <ComponentSymbol
                    comp={comp}
                    runtime={rt}
                    plc={sim.plc}
                    simRunning={sim.running || sim.stepCount > 0}
                    simActive={sim.running}
                    selected={isSelected}
                    interactive={activeTool === 'select'}
                    faultVisible={Boolean(rt?.faultVisible)}
                    viewMode={symbolViewMode}
                    hasActiveAlarm={sim.alerts.some((a) => a.severity === 'error')}
                    onButtonDown={(id) => setButtonPressed(id, true)}
                    onButtonUp={(id) => setButtonPressed(id, false)}
                    onToggleEstop={(id) => toggleEstop(id)}
                    onToggleSwitch={(id) => toggleSwitchLever(id)}
                    onRcdTest={(id) => pressRcdTest(id)}
                    onThermalReset={(id) => resetThermalRelay(id)}
                  />
                </g>
              );
            })}
          </g>

          {/* Interactive Port Handles overlay */}
          {components.map((comp) => {
            const def = getComponentDefinition(comp.type);
            return def.ports.map((port) => {
              const wp = getPortWorldPosition(comp, port);
              const isHovered = hoveredPort?.compId === comp.id && hoveredPort?.portId === port.id;
              const showPorts =
                activeTool === 'wire' ||
                activeTool === 'multimeter' ||
                activeTool === 'manometer' ||
                Boolean(pendingWire) ||
                selectedComponentIds.includes(comp.id) ||
                isHovered;
              const portBar =
                port.domain === 'PNEUMATIC' ? sim.ports[portKey(comp.id, port.id)]?.pressureBar ?? 0 : 0;

              return (
                <g
                  key={`${comp.id}:${port.id}`}
                  className="cursor-crosshair"
                  onClick={(e) => handlePortClick(e, comp, port)}
                  onPointerEnter={() => {
                    setHoveredPort({
                      compId: comp.id,
                      portId: port.id,
                      label: `${comp.label}:${port.label}`,
                      domain: port.domain,
                    });
                    if (activeTool === 'manometer' && port.domain === 'PNEUMATIC') {
                      setManometerReadout({ x: wp.x, y: wp.y, bar: portBar, label: `${comp.label}:${port.label}` });
                    }
                  }}
                  onPointerLeave={() => {
                    setHoveredPort(null);
                    if (activeTool === 'manometer') setManometerReadout(null);
                  }}
                >
                  <circle cx={wp.x} cy={wp.y} r={9} fill="transparent" />
                  {showPorts && (
                    <circle
                      cx={wp.x}
                      cy={wp.y}
                      r={isHovered ? 5.5 : 3.8}
                      fill={
                        isHovered
                          ? '#0284C7'
                          : port.domain === 'PNEUMATIC'
                            ? '#DBEAFE'
                            : port.domain === 'PE'
                              ? '#DCFCE7'
                              : port.domain === 'AC_POWER'
                                ? '#FEF3C7'
                                : '#FEE2E2'
                      }
                      stroke={
                        port.domain === 'PNEUMATIC'
                          ? '#1D4ED8'
                          : port.domain === 'PE'
                            ? '#16A34A'
                            : port.domain === 'AC_POWER'
                              ? '#92400E'
                              : '#DC2626'
                      }
                      strokeWidth={1.5}
                    />
                  )}
                </g>
              );
            });
          })}

          {/* Pending orthogonal wire preview */}
          {pendingWire && previewPath && (
            <path
              d={previewPath}
              fill="none"
              stroke="#0284C7"
              strokeWidth={2.4}
              strokeDasharray="6 4"
              pointerEvents="none"
            />
          )}

          {/* Multimeter probes on canvas */}
          {pACoords && (
            <g transform={`translate(${pACoords.x}, ${pACoords.y})`} pointerEvents="none">
              <circle cx={0} cy={0} r={7} fill="#DC2626" fillOpacity={0.25} stroke="#DC2626" strokeWidth={2} />
              <text x={9} y={-8} fontSize={10} fontWeight={900} fill="#DC2626" className="font-tech">A+</text>
            </g>
          )}
          {pBCoords && (
            <g transform={`translate(${pBCoords.x}, ${pBCoords.y})`} pointerEvents="none">
              <circle cx={0} cy={0} r={7} fill="#0F172A" fillOpacity={0.22} stroke="#0F172A" strokeWidth={2} />
              <text x={9} y={-8} fontSize={10} fontWeight={900} fill="#0F172A" className="font-tech">B-</text>
            </g>
          )}

          {/* Manometer floating badge */}
          {manometerReadout && (
            <g transform={`translate(${manometerReadout.x + 12}, ${manometerReadout.y - 34})`} pointerEvents="none">
              <rect x={0} y={0} width={108} height={28} rx={4} fill="#0F172A" fillOpacity={0.93} />
              <text x={8} y={12} fontSize={8} fill="#93C5FD" className="font-tech">
                {manometerReadout.label}
              </text>
              <text x={8} y={23} fontSize={10.5} fontWeight={800} fill="#FFFFFF" className="font-tech">
                {manometerReadout.bar.toFixed(2)} bar
              </text>
            </g>
          )}

          {/* Multi-select marquee rectangle */}
          {marquee && (
            <rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="#0284C7"
              fillOpacity={0.1}
              stroke="#0284C7"
              strokeWidth={1.2}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}
        </g>
      </svg>

      {/* Bottom-left live telemetry pill */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-md border border-slate-300 bg-white/90 px-2.5 py-1 text-[11px] font-tech text-slate-600 shadow-sm backdrop-blur">
        <span>X:{snapToGrid(cursorWorld.x)}</span>
        <span>Y:{snapToGrid(cursorWorld.y)}</span>
        <span className="text-slate-300">|</span>
        <span>Zoom: {Math.round(viewport.zoom * 100)}%</span>
        <span className="text-slate-300">|</span>
        <span>t = {sim.simTime.toFixed(1)}s</span>
        {activeTool === 'wire' && pendingWire && (
          <>
            <span className="text-slate-300">|</span>
            <span className="text-sky-700 font-semibold">Kliknij port docelowy (ESC anuluje)</span>
          </>
        )}
      </div>

      {/* Live Color Legend (bottom-right) */}
      <div className="pointer-events-none absolute bottom-3 right-3 hidden xl:flex items-center gap-3 rounded-md border border-slate-300 bg-white/90 px-3 py-1 text-[10px] font-tech text-slate-600 shadow-sm backdrop-blur">
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 bg-[#1D4ED8]" /> 6 bar</span>
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 bg-[#93C5FD]" /> 0 bar</span>
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 bg-[#DC2626]" /> +24V</span>
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 bg-[#1E3A8A]" /> 0V</span>
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 bg-[#92400E]" /> L1</span>
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 bg-[#0F172A]" /> L2</span>
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 bg-[#64748B]" /> L3</span>
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 bg-[#2563EB]" /> N</span>
        <span className="flex items-center gap-1"><i className="inline-block w-3 h-0.5 border-t-2 border-dashed border-[#16A34A]" /> PE</span>
      </div>

      {/* Context menu */}
      {contextMenu && (
        <div
          className="absolute z-50 min-w-[200px] rounded-md border border-slate-300 bg-white py-1 shadow-lg text-xs"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 font-tech">
            {contextMenu.label}
          </div>
          {contextMenu.targetKind === 'component' && (
            <>
              <button
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 text-slate-700"
                onClick={() => {
                  rotateSelected();
                  setContextMenu(null);
                }}
              >
                Obróć o 90° (R)
              </button>
              <button
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 text-slate-700"
                onClick={() => {
                  duplicateSelected();
                  setContextMenu(null);
                }}
              >
                Duplikuj (Ctrl+D)
              </button>
            </>
          )}
          <button
            className="w-full px-3 py-1.5 text-left hover:bg-red-50 text-red-600"
            onClick={() => {
              deleteSelected();
              setContextMenu(null);
            }}
          >
            Usuń (Delete)
          </button>

          {exam.active && exam.status === 'running' && (
            <div className="border-t border-slate-200 mt-1 pt-1">
              <button
                className="w-full px-3 py-1.5 text-left font-semibold text-amber-700 hover:bg-amber-50 flex items-center justify-between"
                onClick={() => setShowFaultSubmenu((v) => !v)}
              >
                <span>Zgłoś usterkę…</span>
                <span>▸</span>
              </button>
              {showFaultSubmenu && (
                <div className="bg-amber-50/60 border-t border-amber-200 py-1">
                  {(Object.keys(FAULT_LABELS) as FaultType[]).map((ft) => (
                    <button
                      key={ft}
                      className="w-full px-4 py-1 text-left text-[11px] text-slate-800 hover:bg-amber-100"
                      onClick={() => {
                        submitExamGuess(contextMenu.targetKind, contextMenu.targetId, ft);
                        setContextMenu(null);
                        setShowFaultSubmenu(false);
                      }}
                    >
                      {FAULT_LABELS[ft]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
