import { SchematicComponent, SchematicWire, FaultEntry } from '../types';

export function portKey(compId: string, portId: string): string {
  return `${compId}:${portId}`;
}

export class UnionFind {
  private parent = new Map<string, string>();
  private rank = new Map<string, number>();

  add(x: string): void {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      this.rank.set(x, 0);
    }
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let cur = x;
    while (cur !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return;
    const rka = this.rank.get(ra) ?? 0;
    const rkb = this.rank.get(rb) ?? 0;
    if (rka < rkb) {
      this.parent.set(ra, rb);
    } else if (rka > rkb) {
      this.parent.set(rb, ra);
    } else {
      this.parent.set(rb, ra);
      this.rank.set(ra, rka + 1);
    }
  }

  connected(a: string, b: string): boolean {
    if (!this.parent.has(a) || !this.parent.has(b)) return false;
    return this.find(a) === this.find(b);
  }

  getGroups(): Map<string, string[]> {
    const groups = new Map<string, string[]>();
    for (const k of this.parent.keys()) {
      const r = this.find(k);
      let list = groups.get(r);
      if (!list) {
        list = [];
        groups.set(r, list);
      }
      list.push(k);
    }
    return groups;
  }
}

export interface NetlistIndex {
  openWireIds: Set<string>;
  componentFaults: Map<string, Set<string>>;
  wireFaults: Map<string, Set<string>>;
  compMap: Map<string, SchematicComponent>;
  wireAdjacency: Map<string, Array<{ wire: SchematicWire; otherKey: string }>>;
}

export function buildNetlistIndex(
  components: SchematicComponent[],
  wires: SchematicWire[],
  faults: FaultEntry[]
): NetlistIndex {
  const compMap = new Map<string, SchematicComponent>();
  for (const c of components) {
    compMap.set(c.id, c);
  }

  const componentFaults = new Map<string, Set<string>>();
  const wireFaults = new Map<string, Set<string>>();
  const openWireIds = new Set<string>();

  for (const f of faults) {
    if (f.targetKind === 'component') {
      let s = componentFaults.get(f.targetId);
      if (!s) {
        s = new Set();
        componentFaults.set(f.targetId, s);
      }
      s.add(f.faultType);
    } else {
      let s = wireFaults.get(f.targetId);
      if (!s) {
        s = new Set();
        wireFaults.set(f.targetId, s);
      }
      s.add(f.faultType);
      if (f.faultType === 'open_wire') {
        openWireIds.add(f.targetId);
      }
    }
  }

  const wireAdjacency = new Map<string, Array<{ wire: SchematicWire; otherKey: string }>>();
  for (const w of wires) {
    if (openWireIds.has(w.id)) continue;
    const ka = portKey(w.fromCompId, w.fromPortId);
    const kb = portKey(w.toCompId, w.toPortId);
    let la = wireAdjacency.get(ka);
    if (!la) {
      la = [];
      wireAdjacency.set(ka, la);
    }
    la.push({ wire: w, otherKey: kb });

    let lb = wireAdjacency.get(kb);
    if (!lb) {
      lb = [];
      wireAdjacency.set(kb, lb);
    }
    lb.push({ wire: w, otherKey: ka });
  }

  return { openWireIds, componentFaults, wireFaults, compMap, wireAdjacency };
}

export function hasFault(
  index: NetlistIndex,
  targetKind: 'component' | 'wire',
  targetId: string,
  faultType: string
): boolean {
  const map = targetKind === 'component' ? index.componentFaults : index.wireFaults;
  return map.get(targetId)?.has(faultType) ?? false;
}

export function createDomainUnionFind(
  wires: SchematicWire[],
  index: NetlistIndex,
  domains: Array<'PNEUMATIC' | 'DC_24V' | 'AC_POWER' | 'PE'>
): UnionFind {
  const uf = new UnionFind();
  const domainSet = new Set(domains);
  for (const w of wires) {
    if (index.openWireIds.has(w.id)) continue;
    if (!domainSet.has(w.domain)) continue;
    uf.union(portKey(w.fromCompId, w.fromPortId), portKey(w.toCompId, w.toPortId));
  }
  return uf;
}
