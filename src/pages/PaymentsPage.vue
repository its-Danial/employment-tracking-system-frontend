<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { candidateQueries } from '@/api/services/candidate-services'
import { type PaymentsQuery, paymentQueries } from '@/api/services/payment-services'
import AppCard from '@/components/AppCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import MeterBar from '@/components/MeterBar.vue'
import PageHeader from '@/components/PageHeader.vue'
import ListPagination from '@/components/list/ListPagination.vue'
import SearchField from '@/components/list/SearchField.vue'
import LedgerEntry from '@/components/payment/LedgerEntry.vue'
import MoneyTrends from '@/components/payment/MoneyTrends.vue'
import { usePagedList } from '@/composables/use-paged-list'
import { formatMoney, toApiDate } from '@/lib/utils'
import { PAYMENT_KIND, PAYMENT_METHOD, type PaymentKind } from '@/shared/candidate'
import { PERMISSIONS } from '@/shared/permissions'
import { useUserStore } from '@/stores/user'
import { RouteName } from '@/types/router'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const canOpenAgent = useUserStore().can(PERMISSIONS.agents.view)
const { filters, queryParams } = usePagedList<PaymentsQuery>({
  perPage: 20,
  sortBy: 'paidOn',
  sortOrder: 'desc',
})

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

/** Quick periods for the questions the office asks: this month, last month, this year */
type Period = 'all' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'custom'
const period = ref<Period>('all')
const periods = computed(() =>
  (['all', 'thisMonth', 'lastMonth', 'thisYear'] as const).map((value) => ({
    value,
    label: t(`payments.period.${value}`),
  }))
)
function pickPeriod(value: Period) {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  period.value = value
  dateRange.value =
    value === 'thisMonth'
      ? [new Date(year, month, 1), now]
      : value === 'lastMonth'
        ? [new Date(year, month - 1, 1), new Date(year, month, 0)]
        : value === 'thisYear'
          ? [new Date(year, 0, 1), now]
          : null
}

type View = 'entries' | 'monthly' | 'agents'
const VIEWS: View[] = ['entries', 'monthly', 'agents']
// In the address, so going back to this page opens the same tab
const view = computed<View>({
  get: () => (VIEWS.includes(route.query.view as View) ? (route.query.view as View) : 'entries'),
  set: (value) =>
    router.replace({ query: { ...route.query, view: value === 'entries' ? undefined : value } }),
})
const tabs = computed(() => VIEWS.map((value) => ({ value, label: t(`payments.tabs.${value}`) })))

const { data: filterOptionsRes } = candidateQueries.useFilterOptions()
const agentOptions = computed(() => filterOptionsRes.value?.data.agents ?? [])

const { data: paymentsRes, isLoading, isPlaceholderData } = paymentQueries.usePayments(queryParams)
const { data: totalsRes, isLoading: isLoadingTotals } = paymentQueries.useTotals(queryParams)
const totals = computed(() => totalsRes.value?.data)

// The charts show months: a picked period of a few days still shows the last 12 months
const trendRange = computed(() =>
  period.value === 'thisYear' || period.value === 'custom'
    ? { from: filters.value.from, to: filters.value.to }
    : {}
)
const {
  data: byAgentRes,
  isLoading: isLoadingByAgent,
  isPlaceholderData: isRefreshingByAgent,
} = paymentQueries.useCollectedByAgent(() => ({ from: filters.value.from, to: filters.value.to }))
const byAgent = computed(() => byAgentRes.value?.data ?? [])
const topCollected = computed(() => Math.max(...byAgent.value.map((row) => row.collected), 1))

const kindTabs = computed<{ value: PaymentKind | undefined; label: string }[]>(() => [
  { value: undefined, label: t('common.all') },
  { value: PAYMENT_KIND.payment, label: t('payments.kindPlural.payment') },
  { value: PAYMENT_KIND.charge, label: t('payments.kindPlural.charge') },
  { value: PAYMENT_KIND.refund, label: t('payments.kindPlural.refund') },
])
const methodOptions = computed(() =>
  Object.values(PAYMENT_METHOD).map((value) => ({ value, label: t(`payments.method.${value}`) }))
)
const isFiltered = computed(
  () =>
    !!(
      filters.value.kind ||
      filters.value.method ||
      filters.value.from ||
      filters.value.search ||
      filters.value.agentUuid
    )
)
function clearFilters() {
  pickPeriod('all')
  filters.value = {
    ...filters.value,
    kind: undefined,
    method: undefined,
    search: undefined,
    agentUuid: undefined,
  }
}

