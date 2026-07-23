import * as React from 'react'

import { cn } from '@/lib/utils'

function Textarea({
  className,
  success,
  ...props
}: React.ComponentProps<'textarea'> & { success?: boolean }) {
  return (
    <textarea
      data-slot="textarea"
      data-success={success ? true : undefined}
      className={cn(
        'flex min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive data-[success=true]:border-success data-[success=true]:bg-success/10 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
