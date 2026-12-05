import { Router } from "express";
import multer from "multer";
import type { NextFunction, Request, Response } from "express";
import {
  createDocumentFromFile,
  createDocumentFromText,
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
router.post("/:id/documents/text", createDocumentFromText);

// multer reports failures via next(err); wrap so they keep the JSON error convention
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });
function uploadSingle(req: Request, res: Response, next: NextFunction) {
  upload.single("file")(req, res, (err) => {
    if (err) res.status(400).json({ error: err.message });
    else next();
  });
}
router.post("/:id/documents/file", uploadSingle, createDocumentFromFile);

// DELETE /api/documents/:id lives on its own mount in index.ts
export const documentsRouter = Router();
documentsRouter.delete("/:id", deleteDocument);

export default router;
