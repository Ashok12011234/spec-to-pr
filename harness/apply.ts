/**
 * Apply stage. The only place in the pipeline that writes to the working tree,
 * and it re-runs every guardrail first — the plan being validated once already
 * is not a reason to trust the file it arrived in.
 */
import fs from "node:fs";
import path from "node:path";
import { loadConfig } from "./config.js";
import { GuardrailError, assertPlanAllowed } from "./guardrails.js";
import { repoRoot } from "./repo.js";
import type { Plan } from "./types.js";

function readPlan(planPath: string): Plan {
  if (!fs.existsSync(planPath)) {
    throw new Error(`no plan at ${planPath} — run \`npm run plan -- --issue <n>\` first`);
  }
  const parsed = JSON.parse(fs.readFileSync(planPath, "utf8")) as Partial<Plan>;
  if (!Array.isArray(parsed.files) || typeof parsed.taskId !== "string") {
    throw new Error(`${planPath} is not a plan document`);
  }
  for (const file of parsed.files) {
    if (typeof file?.path !== "string" || typeof file?.contents !== "string") {
      throw new Error(`${planPath} contains a malformed file entry`);
    }
  }
  return parsed as Plan;
}

function main(): void {
  const config = loadConfig();
  const plan = readPlan(config.planPath);

  assertPlanAllowed(plan.files, config);

  for (const file of plan.files) {
    const destination = path.join(repoRoot, file.path);
    const existed = fs.existsSync(destination);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, file.contents);
    console.log(`${existed ? "modified" : "created "} ${file.path}`);
  }

  console.log(`\napplied plan ${plan.taskId} (planner=${plan.planner}, ${plan.files.length} file(s))`);
}

try {
  main();
} catch (error: unknown) {
  if (error instanceof GuardrailError) {
    console.error(`\nAPPLY REFUSED\n${error.message}`);
  } else {
    console.error(`\nAPPLY FAILED\n${error instanceof Error ? error.message : String(error)}`);
  }
  process.exitCode = 1;
}
