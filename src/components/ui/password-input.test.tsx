import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PasswordInput } from './password-input'

describe('PasswordInput', () => {
  it('toggles visibility with an accessible, non-submitting button', async () => {
    render(<PasswordInput aria-label="pw" />)
    const input = screen.getByLabelText('pw')
    expect(input).toHaveAttribute('type', 'password')

    const toggle = screen.getByRole('button', { name: 'Hiện mật khẩu' })
    expect(toggle).toHaveAttribute('type', 'button')
    expect(toggle).toHaveClass('cursor-pointer')
    await userEvent.click(toggle)

    expect(input).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Ẩn mật khẩu' })).toBeInTheDocument()
  })
})
