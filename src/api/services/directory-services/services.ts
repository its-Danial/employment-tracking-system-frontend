import api from '@/api'
import endpoints from '@/api/endpoints'
import type { SuccessResponse } from '@/shared/api'
import type { Agent, AgentPaymentRequest, Company, Contract, Payment } from '@/shared/entities'
import type {
  AgentAccountResponse,
  AgentRequest,
  AgentsQuery,
  AgentsResponse,
  CompaniesQuery,
  CompaniesResponse,
  CompanyRequest,
  ContractRequest,
  ContractsQuery,
  ContractsResponse,
} from './types'

/**
 * Employers, contracts and agents: the records candidates are linked to
 */
export default {
  async fetchCompanies(params?: CompaniesQuery, signal?: AbortSignal) {
    return (await api.get<CompaniesResponse>(endpoints.COMPANIES, { params, signal })).data
  },
  async fetchContracts(params?: ContractsQuery, signal?: AbortSignal) {
    return (await api.get<ContractsResponse>(endpoints.CONTRACTS, { params, signal })).data
  },
  async fetchAgents(params?: AgentsQuery, signal?: AbortSignal) {
    return (await api.get<AgentsResponse>(endpoints.AGENTS, { params, signal })).data
  },
  // Saving: a uuid updates, without one creates
  async saveAgent(payload: AgentRequest, uuid?: Agent['uuid']) {
    const request = uuid
      ? api.put<SuccessResponse<Agent>>(`${endpoints.AGENTS}/${uuid}`, payload)
      : api.post<SuccessResponse<Agent>>(endpoints.AGENTS, payload)
    return (await request).data
  },
  async deleteAgent(uuid: Agent['uuid']) {
    await api.delete(`${endpoints.AGENTS}/${uuid}`)
  },
  async fetchAgentAccount(uuid: Agent['uuid'], signal?: AbortSignal) {
    return (await api.get<AgentAccountResponse>(endpoints.AGENT_ACCOUNT(uuid), { signal })).data
  },
  async recordAgentPayment(uuid: Agent['uuid'], payload: AgentPaymentRequest) {
    return (await api.post<AgentAccountResponse>(endpoints.AGENT_PAYMENTS(uuid), payload)).data
  },
  async deleteAgentPayment(uuid: Agent['uuid'], paymentUuid: Payment['uuid']) {
    return (await api.delete<AgentAccountResponse>(endpoints.AGENT_PAYMENT(uuid, paymentUuid))).data
  },
  async saveCompany(payload: CompanyRequest, uuid?: Company['uuid']) {
    const request = uuid
      ? api.put<SuccessResponse<Company>>(`${endpoints.COMPANIES}/${uuid}`, payload)
      : api.post<SuccessResponse<Company>>(endpoints.COMPANIES, payload)
    return (await request).data
  },
  async deleteCompany(uuid: Company['uuid']) {
    await api.delete(`${endpoints.COMPANIES}/${uuid}`)
  },
  async fetchContract(uuid: Contract['uuid'], signal?: AbortSignal) {
    return (await api.get<SuccessResponse<Contract>>(`${endpoints.CONTRACTS}/${uuid}`, { signal }))
      .data
  },
  async saveContract(payload: ContractRequest, uuid?: Contract['uuid']) {
    const request = uuid
      ? api.put<SuccessResponse<Contract>>(`${endpoints.CONTRACTS}/${uuid}`, payload)
      : api.post<SuccessResponse<Contract>>(endpoints.CONTRACTS, payload)
    return (await request).data
  },
  async deleteContract(uuid: Contract['uuid']) {
    await api.delete(`${endpoints.CONTRACTS}/${uuid}`)
  },
}
