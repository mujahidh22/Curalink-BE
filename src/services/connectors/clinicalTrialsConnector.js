import { env } from "../../config/env.js"
import { collapseWhitespace, ensureArray, truncateText } from "../../utils/text.js"

function formatLocation(location) {
  return collapseWhitespace([location?.facility, location?.city, location?.state, location?.country].filter(Boolean).join(", "))
}

function formatContact(contact) {
  return collapseWhitespace([contact?.name, contact?.phone, contact?.email].filter(Boolean).join(" | "))
}

function mapClinicalTrial(study) {
  const protocol = study?.protocolSection ?? {}
  const identification = protocol?.identificationModule ?? {}
  const statusModule = protocol?.statusModule ?? {}
  const descriptionModule = protocol?.descriptionModule ?? {}
  const eligibilityModule = protocol?.eligibilityModule ?? {}
  const contactsLocationsModule = protocol?.contactsLocationsModule ?? {}

  const title = identification?.briefTitle || identification?.officialTitle
  const nctId = identification?.nctId
  const rawLocations =
    contactsLocationsModule?.locations ||
    contactsLocationsModule?.locationList?.location ||
    []

  const rawContacts =
    contactsLocationsModule?.centralContacts ||
    contactsLocationsModule?.centralContactList?.centralContact ||
    []

  const locations = ensureArray(rawLocations).map(formatLocation).filter(Boolean)
  const centralContacts = ensureArray(rawContacts).map(formatContact).filter(Boolean)
  const summary = collapseWhitespace(descriptionModule?.briefSummary || "")

  if (!title) {
    return null
  }

  return {
    id: nctId ? `trial:${nctId}` : `trial:${title.toLowerCase()}`,
    type: "trial",
    title: collapseWhitespace(title),
    source: "ClinicalTrials.gov",
    status: statusModule?.overallStatus || "UNKNOWN",
    eligibility: collapseWhitespace(eligibilityModule?.eligibilityCriteria || ""),
    locations,
    contactInformation: centralContacts,
    summary,
    year: Number.parseInt(statusModule?.startDateStruct?.date?.slice(0, 4) || "", 10) || null,
    url: nctId ? `https://clinicaltrials.gov/study/${nctId}` : null,
    snippet: truncateText(summary || eligibilityModule?.healthyVolunteers || title, 280)
  }
}

export async function fetchClinicalTrials({ disease, term, location }) {
  if (!disease && !term) {
    return []
  }

  const url = new URL("https://clinicaltrials.gov/api/v2/studies")

  if (disease) {
    url.searchParams.set("query.cond", disease)
  }

  if (term) {
    url.searchParams.set("query.term", term)
  }

  if (location) {
    url.searchParams.set("query.locn", location)
  }

  url.searchParams.set("pageSize", String(env.clinicalTrialsPageSize))
  url.searchParams.set("format", "json")

  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`ClinicalTrials.gov request failed with status ${response.status}`)
  }

  const data = await response.json()
  return ensureArray(data?.studies).map(mapClinicalTrial).filter(Boolean)
}
