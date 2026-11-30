<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { formatBackendDateForDisplay } from '@/lib/utils'
import { EXPIRY_WARNING } from '@/shared/candidate'
import type { CandidateSummary } from '@/shared/entities'
import { ClockIcon, ExclamationCircleIcon } from '@heroicons/vue/24/outline'

/** Expired is red, expiring soon is muted */
const { warnings } = defineProps<{ warnings: CandidateSummary['expiryWarnings'] }>()
const { t } = useI18n()

const isExpired = (type: string) =>
  type === EXPIRY_WARNING.passportExpired || type === EXPIRY_WARNING.medicalExpired
</script>

<template>
  <ul v-if="warnings.length" class="flex flex-col gap-1 text-sm">
    <li
      v-for="warning in warnings"
      :key="warning.type"
      class="flex items-center gap-1.5"
      :class="isExpired(warning.type) ? 'text-red-600 dark:text-red-400' : 'text-muted-color'"
    >
      <component
        :is="isExpired(warning.type) ? ExclamationCircleIcon : ClockIcon"
        class="size-4! shrink-0"
        aria-hidden="true"
      />
      {{
        t(`candidates.expiry.${warning.type}`, {
          date: formatBackendDateForDisplay(warning.date),
        })
      }}
    </li>
  </ul>
</template>
