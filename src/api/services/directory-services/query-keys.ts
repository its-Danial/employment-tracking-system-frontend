import type { MaybeRefOrGetter } from 'vue'
import type { Agent } from '@/shared/entities'
import type { AgentsQuery, CompaniesQuery, ContractsQuery } from './types'

export default {
  companies: (params?: MaybeRefOrGetter<CompaniesQuery | undefined>) =>
    ['companies', 'list', params] as const,
  contracts: (params?: MaybeRefOrGetter<ContractsQuery | undefined>) =>
    ['contracts', 'list', params] as const,
  agents: (params?: MaybeRefOrGetter<AgentsQuery | undefined>) =>
    ['agents', 'list', params] as const,
  agentAccount: (uuid: MaybeRefOrGetter<Agent['uuid']>) => ['agents', 'account', uuid] as const,
} as const
