<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { type AgentsQuery, directoryQueries } from '@/api/services/directory-services'
import AppCard from '@/components/AppCard.vue'
import CardActions from '@/components/CardActions.vue'
import EmptyState from '@/components/EmptyState.vue'
import InitialsAvatar from '@/components/InitialsAvatar.vue'
import PageHeader from '@/components/PageHeader.vue'
import AccessControl from '@/components/access/AccessControl.vue'
import AgentFormDialog from '@/components/agent/AgentFormDialog.vue'
import CardGrid from '@/components/list/CardGrid.vue'
import ListPagination from '@/components/list/ListPagination.vue'
import SearchField from '@/components/list/SearchField.vue'
import SimpleCardSkeleton from '@/components/list/SimpleCardSkeleton.vue'
import { useConfirmDelete } from '@/composables/use-confirm-delete'
import { usePagedList } from '@/composables/use-paged-list'
import { formatBackendDateForDisplay, formatMoney, formatRelativeDay } from '@/lib/utils'
import type { Agent } from '@/shared/entities'
import { PERMISSIONS } from '@/shared/permissions'
import { useToastStore } from '@/stores/toast'
import { useUserStore } from '@/stores/user'
import { RouteName } from '@/types/router'

type Sort = 'name' | 'overdue' | 'balance'

const { t } = useI18n()
const route = useRoute()
const canSeeMoney = useUserStore().can(PERMISSIONS.payments.view)

// The dashboard links here with ?sort=overdue
const initialSort: Sort =
  canSeeMoney && (route.query.sort === 'overdue' || route.query.sort === 'balance')
    ? route.query.sort
    : 'name'
const { filters, queryParams } = usePagedList<AgentsQuery>({
  sortBy: initialSort,
  sortOrder: initialSort === 'name' ? 'asc' : 'desc',
})
const sort = computed({
  get: () => filters.value.sortBy as Sort,
  set: (value: Sort) =>
    (filters.value = {
      ...filters.value,
      sortBy: value,
      sortOrder: value === 'name' ? 'asc' : 'desc',
    }),
})
const sortOptions = computed(() =>
  (['name', 'overdue', 'balance'] as const).map((value) => ({
    value,
    label: t(`agents.sort.${value}`),
  }))
)
const { data: agentsRes, isLoading, isPlaceholderData } = directoryQueries.useAgents(queryParams)

const toast = useToastStore()
const confirmDelete = useConfirmDelete()
const deleteAgent = directoryQueries.useDeleteAgent()
const isEditing = ref(false)
const editing = ref<Agent>()

function openForm(agent?: Agent) {
  editing.value = agent
  isEditing.value = true
}

const remove = (agent: Agent) =>
  confirmDelete({
    itemName: agent.name,
    onConfirm: async () => {
      await deleteAgent.mutateAsync(agent.uuid)
      toast.success(t('common.deleted'))
    },
  })
</script>

