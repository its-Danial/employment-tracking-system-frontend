import { type DriveStep, type Driver, driver } from 'driver.js'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { DIALOG_TOURS, type DialogTourName, TOURS, type Tour, WELCOME_TOUR } from '@/config/tours'
import i18n from '@/i18n'
import { useLocaleStore } from '@/stores/locale'
import { useUserStore } from '@/stores/user'
import type { RouteName } from '@/types/router'
import { useStorage } from '@vueuse/core'

const OPPOSITE_SIDE = { left: 'right', right: 'left' } as const

export const useTourStore = defineStore('tour', () => {
  const { t } = i18n.global
  const userStore = useUserStore()
  const localeStore = useLocaleStore()
  const route = useRoute()

  /** Tour names each user has seen, per browser. Keyed by user so a shared office PC works. */
  const seenByUser = useStorage<Record<string, string[]>>('tours-seen', {})
  const isActive = ref(false)
  /** Name of the running walkthrough, so a dialog only stops its own */
  const activeName = ref<string>()
  let active: Driver | undefined

  const pageTour = computed(() => TOURS[route.name as RouteName])

  const hasSeen = (name: string) =>
    !!userStore.user && !!seenByUser.value[userStore.user.uuid]?.includes(name)

  function markSeen(name: string) {
    const userUuid = userStore.user?.uuid
    if (!userUuid || hasSeen(name)) return
    seenByUser.value = {
      ...seenByUser.value,
      [userUuid]: [...(seenByUser.value[userUuid] ?? []), name],
    }
  }

  function findTarget(name: string, root: ParentNode) {
    const element = root.querySelector<HTMLElement>(`[data-tour="${name}"]`)
    return element && element.getClientRects().length ? element : undefined
  }

  function toDriveSteps(tour: Tour, root: ParentNode = document): DriveStep[] {
    return tour.steps.flatMap((step) => {
      const element = step.target ? findTarget(step.target, root) : undefined
      if (step.target && !element) return []
      // Sides are written for left-to-right, Urdu mirrors the layout
      const side =
        localeStore.isRtl && (step.side === 'left' || step.side === 'right')
          ? OPPOSITE_SIDE[step.side]
          : step.side
      return {
        element,
        popover: {
          // Rendered as HTML by driver.js: only ever our own locale texts, never record data
          title: t(`tours.${tour.name}.${step.key}.title`),
          description: t(`tours.${tour.name}.${step.key}.body`),
          side,
          align: 'start' as const,
        },
      }
    })
  }

  /** Stops the running walkthrough, or only the named one */
  function stop(name?: string) {
    if (!name || name === activeName.value) active?.destroy()
  }

  function run(name: string, steps: DriveStep[]) {
    stop()
    if (!steps.length) return false

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    active = driver({
      steps,
      animate: !reduceMotion,
      smoothScroll: !reduceMotion,
      overlayColor: '#05110d',
      // A dark page needs a darker veil for the highlighted part to stand out
      overlayOpacity: document.documentElement.classList.contains('dark') ? 0.78 : 0.6,
      stagePadding: 6,
      stageRadius: 10,
      popoverOffset: 12,
      popoverClass: 'tour-popover',
      // The highlighted part is for looking at, a click there would leave the walkthrough behind
      disableActiveInteraction: true,
      overlayClickBehavior: 'none',
      showProgress: steps.length > 1,
      progressText: t('tours.progress', { current: '{{current}}', total: '{{total}}' }),
      nextBtnText: t('tours.next'),
      prevBtnText: t('tours.back'),
      doneBtnText: t('tours.done'),
      closeBtnLabel: t('tours.close'),
      onDestroyed: () => {
        active = undefined
        activeName.value = undefined
        isActive.value = false
      },
    })
    active.drive()
    activeName.value = name
    isActive.value = true
    // Marked at the start, so closing early or reloading doesn't bring it back every time
    markSeen(name)
    return true
  }

  /** Runs the current page's walkthrough. Returns false when the page has nothing to show. */
  function start({ withWelcome = false } = {}) {
    const tour = pageTour.value
    if (!tour) return false
    const includeWelcome = withWelcome || tour.name === 'dashboard'
    const steps = [...(includeWelcome ? toDriveSteps(WELCOME_TOUR) : []), ...toDriveSteps(tour)]
    const started = run(tour.name, steps)
    if (started && includeWelcome) markSeen(WELCOME_TOUR.name)
    return started
  }

  /** Runs a dialog's walkthrough, looking for its steps only inside the dialog */
  function startDialog(name: DialogTourName, dialog: HTMLElement) {
    return run(name, toDriveSteps(DIALOG_TOURS[name], dialog))
  }

  /** The first visit to a page shows its walkthrough once, after the welcome the very first time */
  function startIfNew() {
    const tour = pageTour.value
    if (!tour || isActive.value || hasSeen(tour.name)) return
    // A dialog or menu opened in the meantime has the person's attention, try on the next visit
    if (document.querySelector('.p-dialog, .p-drawer, .p-menu-overlay, .p-select-overlay')) return
    start({ withWelcome: !hasSeen(WELCOME_TOUR.name) })
  }

  return { pageTour, isActive, hasSeen, start, startDialog, startIfNew, stop }
})
