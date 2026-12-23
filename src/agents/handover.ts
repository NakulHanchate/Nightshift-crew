import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface ShiftRunEntry {
  timestamp: string;
  agent: string;
  step: string;
  status: "ok" | "skipped" | "failed" | "resumed";
  summary: string;
  details?: string;
}

const RUNS_DIR = join(process.cwd(), "runs");
const JSONL_PATH = join(RUNS_DIR, "night-shift.jsonl");
const REPORT_PATH = join(RUNS_DIR, "morning-report.html");

function ensureDir(filePath: string): void {
  const dir = dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

export function logShiftEvent(entry: Omit<ShiftRunEntry, "timestamp">): ShiftRunEntry {
  ensureDir(JSONL_PATH);
  const full: ShiftRunEntry = {
    timestamp: new Date().toISOString(),
    ...entry,
  };
  appendFileSync(JSONL_PATH, JSON.stringify(full) + "\n", "utf8");
  return full;
}

export function readShiftLog(): ShiftRunEntry[] {
  if (!existsSync(JSONL_PATH)) return [];
  const raw = readFileSync(JSONL_PATH, "utf8").trim();
  if (!raw) return [];
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ShiftRunEntry);
}

function escapeHtml(text: unknown): string {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function generateMorningReport(): string {
  ensureDir(REPORT_PATH);
  const entries = readShiftLog();
  const okCount = entries.filter((e) => e.status === "ok").length;
  const failedCount = entries.filter((e) => e.status === "failed").length;
  const resumedCount = entries.filter((e) => e.status === "resumed").length;

  const rows = entries
    .map((e) => {
      const badgeColor =
        e.status === "ok"
          ? "#16a34a"
          : e.status === "failed"
            ? "#dc2626"
            : e.status === "resumed"
              ? "#2563eb"
              : "#6b7280";
      return `<tr>
        <td>${escapeHtml(e.timestamp)}</td>
        <td><strong>${escapeHtml(e.agent)}</strong></td>
        <td>${escapeHtml(e.step)}</td>
        <td><span style="color:${badgeColor};font-weight:600;">${escapeHtml(e.status?.toUpperCase() ?? "INFO")}</span></td>
        <td>${escapeHtml(e.summary)}</td>
      </tr>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Night Shift Morning Report</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 2rem; }
    .container { max-width: 960px; margin: 0 auto; }
    h1 { margin-bottom: 0.25rem; }
    .subtitle { color: #94a3b8; margin-top: 0; }
    .stats { display: flex; gap: 1rem; margin: 1.5rem 0; }
    .card { background: #1e293b; border-radius: 10px; padding: 1rem 1.25rem; flex: 1; }
    .card .num { font-size: 1.75rem; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 10px; overflow: hidden; }
    th, td { padding: 0.75rem 1rem; text-align: left; border-bottom: 1px solid #334155; font-size: 0.9rem; }
    th { background: #0b1120; color: #94a3b8; }
    tr:last-child td { border-bottom: none; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Night Shift Morning Report</h1>
    <p class="subtitle">Generated at ${escapeHtml(new Date().toISOString())}</p>
    <div class="stats">
      <div class="card"><div>Total Events</div><div class="num">${entries.length}</div></div>
      <div class="card"><div>Passed</div><div class="num" style="color:#22c55e;">${okCount}</div></div>
      <div class="card"><div>Resumed</div><div class="num" style="color:#60a5fa;">${resumedCount}</div></div>
      <div class="card"><div>Failed</div><div class="num" style="color:#f87171;">${failedCount}</div></div>
    </div>
    <table>
      <thead>
        <tr><th>Timestamp</th><th>Agent</th><th>Step</th><th>Status</th><th>Summary</th></tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="5">No events logged yet.</td></tr>'}
      </tbody>
    </table>
  </div>
</body>
</html>`;

  writeFileSync(REPORT_PATH, html, "utf8");
  return REPORT_PATH;
}
