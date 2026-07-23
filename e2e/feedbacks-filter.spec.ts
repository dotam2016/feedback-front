import { test, expect } from '@playwright/test'

test('feedback status filter persists through a real page reload', async ({ page }) => {
  await page.goto('/gate')
  await page.getByLabel('Mật khẩu truy cập').fill('Hivelab123@')
  await page.getByRole('button', { name: 'Tiếp tục' }).click()

  await page.getByLabel('Tài khoản').fill('plan-verify-dev')
  await page.getByLabel('Mật khẩu').fill('NewTestPass123')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()

  await page.getByRole('link', { name: 'Feedbacks' }).click()
  await expect(page).toHaveURL(/\/feedbacks$/)
  await expect(page.getByText('Không có feedback nào phù hợp.')).toBeVisible()

  await page.getByRole('combobox', { name: 'Trạng thái' }).click()
  await page.getByRole('option', { name: 'Mở' }).click()
  await expect(page).toHaveURL(/status=open/)

  await page.reload()
  await expect(page).toHaveURL(/status=open/)
  await expect(page.getByRole('combobox', { name: 'Trạng thái' })).toContainText('Mở')
})
