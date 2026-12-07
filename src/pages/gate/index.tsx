import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { APP_NAME, RATE_LIMITED_MESSAGE } from '@/constants/constant'
import { PATHS } from '@/routes/paths'
import { useAuthStore } from '@/stores/auth.store'
import { useGateMutation } from '@/hooks/useAuth'
import { gateFormSchema, type GateFormValues } from './gate-form-schema'

export function GatePage() {
  const navigate = useNavigate()
  const hasPassedGate = useAuthStore((state) => state.hasPassedGate)
  const gateMutation = useGateMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<GateFormValues>({
    resolver: zodResolver(gateFormSchema),
    defaultValues: { password: '' },
  })

  if (hasPassedGate) {
    return <Navigate to={PATHS.login} replace />
  }

  const onSubmit = (values: GateFormValues) => {
    gateMutation.mutate(values, {
      onSuccess: () => navigate(PATHS.login),
      onError: (error) =>
        setError('root', {
          message: error.statusCode === 429 ? RATE_LIMITED_MESSAGE : error.message[0],
        }),
    })
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex flex-col items-center gap-1">
        <span className="text-2xl font-bold text-primary">{APP_NAME}</span>
      </div>

      <Card className="w-full max-w-sm">
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Mật khẩu truy cập</Label>
              <Input
                id="password"
                type="password"
                autoComplete="off"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>

            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

            <Button type="submit" className="w-full" disabled={gateMutation.isPending}>
              {gateMutation.isPending ? 'Đang kiểm tra...' : 'Tiếp tục'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
