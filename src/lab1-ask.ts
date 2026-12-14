// Lab 1: a first agent with read-only tools.
//   npm run lab1
//   npm run lab1 -- "Which files handle the kitchen queue?"
import { CopilotClient } from "@microsoft/copilot-sdk";
import { createAgent, TURN_TIMEOUT_MS } from "./agent.js";
import { listFilesTool, readFileTool } from "./tools.js";
import { REPO } from "./repo.js";
import { log } from "./log.js";

const question =
  process.argv.slice(2).join(" ") || "How is the bill total calculated in src/billing? Quote the code you read.";

const client = new CopilotClient({ mode: "coding-agent" });
try {
  log("info", `repo: ${REPO}`);
  const agent = await createAgent(
    client,
    [readFileTool, listFilesTool],
    "You answer questions about the repository. Read the code before you answer, and quote the lines you rely on. If you did not read it, say so.",
  );
  const answer = await agent.sendAndWait({ prompt: question }, TURN_TIMEOUT_MS);
  console.log(`\n${answer?.data.content ?? "(no answer)"}`);
} finally {
  await client.stop();
}
