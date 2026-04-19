import { tokenize, uniqueValues } from "../../utils/text.js"

const SOURCE_CREDIBILITY = {
  PubMed: 1,
  OpenAlex: 0.82,
  "ClinicalTrials.gov": 1
}

const TRIAL_STATUS_BOOST = {
  RECRUITING: 0.2,
  COMPLETED: 0.15,
  ACTIVE_NOT_RECRUITING: 0.1
}

function keywordCoverage(text, keywords) {
  if (!keywords.length) {
    return 0
  }

  const textTokens = new Set(tokenize(text))
  const matches = keywords.filter((keyword) => textTokens.has(keyword)).length
  return matches / keywords.length
}

function recencyScore(year) {
  if (!year) {
    return 0.2
  }

  const currentYear = new Date().getFullYear()
  const age = Math.max(0, currentYear - year)

  if (age <= 1) return 1
  if (age <= 3) return 0.8
  if (age <= 5) return 0.6
  if (age <= 8) return 0.4

  return 0.2
}

function locationScore(item, preferredLocation) {
  if (!preferredLocation) {
    return 0
  }

  const normalizedLocation = preferredLocation.toLowerCase()
  const haystack = `${item.locations?.join(" ")} ${item.location ?? ""}`.toLowerCase()
  return haystack.includes(normalizedLocation) ? 0.15 : 0
}

function scorePublication(item, contextKeywords) {
  const relevance = keywordCoverage(`${item.title} ${item.abstract} ${item.snippet}`, contextKeywords)
  const credibility = SOURCE_CREDIBILITY[item.source] ?? 0.5
  const recency = recencyScore(item.year)

  return Number((relevance * 0.55 + recency * 0.2 + credibility * 0.25).toFixed(3))
}

function scoreTrial(item, contextKeywords, preferredLocation) {
  const relevance = keywordCoverage(`${item.title} ${item.summary} ${item.eligibility}`, contextKeywords)
  const credibility = SOURCE_CREDIBILITY[item.source] ?? 0.5
  const recency = recencyScore(item.year)
  const statusBoost = TRIAL_STATUS_BOOST[item.status] ?? 0.05
  const geoBoost = locationScore(item, preferredLocation)

  return Number((relevance * 0.45 + recency * 0.15 + credibility * 0.25 + statusBoost + geoBoost).toFixed(3))
}

export function rankEvidence({ publications, trials, context, limitPublications = 6, limitTrials = 4 }) {
  const contextKeywords = uniqueValues([
    ...tokenize(context?.disease),
    ...tokenize(context?.intent),
    ...tokenize(context?.conversationFocus)
  ])

  const rankedPublications = publications
    .map((item) => ({
      ...item,
      score: scorePublication(item, contextKeywords)
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, limitPublications)

  const rankedTrials = trials
    .map((item) => ({
      ...item,
      score: scoreTrial(item, contextKeywords, context?.location)
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, limitTrials)

  return {
    publications: rankedPublications,
    trials: rankedTrials
  }
}

