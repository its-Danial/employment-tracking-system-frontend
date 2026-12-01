<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogTitle from '@/components/form/DialogTitle.vue'
import FormField from '@/components/form/FormField.vue'
import { useDialogTour } from '@/composables/use-dialog-tour'
import { getFieldErrors } from '@/lib/api-errors'
import { markFirstField } from '@/lib/dialog'
import { formatBackendDateForDisplay, formatMoney, parsePickedDate, toApiDate } from '@/lib/utils'
import {
  PAYMENT_KIND,
  PAYMENT_METHOD,
  type PaymentKind,
  type PaymentMethod,
} from '@/shared/candidate'
import type { AgentPaymentRequest } from '@/shared/entities'
import type { UUID } from '@/shared/utils'
import { useToastStore } from '@/stores/toast'

/**
 * Adds one entry to a candidate's or an agent's account: money received, a charge, or a
 * refund. The parent saves it, so the same form serves both accounts.
 */
const {
  subject,
  kinds = [PAYMENT_KIND.payment, PAYMENT_KIND.charge, PAYMENT_KIND.refund],
  initialKind,
  chargeAmount = null,
  termsDays = null,
  candidates,
  balance,
  save,
} = defineProps<{
  /** Whose account, shown under the title */
  subject: string
  kinds?: PaymentKind[]
  initialKind?: PaymentKind
  /** Filled in for a charge, e.g. the agent's agreed fee */
  chargeAmount?: number | null
  /** Charges get a due date this many days after the charge, null for no due date */
  termsDays?: number | null
  /** An agent's candidates, a charge can be for one of them */
  candidates?: { uuid: UUID; name: string }[]
  /** The account's balance now, to show what it will be after this entry */
  balance?: number
  save: (payload: AgentPaymentRequest) => Promise<unknown>
}>()
const visible = defineModel<boolean>('visible', { required: true })

const { t } = useI18n()
const toast = useToastStore()
const formRef = useTemplateRef('form')
const { titleId, start: startTour, dialogProps } = useDialogTour('recordMoney')
const saving = ref(false)

const emptyValues = (kind: PaymentKind = initialKind ?? kinds[0]!) => ({
  kind,
  amount: (kind === PAYMENT_KIND.charge ? chargeAmount : null) as number | null,
  description: kind === PAYMENT_KIND.charge ? t('payments.descriptionPlaceholder') : '',
  method: PAYMENT_METHOD.cash as PaymentMethod | null,
  reference: '',
  paidOn: new Date() as Date | null,
  dueOn: null as Date | null,
  candidateUuid: null as UUID | null,
})
const values = ref(emptyValues())
const errors = ref<Record<string, string>>({})
// Taken on open, so the preview doesn't jump when the saved entry updates the balance
const startBalance = ref(balance)
watch(visible, (open) => {
  if (!open) return
  values.value = emptyValues()
  errors.value = {}
  startBalance.value = balance
})

// Switching kind refills what depends on it, keeping the date
watch(
  () => values.value.kind,
  (kind) => {
    const { paidOn } = values.value
    values.value = { ...emptyValues(kind), paidOn }
  }
)

const isCharge = computed(() => values.value.kind === PAYMENT_KIND.charge)
const hasDueDate = computed(() => isCharge.value && termsDays !== null)
const kindOptions = computed(() =>
  kinds.map((value) => ({ value, label: t(`payments.kind.${value}`) }))
)
const methodOptions = computed(() =>
  Object.values(PAYMENT_METHOD).map((value) => ({ value, label: t(`payments.method.${value}`) }))
)

/** The agent's terms from the charge date, unless a due date is picked */
const defaultDueOn = computed(() => {
  const day = parsePickedDate(values.value.paidOn)
  if (!day || termsDays === null) return null
  const due = new Date(day)
  due.setDate(due.getDate() + termsDays)
  return due
})

const balanceAfter = computed(() => {
  const amount = values.value.amount ?? 0
  const before = startBalance.value
  if (before === undefined || !amount) return null
  return values.value.kind === PAYMENT_KIND.payment ? before - amount : before + amount
})

function validate() {
  const { amount, description, paidOn, dueOn } = values.value
  errors.value = {}
  if (!amount || amount < 1) {
    errors.value.amount = t('validation.required', { field: t('payments.amount') })
  }
  if (isCharge.value && !description.trim()) {
    errors.value.description = t('validation.required', { field: t('payments.description') })
  }
  const day = parsePickedDate(paidOn)
  if (!day) errors.value.paidOn = t('validation.required', { field: t('payments.date') })
  else if (day > new Date()) {
    errors.value.paidOn = t('validation.pastDate', { field: t('payments.date') })
  }
  const due = parsePickedDate(dueOn)
  if (hasDueDate.value && day && due && due < day) {
    errors.value.dueOn = t('payments.dueBeforeCharge')
  }
  return !Object.keys(errors.value).length
}

