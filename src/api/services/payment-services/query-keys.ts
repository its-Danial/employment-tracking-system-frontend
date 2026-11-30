import type { MaybeRefOrGetter } from 'vue'
import type { Candidate } from '@/shared/entities'
import type { MoneyTrendsQuery, PaymentsQuery, PeriodQuery } from './types'

/**
 * `queryClient.invalidateQueries({ queryKey: paymentQueryKeys.all })` refreshes every list,
 * total and candidate ledger
 */
const all = ['payments'] as const

export default {
  all,
  list: (params?: MaybeRefOrGetter<PaymentsQuery | undefined>) => [...all, 'list', params] as const,
  totals: (params?: MaybeRefOrGetter<PaymentsQuery | undefined>) =>
    [...all, 'totals', params] as const,
  trends: (params?: MaybeRefOrGetter<MoneyTrendsQuery | undefined>) =>
    [...all, 'trends', params] as const,
  byAgent: (params?: MaybeRefOrGetter<PeriodQuery | undefined>) =>
    [...all, 'by-agent', params] as const,
  ledger: (uuid: MaybeRefOrGetter<Candidate['uuid']>) => [...all, 'ledger', uuid] as const,
} as const
