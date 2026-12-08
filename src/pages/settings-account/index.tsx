import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Label } from '@/components/ui/label'
import { ROLE_LABEL } from '@/constants/constant'
import {
  useChangePasswordMutation,
  useDeleteAvatarMutation,
  useUploadAvatarMutation,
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

const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const AVATAR_MAX_BYTES = 2 * 1024 * 1024

function AvatarSection({ profile }: { profile: User }) {
  const uploadMutation = useUploadAvatarMutation()
  const deleteMutation = useDeleteAvatarMutation()
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Object URL for the pre-upload preview; revoked when the selection changes.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview])

  const onSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null
    event.target.value = ''
    setError(null)
    if (selected && !AVATAR_TYPES.includes(selected.type)) {
      setError('Chỉ chấp nhận ảnh PNG, JPEG hoặc WebP.')
    } else if (selected && selected.size > AVATAR_MAX_BYTES) {
      setError('Ảnh vượt quá 2MB.')
    } else {
      setFile(selected)
    }
  }

  const onUpload = () => {
    if (!file) return
    setError(null)
    uploadMutation.mutate(file, {
      onSuccess: () => setFile(null),
      onError: (e) =>
        setError(e.statusCode === 413 ? 'Ảnh vượt quá 2MB.' : e.message.join(' ')),
    })
  }

  const shown = preview ?? profile.avatarUrl
  return (
    <div className="flex flex-col gap-2">
      <Label>Ảnh đại diện</Label>
      <div className="flex items-center gap-4">
        {shown ? (
          <img src={shown} alt="Avatar" className="size-16 rounded-full object-cover" />
        ) : (
          <div className="flex size-16 items-center justify-center rounded-full bg-accent text-xl font-semibold">
            {profile.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" asChild>
            <label>
              Chọn ảnh
              <input
                type="file"
                accept={AVATAR_TYPES.join(',')}
                aria-label="Chọn ảnh đại diện"
                className="sr-only"
                onChange={onSelect}
              />
            </label>
          </Button>
          {file && (
            <Button type="button" size="sm" disabled={uploadMutation.isPending} onClick={onUpload}>
              {uploadMutation.isPending ? 'Đang tải lên...' : 'Tải lên'}
            </Button>
          )}
          {file && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setFile(null)}>
              Bỏ chọn
            </Button>
          )}
          {!file && profile.avatarUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleteMutation.isPending}
              onClick={() =>
                deleteMutation.mutate(undefined, {
                  onError: (e) => setError(e.message.join(' ')),
                })
              }
            >
              Xoá ảnh
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">PNG, JPEG hoặc WebP, tối đa 2MB.</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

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
      // Only send the URL when edited (clearing is the "Xoá ảnh" button); an external URL is never file-deleted.
      {
        name: values.name,
        ...(values.avatarUrl && values.avatarUrl !== (profile.avatarUrl ?? '')
          ? { avatarUrl: values.avatarUrl }
          : {}),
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
          <PasswordInput
            id={name}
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
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Tài khoản của tôi</h1>

      <div className="grid items-start gap-6 lg:grid-cols-2">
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
          {profileQuery.data && (
            <>
              <AvatarSection profile={profileQuery.data} />
              {/* key: remount so the URL field reflects an avatar just uploaded/removed above. */}
              <ProfileForm
                key={profileQuery.data.avatarUrl ?? ''}
                profile={profileQuery.data}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <h2 className="text-lg font-medium">Đổi mật khẩu</h2>
          <PasswordForm />
        </CardContent>
      </Card>
      </div>
    </div>
  )
}
