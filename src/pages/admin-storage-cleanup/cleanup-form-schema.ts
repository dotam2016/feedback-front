import { z } from 'zod'
import type { StorageCleanupFilter } from '@/types/storage-cleanup'

export const cleanupFormSchema = z
  .object({
    olderThanDays: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || /^\d+$/.test(value),
        'Số ngày phải là số nguyên không âm',
      ),
    dateFrom: z.string(),
    dateTo: z.string(),
    feedbackStatus: z.enum(['', 'open', 'in_progress', 'resolved', 'closed']),
  })
  .refine((v) => !v.dateFrom || !v.dateTo || v.dateFrom <= v.dateTo, {
    message: 'Từ ngày phải trước hoặc bằng Đến ngày',
    path: ['dateTo'],
  })
  .refine(
    (v) => v.olderThanDays || v.dateFrom || v.dateTo || v.feedbackStatus,
    {
      message: 'Chọn ít nhất một điều kiện lọc',
      path: ['olderThanDays'],
    },
  )

export type CleanupFormValues = z.infer<typeof cleanupFormSchema>

/** Drops empty fields (backend treats every field as optional) and turns dates into ISO strings. */
export function toCleanupFilter(
  values: CleanupFormValues,
): StorageCleanupFilter {
  const filter: StorageCleanupFilter = {}
  if (values.olderThanDays) filter.olderThanDays = values.olderThanDays
  if (values.dateFrom)
    filter.dateFrom = new Date(`${values.dateFrom}T00:00:00`).toISOString()
  if (values.dateTo)
    filter.dateTo = new Date(`${values.dateTo}T23:59:59.999`).toISOString()
  if (values.feedbackStatus) filter.feedbackStatus = values.feedbackStatus
  return filter
}
