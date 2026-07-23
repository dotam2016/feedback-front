import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { FeedbackDetailPage } from './index'

describe('FeedbackDetailPage', () => {
  it('shows the feedback id and a link back to the list', () => {
    render(
      <MemoryRouter initialEntries={['/feedbacks/abc-123']}>
        <Routes>
          <Route path="/feedbacks/:feedbackId" element={<FeedbackDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('abc-123')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Quay lại danh sách' })).toHaveAttribute(
      'href',
      '/feedbacks',
    )
  })
})
