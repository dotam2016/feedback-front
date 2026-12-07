import { useRef, useState } from 'react'
import TextareaAutosize from 'react-textarea-autosize'
import {
  Bold,
  Code,
  FileCode,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Paperclip,
  Quote,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Attachment } from '@/types/comment'
import { MarkdownBody } from './markdown-body'

interface Wrap {
  label: string
  icon: typeof Bold
  before: string
  after?: string
  /** Placeholder inserted when nothing is selected. */
  sample: string
}

const TOOLBAR: Wrap[] = [
  { label: 'In đậm', icon: Bold, before: '**', after: '**', sample: 'bold' },
  {
    label: 'In nghiêng',
    icon: Italic,
    before: '*',
    after: '*',
    sample: 'italic',
  },
  { label: 'Trích dẫn', icon: Quote, before: '> ', sample: 'quote' },
  { label: 'Inline code', icon: Code, before: '`', after: '`', sample: 'code' },
  {
    label: 'Code block',
    icon: FileCode,
    before: '```\n',
    after: '\n```',
    sample: 'code',
  },
  { label: 'Danh sách', icon: List, before: '- ', sample: 'item' },
  {
    label: 'Danh sách đánh số',
    icon: ListOrdered,
    before: '1. ',
    sample: 'item',
  },
  { label: 'Task', icon: ListChecks, before: '- [ ] ', sample: 'task' },
  {
    label: 'Liên kết',
    icon: Link2,
    before: '[',
    after: '](https://)',
    sample: 'text',
  },
]

interface CommentEditorProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  submitLabel: string
  isSubmitting: boolean
  onCancel?: () => void
  errorMessage?: string
  /** Omit to disable attach/paste (e.g. when editing an existing comment — PATCH only takes the body). */
  uploadFile?: (file: File) => Promise<Attachment>
}

export function CommentEditor({
  value,
  onChange,
  onSubmit,
  submitLabel,
  isSubmitting,
  onCancel,
  errorMessage,
  uploadFile,
}: CommentEditorProps) {
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  /** Replaces the current selection with before + selection + after, then restores focus. */
  const insert = (before: string, after = '', sample = '') => {
    const el = textareaRef.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const selected = value.slice(start, end) || sample
    onChange(
      value.slice(0, start) + before + selected + after + value.slice(end),
    )
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(
        start + before.length,
        start + before.length + selected.length,
      )
    })
  }

  const uploadAndInsert = async (file: File) => {
    if (!uploadFile) return
    setUploadError(null)
    setUploading((count) => count + 1)
    try {
      const attachment = await uploadFile(file)
      if (attachment.fileUrl) {
        const isImage = attachment.mimeType?.startsWith('image/')
        insert(
          `${isImage ? '!' : ''}[${file.name || 'image'}](${attachment.fileUrl})`,
        )
      }
    } catch (error) {
      const message = (error as { message?: string[] })?.message
      setUploadError(
        Array.isArray(message) ? message.join(' ') : 'Tải file lên thất bại.',
      )
    } finally {
      setUploading((count) => count - 1)
    }
  }

  const onPaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!uploadFile) return
    const files = Array.from(event.clipboardData.files).filter((file) =>
      file.type.startsWith('image/'),
    )
    if (files.length === 0) return
    event.preventDefault()
    files.forEach((file) => void uploadAndInsert(file))
  }

  const canSubmit = value.trim().length > 0 && !isSubmitting && uploading === 0

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" className="flex gap-1">
          {(['write', 'preview'] as const).map((name) => (
            <Button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              variant={tab === name ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setTab(name)}
            >
              {name === 'write' ? 'Write' : 'Preview'}
            </Button>
          ))}
        </div>
        {tab === 'write' && (
          <div className="flex flex-wrap gap-0.5">
            {TOOLBAR.map(({ label, icon: Icon, before, after, sample }) => (
              <Button
                key={label}
                type="button"
                variant="ghost"
                size="icon"
                aria-label={label}
                title={label}
                onClick={() => insert(before, after, sample)}
              >
                <Icon className="size-4" />
              </Button>
            ))}
          </div>
        )}
      </div>

      {tab === 'write' ? (
        <TextareaAutosize
          ref={textareaRef}
          aria-label="Nội dung bình luận"
          minRows={4}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onPaste={onPaste}
          placeholder={
            uploadFile
              ? 'Viết bình luận (Markdown), hoặc dán ảnh...'
              : 'Chỉnh sửa bình luận...'
          }
          className={cn(
            'w-full resize-none rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
          )}
        />
      ) : (
        <div className="min-h-24 rounded-lg border border-input px-3 py-2">
          {value.trim() ? (
            <MarkdownBody>{value}</MarkdownBody>
          ) : (
            <p className="text-sm text-muted-foreground">
              Chưa có gì để xem trước.
            </p>
          )}
        </div>
      )}

      {uploading > 0 && (
        <p className="text-xs text-muted-foreground">Đang tải file lên...</p>
      )}
      {uploadError && (
        <p role="alert" className="text-sm text-destructive">
          {uploadError}
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button type="button" onClick={onSubmit} disabled={!canSubmit}>
          {isSubmitting ? 'Đang gửi...' : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Huỷ
          </Button>
        )}
        {uploadFile && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip className="size-4" />
              Đính kèm file
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              aria-label="Chọn file đính kèm"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void uploadAndInsert(file)
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}
