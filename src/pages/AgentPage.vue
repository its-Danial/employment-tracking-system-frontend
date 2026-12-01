<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { candidateQueries } from '@/api/services/candidate-services'
import { directoryQueries } from '@/api/services/directory-services'
import AppCard from '@/components/AppCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import InitialsAvatar from '@/components/InitialsAvatar.vue'
import MeterBar from '@/components/MeterBar.vue'
import AccessControl from '@/components/access/AccessControl.vue'
import AgentFormDialog from '@/components/agent/AgentFormDialog.vue'
import AgingBar from '@/components/agent/AgingBar.vue'
import ChargeStatusTag from '@/components/payment/ChargeStatusTag.vue'
import LedgerEntry from '@/components/payment/LedgerEntry.vue'
import MoneyTrends from '@/components/payment/MoneyTrends.vue'
import RecordPaymentDialog from '@/components/payment/RecordPaymentDialog.vue'
import { useConfirmDelete } from '@/composables/use-confirm-delete'
import { formatBackendDateForDisplay, formatMoney, formatRelativeDay } from '@/lib/utils'
import { PAYMENT_KIND, type PaymentKind } from '@/shared/candidate'
import type { Agent, Payment } from '@/shared/entities'
import { PERMISSIONS } from '@/shared/permissions'
import { useToastStore } from '@/stores/toast'
import { RouteName } from '@/types/router'
import { ArrowLeftIcon } from '@heroicons/vue/24/outline'

/** Shown before "Show all", most people only look at the latest entries */
const RECENT_ENTRIES = 25

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const confirmDelete = useConfirmDelete()
const uuid = computed(() => route.params.uuid as Agent['uuid'])

const { data: accountRes, isLoading, isError } = directoryQueries.useAgentAccount(uuid)
const account = computed(() => accountRes.value?.data)
const agent = computed(() => account.value?.agent)
const summary = computed(() => account.value?.summary)

// For a charge, the agent's candidates to pick from
const { data: candidatesRes } = candidateQueries.useCandidates(() => ({
  agentUuid: uuid.value,
  page: 1,
  perPage: 100,
  sortBy: 'name',
  sortOrder: 'asc',
}))
const candidateOptions = computed(() =>
  (candidatesRes.value?.data ?? []).map(({ uuid, name }) => ({ uuid, name }))
)

const recordPayment = directoryQueries.useRecordAgentPayment()
const deletePayment = directoryQueries.useDeleteAgentPayment()
const isRecording = ref(false)
const recordKind = ref<PaymentKind>(PAYMENT_KIND.payment)
const isEditing = ref(false)
const showAll = ref(false)

function record(kind: PaymentKind) {
  recordKind.value = kind
  isRecording.value = true
}

type View = 'contracts' | 'candidates' | 'statement' | 'monthly'
const VIEWS: View[] = ['contracts', 'candidates', 'statement', 'monthly']

// In the address, so going back from a candidate returns to the same list
const view = computed<View>({
  get: () => (VIEWS.includes(route.query.view as View) ? (route.query.view as View) : 'contracts'),
  set: (value) =>
    router.replace({ query: { ...route.query, view: value === 'contracts' ? undefined : value } }),
})
const tabs = computed(() => [
  { value: 'contracts', label: t('agents.tabs.contracts'), count: account.value?.contracts.length },
  {
    value: 'candidates',
    label: t('agents.tabs.candidates'),
    count: account.value?.candidates.length,
  },
  { value: 'statement', label: t('agents.tabs.statement'), count: account.value?.entries.length },
  { value: 'monthly', label: t('agents.tabs.monthly'), count: undefined },
])

