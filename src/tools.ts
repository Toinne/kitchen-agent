// The agent's tools: its hands and eyes in the repo.
import { defineTool } from "@microsoft/copilot-sdk";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { REPO, resolveInRepo, resolveWritable, toRepoPath } from "./repo.js";
import { runChecks } from "./checks.js";
import { log, short } from "./log.js";

const SKIP_DIRS = new Set(["node_modules", ".git", ".verify", "playwright-report", "test-results"]);
const MAX_FILE_CHARS = 20_000;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) walk(abs, out);
    else out.push(toRepoPath(abs));
  }
  return out;
}

// ---------------------------------------------------------------- Lab 1

export const readFileTool = defineTool<{ path: string }>("read_file", {
  description: "Read a text file from the repository. The path is relative to the repository root.",
  parameters: {
    type: "object",
    properties: { path: { type: "string", description: "e.g. src/billing/bill.ts" } },
    required: ["path"],
  },
  skipPermission: true,
  handler: async ({ path: relPath }) => {
    log("tool", `read_file ${relPath}`);
    const content = readFileSync(resolveInRepo(relPath), "utf8");
    return content.length > MAX_FILE_CHARS
      ? `${content.slice(0, MAX_FILE_CHARS)}\n… (truncated, ${content.length} characters in total)`
      : content;
  },
});

export const listFilesTool = defineTool<{ dir?: string }>("list_files", {
  description: "List the files in a folder of the repository (recursive). Omit dir for the whole repository.",
  parameters: {
    type: "object",
    properties: { dir: { type: "string", description: "Folder relative to the repository root, e.g. src" } },
  },
  skipPermission: true,
  handler: async ({ dir = "." }) => {
    log("tool", `list_files ${dir}`);
    return walk(resolveInRepo(dir)).slice(0, 300).join("\n");
  },
});

// ---------------------------------------------------------------- Lab 2

export const searchCodeTool = defineTool<{ pattern: string }>("search_code", {
  description: "Search the repository for a regular expression. Returns matching lines as file:line: text.",
  parameters: {
    type: "object",
    properties: { pattern: { type: "string", description: "JavaScript regular expression, case-insensitive" } },
    required: ["pattern"],
  },
  skipPermission: true,
  handler: async ({ pattern }) => {
    log("tool", `search_code /${pattern}/`);
    const re = new RegExp(pattern, "i");
    const hits: string[] = [];
    for (const file of walk(REPO)) {
      if (!/\.(ts|js|mjs|md|html|css|json)$/.test(file) || file.endsWith("package-lock.json")) continue;
      readFileSync(resolveInRepo(file), "utf8").split("\n").forEach((line, i) => {
        if (re.test(line)) hits.push(`${file}:${i + 1}: ${line.trim()}`);
      });
      if (hits.length >= 50) break;
    }
    return hits.length ? hits.slice(0, 50).join("\n") : "No matches.";
  },
});

export const writeFileTool = defineTool<{ path: string; content: string }>("write_file", {
  description: "Create or overwrite a file with the full new content. Only allowed under src/ and test/.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "Path relative to the repository root" },
      content: { type: "string", description: "The complete new file content" },
    },
    required: ["path", "content"],
  },
  skipPermission: true,
  handler: async ({ path: relPath, content }) => {
    try {
      const abs = resolveWritable(relPath);
      mkdirSync(path.dirname(abs), { recursive: true });
      writeFileSync(abs, content, "utf8");
      log("tool", `write_file ${relPath} (${content.length} characters)`);
      return `Wrote ${relPath}.`;
    } catch (err) {
      log("fail", `write_file refused: ${(err as Error).message}`);
      return `Refused: ${(err as Error).message}`;
    }
  },
});

export const runChecksTool = defineTool<Record<string, never>>("run_checks", {
  description: "Run lint, typecheck and all unit tests (npm run verify). Returns a short summary. Use it after every change.",
  parameters: { type: "object", properties: {} },
  skipPermission: true,
  handler: async () => {
    const result = runChecks();
    log("tool", `run_checks -> ${result.passed ? "PASS" : "FAIL"}`);
    return result.summary;
  },
});

// ---------------------------------------------------------------- Lab 3

export interface Triage {
  classification: "reproducible" | "already-fixed" | "needs-information" | "not-a-bug";
  summary: string;
  evidence: string;
}

/** Structured output through a tool: the agent reports its verdict by calling it. */
export function makeSubmitTriageTool(onSubmit: (triage: Triage) => void) {
  return defineTool<Triage>("submit_triage", {
    description: "Call exactly once, at the end, to report your conclusion about the bug report.",
    parameters: {
      type: "object",
      properties: {
        classification: { type: "string", enum: ["reproducible", "already-fixed", "needs-information", "not-a-bug"] },
        summary: { type: "string", description: "One or two sentences: what is wrong, or why nothing is." },
        evidence: { type: "string", description: "Test names, check output, file and line references." },
      },
      required: ["classification", "summary", "evidence"],
    },
    skipPermission: true,
    handler: async (triage) => {
      log("tool", `submit_triage ${triage.classification}: ${short(triage.summary)}`);
      onSubmit(triage);
      return "Recorded.";
    },
  });
}
