import { z } from 'zod'

export const feedbackCreateFormSchema = z
  .object({
    issueMode: z.enum(['existing', 'new']),
    issueId: z.string().optional(),
    repoMode: z.enum(['existing', 'new']),
    repositoryId: z.string().optional(),
    newRepoName: z.string().optional(),
    newRepoUrl: z.string().optional(),
    newRepoDescription: z.string().optional(),
    newIssueTitle: z.string().optional(),
    newIssueUrl: z.string().optional(),
    newIssueIid: z.string().optional(),
    title: z.string().min(1, 'Vui lòng nhập tiêu đề feedback'),
    description: z.string().optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
    assigneeIds: z.array(z.string()),
  })
  .refine((values) => values.issueMode !== 'existing' || !!values.issueId, {
    message: 'Vui lòng chọn issue',
    path: ['issueId'],
  })
  .refine((values) => values.issueMode !== 'new' || !!values.newIssueTitle?.trim(), {
    message: 'Vui lòng nhập tiêu đề issue',
    path: ['newIssueTitle'],
  })
  .refine(
    (values) =>
      values.issueMode !== 'new' || values.repoMode !== 'existing' || !!values.repositoryId,
    { message: 'Vui lòng chọn repository', path: ['repositoryId'] },
  )
  .refine(
    (values) =>
      values.issueMode !== 'new' || values.repoMode !== 'new' || !!values.newRepoName?.trim(),
    { message: 'Vui lòng nhập tên repository', path: ['newRepoName'] },
  )

export type FeedbackCreateFormValues = z.infer<typeof feedbackCreateFormSchema>
