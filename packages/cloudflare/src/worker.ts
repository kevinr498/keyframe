import type { TraceBatch } from "@keyframe/core";
import { handleAdmin, indexSession } from "./admin.js";
import { archiveTelemetry, writeAnalytics } from "./analytics.js";
import { json, methodNotAllowed, readJson } from "./http.js";
import type { KeyframeEnv, SessionSummary, TelemetryEnvelope } from "./types.js";

function sessionStub(env: KeyframeEnv, sessionId: string) {
  return env.SESSIONS.getByName(sessionId);
}

async function handleRum(request: Request, env: KeyframeEnv, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== "POST") {
    return methodNotAllowed();
  }

  const batch = await readJson<TraceBatch>(request);
  if (!batch.sessionId || !Array.isArray(batch.events)) {
    return json({ error: "invalid_trace_batch" }, { status: 400 });
  }

  const envelope: TelemetryEnvelope = {
    receivedAt: Date.now(),
    batch,
  };

  const session = sessionStub(env, batch.sessionId);
  const summary = await session.record(envelope);
  const indexedSummary: SessionSummary = {
    ...summary,
  };
  if (batch.projectId) {
    indexedSummary.projectId = batch.projectId;
  }
  if (batch.release) {
    indexedSummary.release = batch.release;
  }
  if (batch.route) {
    indexedSummary.route = batch.route;
  }
  ctx.waitUntil(indexSession(env, indexedSummary));

  if (env.EVENT_QUEUE) {
    ctx.waitUntil(env.EVENT_QUEUE.send(envelope));
  } else {
    writeAnalytics(envelope, env.RUM_ANALYTICS);
    ctx.waitUntil(archiveTelemetry(envelope, env.RUM_ARCHIVE));
  }

  return json({ ok: true, summary: indexedSummary });
}

async function handleSession(request: Request, env: KeyframeEnv, pathname: string): Promise<Response> {
  if (request.method !== "GET") {
    return methodNotAllowed();
  }

  const sessionId = pathname.split("/").at(-1);
  if (!sessionId) {
    return json({ error: "missing_session_id" }, { status: 400 });
  }

  const snapshot = await sessionStub(env, sessionId).snapshot(sessionId);
  return json(snapshot);
}

export default {
  async fetch(request: Request, env: KeyframeEnv, ctx: ExecutionContext): Promise<Response> {
    try {
      const url = new URL(request.url);

      if (url.pathname === "/health") {
        return json({
          ok: true,
          runtime: "keyframe-cloudflare",
          environment: env.ENVIRONMENT ?? "development",
        });
      }

      if (url.pathname === "/rum") {
        return handleRum(request, env, ctx);
      }

      if (url.pathname === "/__keyframe" || url.pathname.startsWith("/__keyframe/")) {
        return handleAdmin(request, env, url.pathname);
      }

      if (url.pathname.startsWith("/sessions/")) {
        return handleSession(request, env, url.pathname);
      }

      return json({ error: "not_found" }, { status: 404 });
    } catch (error) {
      console.error(
        JSON.stringify({
          level: "error",
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      return json({ error: "internal_error" }, { status: 500 });
    }
  },

  async queue(batch: MessageBatch<TelemetryEnvelope>, env: KeyframeEnv): Promise<void> {
    for (const message of batch.messages) {
      writeAnalytics(message.body, env.RUM_ANALYTICS);
      await archiveTelemetry(message.body, env.RUM_ARCHIVE);
      message.ack();
    }
  },
};
