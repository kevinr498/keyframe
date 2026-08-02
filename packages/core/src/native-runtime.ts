import type { PrivacyMode } from "./types.js";

export interface NativeComponentMeta {
  id: number;
  name: string;
  definitionId?: number;
  parentId?: number;
}

export interface NativeRuntimeBridge {
  registerComponent(meta: NativeComponentMeta): void;
  bindDomNode(componentId: number, handle: unknown): void;
  bindState(componentId: number, stateId: number, name: string, privacy: PrivacyMode): void;
  bindAction(componentId: number, actionId: number, name: string): void;
  bindEffect(componentId: number, effectId: number, name: string): void;
  bindQuery(componentId: number, queryId: number, name: string): void;
  bindRoute(routeId: number, path: string, componentId?: number): void;
  bindServerAction(actionId: number, name: string): void;
  enterAction(componentId: number, actionId: number, name: string): number;
  exitAction(causeId: number): void;
  recordStateWrite(componentId: number, stateId: number, value: unknown, causeId?: number): void;
  invalidateComponent(componentId: number, sourceId: number, causeType: string, causeId?: number): void;
  registerResource(componentId: number, resourceId: number, kind: string, name: string, causeId?: number): void;
  closeResource(componentId: number, resourceId: number): void;
  recordRender(componentId: number, durationMs: number, causeId?: number): void;
  enterRoute(routeId: number, path: string): number;
  exitRoute(causeId: number): void;
}

declare global {
  var __KEYFRAME_NATIVE__: NativeRuntimeBridge | undefined;
}

let fallbackId = 1;
const actionStack: Array<{ componentId: number; actionId: number; causeId?: number }> = [];

export function nextNativeId(): number {
  return fallbackId++;
}

export function nativeRuntime(): NativeRuntimeBridge | undefined {
  return globalThis.__KEYFRAME_NATIVE__;
}

export function activeNativeCause(): number | undefined {
  return actionStack.at(-1)?.causeId;
}

export function activeNativeComponent(): number | undefined {
  return actionStack.at(-1)?.componentId;
}

export function registerNativeComponent(meta: NativeComponentMeta): void {
  nativeRuntime()?.registerComponent(meta);
}

export function bindNativeState(
  componentId: number | undefined,
  stateId: number,
  name: string,
  privacy: PrivacyMode,
): void {
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.bindState(componentId, stateId, name, privacy);
}

export function bindNativeAction(componentId: number | undefined, actionId: number, name: string): void {
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.bindAction(componentId, actionId, name);
}

export function bindNativeEffect(componentId: number | undefined, effectId: number, name: string): void {
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.bindEffect(componentId, effectId, name);
}

export function bindNativeQuery(componentId: number | undefined, queryId: number, name: string): void {
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.bindQuery(componentId, queryId, name);
}

export function bindNativeRoute(routeId: number, path: string, componentId?: number): void {
  nativeRuntime()?.bindRoute(routeId, path, componentId);
}

export function bindNativeServerAction(actionId: number, name: string): void {
  nativeRuntime()?.bindServerAction(actionId, name);
}

export function bindNativeDomNode(componentId: number, node: unknown): void {
  nativeRuntime()?.bindDomNode(componentId, node);
}

export function recordNativeStateWrite(
  componentId: number | undefined,
  stateId: number,
  value: unknown,
): void {
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.recordStateWrite(componentId, stateId, compactValue(value), activeNativeCause());
}

export function invalidateNativeComponent(
  componentId: number | undefined,
  sourceId: number,
  causeType: string,
): void {
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.invalidateComponent(componentId, sourceId, causeType, activeNativeCause());
}

export function withNativeAction<T>(
  componentId: number | undefined,
  actionId: number,
  name: string,
  run: () => Promise<T> | T,
): Promise<T> {
  const runtime = nativeRuntime();
  if (!runtime || componentId === undefined) {
    return Promise.resolve(run());
  }

  const causeId = runtime.enterAction(componentId, actionId, name);
  actionStack.push({ componentId, actionId, causeId });
  return Promise.resolve()
    .then(run)
    .finally(() => {
      actionStack.pop();
      runtime.exitAction(causeId);
    });
}

export function registerNativeResource(resourceId: number, name: string): void {
  const componentId = activeNativeComponent();
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.registerResource(componentId, resourceId, "request", name, activeNativeCause());
}

export function registerNativeScopedResource(
  componentId: number | undefined,
  resourceId: number,
  kind: string,
  name: string,
): void {
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.registerResource(componentId, resourceId, kind, name, activeNativeCause());
}

export function closeNativeResource(componentId: number | undefined, resourceId: number): void {
  if (componentId === undefined) {
    return;
  }
  nativeRuntime()?.closeResource(componentId, resourceId);
}

export function recordNativeRender(componentId: number, durationMs: number): void {
  nativeRuntime()?.recordRender(componentId, durationMs, activeNativeCause());
}

export function withNativeRoute<T>(routeId: number, path: string, run: () => Promise<T> | T): Promise<T> {
  const runtime = nativeRuntime();
  if (!runtime) {
    return Promise.resolve(run());
  }

  const causeId = runtime.enterRoute(routeId, path);
  return Promise.resolve()
    .then(run)
    .finally(() => runtime.exitRoute(causeId));
}

function compactValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  switch (typeof value) {
    case "boolean":
    case "number":
    case "string":
      return value;
    case "object":
      return {
        kind: Array.isArray(value) ? "array" : "object",
        bytes: new TextEncoder().encode(JSON.stringify(value)).byteLength,
      };
    default:
      return {
        kind: typeof value,
      };
  }
}
