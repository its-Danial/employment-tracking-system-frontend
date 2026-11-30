import api from '@/api'
import endpoints from '@/api/endpoints'
import type { AuditLogsQuery, AuditLogsResponse } from './types'

export default {
  async fetchAuditLogs(params?: AuditLogsQuery, signal?: AbortSignal) {
    return (await api.get<AuditLogsResponse>(endpoints.AUDIT_LOGS, { params, signal })).data
  },
}
