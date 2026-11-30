<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatMoney } from '@/lib/utils'
import type { AgentAging } from '@/shared/entities'

/**
 * What an agent still owes, split by how long ago it fell due. Not yet due is the company
 * colour, overdue gets redder the longer it has waited.
 */
const { aging } = defineProps<{ aging: AgentAging }>()
const { t } = useI18n()

const parts = computed(
  () =>
    [
      { key: 'notDue', value: aging.notDue, swatch: 'bg-primary/70' },
      { key: 'days1To30', value: aging.days1To30, swatch: 'bg-red-300 dark:bg-red-400/70' },
      { key: 'days31To60', value: aging.days31To60, swatch: 'bg-red-500' },
      { key: 'over60', value: aging.over60, swatch: 'bg-red-800 dark:bg-red-700' },
    ] as const
)
const total = computed(() => parts.value.reduce((sum, part) => sum + part.value, 0))
</script>

<template>
  <div v-if="total > 0" class="flex flex-col gap-3">
    <div
      class="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-100 dark:bg-surface-800"
      aria-hidden="true"
    >
      <span
        v-for="part in parts.filter((p) => p.value > 0)"
        :key="part.key"
        class="h-full transition-[flex-grow] duration-200 first:rounded-s-full last:rounded-e-full"
        :class="part.swatch"
        :style="{ flexGrow: part.value }"
      />
    </div>
    <dl class="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
      <div v-for="part in parts" :key="part.key" class="flex flex-col">
        <dt class="flex items-center gap-1.5 text-sm text-muted-color">
          <span class="size-2 rounded-full" :class="part.swatch" aria-hidden="true" />
          {{ t(`agents.aging.${part.key}`) }}
        </dt>
        <dd
          dir="ltr"
          class="font-semibold rtl:text-right"
          :class="part.value ? 'text-color-emphasis' : 'text-muted-color'"
        >
          {{ formatMoney(part.value) }}
        </dd>
      </div>
    </dl>
  </div>
</template>
