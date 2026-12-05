import { Router } from "express";
import { getSettings, listModels, updateSettings } from "../controllers/settings.controller";

const router = Router();

router.get("/", getSettings);
router.put("/", updateSettings);
router.get("/models", listModels);

export default router;
