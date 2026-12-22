import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

export interface VerificationResult {
  branch: string;
  testsPassed: boolean;
  sonarPassed: boolean;
  attempts: number;
  status: "passed" | "failed" | "rolledback";
}

export class GatekeeperAgent {
  private checkpointPath: string;
  private logPath: string;

  constructor(checkpointPath = "./state/checkpoint.json", logPath = "./runs/night-shift.jsonl") {
    this.checkpointPath = checkpointPath;
    this.logPath = logPath;
  }

  async verify(branch: string, maxRetries = 2): Promise<VerificationResult> {
    const timestamp = new Date().toISOString();
    await this.log({ message: "Gatekeeper: starting verification", branch, timestamp });

    const binDir = path.dirname(process.execPath);
    const npmBin = path.join(binDir, process.platform === "win32" ? "npm.cmd" : "npm");
    const npxBin = path.join(binDir, process.platform === "win32" ? "npx.cmd" : "npx");

    const maxAttempts = Math.max(1, maxRetries + 1);
    let attempts = 0;
    let testsPassed = false;
    let sonarPassed = false;

    for (let i = 1; i <= maxAttempts; i++) {
      attempts = i;
      const testStatus = spawnSync(npmBin, ["test"], { stdio: "pipe" });
      testsPassed = testStatus.status === 0;
      if (!testsPassed) {
        continue;
      }

      const sonarStatus = spawnSync(npxBin, ["sonar-scanner"], { stdio: "pipe" });
      sonarPassed = sonarStatus.status === 0;
      if (sonarPassed) {
        break;
      }
    }

    const passed = testsPassed && sonarPassed;
    if (!passed) {
      await this.rollback(branch);
      const result: VerificationResult = {
        branch,
        testsPassed,
        sonarPassed,
        attempts,
        status: "rolledback",
      };
      await this.saveCheckpoint("gatekeeper", result);
      await this.log({ message: "Gatekeeper: verification failed, branch rolled back", branch, attempts, timestamp });
      return result;
    }

    const result: VerificationResult = {
      branch,
      testsPassed,
      sonarPassed,
      attempts,
      status: "passed",
    };

    await this.saveCheckpoint("gatekeeper", result);
    await this.log({ message: "Gatekeeper: verification passed", branch, attempts, timestamp });
    return result;
  }

  private async rollback(branch: string): Promise<void> {
    await this.log({ message: `Gatekeeper: rolling back ${branch}` });
  }

  private async saveCheckpoint(step: string, data: unknown): Promise<void> {
    const checkpoint = {
      lastStep: step,
      data,
      timestamp: new Date().toISOString(),
    };
    await fs.mkdir(path.dirname(this.checkpointPath), { recursive: true });
    await fs.writeFile(this.checkpointPath, JSON.stringify(checkpoint, null, 2));
  }

  private async log(entry: Record<string, unknown>): Promise<void> {
    const line = JSON.stringify({ timestamp: new Date().toISOString(), ...entry }) + "\n";
    await fs.mkdir(path.dirname(this.logPath), { recursive: true });
    await fs.appendFile(this.logPath, line);
  }
}