async function submit() {
  if (!validate()) return
  const { kind, amount, description, method, reference, paidOn, dueOn, candidateUuid } =
    values.value
  const due = parsePickedDate(dueOn)
  saving.value = true
  try {
    await save({
      kind,
      amount: amount!,
      description: description.trim() || null,
      method: isCharge.value ? null : method,
      reference: reference.trim() || null,
      paidOn: toApiDate(parsePickedDate(paidOn)!),
      dueOn: hasDueDate.value && due ? toApiDate(due) : null,
      candidateUuid: isCharge.value ? candidateUuid : null,
    })
    toast.success(t('payments.saved'))
    visible.value = false
  } catch (error) {
    errors.value = getFieldErrors(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    v-bind="dialogProps"
    :style="{ width: '32rem' }"
    :breakpoints="{ '640px': '94vw' }"
    @show="markFirstField(formRef)"
  >
    <template #header>
      <DialogTitle :id="titleId" :title="t('payments.recordTitle')" has-tour @help="startTour" />
    </template>
    <form ref="form" class="flex flex-col gap-5" novalidate @submit.prevent="submit">
      <p class="-mt-2 text-muted-color">{{ subject }}</p>
      <SelectButton
        v-if="kindOptions.length > 1"
        data-tour="kind"
        v-model="values.kind"
        :options="kindOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        :aria-label="t('payments.kind.payment')"
        class="w-full *:flex-1"
      />
      <FormField
        v-if="isCharge && candidates"
        data-tour="candidate"
        :label="t('payments.forCandidate')"
        for="payment-candidate"
        optional
        :server-error="errors.candidateUuid"
      >
        <Select
          v-model="values.candidateUuid"
          input-id="payment-candidate"
          :options="candidates"
          option-label="name"
          option-value="uuid"
          :placeholder="t('payments.noCandidate')"
          filter
          show-clear
          fluid
        />
      </FormField>
      <div data-tour="amount" class="grid gap-4 sm:grid-cols-2">
        <FormField :label="t('payments.amount')" for="payment-amount" :server-error="errors.amount">
          <InputNumber
            v-model="values.amount"
            input-id="payment-amount"
            @input="values.amount = typeof $event.value === 'number' ? $event.value : null"
            :min="1"
            :max="10000000"
            :use-grouping="true"
            locale="en-PK"
            :invalid="!!errors.amount"
            dir="ltr"
            fluid
          />
        </FormField>
        <FormField :label="t('payments.date')" for="payment-date" :server-error="errors.paidOn">
          <DatePicker
            v-model="values.paidOn"
            input-id="payment-date"
            date-format="dd/mm/yy"
            :max-date="new Date()"
            :invalid="!!errors.paidOn"
            show-icon
            icon-display="input"
            dir="ltr"
            fluid
          />
        </FormField>
      </div>
      <div class="grid gap-4" :class="{ 'sm:grid-cols-2': hasDueDate }">
        <FormField
          :label="t('payments.description')"
          for="payment-description"
          :optional="!isCharge"
          :server-error="errors.description"
        >
          <InputText
            id="payment-description"
            v-model="values.description"
            :invalid="!!errors.description"
            fluid
          />
        </FormField>
        <FormField
          v-if="hasDueDate"
          data-tour="due"
          :label="t('payments.dueOn')"
          for="payment-due"
          :server-error="errors.dueOn"
        >
          <DatePicker
            v-model="values.dueOn"
            input-id="payment-due"
            date-format="dd/mm/yy"
            :min-date="parsePickedDate(values.paidOn) ?? undefined"
            :placeholder="defaultDueOn ? formatBackendDateForDisplay(toApiDate(defaultDueOn)) : ''"
            :invalid="!!errors.dueOn"
            show-icon
            icon-display="input"
            dir="ltr"
            fluid
          />
        </FormField>
      </div>
      <div v-if="!isCharge" data-tour="method" class="grid gap-4 sm:grid-cols-2">
        <FormField
          :label="t('payments.method_label')"
          for="payment-method"
          :server-error="errors.method"
        >
          <Select
            v-model="values.method"
            input-id="payment-method"
            :options="methodOptions"
            option-label="label"
            option-value="value"
            fluid
          />
        </FormField>
        <FormField
          :label="t('payments.reference')"
          for="payment-reference"
          optional
          :server-error="errors.reference"
        >
          <InputText id="payment-reference" v-model="values.reference" dir="ltr" fluid />
        </FormField>
      </div>
      <p v-if="hasDueDate && !values.dueOn" class="-mt-2 text-sm text-muted-color">
        {{ t('payments.dueByTerms', { count: termsDays! }) }}
      </p>

      <div class="flex flex-wrap items-center justify-end gap-3">
        <p
          v-if="balanceAfter !== null"
          data-tour="balance"
          class="me-auto text-sm text-muted-color"
          aria-live="polite"
        >
          {{ t('payments.balanceAfter') }}
          <span dir="ltr" class="font-semibold text-color-emphasis">
            {{ formatMoney(balanceAfter) }}
          </span>
        </p>
        <Button
          type="button"
          :label="t('common.cancel')"
          severity="secondary"
          variant="text"
          @click="visible = false"
        />
        <Button type="submit" :label="t('payments.save')" :loading="saving" />
      </div>
    </form>
  </Dialog>
</template>
