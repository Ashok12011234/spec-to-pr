/**
 * Every guardrail is a config value with a conservative default, so the safe
 * behaviour is what you get when nobody sets anything.
 */

export type AgentMode = "stub" | "claude";

export type Config = {
  mode: AgentMode;
  /** Hard ceiling on planning attempts per issue. 1 = no retry-on-red, ever. */
  maxAttempts: number;
  attempt: number;
  /** A planned file must sit under one of these prefixes. Fail closed. */
  allowedPathPrefixes: string[];
  /**
   * Redundant with the allowlist today, and deliberately so: if someone widens
   * the allowlist later, the agent still cannot touch the harness that judges it.
   */
  deniedPathPrefixes: string[];
  maxFiles: number;
  maxFileBytes: number;
  model: string;
  maxOutputTokens: number;
  /** Refuse to send the request at all if the projected spend exceeds this. */
  maxCostUsd: number;
  planPath: string;
};

const int = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number, got ${JSON.stringify(raw)}`);
  }
  return parsed;
};

const list = (name: string, fallback: string[]): string[] => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return raw.split(",").map((entry) => entry.trim()).filter(Boolean);
};

export function loadConfig(): Config {
  const rawMode = (process.env.AGENT_MODE ?? "stub").toLowerCase();
  if (rawMode !== "stub" && rawMode !== "claude") {
    throw new Error(`AGENT_MODE must be "stub" or "claude", got ${JSON.stringify(rawMode)}`);
  }

  const maxAttempts = int("MAX_ATTEMPTS", 1);
  const attempt = int("ATTEMPT", 1);
  if (attempt > maxAttempts) {
    throw new Error(
      `attempt ${attempt} exceeds MAX_ATTEMPTS=${maxAttempts}. ` +
        `The pipeline does not retry a failed QA gate — fix the spec and open a new run.`,
    );
  }

  return {
    mode: rawMode,
    maxAttempts,
    attempt,
    allowedPathPrefixes: list("ALLOWED_PATH_PREFIXES", ["src/", "tests/", "e2e/"]),
    deniedPathPrefixes: list("DENIED_PATH_PREFIXES", [
      ".git/",
      ".github/",
      "harness/",
      "scripts/",
      "node_modules/",
    ]),
    maxFiles: int("MAX_FILES", 12),
    maxFileBytes: int("MAX_FILE_BYTES", 64 * 1024),
    model: process.env.AGENT_MODEL ?? "claude-opus-5",
    maxOutputTokens: int("MAX_OUTPUT_TOKENS", 16_000),
    maxCostUsd: Number(process.env.MAX_COST_USD ?? "0.50"),
    planPath: process.env.PLAN_PATH ?? ".harness/plan.json",
  };
}
