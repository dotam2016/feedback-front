import { useState } from 'react'
import { format } from 'date-fns'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  ACCOUNT_STATUS_LABEL,
  DEFAULT_PASSWORD_HINT,
  ROLE_LABEL,
} from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import {
  useResetPasswordMutation,
  useUnlockUserMutation,
  useUsersQuery,
} from '@/hooks/useUsers'
import { ACCOUNT_STATUS_BADGE_VARIANT } from '@/pages/admin-users/columns'

// ponytail: the backend has no GET /users/:id, so the detail is looked up in the full list.
// Switch to a dedicated query when the endpoint exists.
export function AdminUserDetailPage() {
  const { userId } = useParams<{ userId: string }>()
  const usersQuery = useUsersQuery()
  const unlockMutation = useUnlockUserMutation()
  const resetPasswordMutation = useResetPasswordMutation()
  const [notice, setNotice] = useState<{
    kind: 'success' | 'error'
    text: string
  } | null>(null)
  const [isConfirmingReset, setIsConfirmingReset] = useState(false)

  const user = usersQuery.data?.find((item) => item.id === userId)

  if (usersQuery.isPending) {
    return <p className="text-sm text-muted-foreground">Đang tải...</p>
  }

  if (usersQuery.isError || !user) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-sm text-muted-foreground">
            Không tìm thấy tài khoản.
          </p>
          <Button asChild variant="outline">
            <Link to={PATHS.adminUsers}>Quay lại danh sách</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const onUnlock = () => {
    setNotice(null)
    unlockMutation.mutate(user.id, {
      onSuccess: () =>
        setNotice({ kind: 'success', text: 'Đã mở khoá tài khoản.' }),
      onError: (error) =>
        setNotice({ kind: 'error', text: error.message.join(' ') }),
    })
  }

  const onResetPassword = () => {
    setNotice(null)
    setIsConfirmingReset(false)
    resetPasswordMutation.mutate(user.id, {
      onSuccess: () =>
        setNotice({
          kind: 'success',
          text: `Đã đặt lại mật khẩu về mặc định (${DEFAULT_PASSWORD_HINT}). User phải đổi mật khẩu ở lần đăng nhập tiếp theo.`,
        }),
      onError: (error) =>
        setNotice({ kind: 'error', text: error.message.join(' ') }),
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="outline" className="w-fit">
        <Link to={PATHS.adminUsers}>Quay lại danh sách</Link>
      </Button>

      <Card>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold">{user.name}</h1>
            <Badge
              variant={ACCOUNT_STATUS_BADGE_VARIANT[user.accountStatus]}
              className="w-fit"
            >
              {ACCOUNT_STATUS_LABEL[user.accountStatus]}
            </Badge>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-muted-foreground">Username</dt>
              <dd>{user.username}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Vai trò</dt>
              <dd>{ROLE_LABEL[user.role]}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Ngày tạo</dt>
              <dd>{format(new Date(user.createdAt), 'dd/MM/yyyy HH:mm')}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Cần đổi mật khẩu</dt>
              <dd>{user.mustChangePassword ? 'Có' : 'Không'}</dd>
            </div>
          </dl>

          {notice && (
            <p
              role={notice.kind === 'error' ? 'alert' : 'status'}
              className={
                notice.kind === 'error' ? 'text-sm text-destructive' : 'text-sm'
              }
            >
              {notice.text}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {user.accountStatus === 'temporarily_locked' && (
              <Button onClick={onUnlock} disabled={unlockMutation.isPending}>
                {unlockMutation.isPending
                  ? 'Đang mở khoá...'
                  : 'Mở khoá tài khoản'}
              </Button>
            )}
            {isConfirmingReset ? (
              <>
                <span className="text-sm">
                  Đặt lại mật khẩu của {user.username} về mặc định?
                </span>
                <Button
                  variant="destructive"
                  onClick={onResetPassword}
                  disabled={resetPasswordMutation.isPending}
                >
                  Xác nhận
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setIsConfirmingReset(false)}
                >
                  Huỷ
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                onClick={() => setIsConfirmingReset(true)}
              >
                Đặt lại mật khẩu
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
