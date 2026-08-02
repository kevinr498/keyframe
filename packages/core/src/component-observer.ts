import type {
  ComponentMemoryEstimate,
  ComponentOwner,
  ComponentSnapshot,
  ComponentStateSample,
  PrivacyMode,
} from "./types.js";
import {
  bindNativeDomNode,
  nextNativeId,
  recordNativeRender,
  registerNativeComponent,
} from "./native-runtime.js";

interface ComponentRecord {
  id: string;
  name: string;
  renderCount: number;
  lastRenderMs?: number;
  lastRenderedAt?: number;
  lastDom?: unknown;
  states: Map<string, ComponentStateSample[]>;
}

const components = new Map<string, ComponentRecord>();
const componentStack: ComponentOwner[] = [];

function now(): number {
  return Date.now();
}

function getRecord(owner: ComponentOwner): ComponentRecord {
  const existing = components.get(owner.id);
  if (existing) {
    return existing;
  }

  const created: ComponentRecord = {
    id: owner.id,
    name: owner.name,
    renderCount: 0,
    states: new Map(),
  };
  components.set(owner.id, created);
  return created;
}

export function createComponentOwner(name: string): ComponentOwner {
  const owner = {
    id: `${name}.${crypto.randomUUID()}`,
    nativeId: nextNativeId(),
    name,
  };
  registerNativeComponent({
    id: owner.nativeId,
    name,
  });
  return owner;
}

export function activeComponentOwner(): ComponentOwner | undefined {
  return componentStack.at(-1);
}

export function withComponentOwner<T>(owner: ComponentOwner, render: () => T): T {
  componentStack.push(owner);
  try {
    return render();
  } finally {
    componentStack.pop();
  }
}

export function markComponentRendered(owner: ComponentOwner, durationMs: number, dom: unknown): void {
  const record = getRecord(owner);
  record.renderCount += 1;
  record.lastRenderMs = durationMs;
  record.lastRenderedAt = now();
  record.lastDom = dom;
  bindNativeDomNode(owner.nativeId, dom);
  recordNativeRender(owner.nativeId, durationMs);
}

export function recordComponentState(
  owner: ComponentOwner | undefined,
  name: string,
  privacy: PrivacyMode,
  value: unknown,
): void {
  if (!owner || privacy === "none") {
    return;
  }

  const record = getRecord(owner);
  const history = record.states.get(name) ?? [];
  history.push({
    name,
    privacy,
    timestamp: now(),
    value: observableValue(value, privacy),
  });
  record.states.set(name, history);
}

export function getComponentSnapshot(idOrName: string): ComponentSnapshot | undefined {
  const record = findComponent(idOrName);
  if (!record) {
    return undefined;
  }
  return snapshot(record);
}

export function getComponentSnapshots(): ComponentSnapshot[] {
  return [...components.values()].map(snapshot);
}

export function getComponentStateAt(
  idOrName: string,
  timestamp: number,
): Record<string, unknown> | undefined {
  const record = findComponent(idOrName);
  if (!record) {
    return undefined;
  }

  const out: Record<string, unknown> = {};
  for (const [name, history] of record.states) {
    const sample = [...history].reverse().find((item) => item.timestamp <= timestamp);
    if (sample) {
      out[name] = sample.value;
    }
  }
  return out;
}

export function sampleComponentMemory(idOrName: string): ComponentMemoryEstimate | undefined {
  const record = findComponent(idOrName);
  if (!record) {
    return undefined;
  }

  return estimateMemory(record);
}

function snapshot(record: ComponentRecord): ComponentSnapshot {
  const states = [...record.states.values()]
    .map((history) => history.at(-1))
    .filter((sample): sample is ComponentStateSample => Boolean(sample));

  const base = {
    id: record.id,
    name: record.name,
    renderCount: record.renderCount,
    states,
    memory: estimateMemory(record),
  };

  return {
    ...base,
    ...(record.lastRenderMs === undefined ? {} : { lastRenderMs: record.lastRenderMs }),
    ...(record.lastRenderedAt === undefined ? {} : { lastRenderedAt: record.lastRenderedAt }),
  };
}

function findComponent(idOrName: string): ComponentRecord | undefined {
  return components.get(idOrName) ?? [...components.values()].find((record) => record.name === idOrName);
}

function estimateMemory(record: ComponentRecord): ComponentMemoryEstimate {
  const states = [...record.states.values()]
    .map((history) => history.at(-1))
    .filter((sample): sample is ComponentStateSample => Boolean(sample));

  const stateBytes = byteLength(JSON.stringify(states.map((state) => [state.name, state.value])));
  const dom = measureDom(record.lastDom);
  const browserHeapBytes = readBrowserHeapBytes();

  return {
    timestamp: now(),
    stateBytes,
    domNodes: dom.nodes,
    domTextBytes: dom.textBytes,
    ...(browserHeapBytes === undefined ? {} : { browserHeapBytes }),
    note:
      "Component memory is an estimate from observable state size and DOM footprint; browser heap is page-wide when exposed.",
  };
}

function observableValue(value: unknown, privacy: PrivacyMode): unknown {
  if (privacy === "secret") {
    return undefined;
  }
  if (privacy === "masked") {
    return value === undefined || value === null ? value : typeof value;
  }
  return value;
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

function measureDom(value: unknown): { nodes: number; textBytes: number } {
  if (!isNodeLike(value)) {
    return { nodes: 0, textBytes: 0 };
  }

  let nodes = 0;
  let textBytes = 0;
  const visit = (node: Node): void => {
    nodes += 1;
    textBytes += byteLength(node.textContent ?? "");
    for (const child of node.childNodes) {
      visit(child);
    }
  };

  visit(value);
  return { nodes, textBytes };
}

function isNodeLike(value: unknown): value is Node {
  return typeof Node !== "undefined" && value instanceof Node;
}

function readBrowserHeapBytes(): number | undefined {
  const memory = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory;
  return memory?.usedJSHeapSize;
}
