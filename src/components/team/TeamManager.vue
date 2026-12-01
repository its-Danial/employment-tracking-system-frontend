<script setup lang="ts">
import { useConfirm } from 'primevue/useconfirm'
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import { type TeamScope, teamQueries } from '@/api/services/team-services'
import AppCard from '@/components/AppCard.vue'
import InitialsAvatar from '@/components/InitialsAvatar.vue'
import FormDialog from '@/components/form/FormDialog.vue'
import FormField from '@/components/form/FormField.vue'
import { useConfirmDelete } from '@/composables/use-confirm-delete'
import { useEditForm } from '@/composables/use-edit-form'
import { useFormRules } from '@/composables/use-form-rules'
import type { User } from '@/shared/entities'
import type { UUID } from '@/shared/utils'
import { useToastStore } from '@/stores/toast'
import { RouteName } from '@/types/router'
import { useElementSize } from '@vueuse/core'

/**
 * A company's users: list, add, edit (role, active, new password) and delete. Used by the
 * Team page (the admin's own company) and the platform page (any company). The API enforces
 * the rules, e.g. the last admin can't be removed.
 */
const {
  scope,
  canCreate = true,
  canUpdate = true,
  canDelete = true,
  canSignOut = false,
  canViewActivity = false,
  currentUserUuid,
} = defineProps<{
  scope: TeamScope
  canCreate?: boolean
  canUpdate?: boolean
  canDelete?: boolean
  /** Own company only, the platform page can't sign users out */
  canSignOut?: boolean
  /** Links each user to their entries in the activity log */
  canViewActivity?: boolean
  /** Marked "You" in the list */
  currentUserUuid?: UUID
}>()

const { t } = useI18n()
const rules = useFormRules()
const toast = useToastStore()
const confirmDelete = useConfirmDelete()
const confirm = useConfirm()

const { data: usersRes, isLoading } = teamQueries.useUsers(() => scope)
const { data: rolesRes } = teamQueries.useRoles(() => scope)
const saveUser = teamQueries.useSaveUser(() => scope)
const deleteUser = teamQueries.useDeleteUser(() => scope)
const signOutUser = teamQueries.useSignOutUser()
const signOutEveryone = teamQueries.useSignOutEveryone()

// "No role" is a real choice. Select shows a null value as empty, so it's also the placeholder.
// Role names alone mean little to most people, so each one says what it lets them do
const roleOptions = computed(() => [
  { uuid: null, name: t('team.noRole'), description: t('team.noRoleDescription') },
  ...(rolesRes.value?.data ?? []).map(({ uuid, name, description }) => ({
    uuid,
    name,
    description,
  })),
])
const roleDescription = (roleUuid: UUID | null | undefined) =>
  roleOptions.value.find((option) => option.uuid === (roleUuid ?? null))?.description
// Descriptions wrap, without a limit the list would stretch past the field
const roleSelect = useTemplateRef<{ $el: HTMLElement }>('roleSelect')
const { width: roleSelectWidth } = useElementSize(() => roleSelect.value?.$el, undefined, {
  box: 'border-box',
})

// --- Add / edit ---
const isEditing = ref(false)
const editing = ref<User>()
const form = useEditForm(
  () => ({
    fullName: '',
    email: '',
    password: '',
    roleUuid: null as UUID | null,
    isActive: true,
  }),
  () =>
    z.object({
      fullName: rules.text(t('team.name'), { min: 2, max: 100 }),
      email: rules.email(t('team.email')),
      // Required for a new user, optional when editing (empty keeps the current one)
      password: editing.value
        ? z.union([z.literal(''), rules.password(t('team.password'))])
        : rules.password(t('team.password')),
    })
)

function openForm(user?: User) {
  editing.value = user
  form.reset(
    user && {
      fullName: user.fullName ?? '',
      email: user.email,
      roleUuid: user.roleUuid,
      isActive: user.isActive,
    }
  )
  isEditing.value = true
}

