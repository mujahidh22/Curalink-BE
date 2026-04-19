import cors from "cors"
import express from "express"

import { env } from "./config/env.js"
import chatRoutes from "./routes/chatRoutes.js"

export function createApp() {
  const app = express()
  const allowedOrigins = new Set([...env.clientOrigins, "http://127.0.0.1:5173"])

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true)
          return
        }

        callback(new Error("Origin not allowed by CORS"))
      }
    })
  )
  app.use(express.json({ limit: "1mb" }))

  app.get("/api/health", (_request, response) => {
    response.json({
      status: "ok",
      service: "curalink-server"
    })
  })

  app.use("/api/chat", chatRoutes)

  return app
}
