<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatBackendDateForDisplay, formatMoney } from '@/lib/utils'
import { PAYMENT_KIND } from '@/shared/candidate'
import type { Payment } from '@/shared/entities'
import { PERMISSIONS } from '@/shared/permissions'
import { useUserStore } from '@/stores/user'
import { RouteName } from '@/types/router'

/**
 * One line of a money statement. From the company's side: a payment is money in (+), a refund
 * is money out (−), a charge is what the candidate or agent owes.
 *
 * `showOwner` leads with whose account it is (the payments page). `showCandidate` names the
 * candidate a charge is for (an agent's statement). `balanceAfter` adds a running balance.
 */
const {
  entry,
  showOwner = false,
  showCandidate = false,
  balanceAfter,
} = defineProps<{
  entry: Payment
  showOwner?: boolean
  showCandidate?: boolean
  balanceAfter?: number
}>()
const { t } = useI18n()
// The agent page also needs agents.view
const canOpenAgent = useUserStore().can(PERMISSIONS.agents.view)

const title = computed(() => entry.description || t(`payments.kind.${entry.kind}`))
const owner = computed(() =>
  entry.candidate
    ? {
        name: entry.candidate.name,
        to: { name: RouteName.Candidate, params: { uuid: entry.candidate.uuid } },
      }
    : entry.agent
      ? {
          name: entry.agent.name,
          to: canOpenAgent ? { name: RouteName.Agent, params: { uuid: entry.agent.uuid } } : null,
        }
      : null
)
const details = computed(() =>
  [
    showOwner ? title.value : null,
    entry.description && !showOwner ? t(`payments.kind.${entry.kind}`) : null,
    showOwner && entry.candidate && entry.agent
      ? t('payments.billedToAgent', { name: entry.agent.name })
      : null,
    entry.method ? t(`payments.method.${entry.method}`) : null,
    entry.reference,
    entry.dueOn ? t('payments.due', { date: formatBackendDateForDisplay(entry.dueOn) }) : null,
    entry.recordedBy?.fullName ? t('payments.by', { name: entry.recordedBy.fullName }) : null,
  ]
    .filter(Boolean)
    .join(', ')
)
const sign = { [PAYMENT_KIND.payment]: '+', [PAYMENT_KIND.refund]: '−', [PAYMENT_KIND.charge]: '' }
const amountClass = {
  [PAYMENT_KIND.payment]: 'text-green-700 dark:text-green-400',
  [PAYMENT_KIND.refund]: 'text-amber-700 dark:text-amber-400',
  [PAYMENT_KIND.charge]: 'text-color-emphasis',
}
</script>

<template>
  <div class="flex items-start gap-4 py-3">
    <time :datetime="entry.paidOn" class="w-24 shrink-0 pt-px text-sm text-muted-color">
      {{ formatBackendDateForDisplay(entry.paidOn) }}
    </time>
    <div class="flex min-w-0 flex-1 flex-col">
      <span class="truncate font-medium text-color-emphasis">
        <router-link v-if="showOwner && owner?.to" :to="owner.to" class="hover:underline">
          {{ owner.name }}
        </router-link>
        <template v-else-if="showOwner && owner">{{ owner.name }}</template>
        <template v-else>{{ title }}</template>
      </span>
      <span class="truncate text-sm text-muted-color">
        <template v-if="showCandidate && entry.candidate">
          <router-link
            :to="{ name: RouteName.Candidate, params: { uuid: entry.candidate.uuid } }"
            class="text-color hover:underline"
          >
            {{ entry.candidate.name }}</router-link
          >{{ details ? ', ' : '' }}
        </template>
        {{ details }}
      </span>
    </div>
    <div class="flex shrink-0 flex-col items-end pt-px rtl:items-start">
      <span class="font-semibold whitespace-nowrap" :class="amountClass[entry.kind]" dir="ltr">
        {{ sign[entry.kind] }}{{ formatMoney(entry.amount) }}
      </span>
      <span
        v-if="balanceAfter !== undefined"
        dir="ltr"
        class="text-sm whitespace-nowrap text-muted-color"
        :title="t('payments.balanceAfter')"
      >
        {{ formatMoney(balanceAfter) }}
      </span>
    </div>
    <slot name="actions" />
  </div>
</template>
