import fs from "node:fs/promises";
import path from "node:path";
import { ScoutAgent } from "./agents/scout.js";
import { GatekeeperAgent } from "./agents/gatekeeper.js";
import { generateMorningReport } from "./agents/handover.js";
import { appendAgentLog } from "./agents/io.js";

interface RunState {
  startedAt: string;
  cycle: number;
  lastStep: "init" | "scout" | "gatekeeper" | "handover";
}

const STATE_PATH = "./state/nightshift-run.json";
const LOG_PATH = "./runs/night-shift.jsonl";
const DURATION_MS = (6 * 60 + 5) * 60 * 1000; // 6h 5m
const INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

async function loadState(): Promise<RunState> {
  try {
    const raw = await fs.readFile(STATE_PATH, "utf8");
    return JSON.parse(raw) as RunState;
  } catch {
    return {
      startedAt: new Date().toISOString(),
      cycle: 1,
      lastStep: "init",
    };
  }
}

async function saveState(state: RunState): Promise<void> {
  await fs.mkdir(path.dirname(STATE_PATH), { recursive: true });
  await fs.writeFile(STATE_PATH, JSON.stringify(state, null, 2));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  const scout = new ScoutAgent();
  const gatekeeper = new GatekeeperAgent();
  const state = await loadState();
  const startMs = new Date(state.startedAt).getTime();

  await appendAgentLog(LOG_PATH, {
    agent: "nightguard",
    event: "shift_started_or_resumed",
    cycle: state.cycle,
    lastStep: state.lastStep,
  });
  console.log(`[NightShift] Running from cycle ${state.cycle} (started ${state.startedAt})`);

  while (Date.now() - startMs < DURATION_MS) {
    if (state.lastStep === "init" || state.lastStep === "handover") {
      await scout.scan(".");
      state.lastStep = "scout";
      await saveState(state);
    }

    if (state.lastStep === "scout") {
      await gatekeeper.verify(`nightguard/cycle-${state.cycle}`, 1);
      state.lastStep = "gatekeeper";
      await saveState(state);
    }

    if (state.lastStep === "gatekeeper") {
      generateMorningReport();
      await appendAgentLog(LOG_PATH, {
        agent: "handover",
        event: "cycle_complete",
        cycle: state.cycle,
      });
      state.lastStep = "handover";
      state.cycle += 1;
      await saveState(state);
      console.log(`[NightShift] Completed cycle ${state.cycle - 1} at ${new Date().toISOString()}`);
    }

    const remaining = DURATION_MS - (Date.now() - startMs);
    if (remaining <= 0) break;
    await sleep(Math.min(INTERVAL_MS, remaining));
  }

  generateMorningReport();
  await appendAgentLog(LOG_PATH, {
    agent: "nightguard",
    event: "shift_complete",
    totalCycles: state.cycle - 1,
  });
  console.log("[NightShift] 6-hour unattended shift complete!");
}

main().catch((err) => {
  console.error("[NightShift] Error:", err);
  process.exit(1);
});
