import "dotenv/config"

const parseNumber = (value, fallback) => {
  const parsed = Number.parseInt(value ?? "", 10)
  return Number.isNaN(parsed) ? fallback : parsed
}

const parseBoolean = (value, fallback) => {
  if (value === undefined) {
    return fallback
  }

  return value === "true"
}

const parseClientOrigins = () => {
  const primary = process.env.CLIENT_URL ?? "http://localhost:5173"
  const extras = (process.env.CLIENT_URLS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
  return [...new Set([primary, ...extras])]
}

export const env = {
  port: parseNumber(process.env.PORT, 5000),
  clientUrl: process.env.CLIENT_URL ?? "http://localhost:5173",
  clientOrigins: parseClientOrigins(),
  mongoUri: process.env.MONGO_URI ?? "",
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434",
  ollamaModel: process.env.OLLAMA_MODEL ?? "qwen2.5:7b-instruct",
  ollamaApiKey: process.env.OLLAMA_API_KEY ?? "",
  useOllama: parseBoolean(process.env.USE_OLLAMA, true),
  openAlexMailto: process.env.OPENALEX_MAILTO ?? "",
  pubMedTool: process.env.PUBMED_TOOL ?? "curalink-prototype",
  pubMedEmail: process.env.PUBMED_EMAIL ?? "",
  pubMedApiKey: process.env.PUBMED_API_KEY ?? "",
  pubMedRetMax: parseNumber(process.env.PUBMED_RETMAX, 40),
  openAlexPerPage: parseNumber(process.env.OPENALEX_PER_PAGE, 50),
  clinicalTrialsPageSize: parseNumber(process.env.CLINICAL_TRIALS_PAGE_SIZE, 25)
}
