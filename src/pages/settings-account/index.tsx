import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ROLE_LABEL } from '@/constants/constant'
import {
  useChangePasswordMutation,
  useProfileQuery,
  useUpdateProfileMutation,
} from '@/hooks/useAuth'
import {
  changePasswordFormSchema,
  type ChangePasswordFormValues,
} from '@/pages/force-password-change/change-password-form-schema'
import type { User } from '@/types/user'
import {
  profileFormSchema,
  type ProfileFormValues,
} from './profile-form-schema'

function ProfileForm({ profile }: { profile: User }) {
  const updateProfileMutation = useUpdateProfileMutation()
  const [saved, setSaved] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: { name: profile.name, avatarUrl: profile.avatarUrl ?? '' },
  })

  const onSubmit = (values: ProfileFormValues) => {
    setSaved(false)
    updateProfileMutation.mutate(
      // Empty avatar = leave unchanged: the backend (@IsUrl) has no way to clear it.
      {
        name: values.name,
        ...(values.avatarUrl ? { avatarUrl: values.avatarUrl } : {}),
      },
      {
        onSuccess: () => setSaved(true),
        onError: (error) =>
          setError('root', { message: error.message.join(' ') }),
      },
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Username</Label>
        <Input value={profile.username} disabled readOnly />
      </div>
      <div className="flex flex-col gap-2">
        <Label>Vai trò</Label>
        <Input value={ROLE_LABEL[profile.role]} disabled readOnly />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Tên hiển thị</Label>
        <Input id="name" {...register('name')} />
        {errors.name && (
          <p className="text-sm text-destructive">{errors.name.message}</p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="avatarUrl">Avatar (URL ảnh)</Label>
        <Input
          id="avatarUrl"
          placeholder="https://..."
          {...register('avatarUrl')}
        />
        {errors.avatarUrl && (
          <p className="text-sm text-destructive">{errors.avatarUrl.message}</p>
        )}
      </div>
      {errors.root && (
        <p className="text-sm text-destructive">{errors.root.message}</p>
      )}
      {saved && (
        <p role="status" className="text-sm">
          Đã lưu thông tin.
        </p>
      )}
      <Button
        type="submit"
        className="w-fit"
        disabled={updateProfileMutation.isPending}
      >
        {updateProfileMutation.isPending ? 'Đang lưu...' : 'Lưu thông tin'}
      </Button>
    </form>
  )
}

function PasswordForm() {
  const changePasswordMutation = useChangePasswordMutation()
  const [saved, setSaved] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  const onSubmit = (values: ChangePasswordFormValues) => {
    setSaved(false)
    changePasswordMutation.mutate(
      {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      },
      {
        onSuccess: () => {
          reset()
          setSaved(true)
        },
        onError: (error) => setError('root', { message: error.message[0] }),
      },
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      {(
        [
          ['currentPassword', 'Mật khẩu hiện tại', 'current-password'],
          ['newPassword', 'Mật khẩu mới', 'new-password'],
          ['confirmPassword', 'Nhập lại mật khẩu mới', 'new-password'],
        ] as const
      ).map(([name, label, autoComplete]) => (
        <div key={name} className="flex flex-col gap-2">
          <Label htmlFor={name}>{label}</Label>
          <Input
            id={name}
            type="password"
            autoComplete={autoComplete}
            aria-invalid={!!errors[name]}
            {...register(name)}
          />
          {errors[name] && (
            <p className="text-sm text-destructive">{errors[name]?.message}</p>
          )}
        </div>
      ))}
      {errors.root && (
        <p className="text-sm text-destructive">{errors.root.message}</p>
      )}
      {saved && (
        <p role="status" className="text-sm">
          Đã đổi mật khẩu.
        </p>
      )}
      <Button
        type="submit"
        className="w-fit"
        disabled={changePasswordMutation.isPending}
      >
        {changePasswordMutation.isPending ? 'Đang lưu...' : 'Đổi mật khẩu'}
      </Button>
    </form>
  )
}

export function SettingsAccountPage() {
  const profileQuery = useProfileQuery()

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Tài khoản của tôi</h1>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <h2 className="text-lg font-medium">Thông tin cá nhân</h2>
          {profileQuery.isPending && (
            <p className="text-sm text-muted-foreground">Đang tải...</p>
          )}
          {profileQuery.isError && (
            <p className="text-sm text-destructive">
              Không tải được thông tin tài khoản.
            </p>
          )}
          {profileQuery.data && <ProfileForm profile={profileQuery.data} />}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <h2 className="text-lg font-medium">Đổi mật khẩu</h2>
          <PasswordForm />
        </CardContent>
      </Card>
    </div>
  )
}
