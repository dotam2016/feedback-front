import { test, expect } from '@playwright/test'

test('gate page renders the access password form', async ({ page }) => {
  await page.goto('/gate')

  await expect(page.getByLabel('Mật khẩu truy cập')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tiếp tục' })).toBeVisible()
})
