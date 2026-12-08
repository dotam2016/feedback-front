import axios from 'axios'

// Must match the backend MustChangePasswordGuard message; same value as PATHS.forcePasswordChange.
const MUST_CHANGE_PASSWORD_MESSAGE = 'Vui lòng đổi mật khẩu trước khi tiếp tục.'
const FORCE_PASSWORD_CHANGE_PATH = '/force-password-change'

export interface ApiErrorBody {
  statusCode: number
  error: string
  message: string[]
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.response) {
      return Promise.reject(error)
    }

    const body = error.response.data as { message?: string | string[]; error?: string; code?: string }
    const normalized: ApiErrorBody = {
      statusCode: error.response.status,
      error: body?.error ?? 'Error',
      message: Array.isArray(body?.message)
        ? body.message
        : [body?.message ?? 'Đã có lỗi xảy ra.'],
    }
    // Backend blocks every endpoint except me/logout/change-password while the password is temporary.
    if (
      normalized.statusCode === 403 &&
      (body?.code === 'MUST_CHANGE_PASSWORD' || normalized.message[0] === MUST_CHANGE_PASSWORD_MESSAGE) &&
      window.location.pathname !== FORCE_PASSWORD_CHANGE_PATH
    ) {
      window.location.assign(FORCE_PASSWORD_CHANGE_PATH)
    }
    return Promise.reject(normalized)
  },
)
