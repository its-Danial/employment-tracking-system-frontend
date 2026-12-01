<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { type AuditLogsQuery, auditQueries } from '@/api/services/audit-services'
import { teamQueries } from '@/api/services/team-services'
import AppCard from '@/components/AppCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import InitialsAvatar from '@/components/InitialsAvatar.vue'
import PageHeader from '@/components/PageHeader.vue'
import ListPagination from '@/components/list/ListPagination.vue'
import { formatDateTime, formatDayHeading, formatTime, toApiDate } from '@/lib/utils'
import { AUDIT_ACTION, AUDIT_SUBJECT, type AuditAction } from '@/shared/audit'
import type { AuditLogEntry } from '@/shared/entities'
import { PERMISSIONS } from '@/shared/permissions'
import type { UUID } from '@/shared/utils'
import { useUserStore } from '@/stores/user'
import { RouteName } from '@/types/router'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

/** Kept in the address, so the Team page and a candidate can link straight to their entries */
const URL_FILTERS = ['userUuid', 'subjectUuid', 'action'] as const

function filtersFromUrl(): Pick<AuditLogsQuery, (typeof URL_FILTERS)[number]> {
  const text = (key: string) =>
    typeof route.query[key] === 'string' ? route.query[key] : undefined
  const action = text('action') as AuditAction | undefined
  return {
    userUuid: text('userUuid') as UUID | undefined,
    subjectUuid: text('subjectUuid') as UUID | undefined,
    action: action && Object.values(AUDIT_ACTION).includes(action) ? action : undefined,
  }
}

const filters = ref<AuditLogsQuery>({ page: 1, perPage: 50, ...filtersFromUrl() })
watch(
  () => JSON.stringify({ ...filters.value, page: undefined }),
  () => (filters.value.page = 1)
)
watch(
  () => URL_FILTERS.map((key) => filters.value[key]).join(),
  () => {
    if (route.name !== RouteName.ActivityLog) return
    const query = Object.fromEntries(
      URL_FILTERS.filter((key) => filters.value[key]).map((key) => [key, filters.value[key]])
    )
    router.replace({ query })
  }
)

// A date range picker gives [from, to], to is null until the second day is picked
const dateRange = ref<(Date | null)[] | null>(null)
watch(dateRange, (range) => {
  const [from, to] = range ?? []
  filters.value = {
    ...filters.value,
    from: from ? toApiDate(from) : undefined,
    to: to ? toApiDate(to) : from ? toApiDate(from) : undefined,
  }
})

const { data: logsRes, isLoading, isPlaceholderData } = auditQueries.useAuditLogs(filters)
const { data: usersRes } = teamQueries.useUsers(
  { kind: 'company' },
  { enabled: () => userStore.can(PERMISSIONS.users.view) }
)

const userOptions = computed(() =>
  (usersRes.value?.data ?? []).map((user) => ({
    value: user.uuid,
    label: user.fullName ?? user.email,
  }))
)
/** Actions for the filter, grouped by what they're about */
const ACTION_GROUPS: Record<string, string[]> = {
  auth: ['auth'],
  candidates: ['candidate', 'document', 'payment'],
  contracts: ['contract'],
  companies: ['company'],
  agents: ['agent', 'agent_payment'],
  trades: ['trade'],
  team: ['user', 'team'],
  other: ['audit', 'platform'],
}
const actionOptions = computed(() =>
  Object.entries(ACTION_GROUPS).map(([group, prefixes]) => ({
    label: t(`audit.groups.${group}`),
    items: Object.values(AUDIT_ACTION)
      .filter((action) => prefixes.includes(action.split('.')[0]!))
      .map((value) => ({ value, label: t(`audit.actions.${value}`, { record: '…' }) })),
  }))
)

/** The record the list is narrowed to, named from its entries */
const subjectFilterLabel = computed(() => {
  const subject = logsRes.value?.data.find((entry) => entry.subject)?.subject
  return subject?.label ?? t('audit.thisRecord')
})

