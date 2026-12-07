import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { Link, useParams } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FEEDBACK_PRIORITY_LABEL, FEEDBACK_STATUS_LABEL } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useMeQuery } from '@/hooks/useAuth'
import { useFeedbackQuery, useIssueQuery, useUpdateFeedbackMutation } from '@/hooks/useFeedbacks'
import { useRepositoryQuery } from '@/hooks/useRepositories'
import { useUsersQuery } from '@/hooks/useUsers'
import { usePermissionSettingsQuery } from '@/hooks/useSettings'
import { PRIORITY_BADGE_VARIANT, STATUS_BADGE_VARIANT } from '@/pages/feedbacks/columns'
import type { FeedbackPriority, FeedbackStatus } from '@/types/feedback'
import { feedbackEditFormSchema, type FeedbackEditFormValues } from './feedback-edit-form-schema'
import { AssigneeSection } from './assignee-section'
import { CommentSection } from './comment-section'

const STATUS_OPTIONS: FeedbackStatus[] = ['open', 'in_progress', 'resolved', 'closed']
const PRIORITY_OPTIONS: FeedbackPriority[] = ['low', 'medium', 'high', 'urgent']

export function FeedbackDetailPage() {
  const params = useParams<{ feedbackId: string }>()
  const feedbackId = params.feedbackId as string
  const [isEditing, setIsEditing] = useState(false)

  const meQuery = useMeQuery()
  const feedbackQuery = useFeedbackQuery(feedbackId)
  const issueQuery = useIssueQuery(feedbackQuery.data?.issueId)
  const repositoryQuery = useRepositoryQuery(issueQuery.data?.repoId)
  const usersQuery = useUsersQuery()
  const permissionSettingsQuery = usePermissionSettingsQuery()
  const updateFeedbackMutation = useUpdateFeedbackMutation(feedbackId)

  const feedback = feedbackQuery.data
  const formValues = useMemo(
    () =>
      feedback
        ? {
            title: feedback.title,
            description: feedback.description ?? '',
            status: feedback.status,
            priority: feedback.priority,
          }
        : undefined,
    [feedback],
  )

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FeedbackEditFormValues>({
    resolver: zodResolver(feedbackEditFormSchema),
    values: formValues,
  })

  if (feedbackQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  if (feedbackQuery.isError) {
    const message =
      feedbackQuery.error.statusCode === 403
        ? 'Bạn không có quyền truy cập feedback này.'
        : 'Không tìm thấy feedback.'
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-sm text-muted-foreground">{message}</p>
          <Button asChild variant="outline">
            <Link to={PATHS.feedbacks}>Quay lại danh sách</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!feedback) {
    return null
  }

  const role = meQuery.data?.role
  const canEdit =
    role === 'reviewer' ||
    (role === 'developer' && permissionSettingsQuery.data?.allowDeveloperUpdateStatus === true)

  const userName = (userId: string) =>
    usersQuery.data?.find((user) => user.id === userId)?.name ?? '—'

  const onCancel = () => {
    reset()
    setIsEditing(false)
  }

  const onSubmitReviewer = (values: FeedbackEditFormValues) => {
    updateFeedbackMutation.mutate(
      {
        title: values.title,
        description: values.description ?? '',
        status: values.status,
        priority: values.priority,
      },
      {
        onSuccess: () => setIsEditing(false),
        onError: (error) => setError('root', { message: error.message.join(' ') }),
      },
    )
  }

  const onSubmitDeveloper = (values: FeedbackEditFormValues) => {
    updateFeedbackMutation.mutate(
      { status: values.status },
      {
        onSuccess: () => setIsEditing(false),
        onError: (error) => setError('root', { message: error.message.join(' ') }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="outline" className="w-fit">
        <Link to={PATHS.feedbacks}>Quay lại danh sách</Link>
      </Button>

      <Card>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-2">
              <h1 className="text-2xl font-semibold">{feedback.title}</h1>
              <div className="flex gap-2">
                <Badge variant={STATUS_BADGE_VARIANT[feedback.status]}>
                  {FEEDBACK_STATUS_LABEL[feedback.status]}
                </Badge>
                <Badge variant={PRIORITY_BADGE_VARIANT[feedback.priority]}>
                  {FEEDBACK_PRIORITY_LABEL[feedback.priority]}
                </Badge>
              </div>
            </div>
            {!isEditing && canEdit && (
              <Button variant="outline" onClick={() => setIsEditing(true)}>
                Chỉnh sửa
              </Button>
            )}
          </div>

          {isEditing ? (
            <form
              onSubmit={handleSubmit(role === 'reviewer' ? onSubmitReviewer : onSubmitDeveloper)}
              className="flex flex-col gap-4"
            >
              {role === 'reviewer' && (
                <>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="title">Tiêu đề</Label>
                    <Input id="title" {...register('title')} />
                    {errors.title && (
                      <p className="text-sm text-destructive">{errors.title.message}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="description">Mô tả</Label>
                    <Textarea id="description" {...register('description')} />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label>Độ ưu tiên</Label>
                    <Controller
                      control={control}
                      name="priority"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="w-44" aria-label="Độ ưu tiên">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PRIORITY_OPTIONS.map((option) => (
                              <SelectItem key={option} value={option}>
                                {FEEDBACK_PRIORITY_LABEL[option]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </>
              )}

              <div className="flex flex-col gap-2">
                <Label>Trạng thái</Label>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="w-44" aria-label="Trạng thái">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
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

              {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

              <div className="flex gap-2">
                <Button type="submit" disabled={updateFeedbackMutation.isPending}>
                  {updateFeedbackMutation.isPending ? 'Đang lưu...' : 'Lưu'}
                </Button>
                <Button type="button" variant="outline" onClick={onCancel}>
                  Huỷ
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm text-muted-foreground">Mô tả</span>
                <p className="text-sm whitespace-pre-wrap">
                  {feedback.description || 'Không có mô tả.'}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Issue</dt>
                  <dd>
                    {issueQuery.data ? (
                      issueQuery.data.issueUrl ? (
                        <a
                          href={issueQuery.data.issueUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline"
                        >
                          {issueQuery.data.issueTitle}
                        </a>
                      ) : (
                        issueQuery.data.issueTitle
                      )
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Repository</dt>
                  <dd>{repositoryQuery.data?.name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Reviewer</dt>
                  <dd>{userName(feedback.reviewerId)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Ngày tạo</dt>
                  <dd>{format(new Date(feedback.createdAt), 'dd/MM/yyyy HH:mm')}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Cập nhật lần cuối</dt>
                  <dd>{format(new Date(feedback.updatedAt), 'dd/MM/yyyy HH:mm')}</dd>
                </div>
                {feedback.closedAt && (
                  <div>
                    <dt className="text-muted-foreground">Ngày đóng</dt>
                    <dd>{format(new Date(feedback.closedAt), 'dd/MM/yyyy HH:mm')}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </CardContent>
      </Card>

      <AssigneeSection
        feedbackId={feedbackId}
        assignees={feedback.assignees}
        canManage={role === 'reviewer'}
      />

      <CommentSection feedbackId={feedbackId} />
    </div>
  )
}
