import { env } from "../../config/env.js"
import { collapseWhitespace, truncateText } from "../../utils/text.js"

function rebuildAbstract(abstractIndex) {
  if (!abstractIndex) {
    return ""
  }

  const words = []

  for (const [term, positions] of Object.entries(abstractIndex)) {
    positions.forEach((position) => {
      words[position] = term
    })
  }

  return collapseWhitespace(words.join(" "))
}

function mapOpenAlexResult(item) {
  const title = collapseWhitespace(item?.display_name)
  const abstract = rebuildAbstract(item?.abstract_inverted_index)
  const authors = (item?.authorships ?? [])
    .map((authorShip) => authorShip?.author?.display_name)
    .filter(Boolean)

  if (!title) {
    return null
  }

  return {
    id: item?.id || `openalex:${title.toLowerCase()}`,
    type: "publication",
    title,
    abstract,
    authors,
    year: item?.publication_year ?? null,
    source: "OpenAlex",
    url: item?.primary_location?.landing_page_url || item?.doi || item?.id || null,
    snippet: truncateText(abstract || title, 280),
    journal: item?.primary_location?.source?.display_name || ""
  }
}

async function fetchOpenAlexQuery(query, page) {
  const url = new URL("https://api.openalex.org/works")
  url.searchParams.set("search", query)
  url.searchParams.set("per-page", String(env.openAlexPerPage))
  url.searchParams.set("page", String(page))
  url.searchParams.set("sort", "relevance_score:desc")

  if (env.openAlexMailto) {
    url.searchParams.set("mailto", env.openAlexMailto)
  }

  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`OpenAlex request failed with status ${response.status}`)
  }

  const data = await response.json()
  return (data?.results ?? []).map(mapOpenAlexResult).filter(Boolean)
}

export async function fetchOpenAlexPublications({ queries }) {
  const requests = queries.slice(0, 2).flatMap((query) => [1, 2].map((page) => fetchOpenAlexQuery(query, page)))
  const resultSets = await Promise.all(requests)
  return resultSets.flat()
}

