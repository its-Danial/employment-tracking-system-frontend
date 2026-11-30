import { type MaybeRefOrGetter, toValue } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import services from './services'
import type { AuditLogsQuery } from './types'

export const auditQueryKeys = {
  all: ['audit-logs'] as const,
  list: (params?: MaybeRefOrGetter<AuditLogsQuery | undefined>) =>
    ['audit-logs', 'list', params] as const,
}

export default {
  useAuditLogs(params?: MaybeRefOrGetter<AuditLogsQuery | undefined>) {
    return useQuery({
      queryKey: auditQueryKeys.list(params),
      queryFn: ({ signal }) => services.fetchAuditLogs(toValue(params), signal),
      placeholderData: keepPreviousData,
    })
  },
} as const
