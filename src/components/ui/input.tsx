import * as React from 'react'

import { cn } from '@/lib/utils'

function Input({
  className,
  type,
  success,
  onClick,
  ...props
}: React.ComponentProps<'input'> & { success?: boolean }) {
  return (
    <input
      type={type}
      onClick={(event) => {
        onClick?.(event)
        if (type === 'date') {
          // Open the native picker from anywhere on the field, not only the right-hand icon.
          try {
            event.currentTarget.showPicker()
          } catch {
            // showPicker throws if unsupported or not user-activated; the icon still works.
          }
        }
      }}
      data-slot="input"
      data-success={success ? true : undefined}
      className={cn(
        'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive data-[success=true]:border-success data-[success=true]:bg-success/10 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 dark:data-[success=true]:ring-success/30',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
