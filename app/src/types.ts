export type Screen = "chat" | "library" | "settings";

export interface Kb {
  id: number;
  name: string;
  created_at: string;
  document_count: number;
}

export interface DocumentRow {
  id: number;
  kb_id: number;
  name: string;
  kind: "file" | "text";
  status: "processing" | "ready" | "failed";
  error: string | null;
  source_url?: string | null;
  created_at: string;
}

export interface Source {
  document: string;
  chunk: number;
}

export interface Session {
  id: number;
  title: string;
  kb_id: number | null;
  created_at: string;
}

export interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  error?: string;
}
