<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { paymentQueries } from '@/api/services/payment-services'
import AppCard from '@/components/AppCard.vue'
import { formatMoney } from '@/lib/utils'
import type { UUID } from '@/shared/utils'
import MonthlyChart from './MonthlyChart.vue'

/**
 * Collected per month next to overdue at each month end. Two charts rather than one with two
 * axes: one is money in during a month, the other a balance at its end.
 */
const { agentUuid, from, to } = defineProps<{ agentUuid?: UUID; from?: string; to?: string }>()
const { t } = useI18n()

const { data, isLoading, isPlaceholderData } = paymentQueries.useTrends(() => ({
  agentUuid,
  from,
  to,
}))
const months = computed(() => data.value?.data ?? [])
const collected = computed(() => months.value.reduce((sum, month) => sum + month.collected, 0))
const overdueNow = computed(() => months.value[months.value.length - 1]?.overdue ?? 0)
</script>

<template>
  <div
    class="grid gap-4 transition-opacity lg:grid-cols-2"
    :class="{ 'opacity-60': isPlaceholderData }"
    :aria-busy="isLoading"
  >
    <AppCard class="gap-4">
      <div class="flex flex-col">
        <h3 class="font-semibold text-color-emphasis">{{ t('payments.collectedPerMonth') }}</h3>
        <span class="text-sm text-muted-color">
          {{
            t('payments.collectedInRange', {
              amount: formatMoney(collected),
              count: months.length,
            })
          }}
        </span>
      </div>
      <Skeleton v-if="isLoading" height="180px" />
      <MonthlyChart v-else :months field="collected" :label="t('payments.collectedPerMonth')" />
    </AppCard>
    <AppCard class="gap-4">
      <div class="flex flex-col">
        <h3 class="font-semibold text-color-emphasis">{{ t('payments.overduePerMonth') }}</h3>
        <span class="text-sm text-muted-color">
          {{ t('payments.overdueLatest', { amount: formatMoney(overdueNow) }) }}
        </span>
      </div>
      <Skeleton v-if="isLoading" height="180px" />
      <MonthlyChart
        v-else
        :months
        field="overdue"
        kind="line"
        tone="danger"
        :label="t('payments.overduePerMonth')"
      />
    </AppCard>
  </div>
</template>
