import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Config } from "./config.js";
import type { PlannedFile } from "./types.js";

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const IGNORED_DIRS = new Set(["node_modules", ".git", ".harness", "test-results", "playwright-report"]);

function walk(dir: string, acc: string[]): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (entry.isFile()) acc.push(path.relative(repoRoot, full).split(path.sep).join("/"));
  }
  return acc;
}

/** Every file the agent is allowed to see and rewrite, sorted for a stable prompt prefix. */
export function readEditableFiles(config: Config): PlannedFile[] {
  return config.allowedPathPrefixes
    .flatMap((prefix) => walk(path.join(repoRoot, prefix), []))
    .filter((relative) => /\.(ts|tsx|js|json|css|html)$/.test(relative))
    .sort()
    .map((relative) => ({
      path: relative,
      contents: fs.readFileSync(path.join(repoRoot, relative), "utf8"),
    }));
}
