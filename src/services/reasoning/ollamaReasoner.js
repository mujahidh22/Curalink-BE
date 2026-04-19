import { env } from "../../config/env.js"
import { truncateText } from "../../utils/text.js"

function normalizeOllamaBaseUrl(baseUrl) {
  const trimmed = (baseUrl || "").replace(/\/+$/, "")

  if (trimmed.endsWith("/api")) {
    return trimmed
  }

  return `${trimmed}/api`
}

function buildOllamaHeaders() {
  const headers = {
    "Content-Type": "application/json"
  }

  if (env.ollamaApiKey) {
    headers.Authorization = `Bearer ${env.ollamaApiKey}`
  }

  return headers
}

function isCloudOllamaHost(baseUrl) {
  return /ollama\.com/i.test(baseUrl || "")
}

function toEvidenceLines(items = []) {
  return items
    .map((item, index) => {
      const meta = [item.source, item.year, item.status].filter(Boolean).join(" | ")

      return `${index + 1}. ${item.title}\nMeta: ${meta}\nSnippet: ${truncateText(
        item.snippet || item.abstract || item.summary || "",
        320
      )}`
    })
    .join("\n\n")
}

function buildPrompt({ question, context, publications, trials }) {
  return `
You are a medical research assistant. Use only the provided evidence.
Do not invent facts, recommendations, statistics, or citations.
If evidence is limited, say that clearly.

Return valid JSON with this exact shape:
{
  "conditionOverview": "string",
  "researchInsights": ["string"],
  "clinicalTrials": ["string"],
  "followUpQuestions": ["string"],
  "caution": "string"
}

User question:
${question}

Resolved context:
${JSON.stringify(context, null, 2)}

Top publications:
${toEvidenceLines(publications)}

Top clinical trials:
${toEvidenceLines(trials)}
  `.trim()
}

function parseJsonResponse(payload) {
  try {
    return JSON.parse(payload)
  } catch (error) {
    const start = payload.indexOf("{")
    const end = payload.lastIndexOf("}")

    if (start !== -1 && end !== -1) {
      return JSON.parse(payload.slice(start, end + 1))
    }

    throw error
  }
}

function buildFallbackAnswer({ question, context, publications, trials }) {
  const researchInsights = publications.slice(0, 3).map((publication) => {
    const authors = publication.authors?.length ? publication.authors.slice(0, 3).join(", ") : "Unknown authors"
    return `${publication.title} (${publication.year || "year unavailable"}, ${publication.source}) highlights ${truncateText(
      publication.snippet || publication.abstract || "",
      180
    )} Authors: ${authors}.`
  })

  const clinicalTrials = trials.slice(0, 3).map((trial) => {
    const locations = trial.locations?.length ? trial.locations.slice(0, 2).join("; ") : "location not listed"
    return `${trial.title} is currently ${trial.status?.toLowerCase() || "listed"} with locations including ${locations}. Eligibility details should be reviewed directly in the study record.`
  })

  return {
    conditionOverview:
      context?.disease && context?.intent
        ? `This turn focuses on ${context.intent} in the setting of ${context.disease}. The summary below is based only on the retrieved publication and clinical trial evidence.`
        : `This summary addresses: ${question}. It is grounded in the retrieved evidence set only.`,
    researchInsights:
      researchInsights.length > 0
        ? researchInsights
        : ["The current retrieval pass did not return enough publication detail to support a confident literature summary."],
    clinicalTrials:
      clinicalTrials.length > 0
        ? clinicalTrials
        : ["No strong trial matches were found in the current retrieval pass, so the user should broaden the query or adjust location filters."],
    followUpQuestions: [
      `Do you want a focus on the latest treatments for ${context?.disease || "this condition"}?`,
      "Should I narrow the evidence to recent clinical trials only?",
      "Would you like a side-by-side comparison of the top studies?"
    ],
    caution:
      "This prototype is a research assistant, not a diagnostic system. Treatment decisions should be reviewed with a qualified clinician."
  }
}

export async function generateStructuredAnswer({ question, context, publications, trials }) {
  if (env.useOllama) {
    try {
      if (isCloudOllamaHost(env.ollamaBaseUrl) && !env.ollamaApiKey) {
        throw new Error("OLLAMA_API_KEY is required when using Ollama's cloud API.")
      }

      const response = await fetch(`${normalizeOllamaBaseUrl(env.ollamaBaseUrl)}/generate`, {
        method: "POST",
        headers: buildOllamaHeaders(),
        body: JSON.stringify({
          model: env.ollamaModel,
          prompt: buildPrompt({ question, context, publications, trials }),
          format: "json",
          stream: false,
          options: {
            temperature: 0.1
          }
        })
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => "")
        throw new Error(`Ollama request failed with status ${response.status}${errorText ? `: ${errorText}` : ""}`)
      }

      const data = await response.json()
      const parsed = parseJsonResponse(data?.response ?? "")

      return {
        ...parsed,
        modelUsed: env.ollamaModel
      }
    } catch (error) {
      console.warn("Falling back to deterministic response:", error.message)
    }
  }

  return {
    ...buildFallbackAnswer({ question, context, publications, trials }),
    modelUsed: "fallback"
  }
}