async function submit() {
  if (!form.validate()) return
  const { fullName, email, password, roleUuid, isActive } = form.values.value
  try {
    await saveUser.mutateAsync({
      uuid: editing.value?.uuid,
      fullName: fullName.trim(),
      email: email.trim(),
      roleUuid,
      isActive,
      ...(password ? { password } : {}),
    })
    toast.success(editing.value ? t('common.saved') : t('team.added', { name: fullName.trim() }))
    isEditing.value = false
  } catch (error) {
    form.showServerErrors(error)
  }
}

/** Asks first, then runs `action`. The API error toast explains any failure. */
const confirmSignOut = (message: string, action: () => Promise<void>) =>
  confirm.require({
    header: t('team.signOutTitle'),
    message,
    rejectProps: { label: t('common.cancel'), severity: 'secondary', outlined: true },
    acceptProps: { label: t('team.signOut'), severity: 'danger' },
    defaultFocus: 'reject',
    accept: async () => {
      try {
        await action()
        toast.success(t('team.signedOut'))
      } catch {
        // The API error toast already explains what went wrong
      }
    },
  })

const signOut = (user: User) =>
  confirmSignOut(t('team.signOutMessage', { name: user.fullName ?? user.email }), () =>
    signOutUser.mutateAsync(user.uuid)
  )
const signOutAll = () =>
  confirmSignOut(t('team.signOutAllMessage'), () => signOutEveryone.mutateAsync())

const remove = (user: User) =>
  confirmDelete({
    itemName: user.fullName ?? user.email,
    onConfirm: async () => {
      await deleteUser.mutateAsync(user.uuid)
      toast.success(t('common.deleted'))
    },
  })
</script>

