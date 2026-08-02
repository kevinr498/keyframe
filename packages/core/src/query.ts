import { activeComponentOwner } from "./component-observer.js";
import {
  bindNativeQuery,
  closeNativeResource,
  nextNativeId,
  registerNativeScopedResource,
} from "./native-runtime.js";
import { recordEvent } from "./trace.js";

export interface QueryOptions<TParams, TResult> {
  name: string;
  params: TParams;
  load: (params: TParams) => Promise<TResult> | TResult;
}

export interface QueryResult<TResult> {
  id: number;
  name: string;
  read(): Promise<TResult>;
}

export function query<TParams, TResult>(options: QueryOptions<TParams, TResult>): QueryResult<TResult> {
  const owner = activeComponentOwner();
  const queryId = nextNativeId();
  bindNativeQuery(owner?.nativeId, queryId, options.name);

  return {
    id: queryId,
    name: options.name,
    async read() {
      const startedAt = performance.now();
      registerNativeScopedResource(owner?.nativeId, queryId, "query", options.name);
      recordEvent({
        type: "query.started",
        name: options.name,
        attributes: {
          componentId: owner?.id,
          nativeComponentId: owner?.nativeId,
          queryId,
        },
      });

      try {
        const result = await options.load(options.params);
        recordEvent({
          type: "query.finished",
          name: options.name,
          durationMs: performance.now() - startedAt,
          result: "success",
          attributes: {
            queryId,
            bytes: estimateBytes(result),
          },
        });
        closeNativeResource(owner?.nativeId, queryId);
        return result;
      } catch (error) {
        recordEvent({
          type: "query.finished",
          name: options.name,
          durationMs: performance.now() - startedAt,
          result: "error",
          attributes: {
            queryId,
            error: error instanceof Error ? error.message : String(error),
          },
        });
        closeNativeResource(owner?.nativeId, queryId);
        throw error;
      }
    },
  };
}

function estimateBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

