import type { Request, Response } from "express";
import { db } from "../db";
import {
  getSettings as getSettingsSvc,
  updateSettings as updateSettingsSvc,
} from "../services/settings.service";

export async function getSettings(_req: Request, res: Response) {
  try {
    res.json(await getSettingsSvc(db));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Unexpected error" });
  }
}

export async function updateSettings(req: Request, res: Response) {
  try {
    res.json(await updateSettingsSvc(db, req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Unexpected error" });
  }
}
