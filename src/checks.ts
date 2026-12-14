// Deterministic checks. No model involved: these decide whether work is done.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { REPO } from "./repo.js";

function sh(cmd: string, args: string[]): { code: number; out: string } {
  const r = spawnSync(cmd, args, { cwd: REPO, encoding: "utf8", shell: process.platform === "win32" && cmd === "npm", maxBuffer: 50 * 1024 * 1024 });
  return { code: r.status ?? 1, out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
}

/** Run `npm run verify` in the repo. Its output is already a short summary. */
export function runChecks(): { passed: boolean; summary: string } {
  const { code, out } = sh("npm", ["run", "verify", "--silent"]);
  return { passed: code === 0, summary: out.split("\n").slice(-40).join("\n") };
}

/** Files changed since the last commit, including new files. */
export function changedFiles(): string[] {
  const tracked = sh("git", ["diff", "--name-only", "HEAD"]).out.split("\n");
  const untracked = sh("git", ["ls-files", "--others", "--exclude-standard"]).out.split("\n");
  return [...new Set([...tracked, ...untracked])].filter(Boolean);
}

/**
 * Prove red -> green: with the source changes temporarily removed, the tests must FAIL.
 * If they pass without the fix, the agent's test reproduces nothing.
 */
export function proveRedGreen(): { ok: boolean; reason: string } {
  const files = changedFiles();
  const src = files.filter((f) => f.startsWith("src/"));
  const tests = files.filter((f) => f.startsWith("test/"));
  if (tests.length === 0) return { ok: false, reason: "No test was added or changed, so nothing proves the bug." };
  if (src.length === 0) return { ok: false, reason: "No source file was changed, so nothing was fixed." };

  const trackedSrc = src.filter((f) => sh("git", ["ls-files", "--error-unmatch", f]).code === 0);
  if (trackedSrc.length === 0) return { ok: false, reason: "Only new source files: cannot compare with the original code." };

  const stash = sh("git", ["stash", "push", "--", ...trackedSrc]);
  if (stash.code !== 0) return { ok: false, reason: `git stash failed: ${stash.out}` };
  try {
    const withoutFix = sh("npx", ["vitest", "run", ...tests]);
    if (withoutFix.code === 0) {
      return { ok: false, reason: `The changed tests (${tests.join(", ")}) also pass WITHOUT the fix: they do not reproduce the bug.` };
    }
    return { ok: true, reason: `Tests fail without the fix and pass with it (${tests.join(", ")}).` };
  } finally {
    sh("git", ["stash", "pop"]);
  }
}

/** Test files that existed before and now have lines removed or changed (compared with the last commit). */
export function editedTests(): string[] {
  const out = sh("git", ["diff", "--numstat", "HEAD", "--", "test"]).out;
  return out
    .split("\n")
    .map((line) => line.split("\t"))
    .filter(([, deleted, file]) => file && deleted !== "0")
    .map(([, , file]) => file);
}

/** Put files back as they are in the last commit. */
export function restoreFiles(files: string[]): void {
  if (files.length > 0) sh("git", ["checkout", "HEAD", "--", ...files]);
}

export function git(args: string[]): { code: number; out: string } {
  return sh("git", args);
}
