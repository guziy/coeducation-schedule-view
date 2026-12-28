<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { fetchUpcomingOpportunities } from './api/volunteerApi'
import { translations } from './i18n'
import {
  formatClockTime,
  formatDateLabel,
  formatTimeRange,
  getDateKey,
  normalizeKey,
} from './utils/parseOpportunity'

const SOURCE_PAGE_URL = 'https://coeur-a-coeur.cssmi.qc.ca/parents/benevolat/'
const GITHUB_ISSUES_URL = 'https://github.com/guziy/coeducation-schedule-view/issues'
const LANG_STORAGE_KEY = 'coed-schedule-lang'

function getInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY)
    if (saved === 'en' || saved === 'fr') return saved
  } catch {
    // ignore storage errors
  }
  const preferred =
    (Array.isArray(navigator.languages) && navigator.languages[0]) || navigator.language || ''
  return preferred.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

const lang = ref(getInitialLang())
const t = computed(() => translations[lang.value])

function setLang(next) {
  if (next !== 'en' && next !== 'fr') return
  lang.value = next
  try {
    localStorage.setItem(LANG_STORAGE_KEY, next)
  } catch {
    // ignore storage errors
  }
}

watch(
  lang,
  (next) => {
    document.documentElement.lang = next
    document.title = translations[next].pageTitle
  },
  { immediate: true }
)

const opportunities = ref([])
const loading = ref(false)
const reloading = ref(false)
const error = ref('')
const lastUpdated = ref(null)

const selectedTeacher = ref('')
const teacherQuery = ref('')
const teacherDropdownOpen = ref(false)
const activeTeacherIndex = ref(-1)
const teacherFieldRef = ref(null)
const selectedGroup = ref('')
const activityQuery = ref('')
const includeImplication = ref(false)
const availableOnly = ref(true)

let activeController = null

const todayKey = computed(() => getDateKey(Math.floor(Date.now() / 1000)))
const tomorrowKey = computed(() => getDateKey(Math.floor(Date.now() / 1000) + 86400))

async function loadData({ forceReload = false } = {}) {
  if (activeController) {
    activeController.abort()
  }
  activeController = new AbortController()

  if (forceReload || opportunities.value.length > 0) {
    reloading.value = true
  } else {
    loading.value = true
  }
  error.value = ''

  try {
    const items = await fetchUpcomingOpportunities({
      forceReload,
      signal: activeController.signal,
    })
    opportunities.value = items
    lastUpdated.value = new Date()
  } catch (err) {
    if (err.name === 'AbortError') return
    error.value = err.message || t.value.errorFallback
  } finally {
    loading.value = false
    reloading.value = false
  }
}

function forceReload() {
  loadData({ forceReload: true })
}

function clearFilters() {
  selectedTeacher.value = ''
  teacherQuery.value = ''
  teacherDropdownOpen.value = false
  activeTeacherIndex.value = -1
  selectedGroup.value = ''
  activityQuery.value = ''
  includeImplication.value = false
  availableOnly.value = true
}

function clearTeacherFilter() {
  selectedTeacher.value = ''
  teacherQuery.value = ''
  activeTeacherIndex.value = -1
}

function onTeacherInput(event) {
  teacherQuery.value = event.target.value
  selectedTeacher.value = ''
  teacherDropdownOpen.value = true
  activeTeacherIndex.value = -1
}

function selectTeacher(teacher) {
  selectedTeacher.value = teacher.key
  teacherQuery.value = teacher.label
  teacherDropdownOpen.value = false
  activeTeacherIndex.value = -1
}

function onTeacherKeydown(event) {
  const options = matchingTeacherOptions.value
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    teacherDropdownOpen.value = true
    if (options.length > 0) {
      activeTeacherIndex.value = (activeTeacherIndex.value + 1) % options.length
    }
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    teacherDropdownOpen.value = true
    if (options.length > 0) {
      activeTeacherIndex.value =
        activeTeacherIndex.value <= 0 ? options.length - 1 : activeTeacherIndex.value - 1
    }
  } else if (event.key === 'Enter') {
    if (teacherDropdownOpen.value && activeTeacherIndex.value >= 0 && options[activeTeacherIndex.value]) {
      event.preventDefault()
      selectTeacher(options[activeTeacherIndex.value])
    } else if (options.length === 1 && teacherQuery.value.trim()) {
      event.preventDefault()
      selectTeacher(options[0])
    }
  } else if (event.key === 'Escape') {
    teacherDropdownOpen.value = false
    activeTeacherIndex.value = -1
  }
}

