// No-Tools mode through the Messages API: one call, no system prompt, no tools.
// The app must be entirely contained in the answer.
import Anthropic from "@anthropic-ai/sdk";
import { saveAnswer } from "./answer.mjs";

const MAX_TOKENS = 128000;

export async function runNoTools({ entry, model, effort, outDir }) {
  const client = new Anthropic();

  // Server-side refusal fallbacks are deliberately off: a fallback would
  // answer with another model than the one the run is ranked for.
  const stream = client.messages.stream({
    model,
    max_tokens: MAX_TOKENS,
    messages: [{ role: "user", content: entry.prompt }],
    ...(effort ? { output_config: { effort } } : {}),
  });
  const message = await stream.finalMessage();

  const answer = message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  const saved = saveAnswer(answer, outDir);

  const warnings = [];
  if (message.stop_reason === "refusal") {
    warnings.push(`the model refused (category: ${message.stop_details?.category ?? "unknown"})`);
  }
  if (message.stop_reason === "max_tokens") {
    warnings.push(`the answer hit the ${MAX_TOKENS}-token limit and is truncated`);
  }

  return {
    model: message.model,
    auth: "api",
    stopReason: message.stop_reason,
    usage: message.usage,
    app: saved.app,
    warnings: [...warnings, ...saved.warnings],
  };
}
