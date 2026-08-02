import { bindNativeRoute, nextNativeId, withNativeRoute } from "./native-runtime.js";
import { recordEvent } from "./trace.js";

export interface RouteDefinition<T> {
  id: number;
  path: string;
  load?: () => Promise<unknown> | unknown;
  render: () => T;
  navigate(): Promise<T>;
}

export function route<T>(
  path: string,
  render: () => T,
  options: { load?: () => Promise<unknown> | unknown } = {},
): RouteDefinition<T> {
  const routeId = nextNativeId();
  bindNativeRoute(routeId, path);

  const definition: RouteDefinition<T> = {
    id: routeId,
    path,
    render,
    async navigate() {
      const startedAt = performance.now();
      return withNativeRoute(routeId, path, async () => {
        recordEvent({ type: "route.started", name: path });
        await options.load?.();
        const result = render();
        recordEvent({
          type: "route.finished",
          name: path,
          durationMs: performance.now() - startedAt,
          result: "success",
        });
        return result;
      });
    },
  };

  if (options.load) {
    definition.load = options.load;
  }

  return definition;
}
