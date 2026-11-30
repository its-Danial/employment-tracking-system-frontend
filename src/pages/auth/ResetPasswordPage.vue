<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { z } from 'zod'
import authServices from '@/api/services/auth-services'
import { useFormRules } from '@/composables/use-form-rules'
import { useToastStore } from '@/stores/toast'
import { RouteName } from '@/types/router'
import type { FormSubmitEvent } from '@primevue/forms/form'
import { zodResolver } from '@primevue/forms/resolvers/zod'

/**
 * Opened from the reset email (`/auth/reset-password?token=...`)
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const rules = useFormRules()
const toast = useToastStore()

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))

const resolver = computed(() =>
  zodResolver(z.object({ password: rules.password(t('auth.newPassword')) }))
)

const form = ref({ password: '' })
const loading = ref(false)

async function handleSubmit(event: FormSubmitEvent) {
  if (!event.valid) return
  try {
    loading.value = true
    const { password } = event.values as typeof form.value
    await authServices.resetPassword({ token: token.value, password })
    toast.success(t('auth.passwordChanged'))
    await router.replace({ name: RouteName.Login })
  } catch {
    // The API error toast says the link expired or was used
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex w-full max-w-sm flex-col gap-10">
    <header class="flex flex-col gap-2">
      <h2 class="text-3xl leading-tight font-semibold tracking-tight text-color-emphasis">
        {{ t('auth.resetTitle') }}
      </h2>
      <p class="text-muted-color">{{ t('auth.resetHint') }}</p>
    </header>

    <Message v-if="!token" severity="error">{{ t('auth.linkMissing') }}</Message>

    <Form
      v-else
      v-slot="$form"
      :initial-values="form"
      :resolver
      class="flex flex-col gap-5"
      @submit="handleSubmit"
    >
      <div class="flex w-full flex-col gap-1.5">
        <label for="password">{{ t('auth.newPassword') }}</label>
        <Password
          v-model="form.password"
          input-id="password"
          name="password"
          autocomplete="new-password"
          toggle-mask
          fluid
          :feedback="false"
        >
          <template #unmaskicon="{ toggleCallback }">
            <EyeIcon class="p-password-toggle-mask-icon cursor-pointer" @click="toggleCallback" />
          </template>
          <template #maskicon="{ toggleCallback }">
            <EyeSlashIcon
              class="p-password-toggle-mask-icon cursor-pointer"
              @click="toggleCallback"
            />
          </template>
        </Password>
        <Message v-if="$form.password?.invalid" severity="error" size="small" variant="simple">
          {{ $form.password.error?.message }}
        </Message>
      </div>
      <Button :label="t('auth.savePassword')" type="submit" fluid :loading />
    </Form>

    <router-link
      :to="{ name: RouteName.ForgotPassword }"
      class="text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      {{ t('auth.askNewLink') }}
    </router-link>
  </div>
</template>
