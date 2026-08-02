import { DurableObject } from "cloudflare:workers";
import type { KeyframeEnv, SessionSnapshot, SessionSummary, TelemetryEnvelope } from "./types.js";

interface EventRow {
  [key: string]: SqlStorageValue;
  event_json: string;
}

interface CountRow {
  [key: string]: SqlStorageValue;
  count: number;
}

export class SessionDurableObject extends DurableObject<KeyframeEnv> {
  constructor(ctx: DurableObjectState, env: KeyframeEnv) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS events (
          id TEXT PRIMARY KEY,
          event_json TEXT NOT NULL,
          recorded_at INTEGER NOT NULL
        )
      `);
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS metadata (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        )
      `);
    });
  }

  record(envelope: TelemetryEnvelope): SessionSummary {
    for (const event of envelope.batch.events) {
      this.ctx.storage.sql.exec(
        "INSERT OR REPLACE INTO events (id, event_json, recorded_at) VALUES (?, ?, ?)",
        event.id,
        JSON.stringify(event),
        event.timestamp,
      );
    }

    const updatedAt = Date.now();
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO metadata (key, value) VALUES ('updatedAt', ?)",
      String(updatedAt),
    );

    return this.summary(envelope.batch.sessionId);
  }

  snapshot(sessionId: string, limit = 50): SessionSnapshot {
    const rows = this.ctx.storage.sql
      .exec<EventRow>(
        "SELECT event_json FROM events ORDER BY recorded_at DESC LIMIT ?",
        Math.max(1, Math.min(limit, 250)),
      )
      .toArray();

    return {
      ...this.summary(sessionId),
      recentEvents: rows.map((row) => JSON.parse(row.event_json) as SessionSnapshot["recentEvents"][number]),
    };
  }

  private summary(sessionId: string): SessionSummary {
    const countRow = this.ctx.storage.sql
      .exec<CountRow>("SELECT COUNT(*) as count FROM events")
      .one();

    const updatedAtRow = this.ctx.storage.sql
      .exec<{ value: string }>("SELECT value FROM metadata WHERE key = 'updatedAt'")
      .toArray()[0];

    return {
      sessionId,
      eventCount: countRow.count,
      updatedAt: updatedAtRow ? Number(updatedAtRow.value) : Date.now(),
    };
  }
}
