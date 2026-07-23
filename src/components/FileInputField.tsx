import { useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface FileInputFieldProps {
  id?: string
  onChange?: (file: File | null) => void
  accept?: string
  disabled?: boolean
  success?: boolean
  'aria-invalid'?: boolean
  className?: string
  chooseLabel?: string
  placeholder?: string
}

export function FileInputField({
  id,
  onChange,
  accept,
  disabled,
  success,
  'aria-invalid': ariaInvalid,
  className,
  chooseLabel = 'Chọn tệp',
  placeholder = 'Không có tệp nào được chọn',
}: FileInputFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)

  return (
    <div
      data-success={success ? true : undefined}
      aria-invalid={ariaInvalid}
      className={cn(
        'flex h-8 w-full items-center gap-2 overflow-hidden rounded-lg border border-input bg-transparent px-2.5 text-sm transition-colors aria-invalid:border-destructive data-[success=true]:border-success data-[success=true]:bg-success/10 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 dark:data-[success=true]:ring-success/30',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
    >
      <label
        htmlFor={inputId}
        className="shrink-0 cursor-pointer font-medium whitespace-nowrap text-primary hover:underline"
      >
        {chooseLabel}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        className="w-full"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null
          setFileName(file?.name ?? null)
          onChange?.(file)
        }}
      />
      <span className="min-w-0 flex-1 truncate text-muted-foreground">
        {fileName ?? placeholder}
      </span>
    </div>
  )
}
