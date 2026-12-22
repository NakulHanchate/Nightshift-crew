import fs from "node:fs/promises";
import path from "node:path";

export interface FixRequest {
  issueId: string;
  file: string;
  description: string;
}

export interface FixResult {
  issueId: string;
  branch: string;
  commit: string;
  status: "succeeded" | "failed";
}

export class SurgeonAgent {
  private checkpointPath: string;
  private logPath: string;

  constructor(checkpointPath = "./state/checkpoint.json", logPath = "./runs/night-shift.jsonl") {
this.checkpointPath = checkpointPath;
this.logPath = logPath;
  }

  async fix(request: FixRequest): Promise<FixResult> {
const timestamp = new Date().toISOString();
await this.log({ message: "Surgeon: starting fix", issueId: request.issueId, timestamp });

// Create feature branch
const branchName = `nightguard/fix-${request.issueId}-${Date.now()}`;

// Use tirion --prompt as a worker (Recipe 52 pattern)
// In production: execSync(`tirion --prompt "Fix ${request.description} in ${request.file} on branch ${branchName}"`);

await this.log({
  message: `Surgeon: applied fix for ${request.issueId} on branch ${branchName}`,
  timestamp
});

const result: FixResult = {
  issueId: request.issueId,
  branch: branchName,
  commit: `abc${Date.now().toString(16)}`,
  status: "succeeded"
};

await this.saveCheckpoint("surgeon", { ...request, branch: branchName, commit: result.commit });
await this.log({ message: "Surgeon: fix complete", issueId: request.issueId, timestamp });

return result;
  }

  private async saveCheckpoint(step: string, data: any): Promise<void> {
const checkpoint = {
  lastStep: step,
  data,
  timestamp: new Date().toISOString()
};
await fs.mkdir(path.dirname(this.checkpointPath), { recursive: true });
await fs.writeFile(this.checkpointPath, JSON.stringify(checkpoint, null, 2));
  }

  private async log(entry: any): Promise<void> {
const line = JSON.stringify({ timestamp: new Date().toISOString(), ...entry }) + "\n";
await fs.mkdir(path.dirname(this.logPath), { recursive: true });
await fs.appendFile(this.logPath, line);
  }
}
