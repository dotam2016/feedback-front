import { cn } from '@/lib/utils'
import { Textarea } from '@/components/ui/textarea'

interface TextareaFieldProps
  extends Omit<React.ComponentProps<typeof Textarea>, 'value' | 'onChange'> {
  value: string
  onChange: (value: string) => void
  maxLength?: number
  showCount?: boolean
}

export function TextareaField({
  value,
  onChange,
  maxLength,
  showCount = true,
  className,
  ...props
}: TextareaFieldProps) {
  const field = (
    <Textarea
      value={value}
      onChange={(event) => onChange(event.target.value)}
      maxLength={maxLength}
      className={className}
      {...props}
    />
  )

  if (maxLength === undefined || !showCount) {
    return field
  }

  return (
    <div className="flex flex-col gap-1">
      {field}
      <span
        className={cn(
          'text-right text-xs text-muted-foreground',
          value.length >= maxLength && 'text-destructive',
        )}
      >
        {value.length}/{maxLength}
      </span>
    </div>
  )
}
