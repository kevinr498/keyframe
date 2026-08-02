import { invalidateNativeComponent } from "./native-runtime.js";
import { recordEvent } from "./trace.js";

export interface InvalidationCause {
  type: "state" | "query" | "action" | "route" | "effect";
  sourceId: number;
}

export function invalidateComponent(
  componentId: number | undefined,
  cause: InvalidationCause,
  componentName = "component",
): void {
  if (componentId === undefined) {
    return;
  }

  invalidateNativeComponent(componentId, cause.sourceId, cause.type);
  recordEvent({
    type: "component.invalidated",
    name: componentName,
    attributes: {
      nativeComponentId: componentId,
      causeType: cause.type,
      sourceId: cause.sourceId,
    },
  });
}

