export type PrivacyMode = "public" | "masked" | "secret" | "none";

export type TraceResult = "success" | "error";

export interface TraceEvent {
  id: string;
  traceId: string;
  type: string;
  name: string;
  timestamp: number;
  durationMs?: number;
  result?: TraceResult;
  attributes?: Record<string, unknown>;
}

export interface TraceBatch {
  sessionId: string;
  projectId?: string;
  release?: string;
  route?: string;
  events: TraceEvent[];
}

export interface RuntimeOptions {
  sessionId?: string;
  projectId?: string;
  release?: string;
  route?: string;
  sink?: TraceSink;
}

export interface TraceSink {
  record(event: TraceEvent): void | Promise<void>;
  flush?(batch: TraceBatch): void | Promise<void>;
}

export interface StateOptions {
  name?: string;
  privacy?: PrivacyMode;
}

export interface ComponentOwner {
  id: string;
  nativeId: number;
  name: string;
}

export interface ComponentStateSample {
  name: string;
  privacy: PrivacyMode;
  timestamp: number;
  value?: unknown;
}

export interface ComponentMemoryEstimate {
  timestamp: number;
  stateBytes: number;
  domNodes: number;
  domTextBytes: number;
  browserHeapBytes?: number;
  note: string;
}

export interface ComponentSnapshot {
  id: string;
  name: string;
  renderCount: number;
  lastRenderMs?: number;
  lastRenderedAt?: number;
  states: ComponentStateSample[];
  memory: ComponentMemoryEstimate;
}

export interface Signal<T> {
  readonly name: string;
  readonly stateId: number;
  readonly privacy: PrivacyMode;
  readonly owner?: ComponentOwner;
  value: T;
  peek(): T;
  set(value: T): void;
  subscribe(listener: (value: T) => void): () => void;
}

export interface ComponentDefinition<T> {
  id: string;
  nativeId: number;
  name: string;
  render: () => T;
  snapshot: () => ComponentSnapshot;
}

export interface ResourceOptions<T> {
  name: string;
  request: () => Promise<T> | T;
}

export interface Resource<T> {
  readonly name: string;
  run(): Promise<T>;
}

export interface FieldDefinition<T> {
  name: string;
  privacy: PrivacyMode;
  parse(value: unknown): T;
}

export interface FormDefinition<TFields extends Record<string, FieldDefinition<unknown>>> {
  name: string;
  fields: TFields;
  value: {
    [K in keyof TFields]?: ReturnType<TFields[K]["parse"]>;
  };
  set<K extends keyof TFields>(fieldName: K, value: unknown): void;
}
