import type { Config } from "./config.js";
import type { PlannedFile } from "./types.js";

export type Violation = {
  path: string;
  reason: string;
};

export class GuardrailError extends Error {
  constructor(readonly violations: Violation[]) {
    super(
      `plan rejected by ${violations.length} guardrail violation(s):\n` +
        violations.map((v) => `  - ${v.path}: ${v.reason}`).join("\n"),
    );
    this.name = "GuardrailError";
  }
}

const isUnsafePath = (candidate: string): string | null => {
  if (candidate.trim() !== candidate) return "path has leading or trailing whitespace";
  if (candidate === "") return "path is empty";
  if (candidate.startsWith("/")) return "path is absolute";
  if (/^[a-zA-Z]:/.test(candidate)) return "path is a Windows drive path";
  if (candidate.includes("\\")) return "path uses backslashes; use POSIX separators";
  if (candidate.includes("\0")) return "path contains a NUL byte";
  if (candidate.endsWith("/")) return "path is a directory, not a file";

  const segments = candidate.split("/");
  if (segments.some((segment) => segment === "..")) return "path escapes the repository";
  if (segments.some((segment) => segment === "." || segment === "")) {
    return "path has an empty or `.` segment";
  }
  return null;
};

/**
 * Returns every reason this plan must not be written to disk.
 *
 * Allowlist-based: a path that matches nothing is rejected, so adding a new
 * top-level directory to the repo does not silently widen what the agent may
 * touch.
 */
export function inspectPlan(files: PlannedFile[], config: Config): Violation[] {
  const violations: Violation[] = [];

  if (files.length === 0) {
    violations.push({ path: "(plan)", reason: "plan proposes no files" });
  }
  if (files.length > config.maxFiles) {
    violations.push({
      path: "(plan)",
      reason: `plan touches ${files.length} files, limit is ${config.maxFiles}`,
    });
  }

  const seen = new Set<string>();
  for (const file of files) {
    const unsafe = isUnsafePath(file.path);
    if (unsafe) {
      violations.push({ path: file.path, reason: unsafe });
      continue;
    }

    if (seen.has(file.path)) {
      violations.push({ path: file.path, reason: "path appears twice in one plan" });
    }
    seen.add(file.path);

    const denied = config.deniedPathPrefixes.find((prefix) => file.path.startsWith(prefix));
    if (denied) {
      violations.push({
        path: file.path,
        reason: `writes under denied prefix ${JSON.stringify(denied)} — ` +
          `the agent may not modify the harness that judges it`,
      });
      continue;
    }

    if (!config.allowedPathPrefixes.some((prefix) => file.path.startsWith(prefix))) {
      violations.push({
        path: file.path,
        reason: `outside the allowlist (${config.allowedPathPrefixes.join(", ")})`,
      });
      continue;
    }

    const bytes = Buffer.byteLength(file.contents, "utf8");
    if (bytes > config.maxFileBytes) {
      violations.push({
        path: file.path,
        reason: `${bytes} bytes exceeds MAX_FILE_BYTES=${config.maxFileBytes}`,
      });
    }
  }

  return violations;
}

export function assertPlanAllowed(files: PlannedFile[], config: Config): void {
  const violations = inspectPlan(files, config);
  if (violations.length > 0) throw new GuardrailError(violations);
}
