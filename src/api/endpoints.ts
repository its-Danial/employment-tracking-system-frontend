import type { Agent, Candidate, CandidateDocument, Payment, Trade } from '@/shared/entities'
import type { PlatformTenant } from '@/shared/platform'

export default {
  // AUTH
  REGISTER: 'auth/register',
  LOGIN: 'auth/login',
  LOGOUT: 'auth/logout',
  LOGOUT_OTHERS: 'auth/logout-others',
  ME: 'auth/me',
  FORGOT_PASSWORD: 'auth/forgot-password',
  RESET_PASSWORD: 'auth/reset-password',
  VERIFY_EMAIL: 'auth/verify-email',
  RESEND_VERIFICATION: 'auth/resend-verification',
  // TENANT
  TENANT_INFO: 'tenant/info',
  // Trades
  TRADES: 'trades',
  TRADE: (uuid: Trade['uuid']) => `trades/${uuid}`,
  // Recruitment
  DASHBOARD: 'dashboard',
  CANDIDATES: 'candidates',
  CANDIDATE_FORM_OPTIONS: 'candidates/form-options',
  CANDIDATE: (uuid: Candidate['uuid']) => `candidates/${uuid}`,
  CANDIDATE_STEPS: (uuid: Candidate['uuid']) => `candidates/${uuid}/steps`,
  CANDIDATE_DOCUMENTS: (uuid: Candidate['uuid']) => `candidates/${uuid}/documents`,
  CANDIDATE_DOCUMENT: (uuid: Candidate['uuid'], documentUuid: CandidateDocument['uuid']) =>
    `candidates/${uuid}/documents/${documentUuid}`,
  CANDIDATE_DOCUMENT_DOWNLOAD: (uuid: Candidate['uuid'], documentUuid: CandidateDocument['uuid']) =>
    `candidates/${uuid}/documents/${documentUuid}/download`,
  CANDIDATE_FILTER_OPTIONS: 'candidates/filter-options',
  CANDIDATE_PAYMENTS: (uuid: Candidate['uuid']) => `candidates/${uuid}/payments`,
  CANDIDATE_PAYMENT: (uuid: Candidate['uuid'], paymentUuid: Payment['uuid']) =>
    `candidates/${uuid}/payments/${paymentUuid}`,
  PAYMENTS: 'payments',
  PAYMENT_TOTALS: 'payments/totals',
  PAYMENT_TRENDS: 'payments/trends',
  PAYMENTS_BY_AGENT: 'payments/by-agent',
  COMPANIES: 'companies',
  CONTRACTS: 'contracts',
  AGENTS: 'agents',
  AGENT_ACCOUNT: (uuid: Agent['uuid']) => `agents/${uuid}/account`,
  AGENT_PAYMENTS: (uuid: Agent['uuid']) => `agents/${uuid}/payments`,
  AGENT_PAYMENT: (uuid: Agent['uuid'], paymentUuid: Payment['uuid']) =>
    `agents/${uuid}/payments/${paymentUuid}`,
  // Activity log
  AUDIT_LOGS: 'audit-logs',
  // PLATFORM (managing companies)
  PLATFORM_TENANTS: 'platform/tenants',
  PLATFORM_TENANT: (uuid: PlatformTenant['uuid']) => `platform/tenants/${uuid}`,
} as const
