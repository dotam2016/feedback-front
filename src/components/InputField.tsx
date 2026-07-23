import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

interface InputFieldProps
  extends Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> {
  value: string
  onChange: (value: string) => void
  showSearchIcon?: boolean
  maxLength?: number
  showCount?: boolean
}

export function InputField({
  value,
  onChange,
  showSearchIcon = true,
  maxLength,
  showCount = true,
  className,
  disabled,
  ...props
}: InputFieldProps) {
  const showClear = value.length > 0 && !disabled

  const field = (
    <div className="relative">
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        disabled={disabled}
        className={cn(
          showSearchIcon && 'pr-16',
          !showSearchIcon && showClear && 'pr-8',
          className,
        )}
        {...props}
      />
      {showClear && (
        <button
          type="button"
          aria-label="Clear"
          onClick={() => onChange('')}
          className={cn(
            'absolute top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground',
            showSearchIcon ? 'right-8' : 'right-2.5',
          )}
        >
          <X className="size-4" />
        </button>
      )}
      {showSearchIcon && (
        <Search className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      )}
    </div>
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