function onDocumentPointerDown(event) {
  if (teacherFieldRef.value && !teacherFieldRef.value.contains(event.target)) {
    teacherDropdownOpen.value = false
    activeTeacherIndex.value = -1
  }
}

// Opportunities after applying the "Include Implication" category toggle
const categoryScopedOpportunities = computed(() => {
  if (includeImplication.value) {
    return opportunities.value.filter((item) => item.isCoeducation || item.isImplication)
  }
  return opportunities.value.filter((item) => item.isCoeducation)
})

const implicationCount = computed(
  () => opportunities.value.filter((item) => item.isImplication).length
)

const availableCount = computed(
  () => categoryScopedOpportunities.value.filter((item) => !item.isTaken).length
)

const teacherOptions = computed(() => {
  const map = new Map()
  for (const item of categoryScopedOpportunities.value) {
    for (const [key, label] of item.teacherEntries) {
      if (!key) continue
      const existing = map.get(key)
      // Prefer longer / accented display name (e.g. "Élisabeth Pépin" over "Élisabeth" or "Noémie" over "Noemie")
      if (!existing) {
        map.set(key, label)
      } else {
        const hasAccents = /[^\x00-\x7F]/.test(label)
        const existingHasAccents = /[^\x00-\x7F]/.test(existing)
        if ((hasAccents && !existingHasAccents) || (hasAccents === existingHasAccents && label.length > existing.length)) {
          map.set(key, label)
        }
      }
    }
  }
  return [...map.entries()]
    .map(([key, label]) => ({ key, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr-CA'))
})

const matchingTeacherOptions = computed(() => {
  const q = normalizeKey(teacherQuery.value)
  if (!q) return teacherOptions.value
  return teacherOptions.value.filter(
    (teacher) => normalizeKey(teacher.label).includes(q) || teacher.key.includes(q)
  )
})

const groupOptions = computed(() => {
  const groups = new Set()
  let hasSchoolWide = false
  for (const item of categoryScopedOpportunities.value) {
    if (item.groups.length === 0) {
      hasSchoolWide = true
    } else {
      for (const g of item.groups) groups.add(g)
    }
  }
  const sorted = [...groups].sort((a, b) => Number(a) - Number(b))
  const options = sorted.map((g) => ({ value: g, label: g }))
  if (hasSchoolWide) {
    options.push({ value: '__none__', label: t.value.schoolWide })
  }
  return options
})

const filteredOpportunities = computed(() => {
  const q = normalizeKey(teacherQuery.value)
  const activityTerms = normalizeKey(activityQuery.value).split(' ').filter(Boolean)
  return categoryScopedOpportunities.value.filter((item) => {
    if (selectedTeacher.value) {
      if (!item.teacherKeys.includes(selectedTeacher.value)) return false
    } else if (q) {
      const matchesTeacher =
        item.teacherKeys.some((key) => key.includes(q)) ||
        item.teacherEntries.some(([, label]) => normalizeKey(label).includes(q)) ||
        normalizeKey(item.contactName).includes(q)
      if (!matchesTeacher) return false
    }
    if (selectedGroup.value) {
      if (selectedGroup.value === '__none__') {
        if (item.groups.length > 0) return false
      } else if (!item.groups.includes(selectedGroup.value)) {
        return false
      }
    }
    if (activityTerms.length > 0) {
      const haystack = normalizeKey(`${item.title} ${item.description}`)
      if (!activityTerms.every((term) => haystack.includes(term))) {
        return false
      }
    }
    if (availableOnly.value && item.isTaken) {
      return false
    }
    return true
  })
})

const stats = computed(() => {
  const total = filteredOpportunities.value.length
  const available = filteredOpportunities.value.filter((i) => !i.isTaken).length
  const openSpots = filteredOpportunities.value.reduce(
    (sum, i) => sum + Math.max(0, i.openSpots),
    0
  )
  return { total, available, openSpots }
})

const hasActiveFilters = computed(
  () =>
    Boolean(
      selectedTeacher.value ||
        teacherQuery.value.trim() ||
        selectedGroup.value ||
        activityQuery.value.trim() ||
        includeImplication.value ||
        !availableOnly.value
    )
)

const lastUpdatedLabel = computed(() => {
  if (!lastUpdated.value) return ''
  return formatClockTime(lastUpdated.value, t.value.locale)
})

function rowDateLabel(item) {
  return item.start ? formatDateLabel(item.start, t.value.locale) : t.value.tbd
}

function rowTimeRange(item) {
  return item.start ? formatTimeRange(item.start, item.end, t.value.locale) : t.value.tbd
}

function teacherDisplay(item) {
  return item.primaryTeacher === 'Unassigned' ? t.value.unassigned : item.primaryTeacher
}

function relativeDayTag(dateKey) {
  if (dateKey === todayKey.value) return t.value.today
  if (dateKey === tomorrowKey.value) return t.value.tomorrow
  return ''
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  loadData({ forceReload: false })
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  if (activeController) {
    activeController.abort()
  }
})
</script>

<template>
  <div class="page">
    <header class="header">
      <div class="header-text">
        <h1>{{ t.title }}</h1>
        <p class="subtitle">
          {{ t.subtitlePrefix }}
          <a :href="SOURCE_PAGE_URL" target="_blank" rel="noopener noreferrer">
            {{ t.schoolName }}
          </a>
          <span class="subtitle-sep" aria-hidden="true">·</span>
          <a
            :href="GITHUB_ISSUES_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="header-github-link"
          >
            <svg
              class="icon-github"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
              />
            </svg>
            {{ t.feedbackShort }}
          </a>
        </p>
      </div>

      <div class="header-actions">
        <div class="lang-switch" role="group" :aria-label="t.langAria">
          <button
            type="button"
            class="lang-btn"
            :class="{ active: lang === 'en' }"
            :aria-pressed="lang === 'en'"
            @click="setLang('en')"
          >
            EN
          </button>
          <button
            type="button"
            class="lang-btn"
            :class="{ active: lang === 'fr' }"
            :aria-pressed="lang === 'fr'"
            @click="setLang('fr')"
          >
            FR
          </button>
        </div>
        <span v-if="lastUpdatedLabel" class="updated-at">
          {{ t.updatedAt(lastUpdatedLabel) }}
        </span>
        <button
          type="button"
          class="btn-reload"
          :disabled="loading || reloading"
          @click="forceReload"
          :title="t.forceReloadTitle"
        >
          <svg
            class="icon-refresh"
            :class="{ spinning: loading || reloading }"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
          {{ reloading ? t.reloading : t.forceReload }}
        </button>
      </div>
    </header>

    <section class="filters-card" :aria-label="t.filtersAria">
      <div ref="teacherFieldRef" class="filter-field teacher-combobox">
        <label for="teacher-filter">{{ t.teacher }}</label>
        <div class="input-wrap">
          <input
            id="teacher-filter"
            type="text"
            autocomplete="off"
            role="combobox"
            aria-autocomplete="list"
            :aria-expanded="teacherDropdownOpen"
            aria-controls="teacher-listbox"
            :aria-activedescendant="
              activeTeacherIndex >= 0 && matchingTeacherOptions[activeTeacherIndex]
                ? `teacher-option-${activeTeacherIndex}`
                : undefined
            "
            :value="teacherQuery"
            :placeholder="t.teacherPlaceholder"
            @input="onTeacherInput"
            @focus="teacherDropdownOpen = true"
            @keydown="onTeacherKeydown"
          />
          <button
            v-if="teacherQuery"
            type="button"
            class="btn-input-clear"
            :aria-label="t.clearTeacher"
            :title="t.clearTeacher"
            @click="clearTeacherFilter"
          >
            ×
          </button>
        </div>

        <ul
          v-if="teacherDropdownOpen"
          id="teacher-listbox"
          class="combobox-dropdown"
          role="listbox"
        >
          <li
            v-if="matchingTeacherOptions.length === 0"
            class="combobox-empty"
            role="presentation"
          >
            {{ t.noTeachersMatch }}
          </li>
          <li
            v-for="(teacher, idx) in matchingTeacherOptions"
            :id="`teacher-option-${idx}`"
            :key="teacher.key"
            role="option"
            class="combobox-option"
            :class="{
              active: idx === activeTeacherIndex,
              selected: teacher.key === selectedTeacher,
            }"
            :aria-selected="teacher.key === selectedTeacher"
            @mousedown.prevent="selectTeacher(teacher)"
            @mouseenter="activeTeacherIndex = idx"
          >
            {{ teacher.label }}
          </li>
        </ul>
      </div>

      <div class="filter-field">
        <label for="group-filter">{{ t.group }}</label>
        <select id="group-filter" v-model="selectedGroup">
          <option value="">{{ t.allGroups }}</option>
          <option v-for="g in groupOptions" :key="g.value" :value="g.value">
            {{ g.label }}
          </option>
        </select>
      </div>

      <div class="filter-field">
        <label for="activity-filter">{{ t.activity }}</label>
        <div class="input-wrap">
          <input
            id="activity-filter"
            v-model="activityQuery"
            type="text"
            autocomplete="off"
            :placeholder="t.activityPlaceholder"
          />
          <button
            v-if="activityQuery"
            type="button"
            class="btn-input-clear"
            :aria-label="t.clearActivity"
            :title="t.clearActivity"
            @click="activityQuery = ''"
          >
            ×
          </button>
        </div>
      </div>

      <label class="checkbox-field" for="include-implication">
        <input
          id="include-implication"
          v-model="includeImplication"
          type="checkbox"
        />
        <span>
          {{ t.includeImplication }}
          <span class="checkbox-count">({{ implicationCount }})</span>
        </span>
      </label>

      <label class="checkbox-field" for="available-only">
        <input
          id="available-only"
          v-model="availableOnly"
          type="checkbox"
        />
        <span>
          {{ t.availableOnly }}
          <span class="checkbox-count">({{ availableCount }})</span>
        </span>
      </label>

      <button
        v-if="hasActiveFilters"
        type="button"
        class="btn-clear"
        @click="clearFilters"
      >
        {{ t.clearFilters }}
      </button>
    </section>

    <div v-if="error" class="alert-error" role="alert">
      <span>{{ t.errorPrefix }} {{ error }}</span>
      <button type="button" class="btn-retry" @click="forceReload">{{ t.retry }}</button>
    </div>

    <div v-if="!loading && !error" class="stats-row">
      <span class="stat-pill">
        <strong>{{ stats.total }}</strong>
        {{ t.slot(stats.total) }}
      </span>
      <span class="stat-pill stat-available">
        <strong>{{ stats.available }}</strong>
        {{ t.available }}
      </span>
      <span class="stat-pill">
        <strong>{{ stats.openSpots }}</strong>
        {{ t.openSpot(stats.openSpots) }}
      </span>
    </div>

    <section class="table-card" aria-live="polite">
      <div v-if="loading" class="state-box">
        <div class="spinner" aria-hidden="true"></div>
        <p>{{ t.loading }}</p>
      </div>

      <div v-else-if="filteredOpportunities.length === 0 && !error" class="state-box">
        <p class="empty-title">{{ t.emptyTitle }}</p>
        <p class="empty-subtitle">
          {{ t.emptySubtitle }}
        </p>
      </div>

      <template v-else-if="filteredOpportunities.length > 0">
      <div class="table-scroll">
        <table class="schedule-table">
          <thead>
            <tr>
              <th>{{ t.colDateTime }}</th>
              <th>{{ t.colGroup }}</th>
              <th>{{ t.colTeacher }}</th>
              <th>{{ t.colActivity }}</th>
              <th class="col-spots">{{ t.colSpots }}</th>
              <th class="col-action">{{ t.colAction }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in filteredOpportunities"
              :key="item.id"
              :class="{ 'row-taken': item.isTaken }"
            >
              <td class="cell-date">
                <span class="cell-date-label">{{ rowDateLabel(item) }}</span>
                <span class="cell-time-inline">{{ rowTimeRange(item) }}</span>
                <span v-if="relativeDayTag(item.dateKey)" class="tag-day">
                  {{ relativeDayTag(item.dateKey) }}
                </span>
              </td>
              <td class="cell-group">
                <template v-if="item.groups.length > 0">
                  <span v-for="g in item.groups" :key="g" class="group-badge">
                    {{ g }}
                  </span>
                </template>
                <span v-else class="muted">—</span>
              </td>
              <td class="cell-teacher">
                <div class="teacher-primary">{{ teacherDisplay(item) }}</div>
                <div v-if="item.secondaryLabel" class="teacher-secondary">
                  {{ t.via(item.secondaryLabel) }}
                </div>
              </td>
              <td class="cell-activity">
                <div class="activity-title">
                  {{ item.title }}
                  <span v-if="item.isImplication" class="badge-implication">
                    {{ t.implicationBadge }}
                  </span>
                </div>
                <div v-if="item.description" class="activity-desc">
                  {{ item.description }}
                </div>
              </td>
              <td class="col-spots">
                <span
                  class="spots-badge"
                  :class="item.isTaken ? 'spots-full' : 'spots-open'"
                >
                  <template v-if="item.isTaken">{{ t.full }}</template>
                  <template v-else>{{ item.openSpots }} / {{ item.limit }}</template>
                </span>
              </td>
              <td class="col-action">
                <a
                  v-if="!item.isTaken"
                  :href="item.link"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn-volunteer btn-open"
                >
                  {{ t.volunteer }}
                </a>
                <button
                  v-else
                  type="button"
                  disabled
                  class="btn-volunteer btn-taken"
                  :title="t.takenTitle"
                >
                  {{ t.volunteer }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <ul class="schedule-cards">
        <li
          v-for="item in filteredOpportunities"
          :key="item.id"
          class="slot-card"
          :class="{ 'slot-taken': item.isTaken }"
        >
          <div class="slot-top">
            <div class="slot-when">
              <span class="slot-date">{{ rowDateLabel(item) }}</span>
              <span class="slot-time">{{ rowTimeRange(item) }}</span>
              <span v-if="relativeDayTag(item.dateKey)" class="tag-day">
                {{ relativeDayTag(item.dateKey) }}
              </span>
            </div>
            <span
              class="spots-badge"
              :class="item.isTaken ? 'spots-full' : 'spots-open'"
            >
              <template v-if="item.isTaken">{{ t.full }}</template>
              <template v-else>{{ item.openSpots }} / {{ item.limit }}</template>
            </span>
          </div>

          <div class="activity-title">
            {{ item.title }}
            <span v-if="item.isImplication" class="badge-implication">
              {{ t.implicationBadge }}
            </span>
          </div>
          <div v-if="item.description" class="activity-desc">
            {{ item.description }}
          </div>

          <div class="slot-meta">
            <div class="slot-who">
              <span class="teacher-primary">{{ teacherDisplay(item) }}</span>
              <span v-if="item.secondaryLabel" class="teacher-secondary slot-via">
                {{ t.via(item.secondaryLabel) }}
              </span>
            </div>
            <div v-if="item.groups.length > 0" class="slot-groups">
              <span v-for="g in item.groups" :key="g" class="group-badge">{{ g }}</span>
            </div>
          </div>

          <a
            v-if="!item.isTaken"
            :href="item.link"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-volunteer btn-open"
          >
            {{ t.volunteer }}
          </a>
          <button
            v-else
            type="button"
            disabled
            class="btn-volunteer btn-taken"
            :title="t.takenTitle"
          >
            {{ t.volunteer }}
          </button>
        </li>
      </ul>
      </template>
    </section>

    <footer class="footer">
      <p>
        {{ t.footerBefore }} <strong>{{ t.volunteer }}</strong> {{ t.footerAfter }}
      </p>
      <p class="footer-feedback">
        {{ t.feedbackText }}
        <a :href="GITHUB_ISSUES_URL" target="_blank" rel="noopener noreferrer">
          {{ t.feedbackLink }}
        </a>
      </p>
    </footer>
  </div>
</template>
