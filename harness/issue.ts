import { execFileSync } from "node:child_process";
import fs from "node:fs";

export type RawIssue = { issueNumber: number; title: string; body: string };

/**
 * Reads an issue from GitHub via the `gh` CLI, or from a local markdown file so
 * the whole pipeline can be exercised offline.
 *
 * A local file uses the first `# heading` as the title and the rest as the body.
 */
export function readIssue(options: { issueNumber: number; specFile?: string }): RawIssue {
  if (options.specFile) {
    const raw = fs.readFileSync(options.specFile, "utf8");
    const titleMatch = /^#\s+(.+)$/m.exec(raw);
    return {
      issueNumber: options.issueNumber,
      title: titleMatch?.[1]?.trim() ?? `local spec ${options.specFile}`,
      body: titleMatch ? raw.slice(raw.indexOf("\n", raw.indexOf(titleMatch[0])) + 1) : raw,
    };
  }

  const args = ["issue", "view", String(options.issueNumber), "--json", "number,title,body"];
  const repo = process.env.GITHUB_REPOSITORY;
  if (repo) args.push("--repo", repo);

  const stdout = execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  const parsed = JSON.parse(stdout) as { number?: number; title?: string; body?: string };
  if (typeof parsed.number !== "number" || typeof parsed.body !== "string") {
    throw new Error(`unexpected \`gh issue view\` payload: ${stdout.slice(0, 200)}`);
  }
  return { issueNumber: parsed.number, title: parsed.title ?? "", body: parsed.body };
}
