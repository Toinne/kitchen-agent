// Creates a Copilot session that can ONLY use the tools we give it.
import { CopilotClient, type Tool } from "@microsoft/copilot-sdk";
import { log, short } from "./log.js";

export async function createAgent(client: CopilotClient, tools: Tool<any>[], instructions: string) {
  const session = await client.createSession({
    ...(process.env.MODEL ? { model: process.env.MODEL } : {}),
    tools: {
      definitions: tools,
      // Only our own tools: no built-in shell, no built-in file edits, no MCP servers.
      availableTools: ["custom:*"],
    },
    permissions: {
      // Anything that still asks for permission is refused, and we log it.
      onRequest: (request) => {
        log("fail", `permission refused: ${short(request)}`);
        return { kind: "reject", feedback: "Not allowed in this harness. Use the tools you were given." };
      },
    },
    systemMessage: { mode: "append", content: instructions },
  });

  session.on("assistant.message", (event) => {
    const text = event.data.content?.trim();
    if (text) log("info", short(text.replace(/\s+/g, " "), 200));
  });
  return session;
}

/** Agent turns take minutes, not seconds. */
export const TURN_TIMEOUT_MS = 15 * 60 * 1000;