/** Contracts and candidates share one row layout */
const rows = computed(() => {
  if (!account.value) return []
  if (view.value === 'candidates') {
    return account.value.candidates.map((row) => ({
      ...row,
      key: row.candidate.uuid,
      title: row.candidate.name,
      detail: t(`stages.${row.candidate.stage}`),
      to: { name: RouteName.Candidate, params: { uuid: row.candidate.uuid } },
    }))
  }
  return account.value.contracts.map((row) => ({
    ...row,
    key: row.contract?.uuid ?? 'none',
    title: row.contract?.company.name ?? t('agents.noContract'),
    detail: [
      row.contract?.contractNumber,
      row.contract?.title,
      t('agents.candidates', row.candidatesCount),
    ]
      .filter(Boolean)
      .join(', '),
    to: null,
  }))
})

const entries = computed(() => {
  const all = account.value?.entries ?? []
  return showAll.value ? all : all.slice(0, RECENT_ENTRIES)
})

const remove = (entry: Payment) =>
  confirmDelete({
    itemName: t('payments.deleteItem'),
    onConfirm: async () => {
      await deletePayment.mutateAsync({ uuid: uuid.value, paymentUuid: entry.uuid })
      toast.success(t('payments.deleted'))
    },
  })

const terms = computed(() => {
  if (!agent.value) return ''
  return [
    t('agents.paysWithin', { count: agent.value.paymentTermsDays }),
    agent.value.candidateFee !== null
      ? t('agents.feePerCandidate', { amount: formatMoney(agent.value.candidateFee) })
      : null,
  ]
    .filter(Boolean)
    .join(', ')
})
</script>

