/**
 * Planning stage. Turns an issue into a machine-checked plan on disk.
 *
 * Writes nothing into the working tree — that is `apply.ts`'s job, and keeping
 * the two apart is what lets the guardrails run between "the agent proposed
 * this" and "the repository changed".
 */
import fs from "node:fs";
import path from "node:path";
import { loadConfig } from "./config.js";
import { GuardrailError, assertPlanAllowed } from "./guardrails.js";
import { readIssue } from "./issue.js";
import { claudePlanner } from "./planners/claude.js";
import { stubPlanner } from "./planners/stub.js";
import { parseSpec } from "./spec.js";
import type { Plan } from "./types.js";

const arg = (name: string): string | undefined => {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
};

async function main(): Promise<void> {
  const config = loadConfig();

  const issueArg = arg("issue") ?? process.env.ISSUE_NUMBER;
  const issueNumber = Number(issueArg);
  if (!Number.isInteger(issueNumber) || issueNumber <= 0) {
    throw new Error("pass --issue <number> (or set ISSUE_NUMBER)");
  }

  const spec = parseSpec(readIssue({ issueNumber, specFile: arg("spec-file") }));
  const planner = config.mode === "claude" ? claudePlanner : stubPlanner;

  console.log(
    `planning ${spec.taskId} for issue #${spec.issueNumber} ` +
      `(planner=${planner.name}, attempt ${config.attempt}/${config.maxAttempts})`,
  );

  const result = await planner.plan(spec);
  const plan: Plan = { taskId: spec.taskId, planner: planner.name, ...result };

  // Validate before persisting: an out-of-bounds plan should never reach disk
  // in a form another job might pick up.
  assertPlanAllowed(plan.files, config);

  fs.mkdirSync(path.dirname(config.planPath), { recursive: true });
  fs.writeFileSync(config.planPath, `${JSON.stringify(plan, null, 2)}\n`);

  console.log(`\nplan accepted — ${plan.files.length} file(s):`);
  for (const file of plan.files) {
    console.log(`  ${file.path} (${Buffer.byteLength(file.contents, "utf8")} bytes)`);
  }
  console.log(`\nrationale: ${plan.rationale}`);
  console.log(`\nwrote ${config.planPath}`);
}

main().catch((error: unknown) => {
  if (error instanceof GuardrailError) {
    console.error(`\nPLAN REJECTED\n${error.message}`);
  } else {
    console.error(`\nPLAN FAILED\n${error instanceof Error ? error.message : String(error)}`);
  }
  process.exitCode = 1;
});
