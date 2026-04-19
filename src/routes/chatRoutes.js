import { Router } from "express"

import { getChatSession, submitChatQuery } from "../controllers/chatController.js"

const router = Router()

router.post("/query", submitChatQuery)
router.get("/:sessionId", getChatSession)

export default router

