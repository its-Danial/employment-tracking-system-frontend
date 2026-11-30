import api from '@/api'
import endpoints from '@/api/endpoints'
import type {
  CurrentUserResponse,
  LoginUserRequest,
  LoginUserResponse,
  RegisterUserRequest,
  ResetPasswordRequest,
  VerifyEmailResponse,
} from './types'

const guest = { attachAccessToken: false } as const

export default {
  /** Sends a verification email, login works once it's verified */
  async register(payload: RegisterUserRequest) {
    await api.post(endpoints.REGISTER, payload, guest)
  },
  async forgotPassword(email: string) {
    await api.post(endpoints.FORGOT_PASSWORD, { email }, guest)
  },
  async resetPassword(payload: ResetPasswordRequest) {
    await api.post(endpoints.RESET_PASSWORD, payload, guest)
  },
  async verifyEmail(token: string) {
    // The page shows the error itself
    const config = { ...guest, showErrorMessageToast: false }
    return (await api.post<VerifyEmailResponse>(endpoints.VERIFY_EMAIL, { token }, config)).data
  },
  async resendVerification(email: string) {
    await api.post(endpoints.RESEND_VERIFICATION, { email }, guest)
  },
  async login(payload: LoginUserRequest) {
    return (
      await api.post<LoginUserResponse>(endpoints.LOGIN, payload, { attachAccessToken: false })
    ).data
  },
  /** Signs out every other device, this one stays logged in */
  async logoutOthers() {
    await api.post(endpoints.LOGOUT_OTHERS)
  },
  async me() {
    return (await api.get<CurrentUserResponse>(endpoints.ME)).data
  },
  async logout() {
    await api.post(endpoints.LOGOUT) // 204 No Content
  },
} as const
