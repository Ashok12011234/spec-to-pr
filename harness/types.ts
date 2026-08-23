/** A file the agent proposes to write, as full contents (never a fuzzy diff). */
export type PlannedFile = {
  path: string;
  contents: string;
};

export type Plan = {
  taskId: string;
  planner: "stub" | "claude";
  rationale: string;
  files: PlannedFile[];
  /** Populated in claude mode only. */
  usage?: PlanUsage;
};

export type PlanUsage = {
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
};

export type Spec = {
  issueNumber: number;
  title: string;
  taskId: string;
  specification: string;
  acceptanceCriteria: string[];
};

export interface Planner {
  readonly name: "stub" | "claude";
  plan(spec: Spec): Promise<Omit<Plan, "taskId" | "planner">>;
}
