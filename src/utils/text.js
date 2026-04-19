export function ensureArray(value) {
  if (!value) {
    return []
  }

  return Array.isArray(value) ? value : [value]
}

export function collapseWhitespace(value = "") {
  return String(value).replace(/\s+/g, " ").trim()
}

export function extractText(value) {
  if (value === null || value === undefined) {
    return ""
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }

  if (Array.isArray(value)) {
    return value.map(extractText).filter(Boolean).join(" ")
  }

  if (typeof value === "object") {
    return Object.values(value).map(extractText).filter(Boolean).join(" ")
  }

  return ""
}

export function tokenize(value = "") {
  return collapseWhitespace(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2)
}

export function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))]
}

export function truncateText(value = "", maxLength = 280) {
  const normalized = collapseWhitespace(value)

  if (normalized.length <= maxLength) {
    return normalized
  }

  return `${normalized.slice(0, maxLength - 3)}...`
}