/**
 * "Still owed" only means something across every kind of entry and all time. With a period
 * picked, the headline is what came in during it; with one kind picked, that kind's total.
 */
const headline = computed(() => {
  const kind = filters.value.kind
  if (kind) {
    const totalOf = {
      [PAYMENT_KIND.payment]: totals.value?.received,
      [PAYMENT_KIND.charge]: totals.value?.charged,
      [PAYMENT_KIND.refund]: totals.value?.refunded,
    }
    return { label: t(`payments.kindPlural.${kind}`), value: totalOf[kind] }
  }
  if (filters.value.from) {
    return {
      label: t('payments.collected'),
      value: (totals.value?.received ?? 0) - (totals.value?.refunded ?? 0),
    }
  }
  return { label: t('payments.outstanding'), value: totals.value?.outstanding }
})

const summary = computed(() => [
  { label: t('payments.received'), value: totals.value?.received },
  { label: t('payments.charged'), value: totals.value?.charged },
  { label: t('payments.refunded'), value: totals.value?.refunded },
])
</script>

<template>
  <div class="page gap-8">
    <PageHeader :title="t('pageTitles.payments')" :subtitle="t('payments.subtitle')" />

    <!-- The period applies to everything below: totals, entries and who paid -->
    <div class="flex flex-col gap-4">
      <nav
        data-tour="period"
        class="flex flex-wrap items-center gap-1"
        :aria-label="t('payments.dates')"
      >
        <button
          v-for="item in periods"
          :key="item.value"
          type="button"
          :aria-pressed="period === item.value"
          class="chip"
          :class="{ 'chip-active': period === item.value }"
          @click="pickPeriod(item.value)"
        >
          {{ item.label }}
        </button>
        <DatePicker
          v-model="dateRange"
          append-to="self"
          selection-mode="range"
          date-format="dd/mm/yy"
          :placeholder="t('payments.period.custom')"
          :aria-label="t('payments.dates')"
          :max-date="new Date()"
          :manual-input="false"
          show-icon
          icon-display="input"
          show-button-bar
          class="w-full sm:ms-1 sm:w-64"
          :input-class="period === 'custom' ? 'border-primary!' : undefined"
          @update:model-value="period = $event ? 'custom' : 'all'"
        />
      </nav>

      <!-- What's still owed (or collected in the period) leads, the figures it's made of beside it -->
      <AppCard
        data-tour="totals"
        class="flex-col flex-wrap gap-6 p-6! sm:flex-row sm:items-end sm:justify-between"
      >
        <div class="flex flex-col gap-1">
          <span class="text-muted-color">{{ headline.label }}</span>
          <Skeleton v-if="isLoadingTotals" width="12rem" height="2.75rem" />
          <span
            v-else
            dir="ltr"
            class="text-4xl font-bold tracking-tight text-color-emphasis rtl:text-right"
          >
            {{ formatMoney(headline.value ?? 0) }}
          </span>
        </div>
        <dl v-if="!filters.kind" class="flex flex-wrap gap-x-8 gap-y-3">
          <div v-for="item in summary" :key="item.label" class="flex flex-col">
            <dt class="text-sm text-muted-color">{{ item.label }}</dt>
            <Skeleton v-if="isLoadingTotals" width="5rem" height="1.25rem" />
            <dd v-else dir="ltr" class="text-lg font-semibold rtl:text-right">
              {{ formatMoney(item.value ?? 0) }}
            </dd>
          </div>
        </dl>
      </AppCard>
    </div>

    <section class="flex flex-col gap-4">
      <Tabs v-model:value="view" data-tour="views" :show-navigators="false">
        <TabList class="bg-transparent!">
          <Tab
            v-for="tab in tabs"
            :key="tab.value"
            :value="tab.value"
            class="flex-1 px-2! sm:flex-none sm:px-4!"
          >
            {{ tab.label }}
          </Tab>
        </TabList>
      </Tabs>

      <template v-if="view === 'entries'">
        <nav class="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          <button
            v-for="tab in kindTabs"
            :key="tab.value ?? 'all'"
            type="button"
            :aria-pressed="filters.kind === tab.value"
            class="chip"
            :class="{ 'chip-active': filters.kind === tab.value }"
            @click="filters.kind = tab.value"
          >
            {{ tab.label }}
          </button>
        </nav>
        <div class="flex flex-wrap items-center gap-3">
          <SearchField v-model="filters.search" />
          <Select
            v-model="filters.agentUuid"
            :options="agentOptions"
            option-label="name"
            option-value="uuid"
            :placeholder="t('payments.anyAgent')"
            :aria-label="t('payments.agentAccount')"
            show-clear
            filter
            class="w-full sm:w-48"
          />
          <Select
            v-model="filters.method"
            :options="methodOptions"
            option-label="label"
            option-value="value"
            :placeholder="t('payments.anyMethod')"
            :aria-label="t('payments.method_label')"
            show-clear
            class="w-full sm:w-48"
          />
          <Button
            v-if="isFiltered"
            :label="t('common.clearFilters')"
            severity="secondary"
            variant="text"
            @click="clearFilters"
          />
        </div>

        <AppCard class="p-0!" :aria-busy="isLoading || isPlaceholderData">
          <ul
            v-if="isLoading"
            class="divide-y divide-surface-200 px-5 dark:divide-surface-800"
            aria-hidden="true"
          >
            <li v-for="n in 8" :key="n" class="flex items-center gap-4 py-4">
              <Skeleton width="5rem" height="0.875rem" />
              <div class="flex flex-1 flex-col gap-2">
                <Skeleton width="35%" height="0.875rem" />
                <Skeleton width="55%" height="0.75rem" />
              </div>
              <Skeleton width="6rem" height="1rem" />
            </li>
          </ul>
          <ul
            v-else-if="paymentsRes?.data.length"
            class="divide-y divide-surface-200 px-5 transition-opacity dark:divide-surface-800"
            :class="{ 'opacity-60': isPlaceholderData }"
          >
            <li v-for="entry in paymentsRes.data" :key="entry.uuid">
              <LedgerEntry :entry show-owner />
            </li>
          </ul>
          <EmptyState
            v-else
            :message="isFiltered ? t('payments.emptyFiltered') : t('payments.empty')"
            class="border-0"
          />
        </AppCard>

        <ListPagination
          v-model:page="filters.page!"
          :total="paymentsRes?.metadata.total ?? 0"
          :per-page="filters.perPage!"
        />
      </template>

      <MoneyTrends
        v-else-if="view === 'monthly'"
        :agent-uuid="filters.agentUuid"
        :from="trendRange.from"
        :to="trendRange.to"
      />

      <AppCard v-else class="p-0!" :aria-busy="isLoadingByAgent">
        <ul
          v-if="isLoadingByAgent"
          class="divide-y divide-surface-200 dark:divide-surface-800"
          aria-hidden="true"
        >
          <li v-for="n in 5" :key="n" class="flex items-center gap-4 px-4 py-4">
            <Skeleton width="30%" height="0.875rem" />
            <Skeleton height="0.375rem" class="flex-1" />
            <Skeleton width="6rem" height="1rem" />
          </li>
        </ul>
        <ul
          v-else-if="byAgent.length"
          class="divide-y divide-surface-200 transition-opacity dark:divide-surface-800"
          :class="{ 'opacity-60': isRefreshingByAgent }"
        >
          <li
            v-for="row in byAgent"
            :key="row.agent?.uuid ?? 'direct'"
            class="grid items-center gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem]"
          >
            <router-link
              v-if="row.agent && canOpenAgent"
              :to="{ name: RouteName.Agent, params: { uuid: row.agent.uuid } }"
              class="truncate font-medium text-color-emphasis hover:underline"
            >
              {{ row.agent.name }}
            </router-link>
            <span v-else class="truncate font-medium text-color-emphasis">
              {{ row.agent?.name ?? t('payments.paidDirectly') }}
            </span>
            <MeterBar :value="row.collected" :max="topCollected" :label="row.agent?.name" />
            <span dir="ltr" class="font-semibold text-color-emphasis sm:text-end rtl:sm:text-start">
              {{ formatMoney(row.collected) }}
            </span>
          </li>
        </ul>
        <p v-else class="px-4 py-8 text-center text-muted-color">
          {{ t('payments.nothingCollected') }}
        </p>
      </AppCard>
    </section>
  </div>
</template>
