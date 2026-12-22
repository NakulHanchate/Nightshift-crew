import fs from "node:fs/promises";
import path from "node:path";

export async function saveAgentCheckpoint(
  checkpointPath: string,
  step: string,
  data: unknown
): Promise<void> {
  const checkpoint = {
    lastStep: step,
    data,
    timestamp: new Date().toISOString(),
  };
  await fs.mkdir(path.dirname(checkpointPath), { recursive: true });
  await fs.writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2));
}

export async function appendAgentLog(
  logPath: string,
  entry: Record<string, unknown>
): Promise<void> {
  const line = JSON.stringify({ timestamp: new Date().toISOString(), ...entry }) + "\n";
  await fs.mkdir(path.dirname(logPath), { recursive: true });
  await fs.appendFile(logPath, line);
}
