import { recordEvent } from "./trace.js";
import {
  createComponentOwner,
  getComponentSnapshot,
  markComponentRendered,
  withComponentOwner,
} from "./component-observer.js";
import type { ComponentDefinition } from "./types.js";

export function component<T>(name: string, render: () => T): ComponentDefinition<T> {
  const owner = createComponentOwner(name);

  return {
    id: owner.id,
    nativeId: owner.nativeId,
    name,
    render() {
      const startedAt = performance.now();
      recordEvent({
        type: "component.render.started",
        name,
      });

      try {
        const result = withComponentOwner(owner, render);
        const durationMs = performance.now() - startedAt;
        markComponentRendered(owner, durationMs, result);
        recordEvent({
          type: "component.render.finished",
          name,
          durationMs,
          result: "success",
          attributes: {
            componentId: owner.id,
          },
        });
        return result;
      } catch (error) {
        recordEvent({
          type: "component.render.finished",
          name,
          durationMs: performance.now() - startedAt,
          result: "error",
          attributes: {
            componentId: owner.id,
            error: error instanceof Error ? error.message : String(error),
          },
        });
        throw error;
      }
    },
    snapshot() {
      const snapshot = getComponentSnapshot(owner.id);
      if (!snapshot) {
        throw new Error(`Component ${name} has not rendered yet`);
      }
      return snapshot;
    },
  };
}
