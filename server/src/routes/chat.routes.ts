import { Router } from "express";
import { sendMessage } from "../controllers/chat.controller";

const router = Router();

router.post("/", sendMessage);

export default router;
