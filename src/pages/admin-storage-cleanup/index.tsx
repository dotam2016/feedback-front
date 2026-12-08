import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FEEDBACK_STATUS_LABEL } from '@/constants/constant'
import {
  useStorageCleanupConfirmMutation,
  useStorageCleanupPreviewQuery,
} from '@/hooks/useStorageCleanup'
import type { FeedbackStatus } from '@/types/feedback'
import type {
  StorageCleanupConfirmResult,
  StorageCleanupFilter,
} from '@/types/storage-cleanup'
import {
  cleanupFormSchema,
  toCleanupFilter,
  type CleanupFormValues,
} from './cleanup-form-schema'

const STATUS_OPTIONS: FeedbackStatus[] = [
  'open',
  'in_progress',
  'resolved',
  'closed',
]
const ANY_STATUS = 'any'

function formatSize(bytes: number | null) {
  if (bytes === null) return '—'
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function AdminStorageCleanupPage() {
  const [appliedFilter, setAppliedFilter] =
    useState<StorageCleanupFilter | null>(null)
  const [result, setResult] = useState<StorageCleanupConfirmResult | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)

  const previewQuery = useStorageCleanupPreviewQuery(appliedFilter)
  const confirmMutation = useStorageCleanupConfirmMutation()

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CleanupFormValues>({
    resolver: zodResolver(cleanupFormSchema),
    defaultValues: {
      olderThanDays: '',
      dateFrom: '',
      dateTo: '',
      feedbackStatus: '',
    },
  })

  const onPreview = (values: CleanupFormValues) => {
    setResult(null)
    setIsConfirming(false)
    setAppliedFilter(toCleanupFilter(values))
  }

  const onConfirm = () => {
    if (!appliedFilter) return
    confirmMutation.mutate(appliedFilter, {
      onSuccess: (data) => {
        setResult(data)
        setIsConfirming(false)
        setAppliedFilter(null)
      },
    })
  }

  const items = previewQuery.data ?? []
  const totalBytes = items.reduce((sum, item) => sum + (item.sizeBytes ?? 0), 0)

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Dọn dẹp storage</h1>
      <p className="text-sm text-muted-foreground">
        Xoá vĩnh viễn file đính kèm (Supabase Storage) khớp TẤT CẢ điều kiện bên
        dưới. Luôn xem trước trước khi xác nhận.
      </p>

      <Card>
        <CardContent>
          <form
            onSubmit={handleSubmit(onPreview)}
            className="flex flex-col gap-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="olderThanDays">Cũ hơn (ngày)</Label>
                <Input
                  id="olderThanDays"
                  inputMode="numeric"
                  {...register('olderThanDays')}
                />
                {errors.olderThanDays && (
                  <p className="text-sm text-destructive">
                    {errors.olderThanDays.message}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <Label>Trạng thái feedback</Label>
                <Controller
                  control={control}
                  name="feedbackStatus"
                  render={({ field }) => (
                    <Select
                      value={field.value || ANY_STATUS}
                      onValueChange={(value) =>
                        field.onChange(value === ANY_STATUS ? '' : value)
                      }
                    >
                      <SelectTrigger aria-label="Trạng thái feedback">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ANY_STATUS}>Bất kỳ</SelectItem>
                        {STATUS_OPTIONS.map((option) => (
                          <SelectItem key={option} value={option}>
                            {FEEDBACK_STATUS_LABEL[option]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="dateFrom">Từ ngày</Label>
                <Input id="dateFrom" type="date" {...register('dateFrom')} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="dateTo">Đến ngày</Label>
                <Input id="dateTo" type="date" {...register('dateTo')} />
                {errors.dateTo && (
                  <p className="text-sm text-destructive">
                    {errors.dateTo.message}
                  </p>
                )}
              </div>
            </div>
            <Button
              type="submit"
              className="w-fit"
              disabled={previewQuery.isFetching}
            >
              {previewQuery.isFetching ? 'Đang tải...' : 'Xem trước'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {previewQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          {previewQuery.error.message.join(' ')}
        </p>
      )}

      {result && (
        <Card>
          <CardContent className="flex flex-col gap-1 text-sm" role="status">
            <span>Đã xoá {result.deletedIds.length} file.</span>
            {result.failedIds.length > 0 && (
              <span className="text-destructive">
                {result.failedIds.length} file xoá thất bại (có thể thử lại):{' '}
                {result.failedIds.join(', ')}
              </span>
            )}
            <span className="text-muted-foreground">
              Kết quả đã được ghi vào audit log.
            </span>
          </CardContent>
        </Card>
      )}

      {previewQuery.isSuccess && (
        <Card>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm">
                {items.length} file khớp ({formatSize(totalBytes)})
              </span>
              {items.length > 0 &&
                (isConfirming ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm">
                      Xoá vĩnh viễn {items.length} file?
                    </span>
                    <Button
                      variant="destructive"
                      onClick={onConfirm}
                      disabled={confirmMutation.isPending}
                    >
                      {confirmMutation.isPending
                        ? 'Đang xoá...'
                        : 'Xác nhận xoá'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setIsConfirming(false)}
                    >
                      Huỷ
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="destructive"
                    onClick={() => setIsConfirming(true)}
                  >
                    Xoá các file này
                  </Button>
                ))}
            </div>
            {confirmMutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {confirmMutation.error.message.join(' ')}
              </p>
            )}
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Không có file nào khớp điều kiện.
              </p>
            ) : (
              <ul className="flex flex-col divide-y text-sm">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-2"
                  >
                    <span className="truncate">{item.filePath ?? item.id}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {formatSize(item.sizeBytes)} ·{' '}
                      {format(new Date(item.createdAt), 'dd/MM/yyyy')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
