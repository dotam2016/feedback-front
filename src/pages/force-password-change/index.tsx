import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useChangePasswordMutation, useLoginProfile, useMeQuery } from '@/hooks/useAuth'
import {
  changePasswordFormSchema,
  type ChangePasswordFormValues,
} from './change-password-form-schema'

export function ForcePasswordChangePage() {
  const navigate = useNavigate()
  const meQuery = useMeQuery()
  const loginProfile = useLoginProfile()
  const changePasswordMutation = useChangePasswordMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  if (meQuery.isPending) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        Đang tải...
      </div>
    )
  }

  if (meQuery.isError) {
    return <Navigate to={PATHS.login} replace />
  }

  if (loginProfile.data && !loginProfile.data.mustChangePassword) {
    return <Navigate to={PATHS.dashboard} replace />
  }

  const onSubmit = (values: ChangePasswordFormValues) => {
    changePasswordMutation.mutate(
      { currentPassword: values.currentPassword, newPassword: values.newPassword },
      {
        onSuccess: () => navigate(PATHS.dashboard),
        onError: (error) => setError('root', { message: error.message[0] }),
      },
    )
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex flex-col items-center gap-1">
        <span className="text-2xl font-bold text-primary">{APP_NAME}</span>
      </div>

      <Card className="w-full max-w-sm">
        <CardContent>
          <div className="mb-4 flex flex-col gap-1">
            <h1 className="text-lg font-semibold">Đổi mật khẩu</h1>
            <p className="text-sm text-muted-foreground">
              Tài khoản của bạn đang dùng mật khẩu tạm thời. Vui lòng đặt mật khẩu mới trước khi
              tiếp tục.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="currentPassword">Mật khẩu hiện tại</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.currentPassword}
                {...register('currentPassword')}
              />
              {errors.currentPassword && (
                <p className="text-sm text-destructive">{errors.currentPassword.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="newPassword">Mật khẩu mới</Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.newPassword}
                {...register('newPassword')}
              />
              {errors.newPassword && (
                <p className="text-sm text-destructive">{errors.newPassword.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="confirmPassword">Nhập lại mật khẩu mới</Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.confirmPassword}
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
              )}
            </div>

            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

            <Button type="submit" className="w-full" disabled={changePasswordMutation.isPending}>
              {changePasswordMutation.isPending ? 'Đang lưu...' : 'Đổi mật khẩu'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