const isFiltered = computed(() =>
  [...URL_FILTERS, 'from'].some((key) => filters.value[key as keyof AuditLogsQuery])
)
function clearFilters() {
  dateRange.value = null
  filters.value = { page: 1, perPage: filters.value.perPage }
}

/** One line in the list: an entry, or the same thing done several times in a row */
type Row = AuditLogEntry & { repeats: number; firstAt: string }

const sameAs = (a: AuditLogEntry, b: AuditLogEntry) =>
  a.action === b.action &&
  a.byPlatform === b.byPlatform &&
  (a.user.uuid ?? a.user.email) === (b.user.uuid ?? b.user.email) &&
  a.subject?.uuid === b.subject?.uuid

/**
 * Entries under a heading per day (Today, Yesterday, then the date). The same action repeated
 * back to back, e.g. opening one candidate several times, shows once with a count.
 */
const days = computed(() => {
  const today = toApiDate(new Date())
  const yesterday = toApiDate(new Date(Date.now() - 86_400_000))
  const groups: { key: string; label: string; rows: Row[] }[] = []
  for (const entry of logsRes.value?.data ?? []) {
    const key = toApiDate(new Date(entry.createdAt))
    let group = groups[groups.length - 1]
    if (group?.key !== key) {
      const label =
        key === today
          ? t('audit.today')
          : key === yesterday
            ? t('audit.yesterday')
            : formatDayHeading(entry.createdAt)
      group = { key, label, rows: [] }
      groups.push(group)
    }
    const previous = group.rows[group.rows.length - 1]
    if (previous && sameAs(previous, entry)) {
      previous.repeats++
      previous.firstAt = entry.createdAt
    } else {
      group.rows.push({ ...entry, repeats: 1, firstAt: entry.createdAt })
    }
  }
  return groups
})

const whoDidIt = (entry: AuditLogEntry) =>
  entry.byPlatform
    ? t('audit.platformAdmin')
    : (entry.user.fullName ?? entry.user.email ?? t('audit.unknownUser'))

/** Shown on hover: the exact time, address and device */
const details = (row: Row) =>
  [
    row.repeats > 1
      ? `${formatDateTime(row.firstAt)} – ${formatTime(row.createdAt)}`
      : formatDateTime(row.createdAt),
    row.ipAddress,
    row.userAgent,
  ]
    .filter(Boolean)
    .join('\n')

/** Where a record opens, when it has its own page */
function subjectLink(entry: AuditLogEntry) {
  if (!entry.subject?.label) return null
  const { type, uuid } = entry.subject
  if (type === AUDIT_SUBJECT.candidate) return { name: RouteName.Candidate, params: { uuid } }
  return null
}
</script>

