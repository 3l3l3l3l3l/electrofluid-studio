import {
  GRID_SIZE,
  Point,
  PortDefinition,
  PortDirection,
  SchematicComponent,
  SchematicWire,
  Domain,
} from '../types';
import { getComponentDefinition } from '../catalog/componentCatalog';

export function snapToGrid(value: number, grid = GRID_SIZE): number {
  return Math.round(value / grid) * grid;
}

export function snapPoint(p: Point, grid = GRID_SIZE): Point {
  return { x: snapToGrid(p.x, grid), y: snapToGrid(p.y, grid) };
}

const DIR_ORDER: PortDirection[] = ['top', 'right', 'bottom', 'left'];

export function rotateDirection(dir: PortDirection, rotation: 0 | 90 | 180 | 270): PortDirection {
  const idx = DIR_ORDER.indexOf(dir);
  const steps = Math.round(rotation / 90) % 4;
  return DIR_ORDER[(idx + steps + 4) % 4];
}

export function getPortWorldPosition(
  comp: SchematicComponent,
  port: PortDefinition
): { x: number; y: number; direction: PortDirection } {
  const def = getComponentDefinition(comp.type);
  const cx = def.width / 2;
  const cy = def.height / 2;
  const dx = port.x - cx;
  const dy = port.y - cy;

  let rx = dx;
  let ry = dy;
  switch (comp.rotation) {
    case 90:
      rx = -dy;
      ry = dx;
      break;
    case 180:
      rx = -dx;
      ry = -dy;
      break;
    case 270:
      rx = dy;
      ry = -dx;
      break;
    default:
      break;
  }

  return {
    x: Math.round(comp.x + cx + rx),
    y: Math.round(comp.y + cy + ry),
    direction: rotateDirection(port.direction, comp.rotation),
  };
}

export function getComponentBounds(comp: SchematicComponent): {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
} {
  const def = getComponentDefinition(comp.type);
  const rotated = comp.rotation === 90 || comp.rotation === 270;
  const cx = comp.x + def.width / 2;
  const cy = comp.y + def.height / 2;
  const w = rotated ? def.height : def.width;
  const h = rotated ? def.width : def.height;
  return {
    x: cx - w / 2,
    y: cy - h / 2,
    width: w,
    height: h,
    cx,
    cy,
  };
}

export function findPort(
  comp: SchematicComponent,
  portId: string
): PortDefinition | undefined {
  return getComponentDefinition(comp.type).ports.find((p) => p.id === portId);
}

/**
 * Generates clean 90-degree orthogonal Manhattan route points between two ports.
 * Respects explicit waypoints if provided, forcing orthogonal segments between every pair.
 */
export function buildManhattanPath(
  start: { x: number; y: number; direction?: PortDirection },
  end: { x: number; y: number; direction?: PortDirection },
  waypoints: Point[] = []
): Point[] {
  const rawPoints: Point[] = [{ x: start.x, y: start.y }, ...waypoints, { x: end.x, y: end.y }];
  if (waypoints.length > 0) {
    const out: Point[] = [rawPoints[0]];
    for (let i = 1; i < rawPoints.length; i++) {
      const prev = out[out.length - 1];
      const curr = rawPoints[i];
      if (prev.x !== curr.x && prev.y !== curr.y) {
        // Choose elbow orientation
        const isFirst = i === 1 && start.direction;
        const verticalFirst = isFirst
          ? start.direction === 'top' || start.direction === 'bottom'
          : Math.abs(curr.y - prev.y) > Math.abs(curr.x - prev.x);
        if (verticalFirst) {
          out.push({ x: prev.x, y: curr.y });
        } else {
          out.push({ x: curr.x, y: prev.y });
        }
      }
      out.push(curr);
    }
    return deduplicateCollinear(out);
  }

  const startVert = start.direction === 'top' || start.direction === 'bottom';
  const endVert = end.direction === 'top' || end.direction === 'bottom';
  const points: Point[] = [{ x: start.x, y: start.y }];

  if (start.x === end.x || start.y === end.y) {
    points.push({ x: end.x, y: end.y });
    return points;
  }

  const sVec = dirOffset(start.direction, 20);
  const eVec = dirOffset(end.direction, 20);
  const sOut = { x: start.x + sVec.x, y: start.y + sVec.y };
  const eIn = { x: end.x + eVec.x, y: end.y + eVec.y };

  if (startVert && endVert) {
    const sSign = start.direction === 'bottom' ? 1 : -1;
    const eSign = end.direction === 'bottom' ? 1 : -1;
    const sameFlow =
      (sSign === 1 && eSign === -1 && end.y > start.y) ||
      (sSign === -1 && eSign === 1 && end.y < start.y);
    if (sameFlow) {
      const midY = snapToGrid((start.y + end.y) / 2);
      points.push({ x: start.x, y: midY }, { x: end.x, y: midY }, { x: end.x, y: end.y });
    } else {
      const exitY = sOut.y;
      const enterY = eIn.y;
      if (sSign === eSign) {
        const outerY = sSign === 1 ? Math.max(exitY, enterY) : Math.min(exitY, enterY);
        points.push({ x: start.x, y: outerY }, { x: end.x, y: outerY }, { x: end.x, y: end.y });
      } else {
        const midX = snapToGrid((start.x + end.x) / 2);
        points.push(
          { x: start.x, y: exitY },
          { x: midX, y: exitY },
          { x: midX, y: enterY },
          { x: end.x, y: enterY },
          { x: end.x, y: end.y }
        );
      }
    }
  } else if (!startVert && !endVert) {
    const sSign = start.direction === 'right' ? 1 : -1;
    const eSign = end.direction === 'right' ? 1 : -1;
    const sameFlow =
      (sSign === 1 && eSign === -1 && end.x > start.x) ||
      (sSign === -1 && eSign === 1 && end.x < start.x);
    if (sameFlow) {
      const midX = snapToGrid((start.x + end.x) / 2);
      points.push({ x: midX, y: start.y }, { x: midX, y: end.y }, { x: end.x, y: end.y });
    } else {
      const outerX = sSign === 1 ? Math.max(sOut.x, eIn.x) : Math.min(sOut.x, eIn.x);
      points.push({ x: outerX, y: start.y }, { x: outerX, y: end.y }, { x: end.x, y: end.y });
    }
  } else if (startVert) {
    // start vertical, end horizontal
    const correctSide =
      ((start.direction === 'bottom' && end.y >= start.y) ||
        (start.direction === 'top' && end.y <= start.y)) &&
      ((end.direction === 'left' && start.x <= end.x) ||
        (end.direction === 'right' && start.x >= end.x));
    if (correctSide) {
      points.push({ x: start.x, y: end.y }, { x: end.x, y: end.y });
    } else {
      points.push(
        { x: start.x, y: sOut.y },
        { x: eIn.x, y: sOut.y },
        { x: eIn.x, y: end.y },
        { x: end.x, y: end.y }
      );
    }
  } else {
    // start horizontal, end vertical
    const correctSide =
      ((end.direction === 'bottom' && start.y >= end.y) ||
        (end.direction === 'top' && start.y <= end.y)) &&
      ((start.direction === 'left' && end.x <= start.x) ||
        (start.direction === 'right' && end.x >= start.x));
    if (correctSide) {
      points.push({ x: end.x, y: start.y }, { x: end.x, y: end.y });
    } else {
      points.push(
        { x: sOut.x, y: start.y },
        { x: sOut.x, y: eIn.y },
        { x: end.x, y: eIn.y },
        { x: end.x, y: end.y }
      );
    }
  }

  return deduplicateCollinear(points);
}

