// Proxies Ollama's installed-models list. Degrades with an actionable message if Ollama is down.

function ollamaBase(): string {
  return process.env.OLLAMA_BASE_URL?.trim() || "http://localhost:11434";
}

export async function listModels(): Promise<string[]> {
  let res: Response;
  try {
    res = await fetch(`${ollamaBase()}/api/tags`);
  } catch {
    throw new Error("Ollama is not reachable — is it running? (ollama serve)");
  }
  if (!res.ok) throw new Error(`Ollama returned ${res.status} listing models`);
  const body = (await res.json()) as { models?: { name: string }[] };
  return (body.models ?? []).map((m) => m.name).sort();
}
