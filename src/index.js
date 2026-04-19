import { connectDatabase } from "./config/db.js"
import { env } from "./config/env.js"
import { createApp } from "./app.js"

async function bootstrap() {
  await connectDatabase()

  const app = createApp()

  app.listen(env.port, () => {
    console.info(`Curalink server listening on port ${env.port}`)
  })
}

bootstrap()
