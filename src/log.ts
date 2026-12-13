// Small console logger. Seeing every tool call is how you learn to trust (or distrust) an agent.
const colours = { tool: "\x1b[36m", gate: "\x1b[35m", ok: "\x1b[32m", fail: "\x1b[31m", info: "\x1b[90m" };
const reset = "\x1b[0m";

export function log(kind: keyof typeof colours, message: string): void {
  console.log(`${colours[kind]}[${kind}]${reset} ${message}`);
}

export function short(value: unknown, max = 120): string {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
