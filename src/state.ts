import fs from "node:fs/promises";
import path from "node:path";

export interface Checkpoint {
  lastStep: string;
  data: any;
  timestamp: string;
}

export class Logger {
  constructor(private logPath: string) {}

  async log(entry: any) {
    const line = JSON.stringify({ timestamp: new Date().toISOString(), ...entry }) + "\n";
    await fs.appendFile(this.logPath, line);
  }
}

export class StateManager {
  constructor(private checkpointPath: string) {}

  async save(step: string, data: any) {
    const checkpoint: Checkpoint = {
      lastStep: step,
      data,
      timestamp: new Date().toISOString()
    };
    await fs.mkdir(path.dirname(this.checkpointPath), { recursive: true });
    await fs.writeFile(this.checkpointPath, JSON.stringify(checkpoint, null, 2));
  }

  async load(): Promise<Checkpoint | null> {
    try {
      const content = await fs.readFile(this.checkpointPath, "utf-8");
      return JSON.parse(content);
    } catch {
      return null;
    }
  }
}
