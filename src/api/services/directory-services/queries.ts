import { type MaybeRefOrGetter, toValue } from 'vue'
import type { Agent, AgentPaymentRequest, Company, Contract, Payment } from '@/shared/entities'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import candidateQueryKeys from '../candidate-services/query-keys'
import paymentQueryKeys from '../payment-services/query-keys'
import queryKeys from './query-keys'
import services from './services'
import type {
  AgentRequest,
  AgentsQuery,
  CompaniesQuery,
  CompanyRequest,
  ContractRequest,
  ContractsQuery,
} from './types'

export default {
  useCompanies(params?: MaybeRefOrGetter<CompaniesQuery | undefined>) {
    return useQuery({
      queryKey: queryKeys.companies(params),
      queryFn: ({ signal }) => services.fetchCompanies(toValue(params), signal),
      placeholderData: keepPreviousData,
    })
  },
  useContracts(params?: MaybeRefOrGetter<ContractsQuery | undefined>) {
    return useQuery({
      queryKey: queryKeys.contracts(params),
      queryFn: ({ signal }) => services.fetchContracts(toValue(params), signal),
      placeholderData: keepPreviousData,
    })
  },
  useAgents(params?: MaybeRefOrGetter<AgentsQuery | undefined>) {
    return useQuery({
      queryKey: queryKeys.agents(params),
      queryFn: ({ signal }) => services.fetchAgents(toValue(params), signal),
      placeholderData: keepPreviousData,
    })
  },
  useContract(uuid: MaybeRefOrGetter<Contract['uuid'] | undefined>) {
    return useQuery({
      queryKey: ['contracts', 'detail', uuid] as const,
      queryFn: ({ signal }) => services.fetchContract(toValue(uuid)!, signal),
      enabled: () => !!toValue(uuid),
    })
  },
  useAgentAccount(uuid: MaybeRefOrGetter<Agent['uuid']>) {
    return useQuery({
      queryKey: queryKeys.agentAccount(uuid),
      queryFn: ({ signal }) => services.fetchAgentAccount(toValue(uuid), signal),
    })
  },
  useRecordAgentPayment() {
    const afterSave = useAfterAgentPayment()
    return useMutation({
      mutationFn: ({ uuid, payload }: { uuid: Agent['uuid']; payload: AgentPaymentRequest }) =>
        services.recordAgentPayment(uuid, payload),
      onSuccess: (response, { uuid }) => afterSave(uuid, response),
    })
  },
  useDeleteAgentPayment() {
    const afterSave = useAfterAgentPayment()
    return useMutation({
      mutationFn: ({ uuid, paymentUuid }: { uuid: Agent['uuid']; paymentUuid: Payment['uuid'] }) =>
        services.deleteAgentPayment(uuid, paymentUuid),
      onSuccess: (response, { uuid }) => afterSave(uuid, response),
    })
  },
  useSaveAgent: () =>
    useSave(({ uuid, ...payload }: AgentRequest & { uuid?: Agent['uuid'] }) =>
      services.saveAgent(payload, uuid)
    ),
  useDeleteAgent: () => useSave((uuid: Agent['uuid']) => services.deleteAgent(uuid)),
  useSaveCompany: () =>
    useSave(({ uuid, ...payload }: CompanyRequest & { uuid?: Company['uuid'] }) =>
      services.saveCompany(payload, uuid)
    ),
  useDeleteCompany: () => useSave((uuid: Company['uuid']) => services.deleteCompany(uuid)),
  useSaveContract: () =>
    useSave(({ uuid, ...payload }: ContractRequest & { uuid?: Contract['uuid'] }) =>
      services.saveContract(payload, uuid)
    ),
  useDeleteContract: () => useSave((uuid: Contract['uuid']) => services.deleteContract(uuid)),
} as const

/**
 * The account comes back with the response. Agent lists, candidate ledgers, the payments
 * page and the dashboard all show the same money, so they're refetched.
 */
function useAfterAgentPayment() {
  const queryClient = useQueryClient()
  return (
    uuid: Agent['uuid'],
    response: Awaited<ReturnType<typeof services.fetchAgentAccount>>
  ) => {
    queryClient.setQueryData(queryKeys.agentAccount(uuid), response)
    queryClient.invalidateQueries({ queryKey: ['agents', 'list'] })
    queryClient.invalidateQueries({ queryKey: paymentQueryKeys.all })
    queryClient.invalidateQueries({ queryKey: candidateQueryKeys.dashboard() })
  }
}

/**
 * Any change to agents, employers or contracts can show up elsewhere (filters, the visa
 * dropdown, dashboard numbers), so all of those lists are refetched.
 */
function useSave<Variables, Result>(mutationFn: (variables: Variables) => Promise<Result>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      for (const key of ['agents', 'companies', 'contracts']) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      queryClient.invalidateQueries({ queryKey: candidateQueryKeys.all })
    },
  })
}
