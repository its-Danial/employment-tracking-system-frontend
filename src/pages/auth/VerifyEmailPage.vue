<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getErrorMessage } from '@/lib/api-errors'
import { useToastStore } from '@/stores/toast'
import { useUserStore } from '@/stores/user'
import { RouteName } from '@/types/router'

/**
 * Opened from the sign-up email (`/auth/verify-email?token=...`). Confirms the email and logs
 * the user straight in.
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const userStore = useUserStore()

const error = ref<string | null>(null)

onMounted(async () => {
  const token = typeof route.query.token === 'string' ? route.query.token : ''
  if (!token) {
    error.value = t('auth.linkMissing')
    return
  }
  try {
    await userStore.verifyEmail(token)
    toast.success(t('auth.emailConfirmed'))
    await router.replace({ name: RouteName.Dashboard })
  } catch (failure) {
    error.value = getErrorMessage(failure)
  }
})
</script>

<template>
  <div class="flex w-full max-w-sm flex-col gap-6">
    <h2 class="text-3xl leading-tight font-semibold tracking-tight text-color-emphasis">
      {{ t('pageTitles.verifyEmail') }}
    </h2>
    <Message v-if="error" severity="error">{{ error }}</Message>
    <p v-else class="text-muted-color" role="status">{{ t('auth.verifying') }}</p>
    <router-link
      v-if="error"
      :to="{ name: RouteName.Login }"
      class="text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      {{ t('auth.backToLogin') }}
    </router-link>
  </div>
</template>
