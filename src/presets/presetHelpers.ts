import { ComponentParams, ComponentType, Domain, Point, SchematicComponent, SchematicWire } from '../types';

export function comp(
  id: string,
  type: ComponentType,
  label: string,
  x: number,
  y: number,
  params: ComponentParams = {},
  rotation: 0 | 90 | 180 | 270 = 0
): SchematicComponent {
  return { id, type, label, x, y, rotation, params };
}

export function wire(
  id: string,
  domain: Domain,
  fromCompId: string,
  fromPortId: string,
  toCompId: string,
  toPortId: string,
  waypoints: Point[] = []
): SchematicWire {
  return { id, domain, fromCompId, fromPortId, toCompId, toPortId, waypoints };
}
