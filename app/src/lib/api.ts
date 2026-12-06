export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export interface StreamHandlers {
  onSession: (id: number) => void;
  onSources: (sources: { document: string; chunk: number }[]) => void;
  onDelta: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

// Reads the custom SSE contract: event: session|sources|delta|done|error
export async function streamChat(
  kbId: number,
  message: string,
  sessionId: number | null,
  handlers: StreamHandlers
): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kbId, message, sessionId }),
    });
  } catch (err) {
    handlers.onError(err instanceof Error ? err.message : "Could not reach the server");
    return;
  }

  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    handlers.onError(body?.error ?? `Request failed (${res.status})`);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const handleBlock = (block: string) => {
    let event = "message";
    let data = "";
    for (const line of block.split("\n")) {
      if (line.startsWith("event: ")) event = line.slice(7);
      else if (line.startsWith("data: ")) data = line.slice(6);
    }
    if (!data) return;
    try {
      const parsed = JSON.parse(data);
      if (event === "session") handlers.onSession(parsed.id);
      else if (event === "sources") handlers.onSources(parsed);
      else if (event === "delta") handlers.onDelta(parsed);
      else if (event === "done") handlers.onDone();
      else if (event === "error") handlers.onError(String(parsed));
    } catch {
      // malformed frame — ignore
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sep: number;
      while ((sep = buffer.indexOf("\n\n")) !== -1) {
        handleBlock(buffer.slice(0, sep));
        buffer = buffer.slice(sep + 2);
      }
    }
    if (buffer.trim()) handleBlock(buffer);
    handlers.onDone();
  } catch (err) {
    handlers.onError(err instanceof Error ? err.message : "Stream failed mid-answer");
  }
}
