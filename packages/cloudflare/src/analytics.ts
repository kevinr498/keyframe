import type { TelemetryEnvelope } from "./types.js";

export function writeAnalytics(envelope: TelemetryEnvelope, analytics?: AnalyticsEngineDataset): void {
  if (!analytics) {
    return;
  }

  for (const event of envelope.batch.events) {
    analytics.writeDataPoint({
      blobs: [
        envelope.batch.projectId ?? "unknown-project",
        envelope.batch.release ?? "unknown-release",
        envelope.batch.route ?? "unknown-route",
        event.type,
        event.name,
        event.result ?? "none",
      ],
      doubles: [event.durationMs ?? 0],
      indexes: [envelope.batch.sessionId],
    });
  }
}

export async function archiveTelemetry(
  envelope: TelemetryEnvelope,
  bucket?: R2Bucket,
): Promise<void> {
  if (!bucket) {
    return;
  }

  const date = new Date(envelope.receivedAt);
  const key = [
    "rum",
    `project=${envelope.batch.projectId ?? "unknown-project"}`,
    `environment=${envelope.batch.route ?? "unknown-route"}`,
    `year=${date.getUTCFullYear()}`,
    `month=${String(date.getUTCMonth() + 1).padStart(2, "0")}`,
    `day=${String(date.getUTCDate()).padStart(2, "0")}`,
    `hour=${String(date.getUTCHours()).padStart(2, "0")}`,
    `release=${envelope.batch.release ?? "unknown-release"}`,
    `${envelope.batch.sessionId}-${envelope.receivedAt}.ndjson`,
  ].join("/");

  const body = envelope.batch.events.map((event) => JSON.stringify(event)).join("\n");
  await bucket.put(key, body, {
    httpMetadata: {
      contentType: "application/x-ndjson",
    },
    customMetadata: {
      sessionId: envelope.batch.sessionId,
      eventCount: String(envelope.batch.events.length),
    },
  });
}

