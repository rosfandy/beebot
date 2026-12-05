import { db, hashPassword, verifyPassword } from "../db";

export interface User {
  id: number;
  email: string;
  name: string;
}

interface UserRow {
  id: number;
  email: string;
  name: string;
  password_hash: string;
}

export async function login(email: string, password: string): Promise<User> {
  if (!email || !password) {
    throw new Error("Email and password are required");
  }
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase()) as UserRow | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new Error("Invalid email or password");
  }
  return { id: row.id, email: row.email, name: row.name };
}

export async function register(email: string, password: string, name: string): Promise<User> {
  if (!email || !password || !name) {
    throw new Error("Name, email and password are required");
  }
  const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
  if (exists) {
    throw new Error("Email already registered");
  }
  const info = db
    .prepare("INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)")
    .run(email.toLowerCase(), name, hashPassword(password));
  return { id: Number(info.lastInsertRowid), email: email.toLowerCase(), name };
}
