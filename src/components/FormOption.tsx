import { Label } from '@/components/ui/label'

interface FormOptionProps {
  labelClassName?: string
  children: React.ReactNode
}

export function FormOption({ labelClassName, children }: FormOptionProps) {
  return (
    <Label className={`flex items-center gap-2 font-normal ${labelClassName ?? ''}`}>
      {children}
    </Label>
  )
}
