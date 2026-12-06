import { defineConfig } from "prisma/config";

// CLI config (db push / migrate). The app client points at the same file via src/db.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? "file:./data/app.db",
  },
});
