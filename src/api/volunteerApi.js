import { getStartOfTodayUnix, parseOpportunity } from '../utils/parseOpportunity.js'

const API_BASE = 'https://coeur-a-coeur.cssmi.qc.ca/wp-json/wp/v2/volunteer_opp'

// 8 = Coéducation, 7 = Implication
const COEDUCATION_CATEGORY_ID = 8
const IMPLICATION_CATEGORY_ID = 7

/**
 * Fetch all volunteer opportunities starting from today (America/Toronto).
 * Fetches both Coéducation (8) and Implication (7) so toggling the
 * "Include Implication" checkbox is instant; Force Reload re-requests
 * with a cache-busting query param and `cache: 'no-store'`.
 */
export async function fetchUpcomingOpportunities({ forceReload = false, signal } = {}) {
  const startUnix = getStartOfTodayUnix()
  const perPage = 100
  const cacheBuster = forceReload ? String(Date.now()) : ''

  const allRaw = []
  let page = 1
  let totalPages = 1

  while (page <= totalPages) {
    const params = new URLSearchParams({
      per_page: String(perPage),
      page: String(page),
      start: String(startUnix),
      volunteer_opp_category: `${COEDUCATION_CATEGORY_ID},${IMPLICATION_CATEGORY_ID}`,
    })
    if (cacheBuster) {
      params.set('_', cacheBuster)
    }

    const response = await fetch(`${API_BASE}?${params.toString()}`, {
      method: 'GET',
      cache: forceReload ? 'no-store' : 'default',
      signal,
    })

    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status} (${response.statusText})`)
    }

    const pageItems = await response.json()
    if (Array.isArray(pageItems)) {
      allRaw.push(...pageItems)
    }

    const headerTotalPages = parseInt(response.headers.get('X-WP-TotalPages') || '1', 10)
    totalPages = Number.isNaN(headerTotalPages) || headerTotalPages < 1 ? 1 : headerTotalPages
    page += 1
  }

  return allRaw
    .map(parseOpportunity)
    .filter((item) => item.oneTime && item.start > 0)
    .sort((a, b) => a.start - b.start || a.title.localeCompare(b.title, 'fr-CA'))
}
