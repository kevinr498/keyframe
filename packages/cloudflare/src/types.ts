import type { TraceBatch, TraceEvent } from "@keyframe/core";
import type { SessionDurableObject } from "./session-durable-object.js";

export interface KeyframeEnv {
  SESSIONS: DurableObjectNamespace<SessionDurableObject>;
  EVENT_QUEUE?: Queue<TelemetryEnvelope>;
  RUM_ARCHIVE?: R2Bucket;
  DB?: D1Database;
  RUM_ANALYTICS?: AnalyticsEngineDataset;
  ENVIRONMENT?: string;
  KEYFRAME_ADMIN_TOKEN?: string;
}

export interface TelemetryEnvelope {
  receivedAt: number;
  batch: TraceBatch;
}

export interface SessionSummary {
  sessionId: string;
  eventCount: number;
  updatedAt: number;
  projectId?: string;
  release?: string;
  route?: string;
}

export interface SessionSnapshot extends SessionSummary {
  recentEvents: TraceEvent[];
}

export interface SessionList {
  sessions: SessionSummary[];
  storage: "d1" | "unavailable";
}
