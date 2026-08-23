import type { Spec } from "./types.js";

/** Task ids become directory names, so keep the character set boring. */
const TASK_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,48}$/;

/** Splits a GitHub issue-form body into its `### Heading` sections. */
export function parseSections(body: string): Map<string, string> {
  const sections = new Map<string, string>();
  let heading: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (heading !== null) {
      sections.set(heading.trim().toLowerCase(), buffer.join("\n").trim());
    }
  };

  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    const match = /^###\s+(.+?)\s*$/.exec(line);
    if (match) {
      flush();
      heading = match[1]!;
      buffer = [];
    } else if (heading !== null) {
      buffer.push(line);
    }
  }
  flush();

  return sections;
}

/** Pulls `- item` / `* item` / `1. item` lines out of a section body. */
export function parseChecklist(section: string): string[] {
  return section
    .split("\n")
    .map((line) => /^\s*(?:[-*]|\d+\.)\s+(.*\S)\s*$/.exec(line)?.[1])
    .filter((item): item is string => Boolean(item))
    .map((item) => item.replace(/^\[[ xX]\]\s*/, ""));
}

export function parseSpec(input: {
  issueNumber: number;
  title: string;
  body: string;
}): Spec {
  const sections = parseSections(input.body);

  const taskId = sections.get("task id");
  if (!taskId) {
    throw new Error(
      "issue body has no `### Task ID` section — open the issue with the " +
        "`Agent task` template so the spec is machine-readable",
    );
  }
  if (!TASK_ID_PATTERN.test(taskId)) {
    throw new Error(
      `task id ${JSON.stringify(taskId)} is not lowercase-kebab-case ` +
        `(expected ${TASK_ID_PATTERN})`,
    );
  }

  const specification = sections.get("specification");
  if (!specification) {
    throw new Error("issue body has no `### Specification` section");
  }

  const acceptanceCriteria = parseChecklist(sections.get("acceptance criteria") ?? "");
  if (acceptanceCriteria.length === 0) {
    throw new Error(
      "issue body has no `### Acceptance criteria` list items — the gate " +
        "needs testable criteria, not prose",
    );
  }

  return {
    issueNumber: input.issueNumber,
    title: input.title,
    taskId,
    specification,
    acceptanceCriteria,
  };
}
