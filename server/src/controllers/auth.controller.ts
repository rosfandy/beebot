import { Request, Response } from "express";
import * as authService from "../services/auth.service";

function errorStatus(message: string): number {
  if (message.includes("required")) return 400;
  if (message.includes("already")) return 409;
  return 401;
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body ?? {};
    const user = await authService.login(email, password);
    res.json({ user });
  } catch (err) {
    res.status(errorStatus((err as Error).message)).json({ error: (err as Error).message });
  }
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { email, password, name } = req.body ?? {};
    const user = await authService.register(email, password, name);
    res.status(201).json({ user });
  } catch (err) {
    res.status(errorStatus((err as Error).message)).json({ error: (err as Error).message });
  }
}
