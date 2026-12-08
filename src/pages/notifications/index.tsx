import { useState } from 'react'
import { format } from 'date-fns'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { NOTIFICATION_TYPE_LABEL } from '@/constants/constant'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { PATHS } from '@/routes/paths'
import {
  NOTIFICATIONS_PAGE_SIZE,
  useLoadMoreNotificationsMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from '@/hooks/useNotifications'

export function NotificationsPage() {
  const notificationsQuery = useNotificationsQuery()
  const markReadMutation = useMarkNotificationReadMutation()
  const markAllReadMutation = useMarkAllNotificationsReadMutation()
  const loadMoreMutation = useLoadMoreNotificationsMutation()
  const [reachedEnd, setReachedEnd] = useState(false)

  const notifications = notificationsQuery.data ?? []
  const hasUnread = notifications.some((item) => !item.isRead)
  // A full page means there may be more; a short page (or an empty "load more") means we reached the end.
  const canLoadMore =
    !reachedEnd && notifications.length >= NOTIFICATIONS_PAGE_SIZE
  const loadMore = () =>
    loadMoreMutation.mutate(notifications[notifications.length - 1].id, {
      onSuccess: (page) => setReachedEnd(page.length < NOTIFICATIONS_PAGE_SIZE),
    })

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Thông báo</h1>
        <Button
          variant="outline"
          disabled={!hasUnread || markAllReadMutation.isPending}
          onClick={() => markAllReadMutation.mutate()}
        >
          Đánh dấu tất cả đã đọc
        </Button>
      </div>

      {notificationsQuery.isPending && (
        <p className="text-sm text-muted-foreground">Đang tải...</p>
      )}
      {notificationsQuery.isError && (
        <p className="text-sm text-destructive">Không tải được thông báo.</p>
      )}
      {notificationsQuery.isSuccess && notifications.length === 0 && (
        <p className="text-sm text-muted-foreground">Chưa có thông báo nào.</p>
      )}

      <ul className="flex flex-col gap-3">
        {notifications.map((item) => (
          <li key={item.id}>
            <Card className={cn(!item.isRead && 'border-primary')}>
              <CardContent className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  {item.type && (
                    <Badge
                      variant={item.type === 'mentioned' ? 'default' : 'secondary'}
                      className="w-fit"
                    >
                      {NOTIFICATION_TYPE_LABEL[item.type] ?? item.type}
                    </Badge>
                  )}
                  <span
                    className={cn('text-sm', !item.isRead && 'font-semibold')}
                  >
                    {item.title ?? 'Thông báo'}
                  </span>
                  {item.body && (
                    <span className="text-sm text-muted-foreground">
                      {item.body}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(item.createdAt), 'dd/MM/yyyy HH:mm')}
                  </span>
                </div>
                <div className="flex shrink-0 gap-2">
                  {item.feedbackId && (
                    <Button asChild variant="outline" size="sm">
                      <Link
                        to={PATHS.feedbackDetail(item.feedbackId)}
                        onClick={() =>
                          !item.isRead && markReadMutation.mutate(item.id)
                        }
                      >
                        Xem
                      </Link>
                    </Button>
                  )}
                  {!item.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(item.id)}
                    >
                      Đã đọc
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {canLoadMore && (
        <Button
          variant="outline"
          className="w-fit"
          disabled={loadMoreMutation.isPending}
          onClick={loadMore}
        >
          {loadMoreMutation.isPending ? 'Đang tải...' : 'Tải thêm'}
        </Button>
      )}
    </div>
  )
}
