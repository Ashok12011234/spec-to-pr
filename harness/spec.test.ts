import { describe, expect, it } from "vitest";
import { parseChecklist, parseSections, parseSpec } from "./spec.js";

const body = [
  "### Task ID",
  "",
  "add-tax-row",
  "",
  "### Specification",
  "",
  "Add an 8.5% sales tax row to the invoice.",
  "",
  "### Acceptance criteria",
  "",
  "- [ ] `taxCents(INVOICE)` returns 14333",
  "- [x] the total becomes $1,829.58",
  "1. the tax row is visible in the browser",
  "",
].join("\n");

describe("parseSections", () => {
  it("keys sections by lowercased heading", () => {
    const sections = parseSections(body);
    expect([...sections.keys()]).toEqual(["task id", "specification", "acceptance criteria"]);
    expect(sections.get("task id")).toBe("add-tax-row");
  });

  it("tolerates CRLF line endings", () => {
    expect(parseSections("### Task ID\r\n\r\nfoo\r\n").get("task id")).toBe("foo");
  });

  it("returns an empty map for a body with no sections", () => {
    expect(parseSections("just some prose").size).toBe(0);
  });
});

describe("parseChecklist", () => {
  it("accepts dashes, asterisks and ordered items, and strips checkboxes", () => {
    expect(parseChecklist("- a\n* b\n1. c\n- [x] d\n\nnot an item")).toEqual(["a", "b", "c", "d"]);
  });
});

describe("parseSpec", () => {
  const input = { issueNumber: 1, title: "Add tax", body };

  it("builds a spec from a well-formed issue body", () => {
    expect(parseSpec(input)).toEqual({
      issueNumber: 1,
      title: "Add tax",
      taskId: "add-tax-row",
      specification: "Add an 8.5% sales tax row to the invoice.",
      acceptanceCriteria: [
        "`taxCents(INVOICE)` returns 14333",
        "the total becomes $1,829.58",
        "the tax row is visible in the browser",
      ],
    });
  });

  it("rejects a missing task id", () => {
    expect(() => parseSpec({ ...input, body: "### Specification\n\nx\n" })).toThrow(/Task ID/);
  });

  it.each(["Add Tax Row", "add tax row", "add/../row", "a"])(
    "rejects task id %s",
    (taskId) => {
      const withId = body.replace("add-tax-row", taskId);
      expect(() => parseSpec({ ...input, body: withId })).toThrow(/kebab-case/);
    },
  );

  it("rejects a spec with no acceptance criteria", () => {
    const prose = "### Task ID\n\nfoo\n\n### Specification\n\nx\n\n### Acceptance criteria\n\nmake it good\n";
    expect(() => parseSpec({ ...input, body: prose })).toThrow(/testable criteria/);
  });
});