<template>
  <div class="page gap-6">
    <PageHeader :title="t('pageTitles.agents')" :subtitle="t('agents.subtitle')">
      <AccessControl :permission="PERMISSIONS.agents.create">
        <Button data-tour="add" :label="t('agents.add')" @click="openForm()">
          <template #icon><PlusIcon /></template>
        </Button>
      </AccessControl>
    </PageHeader>
    <div class="flex flex-wrap items-center gap-3">
      <SearchField v-model="filters.search" />
      <Select
        v-if="canSeeMoney"
        v-model="sort"
        data-tour="sort"
        :options="sortOptions"
        option-label="label"
        option-value="value"
        :aria-label="t('common.sort')"
        class="w-full sm:ms-auto sm:w-48"
      />
    </div>

    <CardGrid :loading="isLoading" :refreshing="isPlaceholderData" :empty="!agentsRes?.data.length">
      <template #skeleton><SimpleCardSkeleton :lines="canSeeMoney ? 3 : 1" /></template>
      <!-- The name is the link and stretches over the card, so the edit buttons stay real buttons -->
      <AppCard
        v-for="(agent, index) in agentsRes?.data"
        :key="agent.uuid"
        :data-tour="index === 0 ? 'first-card' : undefined"
        class="relative gap-4"
        :class="{
          'opacity-70': !agent.isActive,
          'transition-colors focus-within:border-surface-400 hover:border-surface-400 dark:hover:border-surface-600':
            agent.account,
        }"
      >
        <div class="flex items-center gap-3">
          <InitialsAvatar :name="agent.name" />
          <div class="flex min-w-0 flex-1 flex-col">
            <router-link
              v-if="agent.account"
              :to="{ name: RouteName.Agent, params: { uuid: agent.uuid } }"
              class="truncate font-semibold text-color-emphasis outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary"
            >
              {{ agent.name }}
            </router-link>
            <span v-else class="truncate font-semibold text-color-emphasis">{{ agent.name }}</span>
            <span dir="ltr" class="truncate text-sm text-muted-color tabular-nums rtl:text-right">
              {{ agent.contactPhone ?? agent.contactEmail }}
            </span>
          </div>
          <Tag v-if="!agent.isActive" :value="t('agents.inactive')" severity="secondary" />
          <CardActions
            class="relative z-10"
            :name="agent.name"
            :edit-permission="PERMISSIONS.agents.update"
            :delete-permission="PERMISSIONS.agents.delete"
            @edit="openForm(agent)"
            @delete="remove(agent)"
          />
        </div>

        <!-- Money first: what the office chases agents for -->
        <div v-if="agent.account" class="flex flex-col gap-1">
          <span class="text-sm text-muted-color">
            {{ agent.account.balance < 0 ? t('agents.inCredit') : t('agents.owes') }}
          </span>
          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <span
              dir="ltr"
              class="text-2xl font-semibold tracking-tight"
              :class="agent.account.balance > 0 ? 'text-color-emphasis' : 'text-muted-color'"
            >
              {{ formatMoney(Math.abs(agent.account.balance)) }}
            </span>
            <span
              v-if="agent.account.overdue > 0"
              class="text-sm font-medium text-red-700 dark:text-red-400"
            >
              {{ t('agents.overdueAmount', { amount: formatMoney(agent.account.overdue) }) }}
            </span>
          </div>
          <span class="text-sm text-muted-color">
            {{ t('agents.paidThisMonth', { amount: formatMoney(agent.account.paidThisMonth) }) }}
          </span>
          <span class="text-sm text-muted-color">
            <template v-if="agent.account.lastPayment">
              {{
                t('agents.lastPaid', {
                  amount: formatMoney(agent.account.lastPayment.amount),
                  when: formatRelativeDay(agent.account.lastPayment.paidOn),
                })
              }}
            </template>
            <template v-else>{{ t('agents.noPaymentsYet') }}</template>
          </span>
        </div>

        <div
          class="flex items-end justify-between gap-3"
          :class="{ 'border-t border-surface-200 pt-3 dark:border-surface-800': agent.account }"
        >
          <span v-if="agent.account" class="text-sm text-muted-color">
            {{ t('agents.candidates', agent.candidatesCount) }},
            {{ t('agents.departed', { count: agent.departedCount }) }}
          </span>
          <template v-else>
            <span class="flex flex-col">
              <span class="text-2xl font-semibold tabular-nums">{{ agent.candidatesCount }}</span>
              <span class="text-sm text-muted-color">{{ t('nav.candidates') }}</span>
            </span>
            <span class="flex flex-col items-end text-sm text-muted-color rtl:items-start">
              <span>{{ t('agents.departed', { count: agent.departedCount }) }}</span>
              <span v-if="agent.hireDate">
                {{ t('agents.since', { date: formatBackendDateForDisplay(agent.hireDate) }) }}
              </span>
            </span>
          </template>
        </div>
      </AppCard>
      <template #empty>
        <EmptyState :message="filters.search ? t('common.noResults') : t('agents.empty')" />
      </template>
    </CardGrid>

    <ListPagination
      v-model:page="filters.page!"
      :total="agentsRes?.metadata.total ?? 0"
      :per-page="filters.perPage!"
    />

    <AgentFormDialog v-model:visible="isEditing" :agent="editing" />
  </div>
</template>