<template>
  <div class="flex flex-col gap-4">
    <div v-if="canCreate || canSignOut" class="flex justify-end gap-2">
      <Button
        v-if="canSignOut"
        :label="t('team.signOutAll')"
        severity="secondary"
        variant="outlined"
        @click="signOutAll"
      >
        <template #icon><ArrowRightStartOnRectangleIcon /></template>
      </Button>
      <Button v-if="canCreate" data-tour="add" :label="t('team.add')" @click="openForm()">
        <template #icon><PlusIcon /></template>
      </Button>
    </div>

    <AppCard data-tour="list" class="p-0!">
      <ul class="divide-y divide-surface-200 dark:divide-surface-800" :aria-busy="isLoading">
        <template v-if="isLoading">
          <li v-for="n in 4" :key="n" class="flex items-center gap-3 px-4 py-3">
            <Skeleton shape="circle" size="2.5rem" />
            <div class="flex flex-1 flex-col gap-2">
              <Skeleton width="30%" height="0.875rem" />
              <Skeleton width="45%" height="0.75rem" />
            </div>
          </li>
        </template>
        <li
          v-for="user in usersRes?.data"
          v-else
          :key="user.uuid"
          class="flex items-center gap-3 px-4 py-3"
          :class="{ 'opacity-60': !user.isActive }"
        >
          <InitialsAvatar :name="user.fullName ?? user.email" />
          <div class="flex min-w-0 flex-1 flex-col">
            <span class="flex items-center gap-2 truncate font-medium text-color-emphasis">
              {{ user.fullName }}
              <Tag v-if="user.uuid === currentUserUuid" :value="t('team.you')" severity="info" />
            </span>
            <span dir="ltr" class="truncate text-sm text-muted-color rtl:text-right">
              {{ user.email }}
            </span>
          </div>
          <span class="hidden text-sm sm:block" :title="roleDescription(user.role?.uuid)">
            {{ user.role?.name ?? t('nav.noRole') }}
          </span>
          <Tag v-if="!user.isActive" :value="t('team.inactive')" severity="secondary" />
          <div class="flex shrink-0">
            <Button
              v-if="canViewActivity"
              :title="t('team.viewActivity')"
              as="router-link"
              :to="{ name: RouteName.ActivityLog, query: { userUuid: user.uuid } }"
              variant="text"
              severity="secondary"
              size="small"
              :aria-label="`${t('team.viewActivity')}: ${user.fullName ?? user.email}`"
            >
              <template #icon><ClipboardDocumentListIcon /></template>
            </Button>
            <Button
              v-if="canSignOut && user.isActive && user.uuid !== currentUserUuid"
              :title="t('team.signOut')"
              variant="text"
              severity="secondary"
              size="small"
              :aria-label="`${t('team.signOut')}: ${user.fullName ?? user.email}`"
              @click="signOut(user)"
            >
              <template #icon><ArrowRightStartOnRectangleIcon class="rtl:-scale-x-100" /></template>
            </Button>
            <Button
              v-if="canUpdate"
              variant="text"
              severity="secondary"
              size="small"
              :aria-label="`${t('common.edit')} ${user.fullName ?? user.email}`"
              @click="openForm(user)"
            >
              <template #icon><PencilIcon /></template>
            </Button>
            <Button
              v-if="canDelete && user.uuid !== currentUserUuid"
              variant="text"
              severity="secondary"
              size="small"
              :aria-label="`${t('common.delete')} ${user.fullName ?? user.email}`"
              class="hover:text-red-600!"
              @click="remove(user)"
            >
              <template #icon><TrashIcon /></template>
            </Button>
          </div>
        </li>
        <li v-if="!isLoading && !usersRes?.data.length" class="p-6 text-center text-muted-color">
          {{ t('team.empty') }}
        </li>
      </ul>
    </AppCard>

    <FormDialog
      v-model:visible="isEditing"
      :title="editing ? t('team.edit') : t('team.add')"
      :saving="saveUser.isPending.value"
      tour="userForm"
      @submit="submit"
    >
      <FormField :label="t('team.name')" for="user-name" :server-error="form.errors.value.fullName">
        <InputText
          id="user-name"
          v-model="form.values.value.fullName"
          :invalid="!!form.errors.value.fullName"
          fluid
        />
      </FormField>
      <FormField :label="t('team.email')" for="user-email" :server-error="form.errors.value.email">
        <InputText
          id="user-email"
          v-model="form.values.value.email"
          type="email"
          dir="ltr"
          autocomplete="off"
          :invalid="!!form.errors.value.email"
          fluid
        />
      </FormField>
      <FormField
        data-tour="password"
        :label="editing ? t('team.newPassword') : t('team.password')"
        for="user-password"
        :optional="!!editing"
        :hint="editing ? t('team.passwordEditHint') : t('team.passwordHint')"
        :server-error="form.errors.value.password"
      >
        <Password
          v-model="form.values.value.password"
          input-id="user-password"
          :feedback="false"
          toggle-mask
          autocomplete="new-password"
          :invalid="!!form.errors.value.password"
          fluid
        />
      </FormField>
      <FormField
        data-tour="role"
        :label="t('team.role')"
        for="user-role"
        :hint="roleDescription(form.values.value.roleUuid)"
        :server-error="form.errors.value.roleUuid"
      >
        <Select
          ref="roleSelect"
          v-model="form.values.value.roleUuid"
          input-id="user-role"
          :options="roleOptions"
          :overlay-style="{ maxWidth: `${roleSelectWidth}px` }"
          option-label="name"
          option-value="uuid"
          :placeholder="t('team.noRole')"
          fluid
        >
          <template #option="{ option }">
            <div class="flex flex-col gap-0.5 py-0.5 whitespace-normal">
              <span class="font-medium">{{ option.name }}</span>
              <span class="text-sm text-muted-color">{{ option.description }}</span>
            </div>
          </template>
        </Select>
      </FormField>
      <label data-tour="active" class="flex w-fit items-center gap-3">
        <ToggleSwitch v-model="form.values.value.isActive" />
        {{ t('team.active') }}
      </label>
    </FormDialog>
  </div>
</template>
