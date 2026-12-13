// Offline setup check: no model, no Copilot requests. Checks the repo, the guards and the checks.
//   npm run selftest
import { existsSync } from "node:fs";
import path from "node:path";
import { REPO, resolveInRepo, resolveWritable } from "./repo.js";
import { changedFiles, git, runChecks } from "./checks.js";
import { log } from "./log.js";

let failures = 0;
function check(name: string, fn: () => boolean | string) {
  try {
    const result = fn();
    if (result === true) log("ok", name);
    else {
      failures++;
      log("fail", `${name}${typeof result === "string" ? `: ${result}` : ""}`);
    }
  } catch (err) {
    failures++;
    log("fail", `${name}: ${(err as Error).message}`);
  }
}
function refuses(fn: () => unknown): boolean {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
}

log("info", `repo: ${REPO}`);
check("mise-en-place repo found", () => existsSync(path.join(REPO, "package.json")) || `set MISE_REPO to its folder`);
check("it is a git repository", () => git(["rev-parse", "--is-inside-work-tree"]).out === "true");
check("on a branch with the feature map (session-2-start)", () =>
  existsSync(path.join(REPO, "docs", "feature-map.md")) || "run: git switch session-2-start (in mise-en-place)");
check("no uncommitted changes", () => changedFiles().length === 0 || changedFiles().join(", "));
check("reading outside the repo is refused", () => refuses(() => resolveInRepo("../secrets.txt")));
check("writing package.json is refused", () => refuses(() => resolveWritable("package.json")));
check("writing src/ is allowed", () => !refuses(() => resolveWritable("src/billing/bill.ts")));
check("npm run verify passes", () => {
  const r = runChecks();
  return r.passed || r.summary;
});

if (failures) {
  console.log(`\n${failures} check(s) failed. See README.md > Troubleshooting.`);
  process.exitCode = 1;
} else {
  console.log("\nAll offline checks passed. Next: npm run hello (uses Copilot).");
}
