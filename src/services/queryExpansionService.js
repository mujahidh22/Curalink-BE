import { collapseWhitespace, tokenize, uniqueValues } from "../utils/text.js"

export function buildSearchPlan({
  patientName,
  disease,
  intent,
  location,
  message
}) {
  const resolvedDisease = collapseWhitespace(disease || "")
  const resolvedIntent = collapseWhitespace(intent || message || "")
  const resolvedLocation = collapseWhitespace(location || "")
  const patientLabel = collapseWhitespace(patientName || "")

  const broadTopic = collapseWhitespace([resolvedIntent, resolvedDisease].filter(Boolean).join(" "))
  const publicationsBaseQuery = broadTopic || resolvedDisease || resolvedIntent

  const publicationQueries = uniqueValues([
    publicationsBaseQuery,
    collapseWhitespace(`${publicationsBaseQuery} treatment`),
    collapseWhitespace(`${publicationsBaseQuery} clinical trial`),
    collapseWhitespace(`${publicationsBaseQuery} review`)
  ])

  const trialTerm = collapseWhitespace([resolvedDisease, resolvedIntent].filter(Boolean).join(" "))

  return {
    resolvedContext: {
      patientName: patientLabel,
      disease: resolvedDisease,
      intent: resolvedIntent,
      location: resolvedLocation,
      conversationFocus:
        resolvedDisease && resolvedIntent
          ? `${resolvedIntent} in the context of ${resolvedDisease}`
          : resolvedDisease || resolvedIntent
    },
    keywords: uniqueValues([
      ...tokenize(resolvedDisease),
      ...tokenize(resolvedIntent)
    ]),
    publicationQueries: publicationQueries.filter(Boolean),
    trialQuery: {
      disease: resolvedDisease || resolvedIntent,
      term: trialTerm || resolvedIntent || resolvedDisease,
      location: resolvedLocation
    }
  }
}