<template>
  <div class="page gap-8">
    <PageHeader :title="t('pageTitles.activityLog')" :subtitle="t('audit.subtitle')" />

    <div data-tour="filters" class="flex flex-wrap items-center gap-3">
      <Select
        v-if="userOptions.length"
        v-model="filters.userUuid"
        :options="userOptions"
        option-label="label"
        option-value="value"
        :placeholder="t('audit.anyone')"
        :aria-label="t('audit.who')"
        filter
        show-clear
        class="w-full sm:w-56"
      />
      <Select
        v-model="filters.action"
        :options="actionOptions"
        option-label="label"
        option-value="value"
        option-group-label="label"
        option-group-children="items"
        :placeholder="t('audit.anyAction')"
        :aria-label="t('audit.what')"
        filter
        show-clear
        class="w-full sm:w-72"
      />
      <DatePicker
        v-model="dateRange"
        append-to="self"
        selection-mode="range"
        date-format="dd/mm/yy"
        :placeholder="t('audit.dates')"
        :aria-label="t('audit.dates')"
        :max-date="new Date()"
        :manual-input="false"
        show-icon
        icon-display="input"
        show-button-bar
        class="w-full sm:w-64"
      />
      <Chip
        v-if="filters.subjectUuid"
        :label="subjectFilterLabel"
        removable
        @remove="filters.subjectUuid = undefined"
      />
      <Button
        v-if="isFiltered"
        :label="t('common.clearFilters')"
        severity="secondary"
        variant="text"
        @click="clearFilters"
      />
    </div>

    <AppCard v-if="isLoading" class="p-0!" aria-busy="true">
      <ul class="divide-y divide-surface-200 dark:divide-surface-800" aria-hidden="true">
        <li v-for="n in 8" :key="n" class="flex items-center gap-3 px-4 py-3">
          <Skeleton shape="circle" size="2rem" />
          <Skeleton :width="`${40 + ((n * 13) % 30)}%`" height="0.875rem" class="flex-1" />
          <Skeleton width="3rem" height="0.75rem" />
        </li>
      </ul>
    </AppCard>

    <div
      v-else-if="days.length"
      class="flex flex-col gap-6 transition-opacity"
      :class="{ 'opacity-60': isPlaceholderData }"
      :aria-busy="isPlaceholderData"
    >
      <section
        v-for="(day, index) in days"
        :key="day.key"
        :data-tour="index === 0 ? 'first-day' : undefined"
        class="flex flex-col gap-2"
      >
        <h2 class="px-1 text-sm font-semibold text-muted-color">{{ day.label }}</h2>
        <AppCard class="p-0!">
          <ol class="divide-y divide-surface-200 dark:divide-surface-800">
            <li
              v-for="entry in day.rows"
              :key="entry.uuid"
              class="flex items-center gap-3 px-4 py-3"
            >
              <!-- Who: initials, the platform's shield, or a warning for a failed login -->
              <span
                v-if="entry.action === AUDIT_ACTION.loginFailed"
                class="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400"
                aria-hidden="true"
              >
                <ExclamationTriangleIcon class="size-4" />
              </span>
              <span
                v-else-if="entry.byPlatform"
                class="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-100 text-muted-color dark:bg-surface-800"
                aria-hidden="true"
              >
                <ShieldCheckIcon class="size-4" />
              </span>
              <InitialsAvatar v-else :name="whoDidIt(entry)" class="size-8! text-xs!" />

              <p class="min-w-0 flex-1 leading-snug">
                <button
                  v-if="entry.user.uuid && userOptions.length"
                  type="button"
                  class="font-semibold text-color-emphasis hover:underline"
                  @click="filters.userUuid = entry.user.uuid"
                >
                  {{ whoDidIt(entry) }}
                </button>
                <span v-else class="font-semibold text-color-emphasis">{{ whoDidIt(entry) }}</span>
                {{ ' ' }}
                <i18n-t
                  :keypath="`audit.actions.${entry.action}`"
                  tag="span"
                  scope="global"
                  :class="
                    entry.action === AUDIT_ACTION.loginFailed
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-muted-color'
                  "
                >
                  <template #record>
                    <router-link
                      v-if="subjectLink(entry)"
                      :to="subjectLink(entry)!"
                      class="font-medium text-color-emphasis hover:underline"
                    >
                      {{ entry.subject!.label }}
                    </router-link>
                    <span v-else-if="entry.subject?.label" class="font-medium text-color-emphasis">
                      {{ entry.subject.label }}
                    </span>
                    <span v-else>{{ t('audit.deletedRecord') }}</span>
                  </template>
                </i18n-t>
              </p>

              <time
                :datetime="entry.createdAt"
                :title="details(entry)"
                class="shrink-0 text-sm text-muted-color"
              >
                <span
                  v-if="entry.repeats > 1"
                  class="me-2 rounded-sm bg-surface-100 px-1.5 py-0.5 text-xs text-color dark:bg-surface-800"
                >
                  {{ t('audit.times', { count: entry.repeats }) }}
                </span>
                {{ formatTime(entry.createdAt) }}
              </time>
            </li>
          </ol>
        </AppCard>
      </section>
    </div>

    <EmptyState v-else :message="isFiltered ? t('audit.emptyFiltered') : t('audit.empty')" />

    <ListPagination
      v-model:page="filters.page!"
      :total="logsRes?.metadata.total ?? 0"
      :per-page="filters.perPage!"
    />
  </div>
</template>
