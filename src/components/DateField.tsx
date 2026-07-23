import { useState } from 'react'
import { format, isAfter, isBefore, startOfDay } from 'date-fns'
import { Calendar as CalendarIcon, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface DateTriggerProps {
  id?: string
  date: Date | undefined
  onSelect: (date: Date | undefined) => void
  placeholder: string
  disabled?: (date: Date) => boolean
  className?: string
}

function DateTrigger({ id, date, onSelect, placeholder, disabled, className }: DateTriggerProps) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          className={cn(
            'w-36 justify-between font-normal',
            !date && 'text-muted-foreground',
            className,
          )}
        >
          <span className="truncate">{date ? format(date, 'yyyy.MM.dd') : placeholder}</span>
          <span className="flex shrink-0 items-center gap-1">
            {date && (
              <span
                role="button"
                aria-label="Clear date"
                onClick={(event) => {
                  event.stopPropagation()
                  onSelect(undefined)
                }}
                className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </span>
            )}
            <CalendarIcon className="size-4 text-muted-foreground" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align='start'>
        <Calendar
          mode="single"
          selected={date}
          onSelect={(value) => {
            onSelect(value)
            setOpen(false)
          }}
          disabled={disabled}
        />
      </PopoverContent>
    </Popover>
  )
}

interface DateFieldSingleProps {
  mode?: 'single'
  id?: string
  value?: Date
  onChange: (date: Date | undefined) => void
  placeholder?: string
  className?: string
}

interface DateFieldRangeProps {
  mode: 'range'
  value?: { from?: Date; to?: Date }
  onChange: (range: { from: Date | undefined; to: Date | undefined }) => void
  placeholder?: string
  className?: string
}

export type DateFieldProps = DateFieldSingleProps | DateFieldRangeProps

/**
 * `mode="range"` keeps the two pickers consistent: once a start date is
 * picked, the end picker disables anything before it (and vice versa), and
 * picking a new start after the current end drops the now-invalid end value.
 */
export function DateField(props: DateFieldProps) {
  const placeholder = props.placeholder ?? 'YYYY.MM.DD'

  if (props.mode === 'range') {
    const { value, onChange, className } = props
    const from = value?.from
    const to = value?.to

    return (
      <div className={cn('flex items-center gap-2', className)}>
        <DateTrigger
          date={from}
          placeholder={placeholder}
          onSelect={(date) =>
            onChange({
              from: date,
              to: date && to && isBefore(to, date) ? undefined : to,
            })
          }
          disabled={(date) => (to ? isAfter(startOfDay(date), startOfDay(to)) : false)}
        />
        <span className="text-muted-foreground">-</span>
        <DateTrigger
          date={to}
          placeholder={placeholder}
          onSelect={(date) => onChange({ from, to: date })}
          disabled={(date) => (from ? isBefore(startOfDay(date), startOfDay(from)) : false)}
        />
      </div>
    )
  }

  const { id, value, onChange, className } = props
  return (
    <DateTrigger
      id={id}
      date={value}
      placeholder={placeholder}
      onSelect={onChange}
      className={className}
    />
  )
}
