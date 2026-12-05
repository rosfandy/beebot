// UI-first stub — plug the RAG pipeline in here later
export async function sendMessage(message: string): Promise<string> {
  if (!message) throw new Error("message is required");
  return `Echo: ${message}`;
}
