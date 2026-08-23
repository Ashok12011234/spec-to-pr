import fs from "node:fs";
import path from "node:path";
import { repoRoot } from "../repo.js";
import type { Planner, PlannedFile, Spec } from "../types.js";

const FIXTURES = path.join(repoRoot, "harness", "fixtures");

function collect(dir: string, base: string, acc: PlannedFile[]): PlannedFile[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(full, base, acc);
    else if (entry.isFile()) {
      acc.push({
        path: path.relative(base, full).split(path.sep).join("/"),
        contents: fs.readFileSync(full, "utf8"),
      });
    }
  }
  return acc;
}

/**
 * The deterministic planner. It resolves a task id to a recorded plan instead of
 * calling a model, so the pipeline can be demonstrated and regression-tested
 * with no API key, no network, and no variance between runs.
 *
 * It implements the same `Planner` interface as the Claude planner and returns
 * the same shape — nothing downstream of here knows or cares which one ran.
 */
export const stubPlanner: Planner = {
  name: "stub",

  async plan(spec: Spec) {
    const taskDir = path.join(FIXTURES, spec.taskId);
    const filesDir = path.join(taskDir, "files");

    if (!fs.existsSync(filesDir)) {
      const available = fs.existsSync(FIXTURES)
        ? fs.readdirSync(FIXTURES, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name)
        : [];
      throw new Error(
        `no recorded plan for task id ${JSON.stringify(spec.taskId)}.\n` +
          `Available fixtures: ${available.join(", ") || "(none)"}\n` +
          `Either use one of those task ids, or set AGENT_MODE=claude to plan for real.`,
      );
    }

    const rationalePath = path.join(taskDir, "rationale.md");
    const rationale = fs.existsSync(rationalePath)
      ? fs.readFileSync(rationalePath, "utf8").trim()
      : `Applied the recorded plan for \`${spec.taskId}\`.`;

    return { rationale, files: collect(filesDir, filesDir, []) };
  },
};
