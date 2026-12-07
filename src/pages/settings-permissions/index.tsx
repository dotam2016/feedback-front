import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  usePermissionSettingsQuery,
  useUpdatePermissionSettingsMutation,
} from '@/hooks/useSettings'
import type { DeveloperFeedbackVisibility } from '@/types/permission-settings'

const VISIBILITY_LABEL: Record<DeveloperFeedbackVisibility, string> = {
  assigned_only: 'Chỉ feedback được assign',
  same_project: 'Feedback cùng project (repository)',
  all_developers: 'Tất cả feedback',
}

export function SettingsPermissionsPage() {
  const settingsQuery = usePermissionSettingsQuery()
  const updateMutation = useUpdatePermissionSettingsMutation()
  const settings = settingsQuery.data

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Phân quyền Developer</h1>

      <Card>
        <CardContent className="flex flex-col gap-6">
          {settingsQuery.isPending && (
            <p className="text-sm text-muted-foreground">Đang tải...</p>
          )}
          {settingsQuery.isError && (
            <p className="text-sm text-destructive">
              Không tải được cấu hình phân quyền.
            </p>
          )}
          {settings && (
            <>
              <div className="flex flex-col gap-2">
                <Label>Developer được xem feedback</Label>
                <Select
                  value={settings.developerFeedbackVisibility}
                  onValueChange={(value) =>
                    updateMutation.mutate({
                      developerFeedbackVisibility:
                        value as DeveloperFeedbackVisibility,
                    })
                  }
                  disabled={updateMutation.isPending}
                >
                  <SelectTrigger
                    className="w-72"
                    aria-label="Phạm vi xem feedback"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      Object.keys(
                        VISIBILITY_LABEL,
                      ) as DeveloperFeedbackVisibility[]
                    ).map((option) => (
                      <SelectItem key={option} value={option}>
                        {VISIBILITY_LABEL[option]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id="allowDeveloperViewDeveloperList"
                  checked={settings.allowDeveloperViewDeveloperList}
                  disabled={updateMutation.isPending}
                  onCheckedChange={(checked) =>
                    updateMutation.mutate({
                      allowDeveloperViewDeveloperList: checked === true,
                    })
                  }
                />
                <Label htmlFor="allowDeveloperViewDeveloperList">
                  Cho phép Developer xem danh sách Developer
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id="allowDeveloperUpdateStatus"
                  checked={settings.allowDeveloperUpdateStatus}
                  disabled={updateMutation.isPending}
                  onCheckedChange={(checked) =>
                    updateMutation.mutate({
                      allowDeveloperUpdateStatus: checked === true,
                    })
                  }
                />
                <Label htmlFor="allowDeveloperUpdateStatus">
                  Cho phép Developer đổi trạng thái feedback được assign
                </Label>
              </div>

              {updateMutation.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {updateMutation.error.message.join(' ')}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
