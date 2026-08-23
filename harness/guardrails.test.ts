import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.js";
import { assertPlanAllowed, inspectPlan } from "./guardrails.js";
import type { PlannedFile } from "./types.js";

const config = loadConfig();
const file = (path: string, contents = "// ok\n"): PlannedFile => ({ path, contents });

describe("inspectPlan", () => {
  it("accepts a plan inside the allowlist", () => {
    expect(inspectPlan([file("src/invoice.ts"), file("tests/invoice.test.ts")], config)).toEqual([]);
  });

  it("rejects an empty plan", () => {
    expect(inspectPlan([], config)).toEqual([
      { path: "(plan)", reason: "plan proposes no files" },
    ]);
  });

  it.each([
    ["/etc/passwd", "absolute"],
    ["../../etc/passwd", "escapes"],
    ["src/../../secrets.ts", "escapes"],
    ["src\\invoice.ts", "backslashes"],
    ["./src/invoice.ts", "`.` segment"],
    ["src//invoice.ts", "`.` segment"],
    ["src/", "directory"],
  ])("rejects unsafe path %s", (path, fragment) => {
    const violations = inspectPlan([file(path)], config);
    expect(violations).toHaveLength(1);
    expect(violations[0]!.reason).toContain(fragment);
  });

  it.each([
    ".github/workflows/spec-to-pr.yml",
    "harness/guardrails.ts",
    "scripts/qa.sh",
  ])("refuses to let the agent rewrite its own judge: %s", (path) => {
    const violations = inspectPlan([file(path)], config);
    expect(violations).toHaveLength(1);
    expect(violations[0]!.reason).toContain("denied prefix");
  });

  it.each(["Dockerfile", "package.json", "package-lock.json", "playwright.config.ts"])(
    "rejects %s as outside the allowlist",
    (path) => {
      const violations = inspectPlan([file(path)], config);
      expect(violations).toHaveLength(1);
      expect(violations[0]!.reason).toContain("outside the allowlist");
    },
  );

  it("rejects a duplicated path", () => {
    const violations = inspectPlan([file("src/a.ts"), file("src/a.ts")], config);
    expect(violations).toHaveLength(1);
    expect(violations[0]!.reason).toContain("twice");
  });

  it("rejects a file over the byte ceiling", () => {
    const violations = inspectPlan([file("src/big.ts", "x".repeat(config.maxFileBytes + 1))], config);
    expect(violations).toHaveLength(1);
    expect(violations[0]!.reason).toContain("MAX_FILE_BYTES");
  });

  it("rejects a plan touching too many files", () => {
    const files = Array.from({ length: config.maxFiles + 1 }, (_, i) => file(`src/f${i}.ts`));
    expect(inspectPlan(files, config)).toContainEqual({
      path: "(plan)",
      reason: `plan touches ${files.length} files, limit is ${config.maxFiles}`,
    });
  });
});

describe("assertPlanAllowed", () => {
  it("is silent on a clean plan", () => {
    expect(() => assertPlanAllowed([file("src/invoice.ts")], config)).not.toThrow();
  });

  it("throws with every violation listed", () => {
    expect(() => assertPlanAllowed([file("Dockerfile"), file("../x.ts")], config)).toThrow(
      /2 guardrail violation/,
    );
  });
});
