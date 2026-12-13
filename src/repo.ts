// Where the lab app lives, and which paths the agent may touch.
// Provided complete: you do not need to change this file until Lab 4.
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** The mise-en-place repo. Override with the MISE_REPO environment variable. */
export const REPO = path.resolve(process.env.MISE_REPO ?? path.join(here, "..", "..", "mise-en-place"));

/** The agent may only write inside these folders. */
export const WRITABLE_DIRS = ["src", "test"];

/** Resolve a repo-relative path and refuse anything outside the repo. */
export function resolveInRepo(relPath: string): string {
  const abs = path.resolve(REPO, relPath);
  if (abs !== REPO && !abs.startsWith(REPO + path.sep)) {
    throw new Error(`Path is outside the repository: ${relPath}`);
  }
  return abs;
}

/** Resolve a path the agent wants to write, and refuse anything outside WRITABLE_DIRS. */
export function resolveWritable(relPath: string): string {
  const abs = resolveInRepo(relPath);
  const allowed = WRITABLE_DIRS.some((dir) => abs.startsWith(path.join(REPO, dir) + path.sep));
  if (!allowed) {
    throw new Error(`Writing is only allowed in ${WRITABLE_DIRS.join("/, ")}/. Refused: ${relPath}`);
  }
  return abs;
}

export function toRepoPath(abs: string): string {
  return path.relative(REPO, abs).split(path.sep).join("/");
}
