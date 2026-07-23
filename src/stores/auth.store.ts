import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthGateState {
  hasPassedGate: boolean
  markGatePassed: () => void
  clearGatePassed: () => void
}

export const useAuthStore = create<AuthGateState>()(
  persist(
    (set) => ({
      hasPassedGate: false,
      markGatePassed: () => set({ hasPassedGate: true }),
      clearGatePassed: () => set({ hasPassedGate: false }),
    }),
    { name: 'feedback-tracker-auth-gate' },
  ),
)
