<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import authServices from '@/api/services/auth-services'
import { useFormRules } from '@/composables/use-form-rules'
import { RouteName } from '@/types/router'
import type { FormSubmitEvent } from '@primevue/forms/form'
import { zodResolver } from '@primevue/forms/resolvers/zod'

/**
 * Asks for a reset link. The answer is the same whether or not the email has an account.
 */
const { t } = useI18n()
const rules = useFormRules()

const resolver = computed(() => zodResolver(z.object({ email: rules.email(t('auth.email')) })))

const form = ref({ email: '' })
const sentTo = ref<string | null>(null)
const loading = ref(false)

async function handleSubmit(event: FormSubmitEvent) {
  if (!event.valid) return
  try {
    loading.value = true
    const { email } = event.values as typeof form.value
    await authServices.forgotPassword(email)
    sentTo.value = email
  } catch {
    // The API error toast already explains what went wrong
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex w-full max-w-sm flex-col gap-10">
    <header class="flex flex-col gap-2">
      <h2 class="text-3xl leading-tight font-semibold tracking-tight text-color-emphasis">
        {{ t('auth.forgotTitle') }}
      </h2>
      <p class="text-muted-color">{{ t('auth.forgotHint') }}</p>
    </header>

    <Message v-if="sentTo" severity="success" role="status">
      {{ t('auth.linkSent', { email: sentTo }) }}
    </Message>

    <Form
      v-else
      v-slot="$form"
      :initial-values="form"
      :resolver
      class="flex flex-col gap-5"
      @submit="handleSubmit"
    >
      <div class="flex w-full flex-col gap-1.5">
        <label for="email">{{ t('auth.email') }}</label>
        <InputText
          id="email"
          v-model="form.email"
          name="email"
          type="email"
          autocomplete="email"
          dir="ltr"
          fluid
          placeholder="name@company.com"
          autofocus
        />
        <Message v-if="$form.email?.invalid" severity="error" size="small" variant="simple">
          {{ $form.email.error?.message }}
        </Message>
      </div>
      <Button :label="t('auth.sendLink')" type="submit" fluid :loading />
    </Form>

    <router-link
      :to="{ name: RouteName.Login }"
      class="text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      {{ t('auth.backToLogin') }}
    </router-link>
  </div>
</template>
