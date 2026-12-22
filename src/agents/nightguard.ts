import { OmegaRuntime, ToolRegistry, type AgentSpec } from "@future-agi/omega-core";
import { StateManager, Logger } from "./state.js";
import fs from "node:fs/promises";
import { execSync } from "node:child_process";

// Scout Agent: Triages SonarQube issues
export const ScoutAgent: AgentSpec = {
  name: "Scout",
  description: "Triages SonarQube Cloud issues on the target repository.",
  instructions: "Identify new issues from SonarQube Cloud that are suitable for automated fixing."
};

// Surgeon Agent: Performs fixes
export const SurgeonAgent: AgentSpec = {
  name: "Surgeon",
  description: "Delegates safe fixes via tirion --prompt on feature branches.",
  instructions: "Use tirion --prompt to apply fixes for the identified issues."
};

// Gatekeeper Agent: Verifies fixes
export const GatekeeperAgent: AgentSpec = {
  name: "Gatekeeper",
  description: "Verifies tests and SonarQube checks before PR.",
  instructions: "Run tests and verify SonarQube status. Max 2 retries, rollback on failure."
};

// Handover Agent: Generates report
export const HandoverAgent: AgentSpec = {
  name: "Handover",
  description: "Generates the Morning Report.",
  instructions: "Create a summary of the night's activities in HTML format."
};

export class NightGuard {
  private state: StateManager;
  private logger: Logger;

  constructor() {
    this.state = new StateManager("./state/checkpoint.json");
    this.logger = new Logger("./runs/night-shift.jsonl");
  }

  async run() {
    const checkpoint = await this.state.load();
    let step = checkpoint?.lastStep || "start";
    let data = checkpoint?.data || {};

    await this.logger.log({ message: "Starting NightGuard run", step });

    try {
      if (step === "start" || step === "scout") {
        await this.logger.log({ message: "Running Scout agent" });
        // Triage logic here
        data.issues = [{ id: "issue-1", file: "src/index.ts", description: "Fix lint" }];
        await this.state.save("surgeon", data);
        step = "surgeon";
      }

      if (step === "surgeon") {
        await this.logger.log({ message: "Running Surgeon agent" });
        for (const issue of data.issues) {
          // tirion --prompt as a worker
          await this.logger.log({ message: `Applying fix for ${issue.id}` });
          // execSync(`tirion --prompt "Fix ${issue.description} in ${issue.file}"`);
        }
        await this.state.save("gatekeeper", data);
        step = "gatekeeper";
      }

      if (step === "gatekeeper") {
        await this.logger.log({ message: "Running Gatekeeper agent" });
        // Verification logic
        await this.state.save("handover", data);
        step = "handover";
      }

      if (step === "handover") {
        await this.logger.log({ message: "Running Handover agent" });
        await this.generateReport(data);
        await this.state.save("completed", data);
        await this.logger.log({ message: "NightGuard run completed" });
      }
    } catch (error: any) {
      await this.logger.log({ message: "Error in NightGuard run", error: error.message });
      throw error;
    }
  }

  private async generateReport(data: any) {
    const html = `<html><body><h1>Morning Report</h1><pre>${JSON.stringify(data, null, 2)}</pre></body></html>`;
    await fs.mkdir("./runs", { recursive: true });
    await fs.writeFile("./runs/morning-report.html", html);
  }
}

