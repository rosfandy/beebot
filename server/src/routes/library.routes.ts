import { Router } from "express";
import {
  createKb,
  deleteDocument,
  deleteKb,
  listDocuments,
  listKbs,
} from "../controllers/library.controller";

const router = Router();

router.get("/", listKbs);
router.post("/", createKb);
router.delete("/:id", deleteKb);
router.get("/:id/documents", listDocuments);

// DELETE /api/documents/:id lives on its own mount in index.ts
export const documentsRouter = Router();
documentsRouter.delete("/:id", deleteDocument);

export default router;
