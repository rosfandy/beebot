import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { embedMany } from "ai";

// Ollama's OpenAI-compatible endpoint — no API key needed
const provider = createOpenAICompatible({
  name: "ollama",
  // 127.0.0.1, not localhost: another process can claim [::]:11434 and swallow IPv6 traffic
  baseURL: `${process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434"}/v1`,
});

// Single seam that talks to Ollama embeddings — tests mock this boundary
export async function embedTexts(texts: string[], model: string): Promise<number[][]> {
  const { embeddings } = await embedMany({
    model: provider.textEmbeddingModel(model),
    values: texts,
  });
  return embeddings;
}
