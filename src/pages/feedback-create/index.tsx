import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FEEDBACK_PRIORITY_LABEL } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useMeQuery } from '@/hooks/useAuth'
import { useCreateFeedbackMutation, useIssuesQuery } from '@/hooks/useFeedbacks'
import { useRepositoriesQuery } from '@/hooks/useRepositories'
import { useUsersQuery } from '@/hooks/useUsers'
import type { FeedbackPriority } from '@/types/feedback'
import {
  feedbackCreateFormSchema,
  type FeedbackCreateFormValues,
} from './feedback-create-form-schema'

const PRIORITY_OPTIONS: FeedbackPriority[] = ['low', 'medium', 'high', 'urgent']

function emptyToUndefined(value: string | undefined): string | undefined {
  return value?.trim() ? value : undefined
}

export function FeedbackCreatePage() {
  const navigate = useNavigate()
  const meQuery = useMeQuery()
  const issuesQuery = useIssuesQuery()
  const repositoriesQuery = useRepositoriesQuery()
  const usersQuery = useUsersQuery()
  const createFeedbackMutation = useCreateFeedbackMutation()

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FeedbackCreateFormValues>({
    resolver: zodResolver(feedbackCreateFormSchema),
    defaultValues: {
      issueMode: 'existing',
      repoMode: 'existing',
      priority: 'medium',
      assigneeIds: [],
    },
  })

  const issueMode = useWatch({ control, name: 'issueMode' })
  const repoMode = useWatch({ control, name: 'repoMode' })

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  if (meQuery.data?.role !== 'reviewer') {
    return <Navigate to={PATHS.feedbacks} replace />
  }

  const repositoriesById = new Map((repositoriesQuery.data ?? []).map((repo) => [repo.id, repo]))
  const developers = (usersQuery.data ?? []).filter(
    (user) => user.role === 'developer' && user.accountStatus === 'active',
  )

  const onSubmit = (values: FeedbackCreateFormValues) => {
    const issue =
      values.issueMode === 'existing'
        ? { mode: 'existing' as const, issueId: values.issueId! }
        : {
            mode: 'new' as const,
            issueTitle: values.newIssueTitle!,
            issueUrl: emptyToUndefined(values.newIssueUrl),
            issueIid: emptyToUndefined(values.newIssueIid),
            repository:
              values.repoMode === 'existing'
                ? { mode: 'existing' as const, repositoryId: values.repositoryId! }
                : {
                    mode: 'new' as const,
                    name: values.newRepoName!,
                    gitlabProjectUrl: emptyToUndefined(values.newRepoUrl),
                    description: emptyToUndefined(values.newRepoDescription),
                  },
          }

    createFeedbackMutation.mutate(
      {
        issue,
        title: values.title,
        description: emptyToUndefined(values.description),
        priority: values.priority,
        assigneeIds: values.assigneeIds,
      },
      {
        onSuccess: () => navigate(PATHS.feedbacks),
        onError: (error) => setError('root', { message: error.message.join(' ') }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Tạo feedback mới</h1>

      <Card>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <Label>Issue</Label>
              <Controller
                control={control}
                name="issueMode"
                render={({ field }) => (
                  <RadioGroup value={field.value} onValueChange={field.onChange}>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="existing" id="issue-mode-existing" />
                      <Label htmlFor="issue-mode-existing">Issue có sẵn</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="new" id="issue-mode-new" />
                      <Label htmlFor="issue-mode-new">Issue mới</Label>
                    </div>
                  </RadioGroup>
                )}
              />

              {issueMode === 'existing' && (
                <div className="flex flex-col gap-2">
                  <Controller
                    control={control}
                    name="issueId"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="w-full" aria-label="Chọn issue">
                          <SelectValue placeholder="Chọn issue" />
                        </SelectTrigger>
                        <SelectContent>
                          {(issuesQuery.data ?? []).map((issue) => (
                            <SelectItem key={issue.id} value={issue.id}>
                              {repositoriesById.get(issue.repoId)?.name ?? '—'} —{' '}
                              {issue.issueTitle}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.issueId && (
                    <p className="text-sm text-destructive">{errors.issueId.message}</p>
                  )}
                </div>
              )}

              {issueMode === 'new' && (
                <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
                  <div className="flex flex-col gap-3">
                    <Label>Repository</Label>
                    <Controller
                      control={control}
                      name="repoMode"
                      render={({ field }) => (
                        <RadioGroup value={field.value} onValueChange={field.onChange}>
                          <div className="flex items-center gap-2">
                            <RadioGroupItem value="existing" id="repo-mode-existing" />
                            <Label htmlFor="repo-mode-existing">Repository có sẵn</Label>
                          </div>
                          <div className="flex items-center gap-2">
                            <RadioGroupItem value="new" id="repo-mode-new" />
                            <Label htmlFor="repo-mode-new">Repository mới</Label>
                          </div>
                        </RadioGroup>
                      )}
                    />

                    {repoMode === 'existing' && (
                      <div className="flex flex-col gap-2">
                        <Controller
                          control={control}
                          name="repositoryId"
                          render={({ field }) => (
                            <Select value={field.value} onValueChange={field.onChange}>
                              <SelectTrigger className="w-full" aria-label="Chọn repository">
                                <SelectValue placeholder="Chọn repository" />
                              </SelectTrigger>
                              <SelectContent>
                                {(repositoriesQuery.data ?? []).map((repo) => (
                                  <SelectItem key={repo.id} value={repo.id}>
                                    {repo.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                        {errors.repositoryId && (
                          <p className="text-sm text-destructive">
                            {errors.repositoryId.message}
                          </p>
                        )}
                      </div>
                    )}

                    {repoMode === 'new' && (
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="newRepoName">Tên repository</Label>
                          <Input id="newRepoName" {...register('newRepoName')} />
                          {errors.newRepoName && (
                            <p className="text-sm text-destructive">
                              {errors.newRepoName.message}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="newRepoUrl">GitLab project URL</Label>
                          <Input id="newRepoUrl" {...register('newRepoUrl')} />
                        </div>
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="newRepoDescription">Mô tả</Label>
                          <Textarea id="newRepoDescription" {...register('newRepoDescription')} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="newIssueTitle">Tiêu đề issue</Label>
                    <Input id="newIssueTitle" {...register('newIssueTitle')} />
                    {errors.newIssueTitle && (
                      <p className="text-sm text-destructive">{errors.newIssueTitle.message}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="newIssueUrl">Issue URL</Label>
                    <Input id="newIssueUrl" {...register('newIssueUrl')} />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="newIssueIid">Issue IID</Label>
                    <Input id="newIssueIid" {...register('newIssueIid')} />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="title">Tiêu đề feedback</Label>
              <Input id="title" aria-invalid={!!errors.title} {...register('title')} />
              {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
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

            <div className="flex flex-col gap-2">
              <Label>Assignees</Label>
              <Controller
                control={control}
                name="assigneeIds"
                render={({ field }) => (
                  <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                    {developers.length === 0 && (
                      <p className="text-sm text-muted-foreground">Không có developer nào.</p>
                    )}
                    {developers.map((developer) => (
                      <div key={developer.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`assignee-${developer.id}`}
                          checked={field.value.includes(developer.id)}
                          onCheckedChange={(checked) =>
                            field.onChange(
                              checked
                                ? [...field.value, developer.id]
                                : field.value.filter((id: string) => id !== developer.id),
                            )
                          }
                        />
                        <Label htmlFor={`assignee-${developer.id}`}>{developer.name}</Label>
                      </div>
                    ))}
                  </div>
                )}
              />
            </div>

            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

            <Button type="submit" disabled={createFeedbackMutation.isPending}>
              {createFeedbackMutation.isPending ? 'Đang tạo...' : 'Tạo feedback'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
