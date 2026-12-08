import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useDeleteUserMutation } from '@/hooks/useUsers'
import type { ApiErrorBody } from '@/lib/axios'
import type { User } from '@/types/user'

export const DELETE_CONFIRM_WORD = 'DELETE'

const ERROR_BY_STATUS: Record<number, string> = {
  401: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  403: 'Bạn không có quyền xóa tài khoản này (chỉ reviewer, không thể tự xóa mình, và chỉ xóa được developer).',
  404: 'Tài khoản không tồn tại hoặc đã bị xóa.',
}
const GENERIC_ERROR = 'Không xóa được tài khoản. Vui lòng thử lại.'
const NETWORK_ERROR = 'Lỗi mạng. Vui lòng kiểm tra kết nối và thử lại.'

function errorText(error: unknown): string {
  // Network failures are not normalized by the axios interceptor, so they carry no statusCode.
  const status = (error as Partial<ApiErrorBody> | null)?.statusCode
  if (status === undefined) return NETWORK_ERROR
  return ERROR_BY_STATUS[status] ?? GENERIC_ERROR
}

interface Props {
  /** The developer to delete; the dialog is open while this is set. */
  user: User | null
  onClose: () => void
  onDeleted: (user: User) => void
}

export function DeleteDeveloperDialog({ user, onClose, onDeleted }: Props) {
  const [confirmText, setConfirmText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const mutation = useDeleteUserMutation()
  // Keep the last user so the content stays intact during the close animation.
  const [shownUser, setShownUser] = useState(user)
  if (user && user !== shownUser) setShownUser(user)

  const close = () => {
    setConfirmText('')
    setError(null)
    onClose()
  }

  const submit = () => {
    // Exact, case-sensitive comparison; no trimming. Also guards double submit.
    if (!user || confirmText !== DELETE_CONFIRM_WORD || mutation.isPending) {
      return
    }
    setError(null)
    mutation.mutate(user.id, {
      onSuccess: () => {
        onDeleted(user)
        close()
      },
      // Keep the popup open on every error so the message stays visible.
      onError: (err) => setError(errorText(err)),
    })
  }

  return (
    <Dialog
      open={user !== null}
      onOpenChange={(open) => {
        // Block dismissing while the request is in flight.
        if (!open && !mutation.isPending) close()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Xóa tài khoản developer</DialogTitle>
          <DialogDescription>
            Bạn sắp xóa <strong>{shownUser?.name}</strong> (
            {shownUser?.username}). Tài khoản này sẽ không thể đăng nhập nữa;
            lịch sử (feedback, bình luận...) vẫn được giữ lại.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <label htmlFor="delete-confirm" className="text-sm">
            Nhập <strong>{DELETE_CONFIRM_WORD}</strong> để xác nhận
          </label>
          <Input
            id="delete-confirm"
            autoComplete="off"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit()
            }}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={close}
            disabled={mutation.isPending}
          >
            Hủy
          </Button>
          <Button
            variant="destructive"
            onClick={submit}
            disabled={confirmText !== DELETE_CONFIRM_WORD || mutation.isPending}
          >
            {mutation.isPending ? 'Đang xóa...' : 'Xóa tài khoản'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
