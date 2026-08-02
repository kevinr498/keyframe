import { json, methodNotAllowed } from "./http.js";
import type { KeyframeEnv, SessionList, SessionSummary } from "./types.js";

interface SessionRow {
  [key: string]: SqlStorageValue;
  session_id: string;
  event_count: number;
  updated_at: number;
  project_id: string | null;
  release: string | null;
  route: string | null;
}

export async function handleAdmin(
  request: Request,
  env: KeyframeEnv,
  pathname: string,
): Promise<Response> {
  if (!isAdminAuthorized(request, env)) {
    return new Response("Unauthorized", {
      status: 401,
      headers: {
        "www-authenticate": "Bearer",
        "cache-control": "no-store",
      },
    });
  }

  if (pathname === "/__keyframe" || pathname === "/__keyframe/") {
    if (request.method !== "GET") {
      return methodNotAllowed();
    }
    return adminHtml();
  }

  if (pathname === "/__keyframe/api/sessions") {
    if (request.method !== "GET") {
      return methodNotAllowed();
    }
    return json(await listSessions(env));
  }

  if (pathname.startsWith("/__keyframe/api/sessions/")) {
    if (request.method !== "GET") {
      return methodNotAllowed();
    }
    const sessionId = decodeURIComponent(pathname.slice("/__keyframe/api/sessions/".length));
    if (!sessionId) {
      return json({ error: "missing_session_id" }, { status: 400 });
    }
    return json(await env.SESSIONS.getByName(sessionId).snapshot(sessionId, 100));
  }

  return json({ error: "not_found" }, { status: 404 });
}

export async function indexSession(env: KeyframeEnv, summary: SessionSummary): Promise<void> {
  if (!env.DB) {
    return;
  }

  await env.DB.prepare(`
    INSERT INTO session_summaries (
      session_id,
      event_count,
      updated_at,
      project_id,
      release,
      route
    )
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_id) DO UPDATE SET
      event_count = excluded.event_count,
      updated_at = excluded.updated_at,
      project_id = excluded.project_id,
      release = excluded.release,
      route = excluded.route
  `)
    .bind(
      summary.sessionId,
      summary.eventCount,
      summary.updatedAt,
      summary.projectId ?? null,
      summary.release ?? null,
      summary.route ?? null,
    )
    .run();
}

async function listSessions(env: KeyframeEnv): Promise<SessionList> {
  if (!env.DB) {
    return {
      sessions: [],
      storage: "unavailable",
    };
  }

  const result = await env.DB.prepare(`
    SELECT
      session_id,
      event_count,
      updated_at,
      project_id,
      release,
      route
    FROM session_summaries
    ORDER BY updated_at DESC
    LIMIT 100
  `).all<SessionRow>();

  return {
    storage: "d1",
    sessions: result.results.map((row) => {
      const summary: SessionSummary = {
        sessionId: row.session_id,
        eventCount: row.event_count,
        updatedAt: row.updated_at,
      };
      if (row.project_id) {
        summary.projectId = row.project_id;
      }
      if (row.release) {
        summary.release = row.release;
      }
      if (row.route) {
        summary.route = row.route;
      }
      return summary;
    }),
  };
}

function isAdminAuthorized(request: Request, env: KeyframeEnv): boolean {
  const expected = env.KEYFRAME_ADMIN_TOKEN;
  if (!expected) {
    return env.ENVIRONMENT !== "production";
  }

  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
  return constantTimeEqual(token, expected);
}

function constantTimeEqual(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  const length = Math.max(leftBytes.length, rightBytes.length);
  let diff = leftBytes.length ^ rightBytes.length;

  for (let index = 0; index < length; index += 1) {
    diff |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0);
  }

  return diff === 0;
}

