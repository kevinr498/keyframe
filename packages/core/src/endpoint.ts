export interface EndpointContext<TEnv = unknown> {
  request: Request;
  env: TEnv;
  traceId?: string;
}

export interface Endpoint<TInput, TOutput, TEnv = unknown> {
  name: string;
  handle(input: TInput, context: EndpointContext<TEnv>): Promise<TOutput>;
}

export function endpoint<TInput, TOutput, TEnv = unknown>(
  name: string,
  handler: (args: {
    input: TInput;
    request: Request;
    env: TEnv;
    traceId?: string;
  }) => Promise<TOutput> | TOutput,
): Endpoint<TInput, TOutput, TEnv> {
  return {
    name,
    async handle(input, context) {
      const args: {
        input: TInput;
        request: Request;
        env: TEnv;
        traceId?: string;
      } = {
        input,
        request: context.request,
        env: context.env,
      };

      if (context.traceId) {
        args.traceId = context.traceId;
      }

      return handler(args);
    },
  };
}
