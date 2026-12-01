import { type MaybeRefOrGetter, computed, onBeforeUnmount, toValue, useId } from 'vue'
import type { DialogTourName } from '@/config/tours'
import { useTourStore } from '@/stores/tour'

/** Long enough for the dialog's open animation, so steps are measured where they end up */
const OPEN_DELAY_MS = 250

/**
 * Walkthrough for a dialog: runs once the first time it opens, `start` replays it. Spread
 * `dialogProps` on the PrimeVue Dialog and render the title with `titleId` (see DialogTitle).
 */
export function useDialogTour(name: MaybeRefOrGetter<DialogTourName | undefined>) {
  const tour = useTourStore()
  const titleId = useId()
  let timer: ReturnType<typeof setTimeout> | undefined

  const dialogElement = () =>
    document.getElementById(titleId)?.closest<HTMLElement>('[role="dialog"]') ?? undefined

  function start() {
    const tourName = toValue(name)
    const dialog = dialogElement()
    if (tourName && dialog) tour.startDialog(tourName, dialog)
  }

  function onShow() {
    const tourName = toValue(name)
    if (!tourName || tour.hasSeen(tourName)) return
    timer = setTimeout(() => !tour.isActive && start(), OPEN_DELAY_MS)
  }

  function onHide() {
    clearTimeout(timer)
    const tourName = toValue(name)
    if (tourName) tour.stop(tourName)
  }
  onBeforeUnmount(onHide)

  const dialogProps = computed(() => ({
    // The custom title replaces PrimeVue's, which carried the dialog's accessible name
    pt: { root: { 'aria-labelledby': titleId } },
    // Esc while the walkthrough runs closes only the walkthrough
    closeOnEscape: !tour.isActive,
    onShow,
    onHide,
  }))

  return { titleId, hasTour: computed(() => !!toValue(name)), start, dialogProps }
}
