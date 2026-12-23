/**
 * A small, read-only interpreter for a UML state machine model. It works on a plain JSON copy of the
 * model, so simulating never changes the diagram or its undo history. Guards are not evaluated: when a
 * choice or junction is reached, every branch is offered as a separate step so the user picks the path.
 */

interface Vertex {
  id: string;
  kind: 'State' | 'Pseudostate';
  type: string;
  name: string;
  /** The state that owns the region of this vertex, or null at the top level. */
  parent: string | null;
  regionId: string | null;
  regions: string[];
}

interface Transition {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
}

/** One action the user can take from the current configuration. */
export interface SimulationStep {
  /** Transitions fired in order, e.g. an event into a choice and then one branch out of it. */
  path: string[];
  label: string;
  from: string;
  to: string;
}

export interface SimulationLogEntry {
  label: string;
  from: string;
  to: string;
}

type Json = Record<string, unknown>;

export class StateMachineSimulator {
  private vertices = new Map<string, Vertex>();
  private transitions: Transition[] = [];
  private regionInitials = new Map<string, string>();
  private regionNames = new Map<string, string>();
  /** Sources that have already reached each join. */
  private joinArrivals = new Map<string, Set<string>>();
  private active = new Set<string>();
  readonly log: SimulationLogEntry[] = [];
  terminated = false;

  constructor(model: Json) {
    this.index(model, null, null);
  }

  /** Starts at the top-level initial pseudostate. */
  start(): void {
    this.active.clear();
    this.joinArrivals.clear();
    this.log.length = 0;
    this.terminated = false;
    const initial = this.regionInitials.get('__root__');
    if (initial) this.enter(initial);
  }

  /** IDs of the states that are active now, including composite ancestors. */
  get activeStates(): string[] {
    return [...this.active];
  }

  /** The innermost active states: the ones to highlight. */
  get activeLeaves(): string[] {
    return [...this.active].filter((id) => ![...this.active].some((other) => this.vertices.get(other)?.parent === id));
  }

  nameOf(id: string): string {
    const v = this.vertices.get(id);
    if (!v) return id;
    if (v.name) return v.name;
    if (v.type === 'Final') {
      const region = v.regionId ? this.regionNames.get(v.regionId) : '';
      return region ? `${region} complete` : 'Final state';
    }
    if (v.type === 'Join') return 'join (waits for the other branches)';
    return v.type;
  }

  /** Every step that can fire now. */
  availableSteps(): SimulationStep[] {
    if (this.terminated) return [];
    const steps: SimulationStep[] = [];
    for (const id of this.active) {
      for (const tr of this.transitions.filter((x) => x.sourceId === id)) {
        // A transition without a trigger leaving a state with regions is a completion transition:
        // it can fire only when every region has reached its final state.
        if (!tr.label.startsWith('[') && !tr.label && !this.isComplete(id)) continue;
        if (tr.label.startsWith('[') && !this.isComplete(id)) continue;
        this.expand([tr.id], tr, id, steps, 0);
      }
    }
    return steps;
  }

  private isComplete(id: string): boolean {
    const v = this.vertices.get(id);
    if (!v || !v.regions.length) return true;
    return v.regions.every((region) => [...this.active].some((other) => {
      const o = this.vertices.get(other);
      return o?.regionId === region && o.type === 'Final';
    }));
  }

  /** Fires a step returned by availableSteps(). */
  fire(step: SimulationStep): void {
    const first = this.transitions.find((x) => x.id === step.path[0]);
    if (!first) return;
    this.exit(first.sourceId);
    // A step that passes through a join completes it.
    step.path.slice(0, -1).forEach((id) => {
      const target = this.transitions.find((x) => x.id === id)?.targetId;
      if (target && this.vertices.get(target)?.type === 'Join') {
        this.transitions.filter((x) => x.targetId === target).forEach((x) => this.exit(x.sourceId));
        this.joinArrivals.delete(target);
      }
    });
    const last = this.transitions.find((x) => x.id === step.path[step.path.length - 1]);
    if (last) this.enter(last.targetId, last.sourceId);
    this.log.unshift({ label: step.label, from: step.from, to: step.to });
  }

  private expand(path: string[], tr: Transition, from: string, out: SimulationStep[], depth: number): void {
    const target = this.vertices.get(tr.targetId);
    if (target && target.kind === 'Pseudostate' && target.type === 'Join' && depth < 4) {
      const arrived = this.joinArrivals.get(target.id) || new Set<string>();
      const sources = this.transitions.filter((x) => x.targetId === target.id).map((x) => x.sourceId);
      const completes = sources.every((source) => source === tr.sourceId || arrived.has(source));
      const onward = this.transitions.find((x) => x.sourceId === target.id);
      if (completes && onward) {
        // This branch is the last one into the join, so the step continues past it.
        this.expand([...path, onward.id], onward, from, out, depth + 1);
        return;
      }
    }
    const branching = target && target.kind === 'Pseudostate' && (target.type === 'Choice' || target.type === 'Junction');
    if (branching && depth < 4) {
      const next = this.transitions.filter((x) => x.sourceId === tr.targetId);
      for (const branch of next) {
        this.expand([...path, branch.id], branch, from, out, depth + 1);
      }
      return;
    }
    const labels = path
      .map((id) => this.transitions.find((x) => x.id === id)?.label || '')
      .filter((label) => label);
    out.push({
      path,
      label: labels.join(' → ') || 'completion',
      from: this.nameOf(from),
      to: this.nameOf(this.resolveTarget(tr.targetId))
    });
  }

