import { XMLParser } from "fast-xml-parser"

import { env } from "../../config/env.js"
import { collapseWhitespace, ensureArray, extractText, truncateText, uniqueValues } from "../../utils/text.js"

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text"
})

const PUBMED_SEARCH_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
const PUBMED_FETCH_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"

function sleep(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

async function fetchPubMed(url, label, attempt = 0) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "curalink-prototype/0.1"
    }
  })

  if (response.status === 429 && attempt < 2) {
    await sleep(1200 * (attempt + 1))
    return fetchPubMed(url, label, attempt + 1)
  }

  if (!response.ok) {
    throw new Error(`${label} failed with status ${response.status}`)
  }

  return response
}

function appendPubMedIdentity(url) {
  url.searchParams.set("tool", env.pubMedTool)

  if (env.pubMedEmail) {
    url.searchParams.set("email", env.pubMedEmail)
  }

  if (env.pubMedApiKey) {
    url.searchParams.set("api_key", env.pubMedApiKey)
  }
}

function findPublicationYear(article) {
  const articleDate = ensureArray(article?.ArticleDate)
    .map((dateEntry) => extractText(dateEntry?.Year))
    .find((year) => /^\d{4}$/.test(year))

  const journalDate = extractText(article?.Journal?.JournalIssue?.PubDate?.Year)

  return Number.parseInt(articleDate || journalDate || "", 10) || null
}

function mapPubMedArticle(entry) {
  const citation = entry?.MedlineCitation ?? {}
  const article = citation.Article ?? {}
  const pmid = collapseWhitespace(citation?.PMID?.["#text"] || extractText(citation.PMID))
  const title = collapseWhitespace(extractText(article.ArticleTitle))
  const abstract = collapseWhitespace(
    ensureArray(article?.Abstract?.AbstractText).map((part) => extractText(part)).join(" ")
  )

  const authors = ensureArray(article?.AuthorList?.Author)
    .map((author) => {
      const collectiveName = collapseWhitespace(extractText(author?.CollectiveName))

      if (collectiveName) {
        return collectiveName
      }

      return collapseWhitespace([extractText(author?.ForeName), extractText(author?.LastName)].join(" "))
    })
    .filter(Boolean)

  const year = findPublicationYear(article)
  const journal = collapseWhitespace(extractText(article?.Journal?.Title))

  if (!title) {
    return null
  }

  return {
    id: pmid ? `pubmed:${pmid}` : `pubmed:${title.toLowerCase()}`,
    type: "publication",
    title,
    abstract,
    authors,
    year,
    source: "PubMed",
    url: pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : null,
    snippet: truncateText(abstract || journal || title, 280),
    journal
  }
}

async function searchPubMedIds(query, retMax) {
  const url = new URL(PUBMED_SEARCH_URL)
  url.searchParams.set("db", "pubmed")
  url.searchParams.set("term", query)
  url.searchParams.set("retmax", String(retMax))
  url.searchParams.set("sort", "pub+date")
  url.searchParams.set("retmode", "json")
  appendPubMedIdentity(url)

  const response = await fetchPubMed(url, "PubMed search")

  const data = await response.json()
  return data?.esearchresult?.idlist ?? []
}

async function fetchPubMedDetails(ids) {
  if (!ids.length) {
    return []
  }

  const url = new URL(PUBMED_FETCH_URL)
  url.searchParams.set("db", "pubmed")
  url.searchParams.set("id", ids.join(","))
  url.searchParams.set("retmode", "xml")
  appendPubMedIdentity(url)

  const response = await fetchPubMed(url, "PubMed fetch")

  const xml = await response.text()
  const parsed = parser.parse(xml)
  const articles = ensureArray(parsed?.PubmedArticleSet?.PubmedArticle)

  return articles.map(mapPubMedArticle).filter(Boolean)
}

export async function fetchPubMedPublications({ queries }) {
  const searchQueries = queries.slice(0, 3)
  const idBatches = await Promise.all(searchQueries.map((query) => searchPubMedIds(query, env.pubMedRetMax)))
  const uniqueIds = uniqueValues(idBatches.flat()).slice(0, 120)

  return fetchPubMedDetails(uniqueIds)
}
