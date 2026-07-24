import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api } from '@/lib/axios'
import { server } from '@/test/msw/server'
import { permissionSettingsService } from './permission-settings.service'

const PERMISSION_SETTINGS = {
  id: 'settings-1',
  developerFeedbackVisibility: 'assigned_only',
  allowDeveloperViewDeveloperList: false,
  allowDeveloperUpdateStatus: true,
  updatedBy: 'reviewer-1',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('permissionSettingsService.get', () => {
  it('fetches the current permission settings', async () => {
    server.use(
      http.get(`${api.defaults.baseURL}/settings/permissions`, () =>
        HttpResponse.json(PERMISSION_SETTINGS),
      ),
    )

    const settings = await permissionSettingsService.get()

    expect(settings).toEqual(PERMISSION_SETTINGS)
  })
})
