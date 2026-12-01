<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { QuestionMarkCircleIcon } from '@heroicons/vue/24/outline'

/** Dialog header title, with a button that replays the dialog's walkthrough when it has one */
defineProps<{ id: string; title: string; hasTour?: boolean }>()
defineEmits<{ help: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex min-w-0 items-center gap-1">
    <span :id class="p-dialog-title">{{ title }}</span>
    <Button
      v-if="hasTour"
      :aria-label="t('tours.helpDialog')"
      :title="t('tours.helpDialog')"
      variant="text"
      severity="secondary"
      rounded
      class="size-8 shrink-0"
      @mousedown.stop
      @click="$emit('help')"
    >
      <template #icon><QuestionMarkCircleIcon /></template>
    </Button>
  </div>
</template>
