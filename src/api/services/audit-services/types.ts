import type { PaginatedResponse } from '@/shared/api'
import type { AuditAction } from '@/shared/audit'
import type { AuditLogEntry } from '@/shared/entities'
import type { UUID } from '@/shared/utils'

// REQUEST
export interface AuditLogsQuery {
  page?: number
  perPage?: number
  userUuid?: UUID
  /** Everything about one record, e.g. a candidate */
  subjectUuid?: UUID
  action?: AuditAction
  /** `YYYY-MM-DD` */
  from?: string
  to?: string
}

// RESPONSE
export type AuditLogsResponse = PaginatedResponse<AuditLogEntry>
