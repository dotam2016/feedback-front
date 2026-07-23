import axios from 'axios'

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

    const body = error.response.data as { message?: string | string[]; error?: string }
    const normalized: ApiErrorBody = {
      statusCode: error.response.status,
      error: body?.error ?? 'Error',
      message: Array.isArray(body?.message)
        ? body.message
        : [body?.message ?? 'Đã có lỗi xảy ra.'],
    }
    return Promise.reject(normalized)
  },
)
