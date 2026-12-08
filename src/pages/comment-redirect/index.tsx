import { Link, Navigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PATHS } from '@/routes/paths'
import { useCommentRefQuery } from '@/hooks/useComments'

/** /comments/:commentId -> /feedbacks/:feedbackId?commentId=:commentId (backend checks view permission). */
export function CommentRedirectPage() {
  const { commentId } = useParams<{ commentId: string }>()
  const refQuery = useCommentRefQuery(commentId as string)

  if (refQuery.data) {
    return (
      <Navigate
        to={`${PATHS.feedbackDetail(refQuery.data.feedbackId)}?commentId=${refQuery.data.id}`}
        replace
      />
    )
  }

  if (refQuery.isPending) {
    return <p className="text-sm text-muted-foreground">Đang tải...</p>
  }

  const message =
    refQuery.error.statusCode === 403
      ? 'Bạn không có quyền xem feedback/comment này.'
      : 'Không tìm thấy bình luận.'
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">{message}</p>
        <Button asChild variant="outline">
          <Link to={PATHS.feedbacks}>Quay lại danh sách</Link>
        </Button>
      </CardContent>
    </Card>
  )
}
