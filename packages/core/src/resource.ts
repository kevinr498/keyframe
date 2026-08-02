import { recordEvent } from "./trace.js";
import { nextNativeId, registerNativeResource } from "./native-runtime.js";
import type { Resource, ResourceOptions } from "./types.js";

export function resource<T>(options: ResourceOptions<T>): Resource<T> {
  const resourceId = nextNativeId();

  return {
    name: options.name,
    async run() {
      const startedAt = performance.now();
      registerNativeResource(resourceId, options.name);
      recordEvent({
        type: "resource.started",
        name: options.name,
      });

      try {
        const result = await options.request();
        recordEvent({
          type: "resource.finished",
          name: options.name,
          durationMs: performance.now() - startedAt,
          result: "success",
        });
        return result;
      } catch (error) {
        recordEvent({
          type: "resource.finished",
          name: options.name,
          durationMs: performance.now() - startedAt,
          result: "error",
          attributes: {
            error: error instanceof Error ? error.message : String(error),
          },
        });
        throw error;
      }
    },
  };
}
