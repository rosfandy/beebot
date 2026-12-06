import type { Request, Response } from "express";
import { extname } from "node:path";
import { db } from "../db";
import {
  createKb as createKbSvc,
  deleteDocument as deleteDocumentSvc,
  deleteKb as deleteKbSvc,
  listDocuments as listDocumentsSvc,
  listKbs as listKbsSvc,
} from "../services/library.service";
import { createDocumentRow, ingestDocument, ingestFile } from "../services/ingestion.service";
import { uploadMedia, type MediaConfig } from "../services/media.service";
import { getSettings } from "../services/settings.service";

function sendError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : "Unexpected error";
  res.status(message.includes("not found") ? 404 : 400).json({ error: message });
}

// v1 allowlist (case-insensitive)
const ALLOWED_EXTENSIONS = [".md", ".txt", ".pdf"];

export async function listKbs(_req: Request, res: Response) {
  try {
    res.json(await listKbsSvc(db));
  } catch (err) {
    sendError(res, err);
  }
}

export async function createKb(req: Request, res: Response) {
  try {
    res.status(201).json(await createKbSvc(db, req.body?.name));
  } catch (err) {
    sendError(res, err);
  }
}

export async function deleteKb(req: Request, res: Response) {
  try {
    await deleteKbSvc(db, Number(req.params.id));
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
}

export async function listDocuments(req: Request, res: Response) {
  try {
    res.json(await listDocumentsSvc(db, Number(req.params.id)));
  } catch (err) {
    sendError(res, err);
  }
}

export async function deleteDocument(req: Request, res: Response) {
  try {
    await deleteDocumentSvc(db, Number(req.params.id));
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
}

export async function createDocumentFromText(req: Request, res: Response) {
  try {
    const text = typeof req.body?.text === "string" ? req.body.text : "";
    if (!text.trim()) return res.status(400).json({ error: "Text is required" });
    const doc = await createDocumentRow(db, Number(req.params.id), req.body?.name?.trim() || "Pasted text", "text");
    // respond immediately so the UI can show "processing"; ingestion continues detached
    res.status(201).json(doc);
    void ingestDocument(db, doc.id, text);
  } catch (err) {
    sendError(res, err);
  }
}

export async function createDocumentFromFile(req: Request, res: Response) {
  try {
    const file = (req as Request & { file?: Express.Multer.File }).file;
    if (!file) return res.status(400).json({ error: "File is required" });
    const ext = extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return res.status(400).json({ error: `Unsupported file type "${ext}" — allowed: ${ALLOWED_EXTENSIONS.join(", ")}` });
    }
    let sourceUrl: string | null = null;
    try {
      const s = await getSettings(db);
      const media: MediaConfig = { url: s.media_url, apiKey: s.media_api_key, field: s.media_field };
      sourceUrl = await uploadMedia(file.buffer, file.originalname, file.mimetype, media);
    } catch (err) {
      // third-party upload configured but failed — surface it, never a silent gap (R3)
      return res.status(400).json({ error: err instanceof Error ? err.message : "Media upload failed" });
    }
    const doc = await createDocumentRow(db, Number(req.params.id), file.originalname, "file", sourceUrl);
    // respond immediately so the UI can show "processing"; extraction+ingestion continue detached
    res.status(201).json(doc);
    void ingestFile(db, doc.id, file.buffer, ext);  } catch (err) {
    sendError(res, err);
  }
}
