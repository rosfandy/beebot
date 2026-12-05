import type { Request, Response } from "express";
import { db } from "../db";
import {
  createKb as createKbSvc,
  deleteDocument as deleteDocumentSvc,
  deleteKb as deleteKbSvc,
  listDocuments as listDocumentsSvc,
  listKbs as listKbsSvc,
} from "../services/library.service";

function sendError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : "Unexpected error";
  res.status(message.includes("not found") ? 404 : 400).json({ error: message });
}

export async function listKbs(_req: Request, res: Response) {
  try {
    res.json(listKbsSvc(db));
  } catch (err) {
    sendError(res, err);
  }
}

export async function createKb(req: Request, res: Response) {
  try {
    res.status(201).json(createKbSvc(db, req.body?.name));
  } catch (err) {
    sendError(res, err);
  }
}

export async function deleteKb(req: Request, res: Response) {
  try {
    deleteKbSvc(db, Number(req.params.id));
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
}

export async function listDocuments(req: Request, res: Response) {
  try {
    res.json(listDocumentsSvc(db, Number(req.params.id)));
  } catch (err) {
    sendError(res, err);
  }
}

export async function deleteDocument(req: Request, res: Response) {
  try {
    deleteDocumentSvc(db, Number(req.params.id));
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
}