function dirOffset(dir: PortDirection | undefined, dist: number): Point {
  switch (dir) {
    case 'top':
      return { x: 0, y: -dist };
    case 'bottom':
      return { x: 0, y: dist };
    case 'left':
      return { x: -dist, y: 0 };
    case 'right':
      return { x: dist, y: 0 };
    default:
      return { x: 0, y: 0 };
  }
}

export function deduplicateCollinear(pts: Point[]): Point[] {
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    const curr = pts[i];
    if (prev.x === curr.x && prev.y === curr.y) continue;
    if (out.length >= 2) {
      const p2 = out[out.length - 2];
      if ((p2.x === prev.x && prev.x === curr.x) || (p2.y === prev.y && prev.y === curr.y)) {
        out[out.length - 1] = curr;
        continue;
      }
    }
    out.push(curr);
  }
  return out;
}

export function pointsToSvgPath(pts: Point[]): string {
  if (pts.length === 0) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i].x} ${pts[i].y}`;
  }
  return d;
}

export function getWirePoints(
  wire: SchematicWire,
  compMap: Map<string, SchematicComponent>
): Point[] {
  const fromComp = compMap.get(wire.fromCompId);
  const toComp = compMap.get(wire.toCompId);
  if (!fromComp || !toComp) return [];
  const fromPort = findPort(fromComp, wire.fromPortId);
  const toPort = findPort(toComp, wire.toPortId);
  if (!fromPort || !toPort) return [];
  const s = getPortWorldPosition(fromComp, fromPort);
  const e = getPortWorldPosition(toComp, toPort);
  return buildManhattanPath(s, e, wire.waypoints);
}

export function arePortsWireable(
  fromComp: SchematicComponent,
  fromPort: PortDefinition,
  toComp: SchematicComponent,
  toPort: PortDefinition
): { ok: boolean; domain: Domain; reason?: string } {
  if (fromComp.id === toComp.id && fromPort.id === toPort.id) {
    return { ok: false, domain: fromPort.domain, reason: 'Ten sam zacisk' };
  }
  const d1 = fromPort.domain;
  const d2 = toPort.domain;
  if (d1 === d2) {
    return { ok: true, domain: d1 };
  }
  // Allow MCB 1P to be used in 24V DC control circuits as well
  const flexibleDc = (c: SchematicComponent, p: PortDefinition) =>
    c.type === 'ac_mcb_1p' || p.subRole === 'AUX_95' || p.subRole === 'AUX_96';
  if ((d1 === 'DC_24V' && flexibleDc(toComp, toPort)) || (d2 === 'DC_24V' && flexibleDc(fromComp, fromPort))) {
    return { ok: true, domain: 'DC_24V' };
  }
  // Allow intentionally bridging AC_POWER and PE (to simulate / test ground fault RCD trip)
  if ((d1 === 'AC_POWER' && d2 === 'PE') || (d1 === 'PE' && d2 === 'AC_POWER')) {
    return { ok: true, domain: 'AC_POWER' };
  }
  return {
    ok: false,
    domain: d1,
    reason: `Niezgodne domeny portów (${d1} ↔ ${d2})`,
  };
}

export function rectIntersects(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}
