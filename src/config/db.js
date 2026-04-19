import mongoose from "mongoose"

import { env } from "./env.js"

export async function connectDatabase() {
  if (!env.mongoUri) {
    console.warn("MONGO_URI is not configured. Session persistence is disabled.")
    return false
  }

  if (mongoose.connection.readyState === 1) {
    return true
  }

  try {
    await mongoose.connect(env.mongoUri)
    console.info("MongoDB connected")
    return true
  } catch (error) {
    console.error("MongoDB connection failed:", error.message)
    return false
  }
}

