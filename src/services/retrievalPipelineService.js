import { fetchClinicalTrials } from "./connectors/clinicalTrialsConnector.js"
import { fetchOpenAlexPublications } from "./connectors/openAlexConnector.js"
import { fetchPubMedPublications } from "./connectors/pubmedConnector.js"
import { buildSearchPlan } from "./queryExpansionService.js"
import { rankEvidence } from "./ranking/reRanker.js"
import { generateStructuredAnswer } from "./reasoning/ollamaReasoner.js"

function publicationKey(item) {
  return (item.title || "").toLowerCase().replace(/\W+/g, " ").trim()
}

function dedupePublications(items) {
  const chosen = new Map()

  items.forEach((item) => {
    const key = publicationKey(item)

    if (!key) {
      return
    }

    const current = chosen.get(key)

    if (!current) {
      chosen.set(key, item)
      return
    }

    if (item.source === "PubMed" && current.source !== "PubMed") {
      chosen.set(key, item)
    }
  })

  return [...chosen.values()]
}

function unwrapSettledResult(label, result, diagnostics) {
  if (result.status === "fulfilled") {
    diagnostics.push({
      source: label,
      ok: true,
      count: result.value.length
    })

    return result.value
  }

  const message = result.reason?.message ?? String(result.reason)
  console.warn(`Connector failed (${label}):`, message)
  diagnostics.push({
    source: label,
    ok: false,
    count: 0,
    message
  })

  return []
}

export async function runResearchTurn(payload) {
  const searchPlan = buildSearchPlan(payload)
  const question = payload.message || payload.intent || payload.disease
  const diagnostics = []

  const [pubMedResult, openAlexResult, trialsResult] = await Promise.allSettled([
    fetchPubMedPublications({ queries: searchPlan.publicationQueries }),
    fetchOpenAlexPublications({ queries: searchPlan.publicationQueries }),
    fetchClinicalTrials(searchPlan.trialQuery)
  ])

  const publications = dedupePublications([
    ...unwrapSettledResult("PubMed", pubMedResult, diagnostics),
    ...unwrapSettledResult("OpenAlex", openAlexResult, diagnostics)
  ])

  const trials = unwrapSettledResult("ClinicalTrials.gov", trialsResult, diagnostics)
  const rankedEvidence = rankEvidence({
    publications,
    trials,
    context: searchPlan.resolvedContext
  })

  const structuredAnswer = await generateStructuredAnswer({
    question,
    context: searchPlan.resolvedContext,
    publications: rankedEvidence.publications,
    trials: rankedEvidence.trials
  })

  return {
    searchPlan,
    context: searchPlan.resolvedContext,
    candidateCounts: {
      publications: publications.length,
      trials: trials.length
    },
    diagnostics,
    evidence: rankedEvidence,
    answer: structuredAnswer
  }
}
