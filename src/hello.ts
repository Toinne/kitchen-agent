// Setup check: can this laptop talk to GitHub Copilot through the SDK?
import { CopilotClient } from "@github/copilot-sdk";

const client = new CopilotClient();
try {
  const session = await client.createSession({
    ...(process.env.MODEL ? { model: process.env.MODEL } : {}),
    availableTools: [],
    onPermissionRequest: () => ({ kind: "reject" }),
  });
  const reply = await session.sendAndWait({ prompt: "Answer with one word: what is the capital of Belgium?" });
  console.log(reply?.data.content ?? "(no answer)");
  console.log("Setup OK: the Copilot SDK works on this laptop.");
} catch (err) {
  console.error("Setup failed:", (err as Error).message);
  console.error("See README.md > Troubleshooting.");
  process.exitCode = 1;
} finally {
  await client.stop();
}
