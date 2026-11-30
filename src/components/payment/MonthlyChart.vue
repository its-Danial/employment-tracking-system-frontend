<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatMoney, formatMoneyCompact, formatMonth } from '@/lib/utils'
import type { MonthlyMoney } from '@/shared/entities'
import { useElementSize } from '@vueuse/core'

/**
 * One money figure per month, as bars (amounts in a month) or a line (a level at each month
 * end). Plain SVG: one series, one axis, a tooltip on hover or focus, and a hidden table for
 * screen readers.
 */
const {
  months,
  field,
  kind = 'bar',
  tone = 'primary',
  label,
} = defineProps<{
  months: MonthlyMoney[]
  field: 'collected' | 'overdue'
  kind?: 'bar' | 'line'
  /** `danger` for figures that need attention, like overdue */
  tone?: 'primary' | 'danger'
  /** What the chart shows, for screen readers and the table */
  label: string
}>()
const { t } = useI18n()

const HEIGHT = 180
const PAD = { top: 12, right: 8, bottom: 24, left: 56 }

const container = useTemplateRef('container')
const { width } = useElementSize(container)
const plotWidth = computed(() => Math.max(0, width.value - PAD.left - PAD.right))
const plotHeight = HEIGHT - PAD.top - PAD.bottom

const values = computed(() => months.map((month) => Math.max(0, month[field])))

/** A round axis top just above the largest value, e.g. 4.2M → 5M */
const axisMax = computed(() => {
  const max = Math.max(...values.value, 0)
  if (!max) return 1
  const step = 10 ** Math.floor(Math.log10(max))
  return ([1, 2, 2.5, 5, 10].find((n) => n * step >= max) ?? 10) * step
})
const ticks = computed(() => [0, axisMax.value / 2, axisMax.value])

const band = computed(() => (months.length ? plotWidth.value / months.length : 0))
const x = (index: number) => PAD.left + band.value * index + band.value / 2
const y = (value: number) => PAD.top + plotHeight - (value / axisMax.value) * plotHeight

/** Bars with rounded tops and a square foot on the baseline */
const bars = computed(() => {
  const barWidth = Math.min(28, band.value * 0.6)
  const radius = Math.min(4, barWidth / 2)
  return values.value.map((value, index) => {
    const left = x(index) - barWidth / 2
    const top = y(value)
    const base = y(0)
    const r = Math.min(radius, base - top)
    return value > 0
      ? `M${left},${base} V${top + r} Q${left},${top} ${left + r},${top} H${left + barWidth - r} Q${left + barWidth},${top} ${left + barWidth},${top + r} V${base} Z`
      : ''
  })
})
const linePoints = computed(() =>
  values.value.map((value, index) => `${x(index)},${y(value)}`).join(' ')
)

// Every month label fits up to a year; beyond that every third
const showLabel = (index: number) => months.length <= 12 || index % 3 === 0

const active = ref<number | null>(null)
const tooltip = computed(() => {
  if (active.value === null) return null
  const month = months[active.value]
  if (!month) return null
  return {
    left: Math.min(Math.max(x(active.value), 70), width.value - 70),
    top: y(values.value[active.value]!),
    title: formatMonth(month.month, { withYear: true }),
    value: formatMoney(month[field]),
  }
})

const markClass = computed(() =>
  tone === 'danger' ? 'text-red-600 dark:text-red-400' : 'text-primary'
)
</script>

<template>
  <div ref="container" class="relative w-full" dir="ltr">
    <svg
      v-if="width > 0"
      :width="width"
      :height="HEIGHT"
      role="img"
      :aria-label="label"
      class="block overflow-visible"
      @mouseleave="active = null"
    >
      <!-- Recessive grid with compact labels on the left -->
      <g class="text-surface-200 dark:text-surface-800">
        <line
          v-for="tick in ticks"
          :key="tick"
          :x1="PAD.left"
          :x2="width - PAD.right"
          :y1="y(tick)"
          :y2="y(tick)"
          stroke="currentColor"
          :stroke-dasharray="tick === 0 ? undefined : '2 4'"
        />
      </g>
      <text
        v-for="tick in ticks"
        :key="`label-${tick}`"
        :x="PAD.left - 8"
        :y="y(tick)"
        text-anchor="end"
        dominant-baseline="middle"
        class="fill-current text-xs text-muted-color"
      >
        {{ formatMoneyCompact(tick) }}
      </text>
      <template v-for="(month, index) in months" :key="month.month">
        <text
          v-if="showLabel(index)"
          :x="x(index)"
          :y="HEIGHT - 6"
          text-anchor="middle"
          class="fill-current text-xs text-muted-color"
        >
          {{ formatMonth(month.month) }}
        </text>
      </template>

      <g :class="markClass">
        <template v-if="kind === 'bar'">
          <path
            v-for="(path, index) in bars"
            :key="index"
            :d="path"
            fill="currentColor"
            class="transition-opacity duration-150"
            :class="{ 'opacity-50': active !== null && active !== index }"
          />
        </template>
        <template v-else>
          <line
            v-if="active !== null"
            :x1="x(active)"
            :x2="x(active)"
            :y1="PAD.top"
            :y2="y(0)"
            class="text-surface-300 dark:text-surface-700"
            stroke="currentColor"
          />
          <polyline
            :points="linePoints"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
          <circle
            v-for="(value, index) in values"
            :key="index"
            :cx="x(index)"
            :cy="y(value)"
            :r="active === index ? 5 : 4"
            fill="currentColor"
            class="stroke-surface-0 dark:stroke-surface-900"
            stroke-width="2"
          />
        </template>
      </g>

      <!-- Hit areas the full height of each month, bigger than the marks -->
      <rect
        v-for="(month, index) in months"
        :key="`hit-${month.month}`"
        :x="PAD.left + band * index"
        :y="PAD.top"
        :width="band"
        :height="plotHeight"
        fill="transparent"
        tabindex="0"
        :aria-label="`${formatMonth(month.month, { withYear: true })}: ${formatMoney(month[field])}`"
        class="outline-none focus-visible:stroke-primary"
        @mouseenter="active = index"
        @focus="active = index"
        @blur="active = null"
      />
    </svg>

    <div
      v-if="tooltip"
      class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-surface-200 bg-surface-0 px-2.5 py-1.5 text-sm shadow-md dark:border-surface-700 dark:bg-surface-900"
      :style="{ left: `${tooltip.left}px`, top: `${tooltip.top - 8}px` }"
    >
      <div class="text-muted-color">{{ tooltip.title }}</div>
      <div class="font-semibold text-color-emphasis">{{ tooltip.value }}</div>
    </div>

    <table class="sr-only">
      <caption>
        {{
          label
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ t('payments.month') }}</th>
          <th scope="col">{{ label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="month in months" :key="month.month">
          <td>{{ formatMonth(month.month, { withYear: true }) }}</td>
          <td>{{ formatMoney(month[field]) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