<template>
  <div class="page gap-8">
    <router-link
      :to="{ name: RouteName.Agents }"
      class="flex w-fit items-center gap-2 text-sm text-muted-color hover:text-color"
    >
      <ArrowLeftIcon class="size-4! rtl:-scale-x-100" />
      {{ t('pageTitles.agents') }}
    </router-link>

    <EmptyState v-if="isError" :message="t('agents.notFound')" />

    <template v-else>
      <header class="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div v-if="agent" class="flex min-w-0 items-center gap-4">
          <InitialsAvatar :name="agent.name" class="size-12! text-lg!" />
          <div class="flex min-w-0 flex-col gap-0.5">
            <h1 class="flex items-center gap-3 text-3xl leading-tight font-bold tracking-tight">
              <span class="truncate text-color-emphasis">{{ agent.name }}</span>
              <Tag v-if="!agent.isActive" :value="t('agents.inactive')" severity="secondary" />
            </h1>
            <p class="text-muted-color">
              <template v-if="agent.contactPhone">
                <bdi dir="ltr" class="tabular-nums">{{ agent.contactPhone }}</bdi
                >,
              </template>
              {{ terms }}
            </p>
          </div>
        </div>
        <div v-else class="flex items-center gap-4">
          <Skeleton shape="circle" size="3rem" />
          <div class="flex flex-col gap-2">
            <Skeleton width="14rem" height="1.75rem" />
            <Skeleton width="20rem" height="1rem" />
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <AccessControl :permission="PERMISSIONS.agents.update">
            <Button
              :label="t('agents.edit')"
              severity="secondary"
              variant="outlined"
              :disabled="!agent"
              @click="isEditing = true"
            >
              <template #icon><PencilIcon /></template>
            </Button>
          </AccessControl>
          <AccessControl :permission="PERMISSIONS.payments.create">
            <Button
              :label="t('payments.addCharge')"
              severity="secondary"
              variant="outlined"
              :disabled="!agent"
              @click="record(PAYMENT_KIND.charge)"
            />
            <Button
              data-tour="record"
              :label="t('agents.recordPayment')"
              :disabled="!agent"
              @click="record(PAYMENT_KIND.payment)"
            >
              <template #icon><PlusIcon /></template>
            </Button>
          </AccessControl>
        </div>
      </header>

      <!-- What they owe leads; overdue and the last payment answer "should we call them?" -->
      <AppCard data-tour="balance" class="gap-6 p-6!">
        <div class="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div class="flex flex-col gap-1">
            <span class="text-muted-color">
              {{ (summary?.balance ?? 0) < 0 ? t('agents.inCredit') : t('agents.owes') }}
            </span>
            <Skeleton v-if="isLoading" width="14rem" height="2.75rem" />
            <span
              v-else
              dir="ltr"
              class="text-4xl font-bold tracking-tight text-color-emphasis rtl:text-right"
            >
              {{ formatMoney(Math.abs(summary?.balance ?? 0)) }}
            </span>
          </div>
          <dl class="flex flex-wrap gap-x-10 gap-y-3">
            <div class="flex flex-col">
              <dt class="text-sm text-muted-color">{{ t('agents.overdue') }}</dt>
              <Skeleton v-if="isLoading" width="6rem" height="1.5rem" />
              <dd
                v-else
                dir="ltr"
                class="text-lg font-semibold rtl:text-right"
                :class="
                  summary?.overdue
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-green-700 dark:text-green-400'
                "
              >
                {{ summary?.overdue ? formatMoney(summary.overdue) : t('agents.nothingOverdue') }}
              </dd>
            </div>
            <div class="flex flex-col">
              <dt class="text-sm text-muted-color">{{ t('agents.lastPayment') }}</dt>
              <Skeleton v-if="isLoading" width="8rem" height="1.5rem" />
              <dd v-else-if="summary?.lastPayment" class="flex flex-col">
                <span dir="ltr" class="text-lg font-semibold rtl:text-right">
                  {{ formatMoney(summary.lastPayment.amount) }}
                </span>
                <span class="text-sm text-muted-color">
                  {{ formatBackendDateForDisplay(summary.lastPayment.paidOn) }},
                  {{ formatRelativeDay(summary.lastPayment.paidOn) }}
                </span>
              </dd>
              <dd v-else class="text-lg font-semibold text-muted-color">
                {{ t('agents.noPaymentsYet') }}
              </dd>
            </div>
            <div class="flex flex-col">
              <dt class="text-sm text-muted-color">{{ t('payments.received') }}</dt>
              <Skeleton v-if="isLoading" width="6rem" height="1.5rem" />
              <dd v-else dir="ltr" class="text-lg font-semibold rtl:text-right">
                {{ formatMoney(summary?.received ?? 0) }}
              </dd>
            </div>
          </dl>
        </div>
        <AgingBar v-if="summary" :aging="summary.aging" />
      </AppCard>

      <!-- One list at a time keeps the page short. Contracts first: that's how the office chases money -->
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
              <span v-if="tab.count" class="ms-1.5 text-sm text-muted-color tabular-nums">
                {{ tab.count }}
              </span>
            </Tab>
          </TabList>
        </Tabs>

        <AppCard v-if="view === 'contracts' || view === 'candidates'" class="p-0!">
          <ul
            v-if="isLoading"
            class="divide-y divide-surface-200 dark:divide-surface-800"
            aria-hidden="true"
          >
            <li v-for="n in 4" :key="n" class="flex items-center gap-4 px-4 py-4">
              <Skeleton width="30%" height="0.875rem" />
              <Skeleton height="0.375rem" class="flex-1" />
              <Skeleton width="5rem" height="1rem" />
            </li>
          </ul>
          <ul v-else-if="rows.length" class="divide-y divide-surface-200 dark:divide-surface-800">
            <li
              v-for="row in rows"
              :key="row.key"
              class="grid items-center gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_6.5rem]"
            >
              <div class="flex min-w-0 items-start justify-between gap-3">
                <div class="flex min-w-0 flex-col">
                  <router-link
                    v-if="row.to"
                    :to="row.to"
                    class="truncate font-medium text-color-emphasis hover:underline"
                  >
                    {{ row.title }}
                  </router-link>
                  <span v-else class="truncate font-medium text-color-emphasis">
                    {{ row.title }}
                  </span>
                  <span class="truncate text-sm text-muted-color">{{ row.detail }}</span>
                </div>
                <ChargeStatusTag :status="row.status" class="sm:hidden" />
              </div>
              <div class="flex flex-col gap-1.5">
                <MeterBar
                  :value="row.paid"
                  :max="row.charged"
                  :label="
                    t('agents.paidOf', {
                      paid: formatMoney(row.paid),
                      charged: formatMoney(row.charged),
                    })
                  "
                />
                <div class="flex flex-wrap justify-between gap-x-3 text-sm text-muted-color">
                  <span dir="ltr"
                    >{{ formatMoney(row.paid) }} / {{ formatMoney(row.charged) }}</span
                  >
                  <span v-if="row.dueOn">
                    {{ t('payments.due', { date: formatBackendDateForDisplay(row.dueOn) }) }}
                  </span>
                </div>
              </div>
              <span class="hidden justify-self-end sm:block">
                <ChargeStatusTag :status="row.status" />
              </span>
            </li>
          </ul>
          <p v-else class="px-4 py-8 text-center text-muted-color">{{ t('agents.noCharges') }}</p>
        </AppCard>

        <AppCard v-else-if="view === 'statement'" class="p-0!">
          <ul
            v-if="isLoading"
            class="divide-y divide-surface-200 px-4 dark:divide-surface-800"
            aria-hidden="true"
          >
            <li v-for="n in 6" :key="n" class="flex items-center gap-4 py-4">
              <Skeleton width="5rem" height="0.875rem" />
              <div class="flex flex-1 flex-col gap-2">
                <Skeleton width="35%" height="0.875rem" />
                <Skeleton width="55%" height="0.75rem" />
              </div>
              <Skeleton width="6rem" height="1rem" />
            </li>
          </ul>
          <template v-else-if="entries.length">
            <div
              class="flex justify-between gap-4 border-b border-surface-200 px-4 py-2 text-sm text-muted-color dark:border-surface-800"
            >
              <span>{{ t('agents.entry') }}</span>
              <span>{{ t('agents.amountAndBalance') }}</span>
            </div>
            <ul class="divide-y divide-surface-200 px-4 dark:divide-surface-800">
              <li v-for="entry in entries" :key="entry.uuid">
                <LedgerEntry :entry show-candidate :balance-after="entry.balanceAfter">
                  <template #actions>
                    <AccessControl :permission="PERMISSIONS.payments.delete">
                      <Button
                        variant="text"
                        severity="secondary"
                        size="small"
                        :aria-label="t('payments.remove')"
                        class="-my-1 -me-2 hover:text-red-600!"
                        @click="remove(entry)"
                      >
                        <template #icon><TrashIcon /></template>
                      </Button>
                    </AccessControl>
                  </template>
                </LedgerEntry>
              </li>
            </ul>
            <div
              v-if="!showAll && (account?.entries.length ?? 0) > RECENT_ENTRIES"
              class="border-t border-surface-200 p-2 text-center dark:border-surface-800"
            >
              <Button
                :label="t('agents.showAllEntries', { count: account!.entries.length })"
                variant="text"
                severity="secondary"
                size="small"
                @click="showAll = true"
              />
            </div>
          </template>
          <p v-else class="px-4 py-8 text-center text-muted-color">
            {{ t('agents.emptyStatement') }}
          </p>
        </AppCard>

        <MoneyTrends v-else :agent-uuid="uuid" />
      </section>
    </template>

    <RecordPaymentDialog
      v-if="agent && summary"
      v-model:visible="isRecording"
      :subject="agent.name"
      :initial-kind="recordKind"
      :charge-amount="agent.candidateFee"
      :terms-days="agent.paymentTermsDays"
      :candidates="candidateOptions"
      :balance="summary.balance"
      :save="(payload) => recordPayment.mutateAsync({ uuid: agent!.uuid, payload })"
    />
    <AgentFormDialog v-if="agent" v-model:visible="isEditing" :agent />
  </div>
</template>
