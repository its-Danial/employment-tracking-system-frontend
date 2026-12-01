<script setup lang="ts">
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import { directoryQueries } from '@/api/services/directory-services'
import FormDialog from '@/components/form/FormDialog.vue'
import FormField from '@/components/form/FormField.vue'
import { useEditForm } from '@/composables/use-edit-form'
import { useFormRules } from '@/composables/use-form-rules'
import { fromApiDate, parsePickedDate, toApiDate } from '@/lib/utils'
import { DEFAULT_PAYMENT_TERMS_DAYS } from '@/shared/candidate'
import type { Agent } from '@/shared/entities'
import { PERMISSIONS } from '@/shared/permissions'
import { useToastStore } from '@/stores/toast'
import { useUserStore } from '@/stores/user'

/** Adds an agent, or edits `agent`. The agreed fee is only shown to people who see money. */
const { agent } = defineProps<{ agent?: Agent }>()
const visible = defineModel<boolean>('visible', { required: true })

const { t } = useI18n()
const toast = useToastStore()
const rules = useFormRules()
const canSeeMoney = useUserStore().can(PERMISSIONS.payments.view)
const saveAgent = directoryQueries.useSaveAgent()

const form = useEditForm(
  () => ({
    name: '',
    contactPhone: '',
    contactEmail: '',
    hireDate: null as Date | null,
    notes: '',
    isActive: true,
    candidateFee: null as number | null,
    paymentTermsDays: DEFAULT_PAYMENT_TERMS_DAYS as number | null,
  }),
  () =>
    z.object({
      name: rules.text(t('agents.name'), { min: 2, max: 100 }),
      contactPhone: rules.optionalText(t('agents.phone'), { max: 30 }),
      contactEmail: z.union([z.literal(''), rules.email(t('agents.email'))]),
      hireDate: rules.optionalDate(t('agents.hireDate'), { past: true }),
      notes: rules.optionalText(t('agents.notes'), { max: 2000 }),
    })
)

watch(visible, (open) => {
  if (!open) return
  form.reset(
    agent && {
      name: agent.name,
      contactPhone: agent.contactPhone ?? '',
      contactEmail: agent.contactEmail ?? '',
      hireDate: fromApiDate(agent.hireDate),
      notes: agent.notes ?? '',
      isActive: agent.isActive,
      candidateFee: agent.candidateFee,
      paymentTermsDays: agent.paymentTermsDays,
    }
  )
})

async function submit() {
  if (!form.validate()) return
  const { name, contactPhone, contactEmail, hireDate, notes, isActive, candidateFee } =
    form.values.value
  const picked = parsePickedDate(hireDate)
  try {
    await saveAgent.mutateAsync({
      uuid: agent?.uuid,
      name: name.trim(),
      contactPhone: contactPhone.trim() || null,
      contactEmail: contactEmail.trim() || null,
      hireDate: picked ? toApiDate(picked) : null,
      notes: notes.trim() || null,
      isActive,
      candidateFee,
      paymentTermsDays: form.values.value.paymentTermsDays ?? DEFAULT_PAYMENT_TERMS_DAYS,
    })
    toast.success(t('common.saved'))
    visible.value = false
  } catch (error) {
    form.showServerErrors(error)
  }
}
</script>

<template>
  <FormDialog
    v-model:visible="visible"
    :title="agent ? t('agents.edit') : t('agents.add')"
    :saving="saveAgent.isPending.value"
    tour="agentForm"
    @submit="submit"
  >
    <FormField :label="t('agents.name')" for="agent-name" :server-error="form.errors.value.name">
      <InputText
        id="agent-name"
        v-model="form.values.value.name"
        :invalid="!!form.errors.value.name"
        fluid
      />
    </FormField>
    <div class="grid gap-4 sm:grid-cols-2">
      <FormField
        :label="t('agents.phone')"
        for="agent-phone"
        optional
        :server-error="form.errors.value.contactPhone"
      >
        <InputText
          id="agent-phone"
          v-model="form.values.value.contactPhone"
          type="tel"
          dir="ltr"
          fluid
        />
      </FormField>
      <FormField
        :label="t('agents.email')"
        for="agent-email"
        optional
        :server-error="form.errors.value.contactEmail"
      >
        <InputText
          id="agent-email"
          v-model="form.values.value.contactEmail"
          type="email"
          dir="ltr"
          fluid
        />
      </FormField>
    </div>
    <div v-if="canSeeMoney" data-tour="money" class="grid gap-4 sm:grid-cols-2">
      <FormField
        :label="t('agents.candidateFee')"
        for="agent-fee"
        optional
        :hint="t('agents.candidateFeeHint')"
        :server-error="form.errors.value.candidateFee"
      >
        <InputNumber
          v-model="form.values.value.candidateFee"
          input-id="agent-fee"
          :min="0"
          :max="10000000"
          locale="en-PK"
          dir="ltr"
          fluid
        />
      </FormField>
      <FormField
        :label="t('agents.paymentTerms')"
        for="agent-terms"
        :hint="t('agents.paymentTermsHint')"
        :server-error="form.errors.value.paymentTermsDays"
      >
        <InputNumber
          v-model="form.values.value.paymentTermsDays"
          input-id="agent-terms"
          :min="0"
          :max="365"
          :suffix="` ${t('agents.days')}`"
          dir="ltr"
          fluid
        />
      </FormField>
    </div>
    <FormField
      :label="t('agents.hireDate')"
      for="agent-hire-date"
      optional
      :server-error="form.errors.value.hireDate"
    >
      <DatePicker
        v-model="form.values.value.hireDate"
        input-id="agent-hire-date"
        date-format="dd/mm/yy"
        placeholder="dd/mm/yyyy"
        :max-date="new Date()"
        show-icon
        icon-display="input"
        dir="ltr"
        fluid
      />
    </FormField>
    <FormField
      :label="t('agents.notes')"
      for="agent-notes"
      optional
      :server-error="form.errors.value.notes"
    >
      <Textarea id="agent-notes" v-model="form.values.value.notes" rows="2" auto-resize fluid />
    </FormField>
    <label data-tour="active" class="flex w-fit items-center gap-3">
      <ToggleSwitch v-model="form.values.value.isActive" />
      {{ t('agents.active') }}
    </label>
  </FormDialog>
</template>