function adminHtml(): Response {
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Keyframe Admin</title>
<style>
:root {
  color-scheme: light dark;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f6f7f9;
  color: #17191c;
}
body { margin: 0; }
button, input { font: inherit; }
.shell { min-height: 100vh; display: grid; grid-template-rows: 56px 1fr; }
header { display: flex; align-items: center; justify-content: space-between; padding: 0 20px; border-bottom: 1px solid #dfe3e8; background: #ffffff; }
h1 { font-size: 16px; margin: 0; font-weight: 650; }
main { display: grid; grid-template-columns: minmax(280px, 360px) 1fr; min-height: 0; }
.sessions { border-right: 1px solid #dfe3e8; background: #fbfcfd; overflow: auto; }
.detail { overflow: auto; padding: 20px; }
.toolbar { display: flex; gap: 8px; align-items: center; padding: 12px; border-bottom: 1px solid #e5e8ec; }
.toolbar input { width: 100%; padding: 8px 10px; border: 1px solid #cfd6df; border-radius: 6px; background: #fff; }
.session { width: 100%; text-align: left; border: 0; border-bottom: 1px solid #e5e8ec; background: transparent; padding: 12px; cursor: pointer; }
.session:hover, .session.active { background: #eef4ff; }
.session strong { display: block; font-size: 13px; overflow-wrap: anywhere; }
.meta { color: #626b76; font-size: 12px; margin-top: 4px; }
.summary { display: grid; grid-template-columns: repeat(4, minmax(120px, 1fr)); gap: 12px; margin-bottom: 16px; }
.metric { border: 1px solid #dfe3e8; border-radius: 8px; padding: 12px; background: #fff; }
.metric span { display: block; color: #626b76; font-size: 12px; }
.metric strong { display: block; margin-top: 4px; font-size: 18px; }
table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #dfe3e8; border-radius: 8px; overflow: hidden; }
th, td { border-bottom: 1px solid #e5e8ec; padding: 10px; text-align: left; vertical-align: top; font-size: 13px; }
th { color: #626b76; font-weight: 600; background: #fbfcfd; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.empty { padding: 24px; color: #626b76; }
@media (max-width: 760px) {
  main { grid-template-columns: 1fr; }
  .sessions { border-right: 0; border-bottom: 1px solid #dfe3e8; max-height: 42vh; }
  .summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
</head>
<body>
<div class="shell">
<header><h1>Keyframe Admin</h1><button id="refresh">Refresh</button></header>
<main>
<section class="sessions">
<div class="toolbar"><input id="filter" placeholder="Filter sessions"></div>
<div id="sessions"></div>
</section>
<section class="detail" id="detail"><div class="empty">Select a session.</div></section>
</main>
</div>
<script>
const state = { sessions: [], selected: null, filter: "" };
const sessionsEl = document.querySelector("#sessions");
const detailEl = document.querySelector("#detail");
const filterEl = document.querySelector("#filter");
document.querySelector("#refresh").addEventListener("click", loadSessions);
filterEl.addEventListener("input", () => { state.filter = filterEl.value.toLowerCase(); renderSessions(); });
function fmtTime(value) { return new Date(value).toLocaleString(); }
async function loadSessions() {
  const response = await fetch("/__keyframe/api/sessions");
  const data = await response.json();
  state.sessions = data.sessions ?? [];
  renderSessions();
}
function renderSessions() {
  const filtered = state.sessions.filter((session) => {
    const haystack = [session.sessionId, session.projectId, session.release, session.route].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(state.filter);
  });
  sessionsEl.innerHTML = filtered.length ? filtered.map((session) => \`
    <button class="session \${state.selected === session.sessionId ? "active" : ""}" data-session="\${escapeAttr(session.sessionId)}">
      <strong>\${escapeHtml(session.sessionId)}</strong>
      <div class="meta">\${session.eventCount} events · \${fmtTime(session.updatedAt)}</div>
      <div class="meta">\${escapeHtml(session.route ?? "unknown route")} · \${escapeHtml(session.release ?? "unknown release")}</div>
    </button>
  \`).join("") : '<div class="empty">No sessions.</div>';
  for (const button of sessionsEl.querySelectorAll("[data-session]")) {
    button.addEventListener("click", () => loadSession(button.dataset.session));
  }
}
async function loadSession(sessionId) {
  state.selected = sessionId;
  renderSessions();
  const response = await fetch("/__keyframe/api/sessions/" + encodeURIComponent(sessionId));
  const session = await response.json();
  detailEl.innerHTML = \`
    <div class="summary">
      <div class="metric"><span>Session</span><strong>\${escapeHtml(session.sessionId)}</strong></div>
      <div class="metric"><span>Events</span><strong>\${session.eventCount}</strong></div>
      <div class="metric"><span>Route</span><strong>\${escapeHtml(session.route ?? "unknown")}</strong></div>
      <div class="metric"><span>Release</span><strong>\${escapeHtml(session.release ?? "unknown")}</strong></div>
    </div>
    <table>
      <thead><tr><th>Time</th><th>Type</th><th>Name</th><th>Result</th><th>Attributes</th></tr></thead>
      <tbody>\${(session.recentEvents ?? []).map((event) => \`
        <tr>
          <td>\${fmtTime(event.timestamp)}</td>
          <td><code>\${escapeHtml(event.type)}</code></td>
          <td>\${escapeHtml(event.name)}</td>
          <td>\${escapeHtml(event.result ?? "")}</td>
          <td><code>\${escapeHtml(JSON.stringify(event.attributes ?? {}))}</code></td>
        </tr>
      \`).join("")}</tbody>
    </table>
  \`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}
function escapeAttr(value) { return escapeHtml(value); }
loadSessions();
</script>
</body>
</html>`,
    {
      headers: {
        "content-type": "text/html;charset=UTF-8",
        "cache-control": "no-store",
      },
    },
  );
}

