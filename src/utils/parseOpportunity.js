const SCHOOL_TIMEZONE = 'America/Toronto'

const NON_TEACHER_PREFIXES = new Set([
  'coeducation',
  'coeduc',
  'implication',
  'arret',
  'carnaval',
  'soutien',
  'spectacle',
  'cycle',
  'projets',
  'projet',
  'comite',
])

const ENTITY_ELEMENT_MAP = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
  '&#8217;': '’',
  '&#8216;': '‘',
  '&#8211;': '–',
  '&#8212;': '—',
  '&#8230;': '…',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&rdquo;': '”',
  '&ldquo;': '“',
  '&nbsp;': ' ',
}

export function normalizeKey(value) {
  if (!value) return ''
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

function getTeacherKey(name) {
  const normalized = normalizeKey(name)
  if (!normalized) return ''
  if (normalized.startsWith('comite ')) return normalized
  return normalized.split(/[\s,]+/)[0]
}

export function decodeHtmlText(html) {
  if (!html) return ''
  let text = html.replace(/<[^>]+>/g, ' ')
  text = text.replace(/&[a-zA-Z0-9#]+;/g, (entity) => {
    if (ENTITY_ELEMENT_MAP[entity]) return ENTITY_ELEMENT_MAP[entity]
    const numMatch = entity.match(/^&#(\d+);$/)
    if (numMatch) return String.fromCodePoint(Number(numMatch[1]))
    const hexMatch = entity.match(/^&#x([0-9a-fA-F]+);$/)
    if (hexMatch) return String.fromCodePoint(parseInt(hexMatch[1], 16))
    return entity
  })
  return text.replace(/\s+/g, ' ').trim()
}

export function extractGroups(title) {
  if (!title) return []
  const matches = title.match(/(?<!\d)(\d{3})(?!\d)/g) || []
  return [...new Set(matches)].sort((a, b) => Number(a) - Number(b))
}

function extractCoTeacher(title) {
  if (!title) return ''
  const match = title.match(/\(([A-ZÀ-Ý][a-zà-ÿ]+(?:-[A-ZÀ-Ý][a-zà-ÿ]+)?)\)/)
  if (!match) return ''
  const candidate = match[1]
  if (NON_TEACHER_PREFIXES.has(normalizeKey(candidate))) return ''
  return candidate
}

function extractPrimaryTeacherFromTitle(title) {
  if (!title) return ''

  // Pattern A: "072- Caroline (Annabelle)- Coéducation", "671-Alexandra- Coéduc."
  const leadingGroupMatch = title.match(
    /^(?:\d{3}[\s\-–_,]+)+([A-ZÀ-Ý][a-zà-ÿ]+(?:-[A-ZÀ-Ý][a-zà-ÿ]+)?)(?=[\s\-–_,(]|$)/
  )
  if (leadingGroupMatch && !NON_TEACHER_PREFIXES.has(normalizeKey(leadingGroupMatch[1]))) {
    return leadingGroupMatch[1]
  }

  // Pattern B: "Amélie (471) TP", "Marie-Hélène (Annabelle)- 171-271", "Sheryle 172-272", "Mélyssa 371_Coéducation"
  const leadingNameMatch = title.match(
    /^([A-ZÀ-Ý][a-zà-ÿ]+(?:-[A-ZÀ-Ý][a-zà-ÿ]+)?)(?=[\s\-–_,(]+(?:\d{3}|[A-ZÀ-Ý][a-zà-ÿ]+(?:-[A-ZÀ-Ý][a-zà-ÿ]+)?\)))/
  )
  if (leadingNameMatch && !NON_TEACHER_PREFIXES.has(normalizeKey(leadingNameMatch[1]))) {
    return leadingNameMatch[1]
  }

  // Pattern C: "Coéducation 071 Élisabeth"
  const afterCategoryMatch = title.match(
    /\bco[eé]duc(?:ation|\.)?\s+(?:\d{3}\s+)?([A-ZÀ-Ý][a-zà-ÿ]+(?:-[A-ZÀ-Ý][a-zà-ÿ]+)?)\b/i
  )
  if (afterCategoryMatch && !NON_TEACHER_PREFIXES.has(normalizeKey(afterCategoryMatch[1]))) {
    return afterCategoryMatch[1]
  }

  return ''
}

export function getStartOfTodayUnix() {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SCHOOL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)

  const year = Number(parts.find((p) => p.type === 'year')?.value)
  const month = Number(parts.find((p) => p.type === 'month')?.value)
  const day = Number(parts.find((p) => p.type === 'day')?.value)

  // Compute the UTC offset for America/Toronto at noon on that date to avoid DST edge cases
  const noonUtc = Date.UTC(year, month - 1, day, 12, 0, 0)
  const tzParts = new Intl.DateTimeFormat('en-US', {
    timeZone: SCHOOL_TIMEZONE,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(noonUtc))

  const tzAsUtc = Date.UTC(
    Number(tzParts.find((p) => p.type === 'year')?.value),
    Number(tzParts.find((p) => p.type === 'month')?.value) - 1,
    Number(tzParts.find((p) => p.type === 'day')?.value),
    Number(tzParts.find((p) => p.type === 'hour')?.value) % 24,
    Number(tzParts.find((p) => p.type === 'minute')?.value),
    Number(tzParts.find((p) => p.type === 'second')?.value)
  )

  const offsetMs = noonUtc - tzAsUtc
  const startOfDayLocalAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0)
  return Math.floor((startOfDayLocalAsUtc + offsetMs) / 1000)
}

export function getDateKey(unixSeconds) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SCHOOL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(unixSeconds * 1000))
}

export function formatDateLabel(unixSeconds, locale = 'en-CA') {
  return new Intl.DateTimeFormat(locale, {
    timeZone: SCHOOL_TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(unixSeconds * 1000))
}

export function formatTimeRange(startUnix, endUnix, locale = 'en-CA') {
  const fmt = new Intl.DateTimeFormat(locale, {
    timeZone: SCHOOL_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const start = fmt.format(new Date(startUnix * 1000))
  if (!endUnix || endUnix <= startUnix) return start
  const end = fmt.format(new Date(endUnix * 1000))
  return `${start} – ${end}`
}

export function formatClockTime(date, locale = 'en-CA') {
  return new Intl.DateTimeFormat(locale, {
    timeZone: SCHOOL_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}

export function parseOpportunity(raw) {
  const details = raw.details || {}
  const title = decodeHtmlText(details.title || raw.title?.rendered || '')
  const description = decodeHtmlText(raw.content?.rendered || '')
  const contactName = (details.contact?.name || '').trim()
  const contactEmail = (details.contact?.email || '').trim()
  const categories = Array.isArray(details.categories) ? details.categories : []
  const categoryIds = Array.isArray(raw.volunteer_opp_category) ? raw.volunteer_opp_category : []

  const groups = extractGroups(title)
  const titleTeacher = extractPrimaryTeacherFromTitle(title)
  const coTeacher = extractCoTeacher(title)
  const primaryTeacher = titleTeacher || contactName || 'Unassigned'
  const primaryTeacherKey = getTeacherKey(primaryTeacher)

  const teacherEntries = new Map()
  if (primaryTeacher && primaryTeacher !== 'Unassigned') {
    teacherEntries.set(primaryTeacherKey, primaryTeacher)
  }

  let secondaryLabel = ''
  if (coTeacher) {
    const coKey = getTeacherKey(coTeacher)
    if (coKey && coKey !== primaryTeacherKey) {
      const display =
        contactName && getTeacherKey(contactName) === coKey ? contactName : coTeacher
      teacherEntries.set(coKey, display)
      secondaryLabel = display
    }
  } else if (contactName) {
    const contactKey = getTeacherKey(contactName)
    if (contactKey && contactKey !== primaryTeacherKey) {
      teacherEntries.set(contactKey, contactName)
      secondaryLabel = contactName
    }
  }

  const start = Number(details.start) || 0
  const end = Number(details.end) || 0
  const openSpots = Number(details.open_spots) || 0
  const limit = Number(details.limit) || 0

  const isCoeducation = categoryIds.includes(8) || categories.includes('Coéducation')
  const isImplication = categoryIds.includes(7) || categories.includes('Implication')

  return {
    id: raw.id,
    link: raw.link || '',
    title,
    description,
    start,
    end,
    dateKey: start ? getDateKey(start) : '',
    dateLabel: start ? formatDateLabel(start) : 'TBD',
    timeRange: start ? formatTimeRange(start, end) : 'TBD',
    groups,
    primaryTeacher,
    primaryTeacherKey,
    secondaryLabel,
    contactName,
    contactEmail,
    teacherKeys: [...teacherEntries.keys()],
    teacherEntries: [...teacherEntries.entries()],
    openSpots,
    limit,
    isTaken: openSpots <= 0,
    oneTime: Number(details.one_time) === 1,
    categories,
    categoryIds,
    isCoeducation,
    isImplication,
  }
}

export { SCHOOL_TIMEZONE }
