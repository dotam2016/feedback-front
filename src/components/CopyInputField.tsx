import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

interface CopyInputFieldProps {
  id?: string
  value: string
  className?: string
  disabled?: boolean
}

export function CopyInputField({
  id,
  value,
  className,
  disabled,
}: CopyInputFieldProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Input id={id} value={value} readOnly disabled={disabled} />
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={handleCopy}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  )
}
