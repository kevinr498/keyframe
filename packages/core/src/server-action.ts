import { bindNativeServerAction, nextNativeId } from "./native-runtime.js";
import { recordEvent } from "./trace.js";

export interface ServerAction<TInput, TOutput> {
  id: number;
  name: string;
  invoke(input: TInput): Promise<TOutput>;
}

export function serverAction<TInput, TOutput>(
  name: string,
  handler: (input: TInput) => Promise<TOutput> | TOutput,
): ServerAction<TInput, TOutput> {
  const actionId = nextNativeId();
  bindNativeServerAction(actionId, name);

  return {
    id: actionId,
    name,
    async invoke(input) {
      const startedAt = performance.now();
      recordEvent({
        type: "server-action.started",
        name,
        attributes: { actionId },
      });
      try {
        const result = await handler(input);
        recordEvent({
          type: "server-action.finished",
          name,
          durationMs: performance.now() - startedAt,
          result: "success",
          attributes: { actionId },
        });
        return result;
      } catch (error) {
        recordEvent({
          type: "server-action.finished",
          name,
          durationMs: performance.now() - startedAt,
          result: "error",
          attributes: {
            actionId,
            error: error instanceof Error ? error.message : String(error),
          },
        });
        throw error;
      }
    },
  };
}

