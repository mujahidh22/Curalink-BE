import { randomUUID } from "node:crypto"

import { runResearchTurn } from "../services/retrievalPipelineService.js"

export async function submitChatQuery(request, response) {
  try {
    const { patientName, disease, intent, location, message } = request.body

    if (!disease?.trim() || !location?.trim()) {
      return response.status(400).json({
        error: "Disease and location are required for each search."
      })
    }

    const result = await runResearchTurn({
      patientName,
      disease,
      intent,
      location,
      message
    })

    return response.json({
      requestId: randomUUID(),
      context: result.context,
      candidateCounts: result.candidateCounts,
      diagnostics: result.diagnostics,
      searchPlan: result.searchPlan,
      answer: result.answer,
      evidence: result.evidence
    })
  } catch (error) {
    console.error("submitChatQuery failed:", error)

    return response.status(500).json({
      error: "Unable to complete the research request right now."
    })
  }
}

export async function getChatSession(_request, response) {
  return response.status(410).json({
    error: "Conversation memory is disabled. Each search is handled independently."
  })
}
