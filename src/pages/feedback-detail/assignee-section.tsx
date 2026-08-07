import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useUpdateFeedbackAssigneesMutation } from '@/hooks/useFeedbacks'
import { useUsersLookupQuery, useUsersQuery } from '@/hooks/useUsers'
import type { FeedbackAssignee } from '@/types/feedback'

interface AssigneeSectionProps {
  feedbackId: string
  assignees: FeedbackAssignee[] | undefined
  canManage: boolean
}

export function AssigneeSection({ feedbackId, assignees, canManage }: AssigneeSectionProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [saveError, setSaveError] = useState<string | undefined>(undefined)

  const assigneeIds = (assignees ?? []).map((assignee) => assignee.developerId)
  const lookupQuery = useUsersLookupQuery(assigneeIds)
  const usersQuery = useUsersQuery({ enabled: canManage })
  const updateAssigneesMutation = useUpdateFeedbackAssigneesMutation(feedbackId)

  const developers = (usersQuery.data ?? []).filter(
    (user) => user.role === 'developer' && user.accountStatus === 'active',
  )

  const onStartEditing = () => {
    setSelectedIds(assigneeIds)
    setSaveError(undefined)
    setIsEditing(true)
  }

  const onCancel = () => {
    setIsEditing(false)
    setSaveError(undefined)
  }

  const onSave = () => {
    const toAdd = selectedIds.filter((id) => !assigneeIds.includes(id))
    const toRemove = assigneeIds.filter((id) => !selectedIds.includes(id))
    setSaveError(undefined)
    updateAssigneesMutation.mutate(
      { toAdd, toRemove },
      {
        onSuccess: () => setIsEditing(false),
        onError: (error) => setSaveError(error.message.join(' ')),
      },
    )
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">Người phụ trách</span>
          {!isEditing && canManage && (
            <Button variant="outline" size="sm" onClick={onStartEditing}>
              Sửa người phụ trách
            </Button>
          )}
        </div>

        {!isEditing ? (
          <div className="flex flex-wrap gap-2">
            {assigneeIds.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa gán ai.</p>
            ) : lookupQuery.isPending ? (
              <p className="text-sm text-muted-foreground">Đang tải...</p>
            ) : lookupQuery.isError ? (
              <p className="text-sm text-muted-foreground">Không tải được danh sách.</p>
            ) : (
              lookupQuery.data?.map((user) => (
                <Badge key={user.id} variant="secondary">
                  {user.name}
                </Badge>
              ))
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              {developers.length === 0 && (
                <p className="text-sm text-muted-foreground">Không có developer nào.</p>
              )}
              {developers.map((developer) => (
                <div key={developer.id} className="flex items-center gap-2">
                  <Checkbox
                    id={`detail-assignee-${developer.id}`}
                    checked={selectedIds.includes(developer.id)}
                    onCheckedChange={(checked) =>
                      setSelectedIds((current) =>
                        checked
                          ? [...current, developer.id]
                          : current.filter((id) => id !== developer.id),
                      )
                    }
                  />
                  <Label htmlFor={`detail-assignee-${developer.id}`}>{developer.name}</Label>
                </div>
              ))}
            </div>

            {saveError && <p className="text-sm text-destructive">{saveError}</p>}

            <div className="flex gap-2">
              <Button type="button" onClick={onSave} disabled={updateAssigneesMutation.isPending}>
                {updateAssigneesMutation.isPending ? 'Đang lưu...' : 'Lưu'}
              </Button>
              <Button type="button" variant="outline" onClick={onCancel}>
                Huỷ
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
