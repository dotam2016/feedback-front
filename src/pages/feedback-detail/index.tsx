import { Link, useParams } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PATHS } from '@/routes/paths'

export function FeedbackDetailPage() {
  const { feedbackId } = useParams<{ feedbackId: string }>()

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <h1 className="text-lg font-semibold">Feedback detail — sắp ra mắt</h1>
          <p className="text-sm text-muted-foreground">
            Trang chi tiết cho feedback <span className="font-mono">{feedbackId}</span> đang được
            xây dựng.
          </p>
          <Button asChild variant="outline">
            <Link to={PATHS.feedbacks}>Quay lại danh sách</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
