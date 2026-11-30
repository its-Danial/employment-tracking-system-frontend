<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { CHARGE_STATUS, type ChargeStatus } from '@/shared/candidate'

/** Same three states as the aging bar. Red only when something is overdue. */
defineProps<{ status: ChargeStatus }>()
const { t } = useI18n()

const tone: Record<ChargeStatus, string> = {
  [CHARGE_STATUS.paid]: 'bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-300',
  [CHARGE_STATUS.notDue]: 'bg-surface-100 text-color dark:bg-surface-800',
  [CHARGE_STATUS.overdue]: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
}
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center rounded-sm px-1.5 py-0.5 text-xs font-medium"
    :class="tone[status]"
  >
    {{ t(`payments.status.${status}`) }}
  </span>
</template>
