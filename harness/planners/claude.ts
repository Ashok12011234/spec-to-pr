import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { loadConfig } from "../config.js";
import { readEditableFiles } from "../repo.js";
import type { Planner, Spec } from "../types.js";

const PlanSchema = z.object({
  rationale: z
    .string()
    .describe("Two or three sentences: what you changed and why it satisfies the spec."),
  files: z
    .array(
      z.object({
        path: z.string().describe("Repository-relative POSIX path, e.g. src/invoice.ts"),
        contents: z.string().describe("The COMPLETE new contents of the file."),
      }),
    )
    .describe("Every file to create or replace, with full contents."),
});

/** USD per million tokens. Keep in sync with the pricing page before trusting a ceiling. */
const PRICING: Record<string, { input: number; output: number }> = {
  "claude-opus-5": { input: 5, output: 25 },
  "claude-opus-4-8": { input: 5, output: 25 },
  "claude-sonnet-5": { input: 3, output: 15 },
  "claude-haiku-4-5": { input: 1, output: 5 },
  "claude-fable-5": { input: 10, output: 50 },
};

const SYSTEM = `You are the planning stage of an automated spec-to-PR pipeline.

You receive a specification and the current contents of every file you are
allowed to change. You return the complete new contents of the files you want
to write. You do not run commands, and you never see the test results — a
sandboxed QA gate runs after you, and if it fails your work is rejected.

Rules:
- Return FULL file contents, not diffs or fragments. Anything you omit is lost.
- Only touch paths that were given to you. Anything else is rejected outright.
- Derive tests directly from the acceptance criteria and include them in your
  plan. A change without a test that pins the stated behaviour is incomplete.
- Match the surrounding style: integer cents in the domain, explicit rounding,
  data-testid hooks for browser assertions.
- Do not weaken, delete, or skip an existing test to make your change pass.`;

const renderPrompt = (spec: Spec, files: { path: string; contents: string }[]): string =>
  [
    `# Task ${spec.taskId} (issue #${spec.issueNumber}): ${spec.title}`,
    "",
    "## Specification",
    spec.specification,
    "",
    "## Acceptance criteria",
    ...spec.acceptanceCriteria.map((criterion) => `- ${criterion}`),
    "",
    "## Files you may rewrite",
    ...files.map((file) => `### ${file.path}\n\`\`\`ts\n${file.contents}\n\`\`\``),
  ].join("\n");

/**
 * The real planner. Same interface as the stub, guarded by a projected-cost
 * check that runs BEFORE any billable request, so a runaway prompt is refused
 * rather than discovered on the invoice.
 */
export const claudePlanner: Planner = {
  name: "claude",

  async plan(spec: Spec) {
    const config = loadConfig();
    const price = PRICING[config.model];
    if (!price) {
      throw new Error(
        `no pricing entry for model ${JSON.stringify(config.model)} — ` +
          `add one to harness/planners/claude.ts so the cost ceiling can be enforced`,
      );
    }

    const client = new Anthropic();
    const editable = readEditableFiles(config);
    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: renderPrompt(spec, editable) },
    ];

    const { input_tokens: inputTokens } = await client.messages.countTokens({
      model: config.model,
      system: SYSTEM,
      messages,
    });

    const projectedUsd =
      (inputTokens / 1e6) * price.input + (config.maxOutputTokens / 1e6) * price.output;
    if (projectedUsd > config.maxCostUsd) {
      throw new Error(
        `refusing to send request: worst-case cost $${projectedUsd.toFixed(4)} ` +
          `(${inputTokens.toLocaleString("en-US")} input tokens + ` +
          `${config.maxOutputTokens.toLocaleString("en-US")} output tokens) ` +
          `exceeds MAX_COST_USD=$${config.maxCostUsd.toFixed(2)}`,
      );
    }
    console.log(
      `[claude] ${inputTokens.toLocaleString("en-US")} input tokens, ` +
        `worst case $${projectedUsd.toFixed(4)} of $${config.maxCostUsd.toFixed(2)} ceiling`,
    );

    const response = await client.messages.parse({
      model: config.model,
      max_tokens: config.maxOutputTokens,
      thinking: { type: "adaptive" },
      output_config: { effort: "high", format: zodOutputFormat(PlanSchema) },
      system: SYSTEM,
      messages,
    });

    // A refusal is a hard stop, not something to route around. Falling back to
    // another model here would make the pipeline non-deterministic, which is
    // the one property it exists to guarantee.
    if (response.stop_reason === "refusal") {
      throw new Error(
        `model refused to plan this spec (category: ${response.stop_details?.category ?? "unknown"})`,
      );
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error(
        `plan was truncated at MAX_OUTPUT_TOKENS=${config.maxOutputTokens} — ` +
          `raise the ceiling or narrow the spec`,
      );
    }

    const parsed = response.parsed_output;
    if (!parsed) throw new Error("model returned no parseable plan");

    const costUsd =
      (response.usage.input_tokens / 1e6) * price.input +
      (response.usage.output_tokens / 1e6) * price.output;
    console.log(`[claude] actual spend $${costUsd.toFixed(4)}`);

    return {
      rationale: parsed.rationale,
      files: parsed.files,
      usage: {
        model: config.model,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        costUsd,
      },
    };
  },
};
