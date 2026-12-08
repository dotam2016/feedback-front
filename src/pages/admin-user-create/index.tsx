import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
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
import { DEFAULT_PASSWORD_HINT, ROLE_LABEL } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useCreateUserMutation } from '@/hooks/useUsers'
import {
  createUserFormSchema,
  type CreateUserFormValues,
} from './create-user-form-schema'

export function AdminUserCreatePage() {
  const navigate = useNavigate()
  const createUserMutation = useCreateUserMutation()

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserFormSchema),
    defaultValues: { username: '', email: '', role: 'developer', name: '' },
  })

  const onSubmit = (values: CreateUserFormValues) => {
    createUserMutation.mutate(
      { ...values, name: values.name || undefined },
      {
        onSuccess: (user) => navigate(PATHS.adminUserDetail(user.id)),
        onError: (error) =>
          setError('root', { message: error.message.join(' ') }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="outline" className="w-fit">
        <Link to={PATHS.adminUsers}>Quay lại danh sách</Link>
      </Button>

      <Card className="max-w-xl">
        <CardContent className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">Tạo tài khoản</h1>
          <p className="text-sm text-muted-foreground">
            Tài khoản mới dùng mật khẩu mặc định{' '}
            <code>{DEFAULT_PASSWORD_HINT}</code> và bắt buộc đổi mật khẩu ở lần
            đăng nhập đầu tiên.
          </p>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" {...register('username')} />
              {errors.username && (
                <p className="text-sm text-destructive">
                  {errors.username.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...register('email')} />
              {errors.email && (
                <p className="text-sm text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">
                Tên hiển thị (không bắt buộc, mặc định = username)
              </Label>
              <Input id="name" {...register('name')} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Vai trò</Label>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="w-44" aria-label="Vai trò">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(['developer', 'reviewer'] as const).map((role) => (
                        <SelectItem key={role} value={role}>
                          {ROLE_LABEL[role]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {errors.root && (
              <p className="text-sm text-destructive">{errors.root.message}</p>
            )}

            <Button
              type="submit"
              className="w-fit"
              disabled={createUserMutation.isPending}
            >
              {createUserMutation.isPending ? 'Đang tạo...' : 'Tạo tài khoản'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
