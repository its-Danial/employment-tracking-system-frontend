import type { PaginatedResponse, PaginationQuery, SuccessResponse } from '@/shared/api'
import type { PaymentKind, PaymentMethod } from '@/shared/candidate'
import type {
  CandidateLedger,
  CollectedByAgent,
  MonthlyMoney,
  Payment,
  PaymentTotals,
} from '@/shared/entities'
import type { UUID } from '@/shared/utils'

// REQUEST
export interface PaymentsQuery extends PaginationQuery<'paidOn' | 'amount' | 'createdAt'> {
  /** Entries on this agent's account */
  agentUuid?: UUID
  kind?: PaymentKind
  method?: PaymentMethod
  /** `YYYY-MM-DD` */
  from?: string
  to?: string
}

/** `YYYY-MM-DD`, the last 12 months when left out */
export interface MoneyTrendsQuery {
  from?: string
  to?: string
  agentUuid?: UUID
}

export interface PeriodQuery {
  from?: string
  to?: string
}

// RESPONSE
export type PaymentsResponse = PaginatedResponse<Payment>
export type PaymentTotalsResponse = SuccessResponse<PaymentTotals>
export type CandidateLedgerResponse = SuccessResponse<CandidateLedger>
export type MoneyTrendsResponse = SuccessResponse<MonthlyMoney[]>
export type CollectedByAgentResponse = SuccessResponse<CollectedByAgent[]>