  /** The state a pseudostate leads to (for display only). */
  private resolveTarget(id: string): string {
    const v = this.vertices.get(id);
    if (v && v.kind === 'Pseudostate' && (v.type === 'Fork' || v.type === 'Initial')) {
      const out = this.transitions.find((x) => x.sourceId === id);
      if (out) return this.resolveTarget(out.targetId);
    }
    return id;
  }

  private enter(id: string, from?: string): void {
    const v = this.vertices.get(id);
    if (!v) return;
    if (v.kind === 'Pseudostate') {
      if (v.type === 'Terminate') {
        this.active.clear();
        this.terminated = true;
        return;
      }
      if (v.type === 'Fork') {
        this.transitions.filter((x) => x.sourceId === id).forEach((x) => this.enter(x.targetId));
        return;
      }
      if (v.type === 'Join') {
        // A join fires only when every incoming branch has arrived; until then the branch just waits.
        const arrived = this.joinArrivals.get(id) || new Set<string>();
        if (from) arrived.add(from);
        this.joinArrivals.set(id, arrived);
        const sources = this.transitions.filter((x) => x.targetId === id).map((x) => x.sourceId);
        if (!sources.every((source) => arrived.has(source))) return;
        this.joinArrivals.delete(id);
      }
      const out = this.transitions.find((x) => x.sourceId === id);
      if (out && v.type !== 'Choice' && v.type !== 'Junction') this.enter(out.targetId);
      return;
    }
    // Enter the ancestors first, so a transition into a nested state activates its owner.
    if (v.parent && !this.active.has(v.parent)) this.active.add(v.parent);
    this.active.add(id);
    if (v.type === 'Final' && v.regionId === null) {
      this.terminated = !this.anyActiveTopLevel(id);
    }
    for (const region of v.regions) {
      const initial = this.regionInitials.get(region);
      if (initial) this.enter(initial);
    }
  }

  private anyActiveTopLevel(except: string): boolean {
    return [...this.active].some((id) => id !== except && this.vertices.get(id)?.parent === null &&
      this.vertices.get(id)?.type !== 'Final');
  }

  private exit(id: string): void {
    for (const other of [...this.active]) {
      if (this.isDescendant(other, id)) this.active.delete(other);
    }
    this.active.delete(id);
  }

  private isDescendant(id: string, ancestor: string): boolean {
    let parent = this.vertices.get(id)?.parent;
    while (parent) {
      if (parent === ancestor) return true;
      parent = this.vertices.get(parent)?.parent ?? null;
    }
    return false;
  }

  private index(container: Json, parent: string | null, regionId: string | null): void {
    const states = (container['states'] || []) as Json[];
    const pseudostates = (container['pseudostates'] || []) as Json[];
    const transitions = (container['transitions'] || []) as Json[];
    for (const p of pseudostates) {
      const type = String(p['type'] || 'Initial');
      this.vertices.set(String(p['id']), {
        id: String(p['id']), kind: 'Pseudostate', type, name: String(p['name'] || ''),
        parent, regionId, regions: []
      });
      if (type === 'Initial') this.regionInitials.set(regionId || '__root__', String(p['id']));
    }
    for (const s of states) {
      const regions = (s['regions'] || []) as Json[];
      this.vertices.set(String(s['id']), {
        id: String(s['id']), kind: 'State', type: String(s['type'] || 'Simple'), name: String(s['name'] || ''),
        parent, regionId, regions: regions.map((r) => String(r['id']))
      });
      for (const point of (s['connectionPoints'] || []) as Json[]) {
        this.vertices.set(String(point['id']), {
          id: String(point['id']), kind: 'Pseudostate', type: String(point['type']), name: String(point['name'] || ''),
          parent: String(s['id']), regionId, regions: []
        });
      }
      for (const region of regions) {
        this.regionNames.set(String(region['id']), String(region['name'] || ''));
        this.index(region, String(s['id']), String(region['id']));
      }
    }
    for (const tr of transitions) {
      const triggers = (tr['triggers'] as string[] | undefined)?.join(', ') || String(tr['trigger'] || '');
      const guard = tr['guard'] ? `[${tr['guard']}]` : '';
      this.transitions.push({
        id: String(tr['id']), sourceId: String(tr['sourceId']), targetId: String(tr['targetId']),
        label: [triggers, guard].filter((part) => part).join(' ')
      });
    }
  }
}
