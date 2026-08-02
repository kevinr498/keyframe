import type { RuntimeOptions, TraceBatch, TraceEvent, TraceSink } from "./types.js";

interface TraceContext {
  traceId: string;
  action?: string;
}

const defaultSessionId = `session_${crypto.randomUUID()}`;

let currentRuntime: Required<Pick<RuntimeOptions, "sessionId">> &
  Omit<RuntimeOptions, "sessionId"> = {
    sessionId: defaultSessionId,
  };

let activeTrace: TraceContext | undefined;

const memoryEvents: TraceEvent[] = [];

function now(): number {
  return Date.now();
}

export function configureRuntime(options: RuntimeOptions): void {
  currentRuntime = {
    ...currentRuntime,
    ...options,
    sessionId: options.sessionId ?? currentRuntime.sessionId,
  };
}

export function getRuntimeBatch(): TraceBatch {
  const batch: TraceBatch = {
    sessionId: currentRuntime.sessionId,
    events: [...memoryEvents],
  };

  if (currentRuntime.projectId) {
    batch.projectId = currentRuntime.projectId;
  }
  if (currentRuntime.release) {
    batch.release = currentRuntime.release;
  }
  if (currentRuntime.route) {
    batch.route = currentRuntime.route;
  }

  return batch;
}

export function clearRuntimeEvents(): void {
  memoryEvents.length = 0;
}

export async function flushRuntimeEvents(): Promise<void> {
  const sink = currentRuntime.sink;
  if (!sink?.flush || memoryEvents.length === 0) {
    return;
  }

  const batch = getRuntimeBatch();
  clearRuntimeEvents();
  await sink.flush(batch);
}

export function recordEvent(event: Omit<TraceEvent, "id" | "traceId" | "timestamp">): TraceEvent {
  const recorded: TraceEvent = {
    ...event,
    id: crypto.randomUUID(),
    traceId: activeTrace?.traceId ?? crypto.randomUUID(),
    timestamp: now(),
    attributes: {
      ...event.attributes,
      action: activeTrace?.action,
    },
  };

  memoryEvents.push(recorded);
  void currentRuntime.sink?.record(recorded);
  return recorded;
}

export async function withTrace<T>(name: string, run: () => Promise<T> | T): Promise<T> {
  const previousTrace = activeTrace;
  const traceId = previousTrace?.traceId ?? crypto.randomUUID();
  const startedAt = performance.now();

  activeTrace = {
    traceId,
    action: name,
  };

  recordEvent({
    type: "action.started",
    name,
  });

  try {
    const result = await run();
    recordEvent({
      type: "action.finished",
      name,
      durationMs: performance.now() - startedAt,
      result: "success",
    });
    return result;
  } catch (error) {
    recordEvent({
      type: "action.finished",
      name,
      durationMs: performance.now() - startedAt,
      result: "error",
      attributes: {
        error: error instanceof Error ? error.message : String(error),
      },
    });
    throw error;
  } finally {
    activeTrace = previousTrace;
  }
}

export function createHttpSink(endpoint: string): TraceSink {
  return {
    record() {},
    async flush(batch) {
      await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(batch),
        keepalive: true,
      });
    },
  };
}
